/** Draws the world, the tactical grid and the effects onto the game canvas. */
import { isStaggered, telegraphTiles, type Pos } from '../core/combat';
import { displayWord, toDisplay, translit } from '../core/hebrew';
import { ARENA, CAVE, GOLEM_START, MAP_H, MAP_W } from '../data/map';
import type { Game } from '../game/game';
import { drawPrologue } from './prologue';
import {
  TILE, drawEmptySlot, drawLetterTile, drawObstacle, getSprites, hash, tileArt, type TileContext,
} from './art';

export const VIEW_W = 960;
export const VIEW_H = 432;

const ARENA_CENTER = { x: ARENA.x + ARENA.w / 2, y: ARENA.y + ARENA.h / 2 };

export class Renderer {
  /** the world layer: drawn off-screen, then desaturated as one image */
  private ctx: CanvasRenderingContext2D;
  /** the visible canvas: world layer + letters and effects in full colour */
  private out: CanvasRenderingContext2D;
  private layer: HTMLCanvasElement;
  private goldLayer: HTMLCanvasElement;
  private goldCtx: CanvasRenderingContext2D;
  cam = { x: 0, y: 0 };

  constructor(canvas: HTMLCanvasElement, private game: Game) {
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    this.out = canvas.getContext('2d')!;
    this.out.imageSmoothingEnabled = false;
    this.layer = document.createElement('canvas');
    this.layer.width = VIEW_W;
    this.layer.height = VIEW_H;
    this.ctx = this.layer.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
    this.goldLayer = document.createElement('canvas');
    this.goldLayer.width = VIEW_W;
    this.goldLayer.height = VIEW_H;
    this.goldCtx = this.goldLayer.getContext('2d')!;
    const g = game;
    this.cam.x = this.targetCam(g).x;
    this.cam.y = this.targetCam(g).y;
  }

  private targetCam(g: Game) {
    const focus = g.inCombat
      ? { x: ARENA_CENTER.x * TILE, y: ARENA_CENTER.y * TILE }
      : { x: g.renderPos.x * TILE + TILE / 2, y: g.renderPos.y * TILE + TILE / 2 };
    return {
      x: Math.max(0, Math.min(MAP_W * TILE - VIEW_W, focus.x - VIEW_W / 2)),
      y: Math.max(0, Math.min(MAP_H * TILE - VIEW_H, focus.y - VIEW_H / 2)),
    };
  }

  /** Screen (canvas pixel) -> map tile */
  screenToTile(sx: number, sy: number): Pos {
    return { x: Math.floor((sx + this.cam.x) / TILE), y: Math.floor((sy + this.cam.y) / TILE) };
  }

  render(dt: number): void {
    const g = this.game;
    const ctx = this.ctx;
    const target = this.targetCam(g);
    const k = Math.min(1, dt * 6);
    this.cam.x += (target.x - this.cam.x) * k;
    this.cam.y += (target.y - this.cam.y) * k;

    if (g.mode === 'PROLOGUE') {
      this.renderPrologue();
      return;
    }

    const shake = g.fx.shake;
    const ox = Math.round(-this.cam.x + (shake ? (Math.random() - 0.5) * shake : 0));
    const oy = Math.round(-this.cam.y + (shake ? (Math.random() - 0.5) * shake : 0));

    // 1. World layer (off-screen)
    ctx.save();
    ctx.fillStyle = '#1B1410';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.translate(ox, oy);
    this.drawTiles();
    this.drawFlowers();
    this.drawBuilding();
    if (g.combat) this.drawGrid();
    this.drawActors();
    this.drawCaveDarkness();
    ctx.restore();

    // 2. The world regains its colour as letters return (prologue, act 3).
    //    The letters themselves always stay gold, so they are drawn after the filter.
    const out = this.out;
    const sat = 0.25 + 0.75 * g.colorRestored;
    out.filter = sat < 0.99 ? `saturate(${sat.toFixed(2)})` : 'none';
    out.drawImage(this.layer, 0, 0);
    out.filter = 'none';

    // 3. Letters and effects in full colour
    out.save();
    out.translate(ox, oy);
    this.drawGroundLetters(out);
    if (g.combat) this.drawFallenLetters(out);
    this.drawGolemRoot(out);
    g.fx.drawWorld(out);
    out.restore();

    g.fx.drawScreen(out, VIEW_W, VIEW_H);
  }

