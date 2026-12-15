/**
 * Procedural "Judean mosaic & terracotta" pixel art (GDD §3.1).
 * Every tile is drawn at 16x16 art pixels from small square tesserae, then scaled
 * x3 with smoothing off. No image files are needed for the prototype.
 */
import type { TileChar } from '../data/map';

export const ART = 16;
export const SCALE = 3;
export const TILE = ART * SCALE; // 48 screen px

export const PALETTE = {
  terracotta: '#C86D51',
  limestone: '#DFC498',
  lapis: '#2B547E',
  gold: '#F4C44E',
  telegraph: '#C84A32',
  grout: '#7A5038',
  ink: '#2A1A12',
};

// ---------------------------------------------------------------------------
// Deterministic randomness (the same tile always looks the same)
// ---------------------------------------------------------------------------

export function hash(x: number, y: number, salt = 0): number {
  let h = (x * 374761393 + y * 668265263 + salt * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + amount * 255)));
  const r = f((n >> 16) & 255);
  const g = f((n >> 8) & 255);
  const b = f(n & 255);
  return `rgb(${r},${g},${b})`;
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

// ---------------------------------------------------------------------------
// Mosaic tile generator
// ---------------------------------------------------------------------------

type ColorFn = (tx: number, ty: number, rand: () => number) => string;

/**
 * Fills a 16x16 art tile with 3x3 tesserae separated by 1px of grout,
 * with every other row offset like real mosaic work.
 */
