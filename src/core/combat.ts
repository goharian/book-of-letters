/**
 * Tactical combat rules (GDD §5) as pure data + functions, so they can be tested
 * without a browser. Coordinates are local to the combat grid (0..w-1, 0..h-1).
 *
 * Turn order:
 *   1. Enemy Telegraph  – the enemy's intent (direction of its charge) is decided and shown.
 *   2. Player Phase     – up to `MOVES_PER_TURN` steps and one action (a root or an implant).
 *   3. Resolution       – the enemy executes its intent from wherever it now stands.
 */
import type { EnemyDefinition, RewriteEffect } from '../data/enemies';
import type { RootDefinition } from '../data/roots';
import { rootKey, toBase } from './hebrew';

export const MOVES_PER_TURN = 2;
export const IMPLANT_SP_COST = 1;
export const PUSH_COLLISION_DAMAGE = 3;

export interface Pos {
  x: number;
  y: number;
}

export const samePos = (a: Pos, b: Pos) => a.x === b.x && a.y === b.y;
const add = (a: Pos, b: Pos): Pos => ({ x: a.x + b.x, y: a.y + b.y });
const DIRS: readonly Pos[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

export interface CombatPlayer {
  pos: Pos;
  hp: number;
  maxHp: number;
  sp: number;
  maxSp: number;
  movesLeft: number;
  actionUsed: boolean;
}

export interface CombatEnemy {
  def: EnemyDefinition;
  pos: Pos;
  hp: number;
  maxHp: number;
  letters: (string | null)[];
  immunePhysical: boolean;
  chargeDamage: number;
  /** enemy turns left before a torn letter grows back; 0 = not staggered */
  staggerTurns: number;
  blinded: boolean;
  silencedTurns: number;
  /** direction of the next charge; null = no attack this turn */
  intent: Pos | null;
  status: 'active' | 'defeated' | 'neutralized';
}

export interface Obstacle {
  pos: Pos;
  hp: number;
  kind: 'wall' | 'cover';
}

export interface FallenLetter {
  pos: Pos;
  letter: string;
}

export interface CombatState {
  w: number;
  h: number;
  player: CombatPlayer;
  enemy: CombatEnemy;
  obstacles: Obstacle[];
  fallen: FallenLetter[];
  water: Pos[];
  turn: number;
  phase: 'player' | 'won' | 'lost';
}

/** A message for the log. `key` is looked up in the i18n table. */
export interface LogLine {
  key: string;
  params?: Record<string, string | number>;
}

export type CombatEvent =
  | { t: 'log'; line: LogLine }
  | { t: 'damage'; at: Pos; amount: number; who: 'player' | 'enemy' | 'obstacle' }
  | { t: 'immune'; at: Pos }
  | { t: 'heal'; at: Pos; amount: number }
  | { t: 'enemyMove'; from: Pos; to: Pos }
  | { t: 'obstacleBroken'; at: Pos }
  | { t: 'spawnObstacle'; at: Pos; kind: Obstacle['kind'] }
  | { t: 'letterDetached'; from: Pos; to: Pos; letter: string }
  | { t: 'letterCollected'; at: Pos; letter: string }
  | { t: 'rewrite'; at: Pos; word: string; effect: RewriteEffect | 'NONE' }
  | { t: 'enemyDefeated'; at: Pos; how: 'dust' | 'neutralized' | 'damage' }
  | { t: 'blind'; at: Pos }
  | { t: 'lightning'; at: Pos }
  | { t: 'flood'; at: Pos };

export interface ActionResult {
  ok: boolean;
  events: CombatEvent[];
}

const log = (key: string, params?: LogLine['params']): CombatEvent => ({ t: 'log', line: { key, params } });
const fail = (key: string, params?: LogLine['params']): ActionResult => ({ ok: false, events: [log(key, params)] });

// ---------------------------------------------------------------------------
// Setup and queries
// ---------------------------------------------------------------------------

export function createCombat(opts: {
  w: number;
  h: number;
  def: EnemyDefinition;
  enemyPos: Pos;
  playerPos: Pos;
  hp: number;
  maxHp: number;
  sp: number;
  maxSp: number;
}): CombatState {
  const { def } = opts;
  const state: CombatState = {
    w: opts.w,
    h: opts.h,
    player: {
      pos: { ...opts.playerPos },
      hp: opts.hp,
      maxHp: opts.maxHp,
      sp: opts.sp,
      maxSp: opts.maxSp,
      movesLeft: MOVES_PER_TURN,
      actionUsed: false,
    },
    enemy: {
      def,
      pos: { ...opts.enemyPos },
      hp: def.stats.max_hp,
      maxHp: def.stats.max_hp,
      letters: [...def.root_slots],
      immunePhysical: def.active_trait === 'TRAIT_IMMUNE_PHYSICAL',
      chargeDamage: def.telegraphed_pattern.damage,
      staggerTurns: 0,
      blinded: false,
      silencedTurns: 0,
      intent: null,
      status: 'active',
    },
    obstacles: [],
    fallen: [],
    water: [],
    turn: 1,
    phase: 'player',
  };
  planIntent(state);
  return state;
}

export const inBounds = (s: CombatState, p: Pos) => p.x >= 0 && p.y >= 0 && p.x < s.w && p.y < s.h;
export const obstacleAt = (s: CombatState, p: Pos) => s.obstacles.find((o) => samePos(o.pos, p));
export const fallenAt = (s: CombatState, p: Pos) => s.fallen.find((f) => samePos(f.pos, p));
const enemyBlocks = (s: CombatState, p: Pos) => s.enemy.status !== 'defeated' && samePos(s.enemy.pos, p);

/** Can a unit stand on this tile? (fallen letters do not block) */
export function isFree(s: CombatState, p: Pos, ignorePlayer = false): boolean {
  if (!inBounds(s, p)) return false;
  if (obstacleAt(s, p)) return false;
  if (enemyBlocks(s, p)) return false;
  if (!ignorePlayer && samePos(s.player.pos, p)) return false;
  return true;
}

export const isStaggered = (e: CombatEnemy) => e.letters.some((l) => l === null);

/** Tiles the player can reach this turn, with their step distance. */
export function reachableTiles(s: CombatState): Map<string, { pos: Pos; dist: number }> {
  const out = new Map<string, { pos: Pos; dist: number }>();
  const start = s.player.pos;
  const queue: { pos: Pos; dist: number }[] = [{ pos: start, dist: 0 }];
  const seen = new Set([`${start.x},${start.y}`]);
  while (queue.length) {
    const cur = queue.shift()!;
    if (cur.dist > 0) out.set(`${cur.pos.x},${cur.pos.y}`, cur);
    if (cur.dist >= s.player.movesLeft) continue;
    for (const d of DIRS) {
      const n = add(cur.pos, d);
      const k = `${n.x},${n.y}`;
      if (seen.has(k) || !isFree(s, n)) continue;
      seen.add(k);
      queue.push({ pos: n, dist: cur.dist + 1 });
    }
  }
  return out;
}

/** The tiles the enemy's next charge will sweep, as the player sees them right now. */
export function telegraphTiles(s: CombatState): Pos[] {
  const e = s.enemy;
  if (e.status !== 'active' || !e.intent || isStaggered(e)) return [];
  const tiles: Pos[] = [];
  let p = e.pos;
  for (let i = 0; i < e.def.telegraphed_pattern.range; i++) {
    p = add(p, e.intent);
    if (!inBounds(s, p)) break;
    tiles.push(p);
    if (obstacleAt(s, p)) break;
  }
  return tiles;
}

/** Direction from `from` towards `to`, along the longer axis. */
function directionTowards(from: Pos, to: Pos): Pos {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return { x: -1, y: 0 };
  if (Math.abs(dx) >= Math.abs(dy)) return { x: Math.sign(dx), y: 0 };
  return { x: 0, y: Math.sign(dy) };
}

export function planIntent(s: CombatState): void {
  const e = s.enemy;
  e.intent = e.status === 'active' && !isStaggered(e) ? directionTowards(e.pos, s.player.pos) : null;
}

// ---------------------------------------------------------------------------
// Player phase
// ---------------------------------------------------------------------------

export function movePlayer(s: CombatState, to: Pos): ActionResult {
  if (s.phase !== 'player') return fail('combat.notYourTurn');
  const target = reachableTiles(s).get(`${to.x},${to.y}`);
  if (!target) return fail('combat.cannotReach');
  s.player.pos = { ...to };
  s.player.movesLeft -= target.dist;
  const events: CombatEvent[] = [];
  const f = fallenAt(s, to);
  if (f) {
    s.fallen = s.fallen.filter((x) => x !== f);
    events.push({ t: 'letterCollected', at: to, letter: toBase(f.letter) });
  }
  return { ok: true, events };
}

function damageEnemy(s: CombatState, amount: number, physical: boolean, events: CombatEvent[]): void {
  const e = s.enemy;
  if (physical && e.immunePhysical) {
    events.push({ t: 'immune', at: e.pos });
    return;
  }
  e.hp = Math.max(0, e.hp - amount);
  events.push({ t: 'damage', at: e.pos, amount, who: 'enemy' });
  if (e.hp === 0) {
    e.status = 'defeated';
    e.intent = null;
    events.push({ t: 'enemyDefeated', at: e.pos, how: 'damage' });
    events.push(log('combat.enemyDefeated'));
    s.phase = 'won';
  }
}

function damageObstacle(s: CombatState, o: Obstacle, amount: number, events: CombatEvent[]): void {
  o.hp -= amount;
  events.push({ t: 'damage', at: o.pos, amount, who: 'obstacle' });
  if (o.hp <= 0) {
    s.obstacles = s.obstacles.filter((x) => x !== o);
    events.push({ t: 'obstacleBroken', at: o.pos });
    events.push(log('combat.wallBroken'));
  }
}

function startAction(s: CombatState, cost: number): ActionResult | null {
  if (s.phase !== 'player') return fail('combat.notYourTurn');
  if (s.player.actionUsed) return fail('combat.actionUsed');
  if (s.player.sp < cost) return fail('cast.noSp');
  return null;
}

function finishAction(s: CombatState, cost: number): void {
  s.player.sp -= cost;
  s.player.actionUsed = true;
}

export interface CastOptions {
  tile?: Pos;
  slot?: number;
}

/**
 * Casts a resolved root in combat. Validation of the letters themselves is done by
 * `resolveRoot`; this function checks targets, pays SP and applies the effect.
 */
export function castRoot(s: CombatState, root: RootDefinition, opts: CastOptions = {}): ActionResult {
  const blocked = startAction(s, root.sp_cost);
  if (blocked) return blocked;
  const e = s.enemy;
  const events: CombatEvent[] = [];
  const action = root.combat_effect.action;
  const enemyAlive = e.status === 'active';

  switch (action) {
    case 'SPAWN_OBSTACLE': {
      const t = opts.tile;
      if (!t || !isFree(s, t) || fallenAt(s, t)) return fail('combat.badTile');
      const kind: Obstacle['kind'] = root.id === 'root_wall' ? 'wall' : 'cover';
      s.obstacles.push({ pos: { ...t }, hp: root.combat_effect.power ?? 15, kind });
      events.push({ t: 'spawnObstacle', at: t, kind });
      events.push(log(kind === 'wall' ? 'combat.wallRaised' : 'combat.coverRaised'));
      break;
    }
    case 'BLIND': {
      if (!enemyAlive) return fail('combat.noEnemy');
      e.blinded = true;
      events.push({ t: 'blind', at: e.pos }, log('combat.blinded'));
      break;
    }
    case 'SILENCE': {
      if (!enemyAlive) return fail('combat.noEnemy');
      e.silencedTurns = 2;
      events.push({ t: 'blind', at: e.pos }, log('combat.silenced'));
      break;
    }
    case 'ARMOR_BREAK': {
      if (!enemyAlive) return fail('combat.noEnemy');
      if (!e.immunePhysical) return fail('combat.alreadyOpen');
      e.immunePhysical = false;
      events.push(log('combat.armorBroken'));
      break;
    }
    case 'PUSH': {
      if (!enemyAlive) return fail('combat.noEnemy');
      const dir = directionTowards(s.player.pos, e.pos);
      const from = { ...e.pos };
      let moved = 0;
      let collided = false;
      for (let i = 0; i < (root.combat_effect.power ?? 2); i++) {
        const n = add(e.pos, dir);
        if (!inBounds(s, n) || samePos(n, s.player.pos)) {
          collided = true;
          break;
        }
        const o = obstacleAt(s, n);
        if (o) {
          collided = true;
          damageObstacle(s, o, PUSH_COLLISION_DAMAGE, events);
          break;
        }
        e.pos = n;
        moved++;
      }
      if (moved > 0) events.push({ t: 'enemyMove', from, to: { ...e.pos } });
      events.push(log('combat.pushed', { n: moved }));
      if (collided) damageEnemy(s, PUSH_COLLISION_DAMAGE, true, events);
      break;
    }
    case 'DETACH_LETTER': {
      if (!enemyAlive) return fail('combat.noEnemy');
      if (isStaggered(e)) return fail('combat.alreadyBroken');
      const slot = opts.slot ?? 2;
      if (slot < 0 || slot >= e.letters.length) return fail('combat.badSlot');
      const letter = e.letters[slot] as string;
      e.letters[slot] = null;
      e.staggerTurns = e.def.stagger_turns;
      e.intent = null;
      const to = dropTile(s, e.pos);
      if (to) s.fallen.push({ pos: to, letter });
      events.push({ t: 'letterDetached', from: e.pos, to: to ?? e.pos, letter });
      events.push(log('combat.detached', { letter }));
      break;
    }
    case 'LIGHTNING': {
      if (!enemyAlive) return fail('combat.noEnemy');
      events.push({ t: 'lightning', at: e.pos });
      const onWater = s.water.some((w) => samePos(w, e.pos));
      damageEnemy(s, (root.combat_effect.power ?? 8) * (onWater ? 2 : 1), false, events);
      break;
    }
    case 'IGNITE': {
      if (!enemyAlive) return fail('combat.noEnemy');
      damageEnemy(s, root.combat_effect.power ?? 4, false, events);
      break;
    }
    case 'PIERCE': {
      if (!enemyAlive) return fail('combat.noEnemy');
      damageEnemy(s, root.combat_effect.power ?? 6, false, events);
      break;
    }
    case 'FLOOD': {
      const t = opts.tile;
      if (!t || !inBounds(s, t)) return fail('combat.badTile');
      for (const p of [t, add(t, { x: 1, y: 0 }), add(t, { x: 0, y: 1 }), add(t, { x: 1, y: 1 })]) {
        if (inBounds(s, p) && !s.water.some((w) => samePos(w, p))) s.water.push(p);
      }
      events.push({ t: 'flood', at: t }, log('combat.flooded'));
      break;
    }
    case 'HEAL': {
      const amount = Math.min(root.combat_effect.power ?? 10, s.player.maxHp - s.player.hp);
      s.player.hp += amount;
      events.push({ t: 'heal', at: s.player.pos, amount }, log('combat.healed', { n: amount }));
      break;
    }
  }

  finishAction(s, root.sp_cost);
  return { ok: true, events };
}

/** Where a torn letter lands: a free neighbouring tile, preferring the side of the player. */
function dropTile(s: CombatState, around: Pos): Pos | null {
  const options = DIRS.map((d) => add(around, d)).filter((p) => isFree(s, p) && !fallenAt(s, p));
  if (!options.length) return null;
  const dist = (p: Pos) => Math.abs(p.x - s.player.pos.x) + Math.abs(p.y - s.player.pos.y);
  options.sort((a, b) => dist(a) - dist(b));
  return options[0];
}

/**
 * Name-Rewriting Finisher (GDD §5.2): puts one letter from the slate into the empty
 * slot of a broken enemy root. The new word decides what the enemy becomes.
 */
export function implantLetter(s: CombatState, letter: string): ActionResult {
  const blocked = startAction(s, IMPLANT_SP_COST);
  if (blocked) return blocked;
  const e = s.enemy;
  if (e.status !== 'active') return fail('combat.noEnemy');
  const slot = e.letters.indexOf(null);
  if (slot < 0) return fail('combat.noGap');

  const word = e.letters.map((l, i) => (i === slot ? toBase(letter) : (l as string)));
  const key = rootKey(word);
  const outcome = e.def.rewrite_outcomes[key];
  const events: CombatEvent[] = [];
  finishAction(s, IMPLANT_SP_COST);

  if (!outcome) {
    events.push({ t: 'rewrite', at: e.pos, word: key, effect: 'NONE' });
    events.push(log('combat.rewriteFailed', { word: key }));
    return { ok: true, events };
  }

  e.letters = word;
  e.staggerTurns = 0;
  events.push({ t: 'rewrite', at: e.pos, word: key, effect: outcome.effect });
  events.push(log('raw', { he: outcome.log.he, en: outcome.log.en }));

  switch (outcome.effect) {
    case 'INSTANT_DEATH':
      e.status = 'defeated';
      e.hp = 0;
      e.intent = null;
      s.phase = 'won';
      events.push({ t: 'enemyDefeated', at: e.pos, how: 'dust' });
      break;
    case 'NEUTRALIZE':
      e.status = 'neutralized';
      e.intent = null;
      s.phase = 'won';
      events.push({ t: 'enemyDefeated', at: e.pos, how: 'neutralized' });
      break;
    case 'WEAKEN':
      e.immunePhysical = false;
      e.hp = Math.min(e.hp, 6);
      e.chargeDamage = Math.ceil(e.def.telegraphed_pattern.damage / 2);
      break;
    case 'RESET_DEFAULT':
      break;
  }
  return { ok: true, events };
}

// ---------------------------------------------------------------------------
// Resolution phase
// ---------------------------------------------------------------------------

export function endPlayerTurn(s: CombatState): CombatEvent[] {
  if (s.phase !== 'player') return [];
  const events: CombatEvent[] = [];
  const e = s.enemy;

  if (e.status === 'active') {
    if (isStaggered(e)) {
      e.staggerTurns--;
      if (e.staggerTurns <= 0) {
        e.letters = [...e.def.root_slots];
        e.staggerTurns = 0;
        events.push(log('combat.regrown'));
      } else {
        events.push(log('combat.staggered'));
      }
    } else if (e.blinded) {
      e.blinded = false;
      events.push(log('combat.blindMiss'));
    } else if (e.silencedTurns > 0) {
      e.silencedTurns--;
      events.push(log('combat.silentTurn'));
    } else if (e.intent) {
      resolveCharge(s, events);
    }
  }

  if (s.player.hp <= 0) {
    s.phase = 'lost';
    events.push(log('combat.lost'));
    return events;
  }

  s.turn++;
  s.player.movesLeft = MOVES_PER_TURN;
  s.player.actionUsed = false;
  planIntent(s);
  return events;
}

function resolveCharge(s: CombatState, events: CombatEvent[]): void {
  const e = s.enemy;
  const dir = e.intent!;
  const from = { ...e.pos };
  let hit = false;
  for (let i = 0; i < e.def.telegraphed_pattern.range; i++) {
    const n = add(e.pos, dir);
    if (!inBounds(s, n)) break;
    const o = obstacleAt(s, n);
    if (o) {
      events.push(log('combat.chargeBlocked'));
      damageObstacle(s, o, e.chargeDamage, events);
      hit = true;
      break;
    }
    if (samePos(n, s.player.pos)) {
      s.player.hp = Math.max(0, s.player.hp - e.chargeDamage);
      events.push({ t: 'damage', at: n, amount: e.chargeDamage, who: 'player' });
      events.push(log('combat.chargeHit', { n: e.chargeDamage }));
      hit = true;
      break;
    }
    e.pos = n;
  }
  if (!samePos(from, e.pos)) events.push({ t: 'enemyMove', from, to: { ...e.pos } });
  if (!hit) events.push(log('combat.chargeMiss'));
  // A golem that charges over a fallen letter crushes it back into the sand.
  const crushed = fallenAt(s, e.pos);
  if (crushed) s.fallen = s.fallen.filter((f) => f !== crushed);
}