  /** The opening scene: a world layer that loses its colour, and golden letters on top. */
  private renderPrologue(): void {
    const g = this.game;
    const out = this.out;
    const gold = this.goldCtx;
    gold.clearRect(0, 0, VIEW_W, VIEW_H);
    // The title screen shows act 1 behind the title card.
    const act = Math.max(0, g.prologuePage);
    const t = g.prologuePage < 0 ? g.time : g.sceneTime;
    const f = drawPrologue(this.ctx, gold, act, t);
    const sx = f.shake ? (Math.random() - 0.5) * f.shake : 0;
    const sy = f.shake ? (Math.random() - 0.5) * f.shake : 0;
    out.fillStyle = '#000';
    out.fillRect(0, 0, VIEW_W, VIEW_H);
    out.filter = f.saturation < 0.99 ? `saturate(${f.saturation.toFixed(2)})` : 'none';
    out.drawImage(this.layer, sx, sy);
    out.filter = 'none';
    out.drawImage(this.goldLayer, sx, sy);
    if (f.flash) {
      out.globalAlpha = f.flash.alpha;
      out.fillStyle = f.flash.color;
      out.fillRect(0, 0, VIEW_W, VIEW_H);
      out.globalAlpha = 1;
    }
  }

  // ---------------------------------------------------------------------------

  private visibleRange() {
    return {
      x0: Math.max(0, Math.floor(this.cam.x / TILE) - 1),
      y0: Math.max(0, Math.floor(this.cam.y / TILE) - 1),
      x1: Math.min(MAP_W - 1, Math.ceil((this.cam.x + VIEW_W) / TILE) + 1),
      y1: Math.min(MAP_H - 1, Math.ceil((this.cam.y + VIEW_H) / TILE) + 1),
    };
  }