function mosaic(ctx: CanvasRenderingContext2D, seed: number, grout: string, color: ColorFn): void {
  const rand = rng(seed);
  ctx.fillStyle = grout;
  ctx.fillRect(0, 0, ART, ART);
  for (let row = 0; row < 4; row++) {
    const offset = row % 2 ? 2 : 0;
    for (let col = -1; col < 5; col++) {
      const x = col * 4 + offset;
      const y = row * 4;
      const c = color(col, row, rand);
      ctx.fillStyle = shade(c, (rand() - 0.5) * 0.1);
      ctx.fillRect(x, y, 3, 3);
      // a lighter corner gives each stone a bit of relief
      ctx.fillStyle = shade(c, 0.07);
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

const pick = (list: readonly string[], rand: () => number) => list[Math.floor(rand() * list.length)];

const SAND = ['#C86D51', '#B95C42', '#D9825F', '#C97A55', '#CF7458'];
const SAND_LIGHT = ['#DFC498', '#E8D3A8', '#D4B888'];
const PATH = ['#DFC498', '#E8D3A8', '#D4B888', '#CDB07E', '#E2CBA0'];
const WATER = ['#2B547E', '#2F5C8A', '#3B6D9E', '#264B72'];
const WATER_HI = ['#4F86B8', '#6AA3CF', '#8DBEE0'];
const CLIFF_TOP = ['#C48B5A', '#B07A4F', '#BD8556', '#A87048'];
const CLIFF_FACE = ['#8E4A33', '#A85A3C', '#7E4130', '#96503A'];
const CAVE_WALL = ['#5B4636', '#4A382C', '#6B5442', '#54402F'];
const CAVE_FLOOR = ['#8C7A62', '#7D6B55', '#968470', '#857259'];
const ARENA_RINGS: readonly (readonly string[])[] = [
  ['#2B547E', '#3B6D9E'], // centre medallion
  ['#DFC498', '#E8D3A8'],
  ['#C86D51', '#B95C42'],
  ['#2B547E', '#24496F'],
  ['#E8D3A8', '#D4B888'],
  ['#C97A55', '#D9825F'],
];

export interface TileContext {
  x: number;
  y: number;
  /** tile character directly below, used to draw cliff faces */
  below: TileChar | null;
  /** centre of the arena in tile units, for the concentric pattern */
  arenaCenter: { x: number; y: number };
}

const cache = new Map<string, HTMLCanvasElement>();

function cached(key: string, draw: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let c = cache.get(key);
  if (!c) {
    const [cv, ctx] = canvas(ART, ART);
    draw(ctx);
    cache.set(key, cv);
    c = cv;
  }
  return c;
}

function sandTile(ctx: CanvasRenderingContext2D, seed: number) {
  mosaic(ctx, seed, '#8A4B35', (_x, _y, r) => (r() < 0.12 ? pick(SAND_LIGHT, r) : pick(SAND, r)));
}

function waterTile(ctx: CanvasRenderingContext2D, seed: number, frame: number) {
  mosaic(ctx, seed, '#1B3654', (x, y, r) => {
    const wave = (x + y * 2 + frame) % 6 === 0;
    return wave ? pick(WATER_HI, r) : pick(WATER, r);
  });
}

/** Base art (16x16) of a map tile. Water is animated, so `frame` matters for it. */
export function tileArt(ch: TileChar, ctxInfo: TileContext, frame: number): HTMLCanvasElement {
  const v = Math.floor(hash(ctxInfo.x, ctxInfo.y) * 6);
  const seed = v * 7919 + 13;
  switch (ch) {
    case '.':
      return cached(`sand${v}`, (c) => sandTile(c, seed));
    case ',':
      return cached(`path${v}`, (c) => mosaic(c, seed, '#A88B62', (_x, _y, r) => pick(PATH, r)));
    case '~':
      return cached(`water${v % 3}-${frame}`, (c) => waterTile(c, seed, frame));
    case 'c':
      return cached(`cavefloor${v}`, (c) => mosaic(c, seed, '#4D4033', (_x, _y, r) => pick(CAVE_FLOOR, r)));
    case 'C':
      return cached(`cavewall${v}`, (c) => {
        mosaic(c, seed, '#2E231B', (_x, _y, r) => pick(CAVE_WALL, r));
        c.fillStyle = 'rgba(0,0,0,0.25)';
        c.fillRect(0, 12, ART, 4);
      });
    case '#': {
      const face = ctxInfo.below !== null && ctxInfo.below !== '#' && ctxInfo.below !== '~';
      return cached(`cliff${face ? 'F' : 'T'}${v}`, (c) => {
        if (face) {
          // stratified canyon face
          c.fillStyle = '#5E3022';
          c.fillRect(0, 0, ART, ART);
          const r = rng(seed);
          for (let y = 0; y < ART; y += 4) {
            for (let x = 0; x < ART; x += 2) {
              c.fillStyle = shade(pick(CLIFF_FACE, r), (r() - 0.5) * 0.08);
              c.fillRect(x, y, 2, 3);
            }
          }
          c.fillStyle = '#C48B5A';
          c.fillRect(0, 0, ART, 2);
          c.fillStyle = 'rgba(0,0,0,0.18)';
          c.fillRect(0, 13, ART, 3);
        } else {
          mosaic(c, seed, '#7A5038', (_x, _y, r) => pick(CLIFF_TOP, r));
          const r = rng(seed + 1);
          if (r() < 0.5) {
            c.fillStyle = '#6E8B3D';
            const gx = 2 + Math.floor(r() * 10);
            c.fillRect(gx, 6, 1, 3);
            c.fillRect(gx + 2, 5, 1, 4);
            c.fillRect(gx + 4, 7, 1, 2);
          }
        }
      });
    }
    case 'a': {
      const { x, y, arenaCenter } = ctxInfo;
      return cached(`arena${x},${y}`, (c) =>
        mosaic(c, seed, '#7A5038', (tx, ty, r) => {
          const px = x + (tx * 4 + 1.5) / ART;
          const py = y + (ty * 4 + 1.5) / ART;
          const d = Math.hypot(px - arenaCenter.x, py - arenaCenter.y);
          const ring = ARENA_RINGS[Math.min(ARENA_RINGS.length - 1, Math.floor(d / 0.8))];
          return pick(ring, r);
        }),
      );
    }
    case '=':
      return cached(`bridge${v}`, (c) => {
        waterTile(c, seed, 0);
        c.fillStyle = '#6B4A2E';
        c.fillRect(0, 1, ART, 14);
        const r = rng(seed);
        for (let x = 0; x < ART; x += 4) {
          c.fillStyle = shade(pick(PATH, r), -0.05);
          c.fillRect(x, 2, 3, 12);
          c.fillStyle = shade(PALETTE.limestone, 0.08);
          c.fillRect(x, 2, 3, 1);
        }
        c.fillStyle = PALETTE.lapis;
        c.fillRect(0, 1, ART, 1);
        c.fillRect(0, 14, ART, 1);
      });
    case 'x':
      return cached(`broken${v}-${frame}`, (c) => {
        waterTile(c, seed, frame);
        const r = rng(seed);
        c.fillStyle = '#6B4A2E';
        for (const [bx, by] of [[0, 3], [11, 9]]) {
          c.fillRect(bx, by, 5, 4);
          c.fillStyle = pick(PATH, r);
          c.fillRect(bx, by, 4, 3);
          c.fillStyle = '#6B4A2E';
        }
      });
    case 'G':
      return cached('gate', (c) => {
        mosaic(c, 99, '#4A382C', (x, y) => (x === 0 || x === 3 || y === 0 ? '#2B547E' : '#9C8B74'));
        c.fillStyle = '#2A1A12';
        c.fillRect(7, 4, 2, 12);
        c.fillStyle = PALETTE.gold;
        c.fillRect(6, 7, 4, 4);
        c.fillStyle = '#B8862A';
        c.fillRect(7, 8, 2, 2);
      });
    case 'R':
      return cached(`ruin${v % 2}`, (c) => {
        sandTile(c, seed);
        c.fillStyle = 'rgba(0,0,0,0.25)';
        c.fillRect(4, 13, 10, 3);
        const h = v % 2 ? 12 : 8;
        c.fillStyle = '#B8A07A';
        c.fillRect(5, 15 - h, 6, h);
        c.fillStyle = '#E8D3A8';
        c.fillRect(5, 15 - h, 2, h);
        c.fillStyle = '#9C8460';
        c.fillRect(4, 15 - h - 1, 8, 2);
        c.fillRect(5, 9, 6, 1);
      });
    case '*':
      return cached(`bush${v % 3}`, (c) => {
        sandTile(c, seed);
        c.fillStyle = 'rgba(0,0,0,0.25)';
        c.fillRect(3, 12, 11, 3);
        const blobs: [number, number, string][] = [
          [4, 6, '#557030'], [8, 4, '#6E8B3D'], [10, 7, '#557030'], [6, 8, '#8AA64B'], [9, 9, '#6E8B3D'],
        ];
        for (const [x, y, col] of blobs) {
          c.fillStyle = col;
          c.fillRect(x - 2, y - 1, 5, 4);
        }
        c.fillStyle = '#A9C25E';
        c.fillRect(8, 4, 1, 1);
        c.fillRect(5, 7, 1, 1);
      });
    case 'o':
      return cached(`rock${v % 2}`, (c) => {
        sandTile(c, seed);
        c.fillStyle = 'rgba(0,0,0,0.28)';
        c.fillRect(2, 12, 13, 3);
        c.fillStyle = '#7D6A58';
        c.fillRect(3, 5, 11, 8);
        c.fillRect(5, 3, 7, 2);
        c.fillStyle = '#9A8670';
        c.fillRect(4, 5, 6, 4);
        c.fillStyle = '#5E4E40';
        c.fillRect(3, 11, 11, 2);
      });
    case 'T':
      return cached(`tablets${v}`, (c) => {
        sandTile(c, seed);
        const r = rng(seed + 5);
        for (let i = 0; i < 4; i++) {
          const x = 1 + Math.floor(r() * 12);
          const y = 2 + Math.floor(r() * 11);
          c.fillStyle = '#1D3F66';
          c.fillRect(x, y, 4, 3);
          c.fillStyle = '#4F86B8';
          c.fillRect(x, y, 3, 2);
          c.fillStyle = '#8DBEE0';
          c.fillRect(x, y, 1, 1);
        }
      });
  }
}

// ---------------------------------------------------------------------------
// Character sprites (pixel strings)
// ---------------------------------------------------------------------------

export const BEZALEL_COLORS: Record<string, string> = {
  o: '#2A1A12', h: '#3B2416', s: '#C98A5E', S: '#A86E48', e: '#1E140E', t: '#E6D3A8',
  T: '#C4AE80', b: '#2B547E', l: '#6B3F24', f: '#5A3A22', k: '#8A5A32',
};

export const BEZALEL = [
  '......oooo......',
  '.....ohhhho.....',
  '....ohhhhhho....',
  '....ohssssho....',
  '....osessesso...',
  '....ossssssso...',
  '.....oSssSo.....',
  '....ottttttoo...',
  '...otbttttbto.k.',
  '..oStttttttTSok.',
  '...otllllllto.k.',
  '...ottttttTto.k.',
  '...otTtttTTto.k.',
  '...otTto.oTto.k.',
  '....off...ffo.k.',
  '....ooo...ooo...',
];

const GOLEM_COLORS: Record<string, string> = {
  o: '#2E2A27', g: '#8A8580', G: '#6E6964', L: '#A8A29A', y: '#F4C44E', c: '#4E4A46',
};

const GOLEM = [
  '....oooooooo....',
  '...oLLgggggGo...',
  '...oLgyggygGo...',
  '...ogggcgggGo...',
  '....oGgggggo....',
  '.oooLgggggggooo.',
  'oLLgoLggcgggoggo',
  'oLggoggggggGoggo',
  'oggGogggcgggoGGo',
  'oGGoogggggggooGo',
  '.oo.oGggggGGo.o.',
  '....oggcggggo...',
  '....oGgggoGgGo..',
  '...oLggGo.oLggo.',
  '...oggGGo.oggGo.',
  '..oLgggGo.oLgggo',
  '..oooooooooooooo',
];

export function spriteCanvas(rows: readonly string[], colors: Record<string, string>): HTMLCanvasElement {
  const w = Math.max(...rows.map((r) => r.length));
  const [c, ctx] = canvas(w, rows.length);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const col = colors[row[x]];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  });
  return c;
}

let sprites: { bezalel: HTMLCanvasElement; golem: HTMLCanvasElement } | null = null;

export function getSprites() {
  sprites ??= {
    bezalel: spriteCanvas(BEZALEL, BEZALEL_COLORS),
    golem: spriteCanvas(GOLEM, GOLEM_COLORS),
  };
  return sprites;
}

/** Bezalel's head and shoulders for the status panel. */
export function drawPortrait(target: HTMLCanvasElement): void {
  const ctx = target.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const { width: w, height: h } = target;
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#E8D3A8');
  bg.addColorStop(1, '#C9A877');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const s = getSprites().bezalel;
  const scale = Math.floor(w / 11);
  ctx.drawImage(s, 2, 0, 12, 11, (w - 12 * scale) / 2, h - 11 * scale, 12 * scale, 11 * scale);
}

// ---------------------------------------------------------------------------
// Letters
// ---------------------------------------------------------------------------

export const LETTER_FONT = '"Frank Ruhl Libre", "David Libre", "Times New Roman", serif';

/** A golden mosaic letter tile, centred at (cx, cy) in screen pixels. */
export function drawLetterTile(
  ctx: CanvasRenderingContext2D,
  letter: string,
  cx: number,
  cy: number,
  size: number,
  opts: { glow?: number; dim?: boolean; caption?: string } = {},
): void {
  const half = size / 2;
  ctx.save();
  if (opts.glow) {
    ctx.shadowColor = 'rgba(244,196,78,0.9)';
    ctx.shadowBlur = opts.glow;
  }
  ctx.fillStyle = opts.dim ? '#8C7A62' : '#B8862A';
  ctx.fillRect(cx - half, cy - half, size, size);
  ctx.shadowBlur = 0;
  ctx.fillStyle = opts.dim ? '#B5A68C' : PALETTE.gold;
  ctx.fillRect(cx - half + 2, cy - half + 2, size - 4, size - 4);
  ctx.fillStyle = opts.dim ? '#C9BCA4' : '#FBE08C';
  ctx.fillRect(cx - half + 2, cy - half + 2, size - 4, 3);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = `700 ${Math.round(size * 0.68)}px ${LETTER_FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, cx, cy + size * 0.04);
  if (opts.caption) {
    ctx.font = `700 ${Math.round(size * 0.34)}px system-ui, sans-serif`;
    ctx.fillStyle = '#FFF4D0';
    ctx.strokeStyle = 'rgba(42,26,18,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeText(opts.caption, cx, cy - half - size * 0.28);
    ctx.fillText(opts.caption, cx, cy - half - size * 0.28);
  }
  ctx.restore();
}

/** An empty dashed slot (a torn letter). */
export function drawEmptySlot(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number, t: number): void {
  const half = size / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(42,26,18,0.55)';
  ctx.fillRect(cx - half, cy - half, size, size);
  ctx.strokeStyle = `rgba(200,74,50,${0.6 + 0.4 * Math.sin(t * 6)})`;
  ctx.setLineDash([4, 3]);
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - half + 1, cy - half + 1, size - 2, size - 2);
  ctx.restore();
}

/** A golden mosaic wall block raised by ג-ד-ר (or a stone step by ב-נ-ה). */
export function drawObstacle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: 'wall' | 'cover',
  hpRatio: number,
): void {
  const h = kind === 'wall' ? 30 : 14;
  const top = kind === 'wall' ? '#F4C44E' : '#E8D3A8';
  const face = kind === 'wall' ? '#C9962F' : '#B8A07A';
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(x + 4, y + TILE - 8, TILE - 4, 8);
  ctx.fillStyle = face;
  ctx.fillRect(x + 3, y + TILE - h - 4, TILE - 6, h);
  ctx.fillStyle = top;
  ctx.fillRect(x + 3, y + TILE - h - 16, TILE - 6, 14);
  // tesserae lines
  ctx.fillStyle = 'rgba(90,58,20,0.45)';
  for (let yy = y + TILE - h - 16; yy < y + TILE - 4; yy += 6) ctx.fillRect(x + 3, yy, TILE - 6, 1);
  for (let xx = x + 9; xx < x + TILE - 3; xx += 9) ctx.fillRect(xx, y + TILE - h - 16, 1, h + 12);
  if (hpRatio < 0.6) {
    ctx.strokeStyle = '#5A3A14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 14, y + TILE - h - 14);
    ctx.lineTo(x + 22, y + TILE - h);
    ctx.lineTo(x + 18, y + TILE - 8);
    ctx.stroke();
  }
  ctx.restore();
}
