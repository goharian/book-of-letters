import { describe, expect, it } from 'vitest';
import { ARENA, GOLEM_START, LETTER_SPOTS, MAP_H, MAP_W, START, buildMap, isWalkable } from '../src/data/map';

/** BFS over the map, treating the tiles that roots can open as already open. */
function reachable(openAll: boolean) {
  const g = buildMap();
  const ok = (x: number, y: number) => {
    const ch = g[y][x];
    return isWalkable(ch) || (openAll && (ch === 'x' || ch === 'G'));
  };
  const seen = new Set<string>([`${START.x},${START.y}`]);
  const q = [START];
  while (q.length) {
    const p = q.shift()!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = p.x + dx, y = p.y + dy;
      if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H || seen.has(`${x},${y}`) || !ok(x, y)) continue;
      seen.add(`${x},${y}`);
      q.push({ x, y });
    }
  }
  return seen;
}

describe('chapter 1 map', () => {
  it('is a full rectangle', () => {
    const g = buildMap();
    expect(g).toHaveLength(MAP_H);
    for (const row of g) expect(row).toHaveLength(MAP_W);
  });

  it('puts every letter on a walkable tile', () => {
    const g = buildMap();
    for (const s of LETTER_SPOTS) expect(isWalkable(g[s.pos.y][s.pos.x])).toBe(true);
  });

  it('can be solved once the bridge and gate are opened', () => {
    const seen = reachable(true);
    for (const s of LETTER_SPOTS) expect(seen.has(`${s.pos.x},${s.pos.y}`)).toBe(true);
    expect(seen.has(`${ARENA.x + ARENA.w - 1},${ARENA.y + 3}`)).toBe(true);
    expect(seen.has(`${GOLEM_START.x},${GOLEM_START.y}`)).toBe(true);
  });

  it('keeps the far bank closed until ב-נ-ה restores the bridge', () => {
    const seen = reachable(false);
    expect(seen.has('28,10')).toBe(false);
    for (const l of ['ב', 'נ', 'ה']) {
      const s = LETTER_SPOTS.find((x) => x.letter === l)!;
      expect(seen.has(`${s.pos.x},${s.pos.y}`)).toBe(true);
    }
  });
});