  private drawTiles(): void {
    const g = this.game;
    const ctx = this.ctx;
    const frame = Math.floor(g.time * 3) % 6;
    const { x0, y0, x1, y1 } = this.visibleRange();
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const ch = g.map[y][x];
        const info: TileContext = { x, y, below: y + 1 < MAP_H ? g.map[y + 1][x] : null, arenaCenter: ARENA_CENTER };
        ctx.drawImage(tileArt(ch, info, frame), x * TILE, y * TILE, TILE, TILE);
      }
    }
  }

  private drawFlowers(): void {
    const ctx = this.ctx;
    for (const f of this.game.flowers) {
      const h = hash(f.x, f.y, 3);
      const x = f.x * TILE + 10 + h * 24;
      const y = f.y * TILE + 12 + hash(f.x, f.y, 4) * 20;
      ctx.fillStyle = '#557030';
      ctx.fillRect(x + 2, y + 4, 2, 8);
      ctx.fillStyle = h > 0.5 ? '#F7A1B5' : '#FFF4D0';
      ctx.fillRect(x, y, 6, 6);
      ctx.fillStyle = '#F4C44E';
      ctx.fillRect(x + 2, y + 2, 2, 2);
    }
  }

  /** Golden glow over bridge tiles that are being restored by ב-נ-ה. */
  private drawBuilding(): void {
    const g = this.game;
    const ctx = this.ctx;
    for (const b of g.building) {
      const age = g.time - b.at;
      const x = b.pos.x * TILE;
      const y = b.pos.y * TILE;
      if (age < 0) {
        // not built yet: show the gap
        ctx.fillStyle = 'rgba(27,54,84,0.85)';
        ctx.fillRect(x, y, TILE, TILE);
        continue;
      }
      ctx.fillStyle = `rgba(244,196,78,${Math.max(0, 0.7 - age * 0.6)})`;
      ctx.fillRect(x, y, TILE, TILE);
    }
  }

  private drawGrid(): void {
    const g = this.game;
    const c = g.combat!;
    const ctx = this.ctx;
    const pulse = 0.5 + 0.5 * Math.sin(g.time * 5);
    const tileXY = (p: Pos) => ({ x: (ARENA.x + p.x) * TILE, y: (ARENA.y + p.y) * TILE });

    // golden grid
    ctx.save();
    ctx.strokeStyle = 'rgba(244,196,78,0.85)';
    ctx.shadowColor = 'rgba(244,196,78,0.7)';
    ctx.shadowBlur = 6;
    ctx.lineWidth = 2;
    for (let y = 0; y < c.h; y++) {
      for (let x = 0; x < c.w; x++) {
        const p = tileXY({ x, y });
        ctx.strokeRect(p.x + 2, p.y + 2, TILE - 4, TILE - 4);
      }
    }
    ctx.restore();

    // water tiles
    for (const w of c.water) {
      const p = tileXY(w);
      ctx.fillStyle = 'rgba(59,109,158,0.55)';
      ctx.fillRect(p.x + 3, p.y + 3, TILE - 6, TILE - 6);
    }

    // reachable tiles for movement
    if (g.mode === 'TACTICAL_COMBAT' && !g.combatPick) {
      for (const r of g.reachable.values()) {
        const p = tileXY(r.pos);
        ctx.fillStyle = 'rgba(251,224,140,0.22)';
        ctx.fillRect(p.x + 4, p.y + 4, TILE - 8, TILE - 8);
      }
    }

    // telegraphed charge (GDD §5.1)
    const tele = telegraphTiles(c);
    const blind = c.enemy.blinded || c.enemy.silencedTurns > 0;
    for (const t of tele) {
      const p = tileXY(t);
      ctx.fillStyle = blind ? `rgba(160,150,140,${0.25 + 0.15 * pulse})` : `rgba(200,74,50,${0.35 + 0.25 * pulse})`;
      ctx.fillRect(p.x + 3, p.y + 3, TILE - 6, TILE - 6);
      ctx.strokeStyle = blind ? 'rgba(200,200,200,0.8)' : 'rgba(255,120,90,0.95)';
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x + 3, p.y + 3, TILE - 6, TILE - 6);
    }
    // arrow showing the charge direction
    if (tele.length && c.enemy.intent) {
      const last = tileXY(tele[tele.length - 1]);
      const cx = last.x + TILE / 2;
      const cy = last.y + TILE / 2;
      const d = c.enemy.intent;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.atan2(d.y, d.x));
      ctx.fillStyle = blind ? 'rgba(220,220,220,0.8)' : 'rgba(255,200,180,0.9)';
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(-6, -9);
      ctx.lineTo(-6, 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // targeting a tile (ג-ד-ר / ב-נ-ה)
    if (g.combatPick?.kind === 'tile') {
      for (let y = 0; y < c.h; y++) {
        for (let x = 0; x < c.w; x++) {
          if (!g.isTargetableTile({ x, y })) continue;
          const p = tileXY({ x, y });
          ctx.fillStyle = `rgba(244,196,78,${0.12 + 0.12 * pulse})`;
          ctx.fillRect(p.x + 4, p.y + 4, TILE - 8, TILE - 8);
        }
      }
    }

    // hover
    if (g.hoverTile) {
      const local = { x: g.hoverTile.x - ARENA.x, y: g.hoverTile.y - ARENA.y };
      if (local.x >= 0 && local.y >= 0 && local.x < c.w && local.y < c.h) {
        const p = tileXY(local);
        ctx.strokeStyle = '#FFF4D0';
        ctx.lineWidth = 3;
        ctx.strokeRect(p.x + 3, p.y + 3, TILE - 6, TILE - 6);
      }
    }

  }

  private drawFallenLetters(ctx: CanvasRenderingContext2D): void {
    const g = this.game;
    for (const f of g.combat!.fallen) {
      const x = (ARENA.x + f.pos.x) * TILE + TILE / 2;
      const y = (ARENA.y + f.pos.y) * TILE + TILE / 2;
      const bob = Math.sin(g.time * 3 + f.pos.x) * 2;
      drawLetterTile(ctx, displayWord([f.letter]), x, y + bob, 30, {
        glow: 10,
        caption: g.lang === 'en' ? translit([f.letter]) : undefined,
      });
    }
  }

  private drawGroundLetters(ctx: CanvasRenderingContext2D): void {
    const g = this.game;
    for (const l of g.letters) {
      if (l.taken) continue;
      if (l.inCave && !g.caveLit) continue;
      const x = l.pos.x * TILE + TILE / 2;
      const y = l.pos.y * TILE + TILE / 2;
      const bob = Math.sin(g.time * 2.5 + l.pos.x * 0.7) * 4;
      // pottery shard under the letter
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(x - 14, y + 12, 28, 6);
      ctx.fillStyle = '#A85A3C';
      ctx.fillRect(x - 12, y + 8, 24, 7);
      ctx.fillStyle = '#C97A55';
      ctx.fillRect(x - 12, y + 8, 24, 2);
      drawLetterTile(ctx, l.letter, x, y - 10 + bob, 30, {
        glow: 12 + Math.sin(g.time * 4) * 4,
        caption: g.lang === 'en' ? translit([l.letter]) : undefined,
      });
    }
  }

  private drawActors(): void {
    const g = this.game;
    const actors: { y: number; draw: () => void }[] = [];
    if (this.golemVisible()) {
      const gp = g.combat ? g.golemRender : GOLEM_START;
      actors.push({ y: gp.y, draw: () => this.drawGolem(gp.x, gp.y) });
    }
    actors.push({ y: g.renderPos.y, draw: () => this.drawBezalel() });
    if (g.combat) {
      for (const o of g.combat.obstacles) {
        const y = ARENA.y + o.pos.y;
        actors.push({
          y,
          draw: () => drawObstacle(this.ctx, (ARENA.x + o.pos.x) * TILE, y * TILE, o.kind, o.hp / 15),
        });
      }
    }
    actors.sort((a, b) => a.y - b.y).forEach((a) => a.draw());
  }

  private drawBezalel(): void {
    const g = this.game;
    const ctx = this.ctx;
    const s = getSprites().bezalel;
    const x = g.renderPos.x * TILE;
    const y = g.renderPos.y * TILE;
    const moving = g.stepFrom !== null;
    const bob = moving ? Math.abs(Math.sin(g.walkTime * 18)) * -3 : Math.sin(g.time * 2) * 0.8;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(x + TILE / 2, y + TILE - 4, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    const flip = g.facing.x > 0;
    ctx.translate(x + TILE / 2, y + bob);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(s, -TILE / 2, -6, TILE, TILE);
    ctx.restore();
  }

  private drawGolem(tx: number, ty: number): void {
    const g = this.game;
    const ctx = this.ctx;
    const s = getSprites().golem;
    const x = tx * TILE;
    const y = ty * TILE;
    const c = g.combat;
    const neutral = c?.enemy.status === 'neutralized';
    const breathe = neutral ? 0 : Math.sin(g.time * 1.6) * 1.5;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x + TILE / 2, y + TILE - 3, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    if (neutral) ctx.filter = 'grayscale(1) brightness(1.1)';
    const sh = s.height * 3;
    ctx.drawImage(s, x, y + TILE - sh + breathe, s.width * 3, sh);
    ctx.restore();
    if (neutral) return;
    if (c) {
      // HP bar
      const w = 60;
      const bx = x + TILE / 2 - w / 2;
      const by = y + TILE + 4;
      ctx.fillStyle = 'rgba(42,26,18,0.85)';
      ctx.fillRect(bx - 1, by - 1, w + 2, 7);
      ctx.fillStyle = c.enemy.immunePhysical ? '#8FA9C2' : '#C84A32';
      ctx.fillRect(bx, by, (w * c.enemy.hp) / c.enemy.maxHp, 5);
    }
  }

  private golemVisible(): boolean {
    const g = this.game;
    return !g.golemDefeated || (!!g.combat && g.combat.enemy.status === 'neutralized');
  }

  /** The root floating above the golem: its essence (GDD §5.2). */
  private drawGolemRoot(ctx: CanvasRenderingContext2D): void {
    const g = this.game;
    const c = g.combat;
    if (!this.golemVisible() || c?.enemy.status === 'neutralized') return;
    const gp = c ? g.golemRender : GOLEM_START;
    const x = gp.x * TILE;
    const y = gp.y * TILE;
    const sh = getSprites().golem.height * 3;
    const letters: (string | null)[] = c ? c.enemy.letters : ['א', 'ב', 'נ'];
    const shown = toDisplay(letters);
    const top = y + TILE - sh - 26 + Math.sin(g.time * 2) * 2;
    const size = 26;
    const broken = !!c && isStaggered(c.enemy);
    // Hebrew reads right to left: the first letter sits on the right.
    shown.forEach((l, i) => {
      const cx = x + TILE / 2 + (1 - i) * (size + 4);
      if (l === null) drawEmptySlot(ctx, cx, top, size, g.time);
      else
        drawLetterTile(ctx, l, cx, top, size, {
          glow: broken ? 0 : 8,
          dim: broken,
          caption: g.lang === 'en' ? translit([letters[i]]) : undefined,
        });
    });
  }

  private drawCaveDarkness(): void {
    const g = this.game;
    if (g.caveLit) return;
    const ctx = this.ctx;
    const x = CAVE.x * TILE;
    const y = (CAVE.y - 1) * TILE;
    const w = CAVE.w * TILE;
    const h = (CAVE.h + 1) * TILE;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - TILE, y, w + 2 * TILE, h);
    ctx.clip();
    const px = g.renderPos.x * TILE + TILE / 2;
    const py = g.renderPos.y * TILE + TILE / 2;
    const inside = px > x - TILE && px < x + w + TILE && py < y + h;
    if (inside) {
      const grad = ctx.createRadialGradient(px, py, 20, px, py, 110);
      grad.addColorStop(0, 'rgba(8,6,5,0)');
      grad.addColorStop(1, 'rgba(8,6,5,0.96)');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = 'rgba(8,6,5,0.9)';
    }
    ctx.fillRect(x - TILE, y, w + 2 * TILE, h);
    ctx.restore();
  }


}
