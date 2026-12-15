/**
 * The game controller: the State Machine of GDD §6.2.
 *
 *   EXPLORATION <=> ROOT_CASTING <=> TACTICAL_COMBAT
 *        \______ DIALOGUE_LEXICON ______/
 *
 * PROLOGUE, VICTORY and DEFEAT are presentation states around them.
 * Rendering and the HTML interface only read this object; input calls its methods.
 */
import {
  castRoot, createCombat, endPlayerTurn, implantLetter, isFree, isStaggered, movePlayer, reachableTiles,
  IMPLANT_SP_COST, type CombatEvent, type CombatState, type LogLine, type Pos,
} from '../core/combat';
import { LETTER_NAMES, toBase } from '../core/hebrew';
import { resolveRoot } from '../core/rootResolver';
import { STONE_GOLEM } from '../data/enemies';
import {
  ARENA, GOLEM_START, LETTER_SPOTS, MAP_H, MAP_W, START, STARTING_LETTER, buildMap, inArena, inCave, isWalkable,
  type TileChar,
} from '../data/map';
import { ROOTS, ROOTS_BY_ID, type RootDefinition } from '../data/roots';
import { TILE } from '../render/art';
import { Effects } from '../render/fx';
import { t, type Lang } from '../ui/i18n';

export type Mode =
  | 'PROLOGUE'
  | 'EXPLORATION'
  | 'ROOT_CASTING'
  | 'TACTICAL_COMBAT'
  | 'DIALOGUE_LEXICON'
  | 'VICTORY'
  | 'DEFEAT';

export type CombatPick = { kind: 'tile'; root: RootDefinition } | { kind: 'slot'; root: RootDefinition } | null;

export interface GroundLetter {
  letter: string;
  pos: Pos;
  inCave: boolean;
  taken: boolean;
}

const STEP_TIME = 0.15;
const SP_REGEN_EVERY = 2.5;
/** Letters the golem fight needs: ג-ד-ר to block and פ-ר-ק + ק to rewrite. */
const ARENA_REQUIRES = ['ג', 'ד', 'ר', 'פ', 'ק'];
const GOLD = ['#F4C44E', '#FBE08C', '#E0A93A', '#FFF4D0'];

