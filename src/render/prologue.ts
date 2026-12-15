/**
 * The opening cutscene (GDD §2.2): the madness of the calf, Hur's stand,
 * the shattering of the tablets and the silence after.
 *
 * Every frame is a pure function of (act, t): nothing accumulates, so an act
 * looks the same however long the player reads its caption.
 */
import {
  BEZALEL, BEZALEL_COLORS, TILE, drawLetterTile, hash, spriteCanvas, tileArt, type TileContext,
} from './art';

export const W = 960;
export const H = 432;

/** Times (seconds into an act) of the events the music follows. */
export const CUES = {
  hurFalls: 4.1,
  thunder: 4.4,
  tabletsThrown: 3.5,
  impact: 4.0,
  alefGlows: 1.2,
} as const;

const CALF = { x: 480, y: 286 };
const RING = { x: 480, y: 292, rx: 178, ry: 70 };
const FIRES = [
  { x: 292, y: 318 },
  { x: 668, y: 318 },
  { x: 480, y: 398 },
];
const HUR_START = { x: 806, y: 322 };
const HUR_STAND = { x: 640, y: 306 };
const BEZ_START = { x: 842, y: 326 };
const BEZ_RUN_TO = { x: 700, y: 312 };
const IMPACT = { x: 480, y: 214 };
const CROWD = 14;
const LETTERS = 'אבגדהוזחטיכלמנסעפצקרשת';

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const ease = (v: number) => {
  const k = clamp01(v);
  return k * k * (3 - 2 * k);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// ---------------------------------------------------------------------------
// Sprites
// ---------------------------------------------------------------------------

interface PersonLook {
  hair: string;
  skin: string;
  tunic: string;
  shade: string;
  stripe: string;
  beard?: string;
  staff?: boolean;
}

function person(look: PersonLook): HTMLCanvasElement {
  const colors: Record<string, string> = {
    ...BEZALEL_COLORS,
    h: look.hair,
    s: look.skin,
    t: look.tunic,
    T: look.shade,
    b: look.stripe,
  };
  if (!look.staff) delete colors.k;
  const c = spriteCanvas(BEZALEL, colors);
  if (look.beard) {
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = look.beard;
    ctx.fillRect(5, 5, 7, 1);
    ctx.fillRect(5, 6, 7, 1);
    ctx.fillRect(6, 7, 5, 1);
    ctx.fillRect(7, 8, 3, 1);
    ctx.fillStyle = '#1E140E';
    ctx.fillRect(7, 5, 3, 1); // mouth line
  }
  return c;
}

const CALF_ROWS = [
  '..o.o...............',
  '.oyoyo..............',
  '.oyyyyo.............',
  'oyhyyyyoooooooooo...',
  'oyyyyyyyyyyhhyyyyo..',
  '.oyyyhhhyyyyyyyyyyo.',
  '..oyyyyyyyyyyyyyyYo.',
  '...oyyyyyyyyyyyyYYoo',
  '...oYyyyyyyyyyyYYo.o',
  '...oYo.oYo..oYo.oYo.',
  '...oYo.oYo..oYo.oYo.',
  '...ooo.ooo..ooo.ooo.',
  'PpppppppppppppppppPP',
  'PPPPPPPPPPPPPPPPPPPP',
];
const CALF_COLORS = { o: '#6B4A14', y: '#F4C44E', Y: '#C9962F', h: '#FFF1B0', p: '#9C8460', P: '#7A6548' };

interface Cast {
  bezalel: HTMLCanvasElement;
  hur: HTMLCanvasElement;
  moses: HTMLCanvasElement;
  crowd: HTMLCanvasElement[];
  calf: HTMLCanvasElement;
  background: HTMLCanvasElement;
}

let cast: Cast | null = null;

function getCast(): Cast {
  if (cast) return cast;
  const robes: [string, string, string][] = [
    ['#C86D51', '#A85A3C', '#F4C44E'],
    ['#E6D3A8', '#C4AE80', '#8E4A33'],
    ['#6E8B3D', '#557030', '#E6D3A8'],
    ['#9C8460', '#7A6548', '#2B547E'],
    ['#8E4A33', '#73392A', '#DFC498'],
    ['#DFC498', '#B8A07A', '#C84A32'],
    ['#5B6E8C', '#44546E', '#F4C44E'],
  ];
  const hairs = ['#3B2416', '#1E140E', '#5A3A22', '#2A1A12'];
  const skins = ['#C98A5E', '#B87A50', '#D69A6C', '#A86E48'];
  const crowd = Array.from({ length: CROWD }, (_, i) => {
    const r = robes[i % robes.length];
    return person({
      hair: hairs[i % hairs.length],
      skin: skins[(i * 3) % skins.length],
      tunic: r[0],
      shade: r[1],
      stripe: r[2],
      beard: i % 3 === 0 ? hairs[(i + 1) % hairs.length] : undefined,
    });
  });
  cast = {
    bezalel: spriteCanvas(BEZALEL, BEZALEL_COLORS),
    hur: person({ hair: '#A8A29A', skin: '#B87A50', tunic: '#2B547E', shade: '#1D3A5A', stripe: '#F4C44E', beard: '#D9D4CC' }),
    moses: person({ hair: '#EDE6DA', skin: '#C98A5E', tunic: '#E8D3A8', shade: '#C4AE80', stripe: '#C86D51', beard: '#F4F0E8', staff: true }),
    crowd,
    calf: spriteCanvas(CALF_ROWS, CALF_COLORS),
    background: buildBackground(),
  };
  return cast;
}

/** Mount Sinai over a mosaic plaza with a round medallion under the calf. */
function buildBackground(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  // Offset tile coordinates so the art cache never mixes with the game map's tiles.
  const OX = 200;
  const center = { x: OX + CALF.x / TILE, y: CALF.y / TILE + 0.3 };
  for (let ty = 0; ty < Math.ceil(H / TILE); ty++) {
    for (let tx = 0; tx < Math.ceil(W / TILE); tx++) {
      const d = Math.hypot(tx + 0.5 - CALF.x / TILE, (ty + 0.5 - CALF.y / TILE - 0.3) * 1.6);
      const ch = d < 3.2 ? 'a' : (tx + ty) % 7 === 0 ? ',' : '.';
      const info: TileContext = { x: OX + tx, y: ty, below: null, arenaCenter: center };
      ctx.drawImage(tileArt(ch, info, 0), tx * TILE, ty * TILE, TILE, TILE);
    }
  }
  // The mountain
  const rock = document.createElement('canvas');
  rock.width = TILE;
  rock.height = TILE;
  const rctx = rock.getContext('2d')!;
  rctx.imageSmoothingEnabled = false;
  rctx.drawImage(tileArt('#', { x: 999, y: 3, below: '.', arenaCenter: center }, 0), 0, 0, TILE, TILE);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(110, 184);
  ctx.lineTo(260, 104);
  ctx.lineTo(370, 46);
  ctx.lineTo(452, -6);
  ctx.lineTo(520, 8);
  ctx.lineTo(610, 52);
  ctx.lineTo(720, 112);
  ctx.lineTo(860, 184);
  ctx.closePath();
  ctx.fillStyle = ctx.createPattern(rock, 'repeat')!;
  ctx.fill();
  ctx.fillStyle = 'rgba(40,20,14,0.35)';
  ctx.fill();
  // the path Moses walks down
  ctx.strokeStyle = 'rgba(223,196,152,0.55)';
  ctx.lineWidth = 6;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();
  ctx.moveTo(478, 6);
  ctx.lineTo(500, 60);
  ctx.lineTo(462, 110);
  ctx.lineTo(486, 168);
  ctx.stroke();
  ctx.restore();
  // night
  ctx.fillStyle = 'rgba(10,16,42,0.58)';
  ctx.fillRect(0, 0, W, H);
  return c;
}

// ---------------------------------------------------------------------------
// Drawing helpers
// ---------------------------------------------------------------------------

function drawPerson(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  o: { flip?: boolean; bob?: number; lying?: boolean; kneel?: boolean; alpha?: number } = {},
): void {
  ctx.save();
  ctx.globalAlpha = o.alpha ?? 1;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y, o.lying ? 26 : 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(x, y - (o.bob ?? 0));
  if (o.lying) {
    ctx.rotate(-Math.PI / 2);
    ctx.drawImage(sprite, -6, -24, TILE, TILE);
  } else if (o.kneel) {
    if (o.flip) ctx.scale(-1, 1);
    // knees bent: draw the top of the body lower, and the legs folded
    ctx.drawImage(sprite, 0, 0, 16, 12, -TILE / 2, -36 + 2, TILE, 36);
  } else {
    if (o.flip) ctx.scale(-1, 1);
    ctx.drawImage(sprite, -TILE / 2, -TILE + 6, TILE, TILE);
  }
  ctx.restore();
}

function drawFire(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, power: number): void {
  if (power <= 0) {
    // embers and smoke
    ctx.fillStyle = 'rgba(60,40,30,0.9)';
    ctx.fillRect(x - 14, y - 4, 28, 6);
    ctx.fillStyle = `rgba(200,74,50,${0.4 + 0.2 * Math.sin(t * 3)})`;
    ctx.fillRect(x - 6, y - 4, 4, 2);
    ctx.fillRect(x + 4, y - 2, 3, 2);
    return;
  }
  ctx.fillStyle = '#4A2E1E';
  ctx.fillRect(x - 16, y - 4, 32, 7);
  const flick = (i: number) => 0.75 + 0.25 * Math.sin(t * 11 + i * 2.1 + x);
  const layers: [string, number, number][] = [
    ['#C84A32', 18, 34],
    ['#F08A3C', 13, 26],
    ['#F4C44E', 8, 17],
    ['#FFF1B0', 4, 8],
  ];
  layers.forEach(([col, w, h], i) => {
    const hh = h * flick(i) * power;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.quadraticCurveTo(x - w * 0.6, y - hh * 0.6, x + Math.sin(t * 7 + i) * 3, y - hh);
    ctx.quadraticCurveTo(x + w * 0.6, y - hh * 0.6, x + w, y);
    ctx.closePath();
    ctx.fill();
  });
}

function fireLight(ctx: CanvasRenderingContext2D, t: number, power: number): void {
  if (power <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of FIRES) {
    const r = 150 + 14 * Math.sin(t * 9 + f.x);
    const g = ctx.createRadialGradient(f.x, f.y - 10, 10, f.x, f.y - 10, r);
    g.addColorStop(0, `rgba(240,138,60,${0.32 * power})`);
    g.addColorStop(1, 'rgba(240,138,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(f.x - r, f.y - 10 - r, r * 2, r * 2);
  }
  ctx.restore();
}

function drawCalf(ctx: CanvasRenderingContext2D, t: number, glow: number): void {
  const { calf } = getCast();
  const w = calf.width * 3;
  const h = calf.height * 3;
  if (glow > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(CALF.x, CALF.y - 20, 5, CALF.x, CALF.y - 20, 90);
    g.addColorStop(0, `rgba(244,196,78,${(0.35 + 0.1 * Math.sin(t * 4)) * glow})`);
    g.addColorStop(1, 'rgba(244,196,78,0)');
    ctx.fillStyle = g;
    ctx.fillRect(CALF.x - 90, CALF.y - 110, 180, 180);
    ctx.restore();
  }
  ctx.drawImage(calf, CALF.x - w / 2, CALF.y - h, w, h);
}

function ringPos(angle: number) {
  return { x: RING.x + Math.cos(angle) * RING.rx, y: RING.y + Math.sin(angle) * RING.ry };
}

/** Where the 16 blue tablet shards come to rest (deterministic). */
function shardPos(i: number, s: number) {
  const a = hash(i, 7) * Math.PI * 2;
  const dist = 30 + hash(i, 8) * 70;
  const k = 1 - Math.exp(-4 * s);
  return {
    x: IMPACT.x + Math.cos(a) * dist * k,
    y: IMPACT.y + 10 + Math.sin(a) * dist * 0.45 * k - Math.sin(Math.min(1, s * 2) * Math.PI) * 26 * (1 - k),
  };
}

function drawShards(ctx: CanvasRenderingContext2D, s: number): void {
  for (let i = 0; i < 16; i++) {
    const p = shardPos(i, s);
    const w = 6 + Math.floor(hash(i, 9) * 8);
    ctx.fillStyle = '#1D3F66';
    ctx.fillRect(p.x - w / 2, p.y - 3, w, 6);
    ctx.fillStyle = '#4F86B8';
    ctx.fillRect(p.x - w / 2, p.y - 3, w - 2, 3);
    ctx.fillStyle = '#8DBEE0';
    ctx.fillRect(p.x - w / 2, p.y - 3, 2, 1);
  }
}

function drawTablets(ctx: CanvasRenderingContext2D, x: number, y: number, spin: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.shadowColor = 'rgba(141,190,224,0.95)';
  ctx.shadowBlur = 18;
  for (const dx of [-13, 1]) {
    ctx.fillStyle = '#1D3F66';
    ctx.fillRect(dx, -12, 12, 22);
    ctx.fillStyle = '#4F86B8';
    ctx.fillRect(dx + 1, -11, 10, 20);
    ctx.fillStyle = '#8DBEE0';
    for (let r = 0; r < 4; r++) ctx.fillRect(dx + 3, -7 + r * 4, 6, 1);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// The scene
// ---------------------------------------------------------------------------

export interface SceneFrame {
  /** saturation of the world layer, 0..1 */
  saturation: number;
  shake: number;
  flash: { color: string; alpha: number } | null;
}

/**
 * Draws one act into `world` (desaturated afterwards by the caller) and the
 * golden letters into `gold`, which always stays in full colour.
 */
export function drawPrologue(
  world: CanvasRenderingContext2D,
  gold: CanvasRenderingContext2D,
  act: number,
  t: number,
): SceneFrame {
  const c = getCast();
  world.drawImage(c.background, 0, 0);
  const frame: SceneFrame = { saturation: 1, shake: 0, flash: null };
  const actors: { y: number; draw: () => void }[] = [];
  const add = (y: number, draw: () => void) => actors.push({ y, draw });

  if (act <= 0) actOne(world, t, add);
  else if (act === 1) actTwo(world, t, add, frame);
  else if (act === 2) actThree(world, gold, t, add, frame);
  else actFour(world, gold, t, add, frame);

  actors.sort((a, b) => a.y - b.y).forEach((a) => a.draw());
  if (act <= 1) fireLight(world, t, 1);
  else if (act === 2) fireLight(world, t, 0.35);
  return frame;
}

type Add = (y: number, draw: () => void) => void;

/** Act 1: the crowd dances around the golden calf. */
function actOne(ctx: CanvasRenderingContext2D, t: number, add: Add): void {
  const c = getCast();
  for (const f of FIRES) drawFire(ctx, f.x, f.y, t, 1);
  add(CALF.y, () => drawCalf(ctx, t, 1));
  c.crowd.forEach((s, i) => {
    const a = (i / CROWD) * Math.PI * 2 + t * 0.55;
    const p = ringPos(a);
    const flip = -Math.sin(a) > 0; // moving right on the near side of the ring
    add(p.y, () => drawPerson(ctx, s, p.x, p.y, { flip, bob: Math.abs(Math.sin(t * 7 + i * 1.3)) * 6 }));
  });
  add(HUR_START.y, () => drawPerson(ctx, c.hur, HUR_START.x, HUR_START.y));
  add(BEZ_START.y, () => drawPerson(ctx, c.bezalel, BEZ_START.x, BEZ_START.y, { bob: Math.sin(t * 2) }));
}

/** Act 2: Hur steps into the crowd; the crowd closes in; thunder scatters it. */
function actTwo(ctx: CanvasRenderingContext2D, t: number, add: Add, frame: SceneFrame): void {
  const c = getCast();
  for (const f of FIRES) drawFire(ctx, f.x, f.y, t, 1);
  add(CALF.y, () => drawCalf(ctx, t, 1));

  const walk = ease(t / 2.2);
  const hur = { x: lerp(HUR_START.x, HUR_STAND.x, walk), y: lerp(HUR_START.y, HUR_STAND.y, walk) };
  const fallen = t >= CUES.hurFalls;
  add(hur.y, () =>
    drawPerson(ctx, c.hur, hur.x, hur.y, { lying: fallen, bob: !fallen && walk < 1 ? Math.abs(Math.sin(t * 10)) * 3 : 0 }),
  );
  if (fallen) {
    // the engraving chisel slips from his hand
    const glint = 0.5 + 0.5 * Math.sin(t * 6);
    add(hur.y + 1, () => {
      ctx.fillStyle = '#6B3F24';
      ctx.fillRect(hur.x - 48, hur.y + 2, 10, 3);
      ctx.fillStyle = `rgba(230,230,240,${0.6 + 0.4 * glint})`;
      ctx.fillRect(hur.x - 38, hur.y + 2, 8, 2);
    });
  }

  const spinT = Math.min(t, 2.5);
  const converge = ease((t - 2.4) / 1.4);
  const scatter = clamp01((t - CUES.thunder) / 1.6);
  c.crowd.forEach((s, i) => {
    const a = (i / CROWD) * Math.PI * 2 + 0.55 * (spinT - (spinT * spinT) / 5);
    const ring = ringPos(a);
    const around = { x: hur.x + Math.cos(a) * 40, y: hur.y + Math.sin(a) * 16 };
    let x = lerp(ring.x, around.x, converge);
    let y = lerp(ring.y, around.y, converge);
    if (scatter > 0) {
      const dx = x - hur.x || 1;
      const dy = y - hur.y;
      const len = Math.hypot(dx, dy * 2) || 1;
      x += (dx / len) * 520 * scatter;
      y += (dy / len) * 220 * scatter;
    }
    const flip = scatter > 0 ? x > hur.x : x < hur.x;
    const bob = converge < 1 ? Math.abs(Math.sin(t * 7 + i)) * (6 - converge * 4) : Math.abs(Math.sin(t * 14 + i)) * 2;
    add(y, () => drawPerson(ctx, s, x, y, { flip, bob, alpha: 1 - scatter }));
  });

  const run = ease((t - 2.8) / 2.0);
  const bz = { x: lerp(BEZ_START.x, BEZ_RUN_TO.x, run), y: lerp(BEZ_START.y, BEZ_RUN_TO.y, run) };
  add(bz.y, () =>
    drawPerson(ctx, c.bezalel, bz.x, bz.y, { bob: run > 0 && run < 1 ? Math.abs(Math.sin(t * 16)) * 4 : 0 }),
  );

  const since = t - CUES.thunder;
  if (since >= 0 && since < 0.7) {
    frame.flash = { color: '#E8EEFF', alpha: 0.85 * (1 - since / 0.7) };
    frame.shake = 12 * (1 - since / 0.7);
  }
  // lightning on the summit
  if (since >= 0 && since < 0.35) {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(470, 0);
    ctx.lineTo(452, 22);
    ctx.lineTo(474, 30);
    ctx.lineTo(448, 64);
    ctx.stroke();
  }
}

/** Act 3: Moses comes down with the tablets, casts them down, the letters fly away. */
function actThree(
  ctx: CanvasRenderingContext2D,
  gold: CanvasRenderingContext2D,
  t: number,
  add: Add,
  frame: SceneFrame,
): void {
  const c = getCast();
  for (const f of FIRES) drawFire(ctx, f.x, f.y, t, 0.45);
  add(CALF.y, () => drawCalf(ctx, t, 0.6));
  add(HUR_STAND.y, () => drawPerson(ctx, c.hur, HUR_STAND.x, HUR_STAND.y, { lying: true }));
  add(BEZ_RUN_TO.y, () => drawPerson(ctx, c.bezalel, BEZ_RUN_TO.x - 6, BEZ_RUN_TO.y, { kneel: true }));

  const down = ease(t / 3);
  const moses = { x: lerp(478, 486, down), y: lerp(40, 172, down) };
  add(moses.y, () => drawPerson(ctx, c.moses, moses.x, moses.y, { bob: down < 1 ? Math.abs(Math.sin(t * 6)) * 2 : 0 }));

  if (t < CUES.tabletsThrown) {
    const raise = ease((t - 3) / 0.5) * 16;
    add(moses.y + 0.5, () => drawTablets(ctx, moses.x, moses.y - 58 - raise, 0));
  } else if (t < CUES.impact) {
    const k = (t - CUES.tabletsThrown) / (CUES.impact - CUES.tabletsThrown);
    const x = lerp(moses.x, IMPACT.x, k);
    const y = lerp(moses.y - 74, IMPACT.y, k) - Math.sin(k * Math.PI) * 30;
    add(400, () => drawTablets(ctx, x, y, k * 2.4));
  }

  const s = t - CUES.impact;
  if (s >= 0) {
    add(IMPACT.y + 8, () => drawShards(ctx, s));
    frame.saturation = Math.max(0.14, 1 - s / 2.2);
    if (s < 0.6) {
      frame.flash = { color: '#BFD7EA', alpha: 0.75 * (1 - s / 0.6) };
      frame.shake = 14 * (1 - s / 0.6);
    }
    // the 22 letters of creation burst out as golden sparks
    for (let i = 0; i < LETTERS.length; i++) {
      const a = -Math.PI / 2 + (hash(i, 11) - 0.5) * Math.PI * 1.9;
      const speed = 240 + hash(i, 12) * 260;
      const x = IMPACT.x + Math.cos(a) * speed * s;
      const y = IMPACT.y + Math.sin(a) * speed * s * 0.75 + 30 * s * s;
      const alpha = 1 - clamp01((s - 1.2) / 1.6);
      if (alpha <= 0) continue;
      gold.save();
      gold.globalAlpha = alpha;
      drawLetterTile(gold, LETTERS[i], x, y, 24 + hash(i, 13) * 8, { glow: 16 });
      gold.restore();
    }
  }
}

/** Act 4: the silence after. Bezalel alone by the shards; Alef glows. */
function actFour(
  ctx: CanvasRenderingContext2D,
  gold: CanvasRenderingContext2D,
  t: number,
  add: Add,
  frame: SceneFrame,
): void {
  const c = getCast();
  frame.saturation = 0.14;
  for (const f of FIRES) drawFire(ctx, f.x, f.y, t, 0);
  // smoke from the dead fires
  for (const f of FIRES) {
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.25 + i / 4) % 1;
      ctx.fillStyle = `rgba(150,150,160,${0.25 * (1 - k)})`;
      ctx.fillRect(f.x - 4 + Math.sin(t + i) * 6 * k, f.y - 10 - k * 70, 8 + k * 10, 6 + k * 6);
    }
  }
  add(IMPACT.y + 8, () => drawShards(ctx, 9));

  const kneel = t < 3.2;
  const bz = { x: IMPACT.x + 46, y: IMPACT.y + 26 };
  add(bz.y, () => drawPerson(ctx, c.bezalel, bz.x, bz.y, { kneel, flip: false }));
  if (t < 2.8) {
    // grandfather's chisel on the floor, until Bezalel lifts it
    add(bz.y - 1, () => {
      ctx.fillStyle = '#6B3F24';
      ctx.fillRect(bz.x - 34, bz.y - 4, 10, 3);
      ctx.fillStyle = '#D9D9E0';
      ctx.fillRect(bz.x - 24, bz.y - 4, 8, 2);
    });
  }

  // the small shard with Alef
  const glow = ease((t - CUES.alefGlows) / 1.5);
  const ax = IMPACT.x - 26;
  const ay = IMPACT.y + 12;
  if (glow > 0) {
    gold.save();
    gold.globalAlpha = glow;
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);
    const g = gold.createRadialGradient(ax, ay, 4, ax, ay, 60 + pulse * 10);
    g.addColorStop(0, 'rgba(244,196,78,0.55)');
    g.addColorStop(1, 'rgba(244,196,78,0)');
    gold.fillStyle = g;
    gold.fillRect(ax - 70, ay - 70, 140, 140);
    drawLetterTile(gold, 'א', ax, ay - 6 - pulse * 3, 26, { glow: 14 + pulse * 10 });
    gold.restore();
  }
}
