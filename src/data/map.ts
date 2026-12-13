/**
 * Chapter 1 map: "At the foot of the mountain" (GDD §2.3, roadmap stages 1–3).
 * The journey goes from east (right) to west (left), like Hebrew writing.
 *
 *   East  : the shattered tablets, letters ב נ ה, a broken bridge over the river (ב-נ-ה)
 *   Middle: letters ו ר פ ת, a dark cave (א-ו-ר) hiding ח and ג
 *   Gate  : a sealed stone gate (פ-ת-ח), then a corridor with ד and ק
 *   West  : a round mosaic floor guarded by the stone golem (combat, 6x6 grid)
 *
 * Tile legend:
 *   .  sand mosaic        ,  limestone path     #  canyon cliff     ~  water
 *   =  bridge             x  broken bridge      G  sealed gate      c  cave floor
 *   C  cave wall          a  arena floor        R  ruined column    *  bush
 *   o  boulder            T  tablet shards (walkable)
 */
import type { Pos } from '../core/combat';

export const MAP_W = 48;
export const MAP_H = 15;

export type TileChar = '.' | ',' | '#' | '~' | '=' | 'x' | 'G' | 'c' | 'C' | 'a' | 'R' | '*' | 'o' | 'T';

export const WALKABLE: ReadonlySet<TileChar> = new Set<TileChar>(['.', ',', '=', 'c', 'a', 'T']);

export const START: Pos = { x: 44, y: 7 };

export const ARENA = { x: 3, y: 4, w: 6, h: 6 };
export const GOLEM_START: Pos = { x: 4, y: 6 };

export const CAVE = { x: 19, y: 1, w: 9, h: 5 };

export interface LetterSpot {
  letter: string;
  pos: Pos;
  /** hidden in the dark cave until it is lit */
  inCave?: boolean;
}

export const LETTER_SPOTS: readonly LetterSpot[] = [
  { letter: 'ב', pos: { x: 40, y: 3 } },
  { letter: 'נ', pos: { x: 37, y: 11 } },
  { letter: 'ה', pos: { x: 43, y: 11 } },
  { letter: 'ו', pos: { x: 28, y: 10 } },
  { letter: 'ר', pos: { x: 21, y: 11 } },
  { letter: 'פ', pos: { x: 25, y: 12 } },
  { letter: 'ת', pos: { x: 19, y: 9 } },
  { letter: 'ח', pos: { x: 20, y: 2 }, inCave: true },
  { letter: 'ג', pos: { x: 26, y: 2 }, inCave: true },
  { letter: 'ד', pos: { x: 14, y: 7 } },
  { letter: 'ק', pos: { x: 11, y: 7 } },
];

/** The letter Bezalel finds glowing next to the broken tablets in the prologue. */
export const STARTING_LETTER = 'א';

function paint(grid: TileChar[][], x0: number, y0: number, w: number, h: number, ch: TileChar): void {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) grid[y][x] = ch;
}

function paintIf(grid: TileChar[][], x0: number, y0: number, w: number, h: number, ch: TileChar, on: TileChar): void {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (grid[y][x] === on) grid[y][x] = ch;
}

export function buildMap(): TileChar[][] {
  const g: TileChar[][] = Array.from({ length: MAP_H }, () => Array<TileChar>(MAP_W).fill('.'));

  // Canyon walls around the world
  paint(g, 0, 0, MAP_W, 1, '#');
  paint(g, 0, MAP_H - 1, MAP_W, 1, '#');
  paint(g, 0, 0, 2, MAP_H, '#');
  paint(g, MAP_W - 1, 0, 1, MAP_H, '#');
  paint(g, 29, 0, 19, 2, '#'); // northern cliffs of the east bank
  paint(g, 2, 0, 8, 2, '#');
  paint(g, 2, 13, 14, 1, '#');
  paint(g, 33, 13, 14, 1, '#');

  // The river and its broken bridge
  paint(g, 31, 0, 2, MAP_H, '~');
  paint(g, 31, 7, 2, 1, 'x');

  // The dark cave
  paint(g, 18, 0, 11, 6, 'C');
  paint(g, CAVE.x, CAVE.y, CAVE.w, CAVE.h - 1, 'c');
  g[5][23] = 'c'; // entrance

  // The cliff with the sealed gate, and the corridor behind it
  paint(g, 16, 0, 1, MAP_H, '#');
  g[7][16] = 'G';
  paint(g, 10, 0, 6, 7, '#');
  paint(g, 10, 8, 6, 7, '#');
  paint(g, 10, 7, 6, 1, ',');

  // The round mosaic floor of the golem
  paint(g, ARENA.x, ARENA.y, ARENA.w, ARENA.h, 'a');

  // The limestone path: east -> bridge -> gate -> arena, with a branch to the cave
  paintIf(g, 9, 7, 37, 1, ',', '.');
  paintIf(g, 35, 6, 6, 1, ',', '.');
  paintIf(g, 24, 8, 6, 1, ',', '.');
  paintIf(g, 23, 6, 1, 1, ',', '.');

  // Decorations (all placed off the critical path; tests/map.test.ts checks reachability)
  const deco: [number, number, TileChar][] = [
    [36, 3, 'R'], [37, 3, 'R'], [43, 3, 'R'], [34, 4, '*'], [45, 12, '*'], [39, 9, 'o'],
    [27, 11, '*'], [18, 12, '*'], [22, 12, 'o'], [29, 4, 'o'], [17, 3, '*'],
    [5, 2, '*'], [7, 12, '*'], [2, 11, 'o'], [2, 3, 'R'], [9, 11, 'R'],
    [45, 6, 'T'], [45, 8, 'T'], [46, 7, 'T'],
  ];
  for (const [x, y, ch] of deco) g[y][x] = ch;

  return g;
}

export const isWalkable = (ch: TileChar) => WALKABLE.has(ch);

export const inArena = (p: Pos) =>
  p.x >= ARENA.x && p.y >= ARENA.y && p.x < ARENA.x + ARENA.w && p.y < ARENA.y + ARENA.h;

export const inCave = (p: Pos) =>
  p.x >= CAVE.x && p.y >= CAVE.y && p.x < CAVE.x + CAVE.w && p.y < CAVE.y + CAVE.h;