const DIRS: Record<string, Pos> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export class Game {
  // --- world
  map: TileChar[][] = buildMap();
  letters: GroundLetter[] = LETTER_SPOTS.map((s) => ({ letter: s.letter, pos: { ...s.pos }, inCave: !!s.inCave, taken: false }));
  flowers: Pos[] = [];
  caveLit = false;
  golemDefeated = false;

  // --- Bezalel
  pos: Pos = { ...START };
  renderPos = { x: START.x, y: START.y };
  facing: Pos = { x: -1, y: 0 };
  stepFrom: Pos | null = null;
  stepT = 0;
  walkTime = 0;
  lv = 1;
  hp = 20;
  maxHp = 20;
  sp = 12;
  maxSp = 12;
  inventory: string[] = [];
  discovered = new Set<string>();

  // --- state machine
  mode: Mode = 'PROLOGUE';
  /** -1 = title screen, 0..3 = the four acts of the opening scene */
  prologuePage = -1;
  /** game time at which the current act started */
  pageStartedAt = 0;
  castFrom: 'EXPLORATION' | 'TACTICAL_COMBAT' = 'EXPLORATION';
  lexiconReturn: Mode = 'EXPLORATION';
  compose: string[] = [];
  heldDir: Pos | null = null;
  path: Pos[] = [];

  // --- combat
  combat: CombatState | null = null;
  combatPick: CombatPick = null;
  golemRender = { x: GOLEM_START.x, y: GOLEM_START.y };
  combatLog: LogLine[] = [];
  private combatSnapshot: { hp: number; sp: number; playerPos: Pos } | null = null;

  // --- presentation
  lang: Lang = 'he';
  message: LogLine = { key: 'explore.start' };
  private lastHint = '';
  private spTimer = 0;
  time = 0;
  fx = new Effects();
  hoverTile: Pos | null = null;
  /** bumped whenever the HTML interface needs to redraw */
  version = 0;
  /** tiles the bridge is being rebuilt on, with the time each one appears */
  building: { pos: Pos; at: number }[] = [];

  constructor() {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('bnl.lang') : null;
    if (saved === 'en' || saved === 'he') this.lang = saved;
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  touch(): void {
    this.version++;
  }

  tr(key: string, params?: Record<string, string | number>): string {
    return t(this.lang, key, params);
  }

  say(key: string, params?: LogLine['params']): void {
    this.message = { key, params };
    if (this.mode === 'TACTICAL_COMBAT' || this.castFrom === 'TACTICAL_COMBAT') {
      this.pushLog({ key, params });
    }
    this.touch();
  }

  private pushLog(line: LogLine): void {
    this.combatLog.push(line);
    if (this.combatLog.length > 6) this.combatLog.shift();
  }

  get inventorySet(): Set<string> {
    return new Set(this.inventory);
  }

  tileAt(p: Pos): TileChar | null {
    if (p.x < 0 || p.y < 0 || p.x >= MAP_W || p.y >= MAP_H) return null;
    return this.map[p.y][p.x];
  }

  /** world-pixel centre of a tile */
  center(p: Pos): { x: number; y: number } {
    return { x: p.x * TILE + TILE / 2, y: p.y * TILE + TILE / 2 };
  }

  get inCombat(): boolean {
    return this.combat !== null;
  }

  toggleLang(): void {
    this.lang = this.lang === 'he' ? 'en' : 'he';
    try {
      localStorage.setItem('bnl.lang', this.lang);
    } catch {
      /* private mode: ignore */
    }
    this.touch();
  }

  // ---------------------------------------------------------------------------
  // Prologue
  // ---------------------------------------------------------------------------

  get sceneTime(): number {
    return this.time - this.pageStartedAt;
  }

  nextProloguePage(): void {
    if (this.prologuePage < 3) {
      this.prologuePage++;
      this.pageStartedAt = this.time;
      this.touch();
    } else {
      this.beginJourney();
    }
  }

  beginJourney(): void {
    this.mode = 'EXPLORATION';
    if (!this.inventory.includes(STARTING_LETTER)) this.inventory.push(STARTING_LETTER);
    const c = this.center(this.pos);
    this.fx.burst(c.x, c.y - 20, GOLD, 40, { speed: 120, life: 1.2 });
    this.fx.text('א', c.x, c.y - 40, '#F4C44E');
    this.say('explore.start');
  }

  // ---------------------------------------------------------------------------
  // Main update
  // ---------------------------------------------------------------------------

  update(dt: number): void {
    this.time += dt;
    this.fx.update(dt);
    this.building = this.building.filter((b) => this.time - b.at < 1.2);

    // Smooth golem movement in combat
    if (this.combat) {
      const target = { x: ARENA.x + this.combat.enemy.pos.x, y: ARENA.y + this.combat.enemy.pos.y };
      this.golemRender.x += (target.x - this.golemRender.x) * Math.min(1, dt * 12);
      this.golemRender.y += (target.y - this.golemRender.y) * Math.min(1, dt * 12);
    }

    if (this.mode === 'EXPLORATION') {
      this.spTimer += dt;
      if (this.spTimer >= SP_REGEN_EVERY) {
        this.spTimer = 0;
        if (this.sp < this.maxSp) {
          this.sp++;
          this.touch();
        }
      }
    }

    this.updateMovement(dt);
  }

  private updateMovement(dt: number): void {
    if (this.stepFrom) {
      this.stepT += dt / STEP_TIME;
      this.walkTime += dt;
      const k = Math.min(1, this.stepT);
      this.renderPos.x = this.stepFrom.x + (this.pos.x - this.stepFrom.x) * k;
      this.renderPos.y = this.stepFrom.y + (this.pos.y - this.stepFrom.y) * k;
      if (k >= 1) {
        this.stepFrom = null;
        this.onArrive();
      }
      return;
    }
    this.renderPos.x = this.pos.x;
    this.renderPos.y = this.pos.y;

    if (this.mode !== 'EXPLORATION') return;
    const next = this.path.shift();
    if (next) {
      this.tryStep({ x: next.x - this.pos.x, y: next.y - this.pos.y });
    } else if (this.heldDir) {
      this.tryStep(this.heldDir);
    }
  }

  private canEnter(p: Pos): boolean {
    const ch = this.tileAt(p);
    if (!ch || !isWalkable(ch)) return false;
    if (!this.golemDefeated && p.x === GOLEM_START.x && p.y === GOLEM_START.y) return false;
    return true;
  }

  private tryStep(dir: Pos): void {
    this.facing = dir;
    const target = { x: this.pos.x + dir.x, y: this.pos.y + dir.y };
    if (!this.canEnter(target)) {
      this.path = [];
      return;
    }
    if (inArena(target) && !this.golemDefeated && !inArena(this.pos)) {
      if (!ARENA_REQUIRES.every((l) => this.inventory.includes(l))) {
        this.path = [];
        this.heldDir = null;
        this.say('explore.arenaLocked');
        return;
      }
    }
    this.stepFrom = { ...this.pos };
    this.stepT = 0;
    this.pos = target;
  }

  private onArrive(): void {
    if (this.combat) return;
    // Letters on the ground
    for (const g of this.letters) {
      if (g.taken || g.pos.x !== this.pos.x || g.pos.y !== this.pos.y) continue;
      if (g.inCave && !this.caveLit) continue;
      g.taken = true;
      this.collectLetter(g.letter, g.pos);
    }
    if (inArena(this.pos) && !this.golemDefeated) {
      this.startCombat();
      return;
    }
    this.updateHint();
  }

  private collectLetter(letter: string, at: Pos): void {
    const base = toBase(letter);
    const fresh = !this.inventory.includes(base);
    if (fresh) this.inventory.push(base);
    const c = this.center(at);
    this.fx.burst(c.x, c.y, GOLD, 30, { speed: 110, life: 1 });
    this.fx.text(base, c.x, c.y - 30, '#F4C44E');
    if (!fresh) {
      this.say('combat.letterBack', { letter: base });
      return;
    }
    const name = LETTER_NAMES[base]?.[this.lang] ?? base;
    this.say('explore.letterFound', { letter: base, name });
  }

  /** Contextual description of what is near Bezalel (GDD §3.2, "Context Box"). */
  private updateHint(): void {
    const near = (ch: TileChar, r: number) => {
      for (let y = this.pos.y - r; y <= this.pos.y + r; y++)
        for (let x = this.pos.x - r; x <= this.pos.x + r; x++) if (this.tileAt({ x, y }) === ch) return true;
      return false;
    };
    let hint = '';
    if (near('x', 2)) hint = 'explore.bridgeHint';
    else if (inCave(this.pos) && !this.caveLit) hint = 'explore.caveDark';
    else if (near('G', 2)) hint = 'explore.gateHint';
    else if (this.pos.x <= 10 && !this.golemDefeated) hint = 'explore.arenaHint';
    else if (this.pos.x <= 10 && this.golemDefeated) hint = 'explore.cleared';
    else if (near('T', 1)) hint = 'explore.tablets';
    if (hint && hint !== this.lastHint) this.say(hint);
    this.lastHint = hint;
  }

  // ---------------------------------------------------------------------------
  // Input: movement
  // ---------------------------------------------------------------------------

  setHeld(dir: keyof typeof DIRS | null): void {
    this.heldDir = dir ? DIRS[dir] : null;
    if (dir) this.path = [];
  }

  /** One discrete step (arrow key press) — used in combat. */
  stepCombat(dir: keyof typeof DIRS): void {
    if (!this.combat || this.mode !== 'TACTICAL_COMBAT' || this.combatPick) return;
    const p = this.combat.player.pos;
    this.combatMove({ x: p.x + DIRS[dir].x, y: p.y + DIRS[dir].y });
  }

  clickTile(p: Pos): void {
    if (this.mode === 'EXPLORATION') {
      this.path = this.findPath(this.pos, p);
      return;
    }
    if (this.mode === 'TACTICAL_COMBAT' && this.combat) {
      const local = { x: p.x - ARENA.x, y: p.y - ARENA.y };
      if (this.combatPick?.kind === 'tile') {
        this.castInCombat(this.combatPick.root, { tile: local });
        return;
      }
      this.combatMove(local);
    }
  }

  private findPath(from: Pos, to: Pos): Pos[] {
    if (!this.canEnter(to)) return [];
    const key = (p: Pos) => `${p.x},${p.y}`;
    const prev = new Map<string, Pos | null>([[key(from), null]]);
    const queue = [from];
    while (queue.length) {
      const cur = queue.shift()!;
      if (cur.x === to.x && cur.y === to.y) break;
      for (const d of Object.values(DIRS)) {
        const n = { x: cur.x + d.x, y: cur.y + d.y };
        if (prev.has(key(n)) || !this.canEnter(n)) continue;
        prev.set(key(n), cur);
        queue.push(n);
      }
    }
    if (!prev.has(key(to))) return [];
    const out: Pos[] = [];
    for (let p: Pos | null = to; p && key(p) !== key(from); p = prev.get(key(p)) ?? null) out.unshift(p);
    return out;
  }

  // ---------------------------------------------------------------------------
  // Root casting (ROOT_CASTING)
  // ---------------------------------------------------------------------------

  canCompose(): boolean {
    if (this.mode === 'EXPLORATION' || this.mode === 'ROOT_CASTING') return true;
    return this.mode === 'TACTICAL_COMBAT' && !this.combatPick && this.combat?.phase === 'player';
  }

  pickLetter(letter: string): void {
    const base = toBase(letter);
    if (!this.inventory.includes(base) || !this.canCompose()) return;
    if (this.mode !== 'ROOT_CASTING') {
      this.castFrom = this.mode === 'TACTICAL_COMBAT' ? 'TACTICAL_COMBAT' : 'EXPLORATION';
      this.mode = 'ROOT_CASTING';
      this.compose = [];
      this.heldDir = null;
      this.path = [];
    }
    if (this.compose.length < 3) this.compose.push(base);
    this.touch();
  }

  pickSlateIndex(i: number): void {
    const l = this.inventory[i];
    if (l) this.pickLetter(l);
  }

  removeLastLetter(): void {
    if (this.mode !== 'ROOT_CASTING') return;
    this.compose.pop();
    if (!this.compose.length) this.cancelCast();
    else this.touch();
  }

  cancelCast(): void {
    if (this.mode === 'ROOT_CASTING') {
      this.mode = this.castFrom;
      this.compose = [];
    } else if (this.combatPick) {
      this.combatPick = null;
    }
    this.touch();
  }

  /** Is the golem's root broken, so that a single letter can be implanted? */
  get canImplant(): boolean {
    return (
      this.castFrom === 'TACTICAL_COMBAT' &&
      !!this.combat &&
      this.combat.enemy.status === 'active' &&
      isStaggered(this.combat.enemy)
    );
  }

  confirmCast(): void {
    if (this.mode !== 'ROOT_CASTING') return;
    const letters = [...this.compose];

    if (this.castFrom === 'TACTICAL_COMBAT' && this.canImplant && letters.length === 1) {
      this.mode = 'TACTICAL_COMBAT';
      this.compose = [];
      this.applyCombatResult(implantLetter(this.combat!, letters[0]));
      return;
    }

    const res = resolveRoot(letters, this.inventorySet, this.castFrom === 'TACTICAL_COMBAT' ? this.combat!.player.sp : this.sp);
    if (!res.ok) {
      const key = {
        WRONG_LENGTH: 'cast.wrongLength',
        MISSING_LETTER: 'cast.missing',
        UNKNOWN_ROOT: 'cast.unknown',
        NOT_ENOUGH_SP: 'cast.noSp',
      }[res.reason];
      this.say(key, { word: res.key });
      this.fx.flash('#C84A32', 0.2);
      return;
    }

    this.mode = this.castFrom;
    this.compose = [];
    if (this.castFrom === 'EXPLORATION') this.castInExploration(res.root);
    else this.prepareCombatCast(res.root);
  }

  private registerRoot(root: RootDefinition): void {
    if (!this.discovered.has(root.id)) {
      this.discovered.add(root.id);
      this.fx.text('📖', this.center(this.pos).x, this.center(this.pos).y - 50, '#F4C44E');
    }
  }

  private castInExploration(root: RootDefinition): void {
    const word = root.letters.join('');
    const name = root.name[this.lang];
    const ok = this.applyExplorationEffect(root);
    if (!ok) {
      this.say('cast.noTarget', { word });
      return;
    }
    this.sp -= root.sp_cost;
    this.registerRoot(root);
    if (!['ILLUMINATE', 'RESTORE_TILE', 'UNLOCK', 'BLOOM'].includes(root.exploration_effect.action)) {
      this.say('cast.success', { word, name });
    }
  }

  private findNear(ch: TileChar, r: number): Pos[] {
    const out: Pos[] = [];
    for (let y = this.pos.y - r; y <= this.pos.y + r; y++)
      for (let x = this.pos.x - r; x <= this.pos.x + r; x++) if (this.tileAt({ x, y }) === ch) out.push({ x, y });
    return out;
  }

  private applyExplorationEffect(root: RootDefinition): boolean {
    const action = root.exploration_effect.action;
    const me = this.center(this.pos);
    switch (action) {
      case 'RESTORE_TILE': {
        if (!this.findNear('x', 3).length) return false;
        const all: Pos[] = [];
        for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) if (this.map[y][x] === 'x') all.push({ x, y });
        all.sort((a, b) => Math.abs(a.x - this.pos.x) - Math.abs(b.x - this.pos.x));
        all.forEach((p, i) => {
          this.map[p.y][p.x] = '=';
          this.building.push({ pos: p, at: this.time + i * 0.25 });
          const c = this.center(p);
          this.fx.burst(c.x, c.y, GOLD, 26, { speed: 70, delay: i * 0.25, up: true });
        });
        this.say('explore.bridgeFixed');
        return true;
      }
      case 'ILLUMINATE': {
        if (!inCave(this.pos) || this.caveLit) return false;
        this.caveLit = true;
        this.fx.flash('#FBE08C', 0.6);
        this.fx.burst(me.x, me.y, GOLD, 60, { speed: 200, life: 1.4 });
        this.say('explore.caveLit');
        return true;
      }
      case 'UNLOCK': {
        const gates = this.findNear('G', 2);
        if (!gates.length) return false;
        for (const g of gates) {
          this.map[g.y][g.x] = ',';
          const c = this.center(g);
          this.fx.burst(c.x, c.y, ['#F4C44E', '#2B547E', '#9C8B74'], 50, { speed: 150, gravity: 200 });
        }
        this.fx.shake = 6;
        this.say('explore.gateOpened');
        return true;
      }
      case 'BLOOM': {
        const healed = Math.min(10, this.maxHp - this.hp);
        this.hp += healed;
        for (let i = 0; i < 6; i++) {
          const p = { x: this.pos.x + Math.round((Math.random() - 0.5) * 4), y: this.pos.y + Math.round((Math.random() - 0.5) * 4) };
          const ch = this.tileAt(p);
          if (ch === '.' || ch === ',') this.flowers.push(p);
        }
        this.fx.burst(me.x, me.y, ['#8AA64B', '#F7A1B5', '#FFF4D0'], 30, { speed: 80, up: true });
        this.say('explore.bloom', { n: healed });
        return true;
      }
      default:
        return false;
    }
  }

  // ---------------------------------------------------------------------------
  // Tactical combat (TACTICAL_COMBAT)
  // ---------------------------------------------------------------------------

  startCombat(): void {
    const playerLocal = { x: this.pos.x - ARENA.x, y: this.pos.y - ARENA.y };
    this.combatSnapshot = { hp: this.hp, sp: this.sp, playerPos: { ...playerLocal } };
    this.beginCombat(playerLocal, this.hp, this.sp);
  }

  private beginCombat(playerLocal: Pos, hp: number, sp: number): void {
    this.combat = createCombat({
      w: ARENA.w,
      h: ARENA.h,
      def: STONE_GOLEM,
      enemyPos: { x: GOLEM_START.x - ARENA.x, y: GOLEM_START.y - ARENA.y },
      playerPos: playerLocal,
      hp,
      maxHp: this.maxHp,
      sp,
      maxSp: this.maxSp,
    });
    this.golemRender = { x: GOLEM_START.x, y: GOLEM_START.y };
    this.mode = 'TACTICAL_COMBAT';
    this.heldDir = null;
    this.path = [];
    this.combatPick = null;
    this.combatLog = [];
    this.fx.shake = 8;
    this.fx.flash('#F4C44E', 0.4);
    this.say('combat.start');
    this.pushLog({ key: 'combat.tip' });
  }

  get reachable(): Map<string, { pos: Pos; dist: number }> {
    return this.combat && this.mode === 'TACTICAL_COMBAT' && !this.combatPick ? reachableTiles(this.combat) : new Map();
  }

  /** Free tiles for a tile-targeting root. */
  isTargetableTile(local: Pos): boolean {
    if (!this.combat) return false;
    return isFree(this.combat, local) && !this.combat.fallen.some((f) => f.pos.x === local.x && f.pos.y === local.y);
  }

  private combatMove(local: Pos): void {
    const c = this.combat!;
    const from = { ...c.player.pos };
    const r = movePlayer(c, local);
    if (!r.ok) {
      this.applyCombatEvents(r.events);
      return;
    }
    this.stepFrom = { x: ARENA.x + from.x, y: ARENA.y + from.y };
    this.stepT = 0;
    this.pos = { x: ARENA.x + local.x, y: ARENA.y + local.y };
    this.facing = { x: Math.sign(local.x - from.x), y: Math.sign(local.y - from.y) };
    this.applyCombatEvents(r.events);
    this.touch();
  }

  private prepareCombatCast(root: RootDefinition): void {
    const c = this.combat!;
    if (c.player.actionUsed) {
      this.say('combat.actionUsed');
      return;
    }
    if (root.combat_effect.targetsTile) {
      this.combatPick = { kind: 'tile', root };
      this.touch();
      return;
    }
    if (root.combat_effect.action === 'DETACH_LETTER' && c.enemy.status === 'active' && !isStaggered(c.enemy)) {
      this.combatPick = { kind: 'slot', root };
      this.touch();
      return;
    }
    this.castInCombat(root, {});
  }

  chooseSlot(slot: number): void {
    if (this.combatPick?.kind !== 'slot') return;
    this.castInCombat(this.combatPick.root, { slot });
  }

  private castInCombat(root: RootDefinition, opts: { tile?: Pos; slot?: number }): void {
    const c = this.combat!;
    const r = castRoot(c, root, opts);
    if (r.ok) {
      this.combatPick = null;
      this.registerRoot(root);
      this.pushLog({ key: 'cast.success', params: { word: root.letters.join(''), name: root.name[this.lang] } });
    }
    this.applyCombatResult(r);
  }

  private applyCombatResult(r: { ok: boolean; events: CombatEvent[] }): void {
    this.applyCombatEvents(r.events);
    this.sp = this.combat?.player.sp ?? this.sp;
    this.afterCombatStep();
  }

  endTurn(): void {
    if (!this.combat || this.mode !== 'TACTICAL_COMBAT' || this.combat.phase !== 'player') return;
    this.combatPick = null;
    const events = endPlayerTurn(this.combat);
    this.applyCombatEvents(events);
    this.afterCombatStep();
  }

  private afterCombatStep(): void {
    const c = this.combat;
    if (!c) return;
    this.hp = c.player.hp;
    this.sp = c.player.sp;
    if (c.phase === 'won') this.winCombat();
    else if (c.phase === 'lost') {
      this.mode = 'DEFEAT';
      this.fx.flash('#C84A32', 0.8);
    }
    this.touch();
  }

  private applyCombatEvents(events: CombatEvent[]): void {
    const world = (p: Pos) => this.center({ x: ARENA.x + p.x, y: ARENA.y + p.y });
    for (const e of events) {
      switch (e.t) {
        case 'log':
          this.message = e.line;
          this.pushLog(e.line);
          break;
        case 'damage': {
          const w = world(e.at);
          const color = e.who === 'player' ? '#FF8A70' : e.who === 'enemy' ? '#FFF4D0' : '#F4C44E';
          this.fx.text(`-${e.amount}`, w.x, w.y - 30, color);
          this.fx.burst(w.x, w.y, e.who === 'obstacle' ? GOLD : ['#8A8580', '#C84A32', '#6E6964'], 14, { speed: 120 });
          this.fx.shake = Math.max(this.fx.shake, e.who === 'player' ? 10 : 5);
          if (e.who === 'player') this.fx.flash('#C84A32', 0.3);
          break;
        }
        case 'immune': {
          const w = world(e.at);
          this.fx.text(this.tr('combat.immune'), w.x, w.y - 34, '#BFD7EA');
          break;
        }
        case 'heal': {
          const w = world(e.at);
          this.fx.text(`+${e.amount}`, w.x, w.y - 30, '#9BE07A');
          this.fx.burst(w.x, w.y, ['#8AA64B', '#9BE07A', '#FFF4D0'], 24, { speed: 70, up: true });
          break;
        }
        case 'spawnObstacle': {
          const w = world(e.at);
          this.fx.burst(w.x, w.y + 10, GOLD, 30, { speed: 120, up: true });
          this.fx.shake = 4;
          break;
        }
        case 'obstacleBroken': {
          const w = world(e.at);
          this.fx.burst(w.x, w.y, GOLD, 40, { speed: 160, gravity: 300 });
          break;
        }
        case 'letterDetached': {
          const from = world(e.from);
          this.fx.burst(from.x, from.y - 60, ['#C84A32', '#F4C44E'], 30, { speed: 140 });
          break;
        }
        case 'letterCollected':
          this.collectLetter(e.letter, { x: ARENA.x + e.at.x, y: ARENA.y + e.at.y });
          break;
        case 'rewrite': {
          const w = world(e.at);
          this.fx.burst(w.x, w.y - 60, e.effect === 'NONE' ? ['#8C7A62'] : GOLD, 30, { speed: 120 });
          break;
        }
        case 'enemyDefeated': {
          const w = world(e.at);
          const colors = e.how === 'neutralized' ? ['#A8A29A', '#DFC498'] : ['#8A8580', '#A8A29A', '#DFC498', '#C86D51', '#6E6964'];
          this.fx.burst(w.x, w.y, colors, 140, { speed: 200, gravity: 120, life: 1.8, size: 5 });
          this.fx.shake = 14;
          break;
        }
        case 'blind':
          this.fx.flash('#FFF4D0', 0.5);
          break;
        case 'lightning': {
          const w = world(e.at);
          this.fx.flash('#BFD7EA', 0.4);
          this.fx.burst(w.x, w.y - 20, ['#FFFFFF', '#BFD7EA', '#F4C44E'], 50, { speed: 220 });
          this.fx.shake = 10;
          break;
        }
        case 'flood':
        case 'enemyMove':
          break;
      }
    }
  }

  private winCombat(): void {
    const c = this.combat!;
    this.golemDefeated = true;
    this.lv++;
    this.maxHp += 4;
    this.maxSp += 2;
    this.hp = this.maxHp;
    this.sp = this.maxSp;
    this.mode = 'VICTORY';
    this.pos = { x: ARENA.x + c.player.pos.x, y: ARENA.y + c.player.pos.y };
    // Letters still on the floor fly to Bezalel.
    for (const f of c.fallen) this.collectLetter(f.letter, { x: ARENA.x + f.pos.x, y: ARENA.y + f.pos.y });
    this.touch();
  }

  closeVictory(): void {
    if (this.mode !== 'VICTORY') return;
    this.combat = null;
    this.mode = 'EXPLORATION';
    this.say('explore.cleared');
  }

  retryCombat(): void {
    if (this.mode !== 'DEFEAT' || !this.combatSnapshot) return;
    const s = this.combatSnapshot;
    this.hp = this.maxHp;
    this.pos = { x: ARENA.x + s.playerPos.x, y: ARENA.y + s.playerPos.y };
    this.beginCombat(s.playerPos, this.maxHp, Math.max(s.sp, this.maxSp));
  }

  // ---------------------------------------------------------------------------
  // Lexicon (DIALOGUE_LEXICON)
  // ---------------------------------------------------------------------------

  openLexicon(): void {
    if (this.mode === 'DIALOGUE_LEXICON') return this.closeLexicon();
    if (!['EXPLORATION', 'TACTICAL_COMBAT', 'ROOT_CASTING'].includes(this.mode)) return;
    if (this.mode === 'ROOT_CASTING') this.cancelCast();
    this.lexiconReturn = this.mode;
    this.mode = 'DIALOGUE_LEXICON';
    this.heldDir = null;
    this.path = [];
    this.touch();
  }

  closeLexicon(): void {
    if (this.mode !== 'DIALOGUE_LEXICON') return;
    this.mode = this.lexiconReturn;
    this.touch();
  }

  /** Fill the slate from a discovered root in the book (GDD §4.2). */
  useRootFromLexicon(id: string): void {
    const root = ROOTS_BY_ID.get(id);
    if (!root || !this.discovered.has(id)) return;
    if (!root.letters.every((l) => this.inventory.includes(l))) return;
    this.closeLexicon();
    if (!this.canCompose()) return;
    this.compose = [];
    for (const l of root.letters) this.pickLetter(l);
  }

  canSpell(root: RootDefinition): boolean {
    return root.letters.every((l) => this.inventory.includes(l));
  }

  get allRoots(): readonly RootDefinition[] {
    return ROOTS;
  }

  get implantCost(): number {
    return IMPLANT_SP_COST;
  }

  /** 0..1 — how much colour has come back to the world (GDD §2.2, act 3). */
  get colorRestored(): number {
    return Math.min(1, this.inventory.length / (LETTER_SPOTS.length + 1));
  }
}
