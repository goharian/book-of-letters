import { describe, expect, it } from 'vitest';
import {
  castRoot, createCombat, endPlayerTurn, implantLetter, movePlayer, telegraphTiles, type CombatState,
} from '../src/core/combat';
import { STONE_GOLEM } from '../src/data/enemies';
import { ROOTS_BY_ID } from '../src/data/roots';

const root = (id: string) => ROOTS_BY_ID.get(id)!;
const fresh = (): CombatState =>
  createCombat({ w: 6, h: 6, def: STONE_GOLEM, enemyPos: { x: 1, y: 2 }, playerPos: { x: 5, y: 2 }, hp: 20, maxHp: 20, sp: 12, maxSp: 12 });

describe('telegraph and charge', () => {
  it('telegraphs a 3-tile charge towards the player', () => {
    const s = fresh();
    expect(telegraphTiles(s)).toEqual([{ x: 2, y: 2 }, { x: 3, y: 2 }, { x: 4, y: 2 }]);
  });

  it('hits a player standing in the line', () => {
    const s = fresh();
    movePlayer(s, { x: 4, y: 2 });
    endPlayerTurn(s);
    expect(s.player.hp).toBe(12);
    expect(s.enemy.pos).toEqual({ x: 3, y: 2 });
  });

  it('a ג-ד-ר wall absorbs the charge', () => {
    const s = fresh();
    expect(castRoot(s, root('root_wall'), { tile: { x: 3, y: 2 } }).ok).toBe(true);
    endPlayerTurn(s);
    expect(s.player.hp).toBe(20);
    expect(s.enemy.pos).toEqual({ x: 2, y: 2 });
    expect(s.obstacles[0].hp).toBe(15 - 8);
    expect(s.player.sp).toBe(9);
  });

  it('allows only one action per turn', () => {
    const s = fresh();
    castRoot(s, root('root_wall'), { tile: { x: 3, y: 2 } });
    expect(castRoot(s, root('root_light')).ok).toBe(false);
  });

  it('stone is immune to push collisions until פ-ת-ח breaks its guard', () => {
    const s = fresh();
    s.enemy.pos = { x: 1, y: 2 };
    s.player.pos = { x: 2, y: 2 };
    const r = castRoot(s, root('root_push'));
    expect(r.events.some((e) => e.t === 'immune')).toBe(true);
    expect(s.enemy.hp).toBe(30);
  });
});

describe('name rewriting (GDD §5.2)', () => {
  it('פ-ר-ק then ק turns אבן into אבק and destroys the golem', () => {
    const s = fresh();
    castRoot(s, root('root_dismantle'), { slot: 2 });
    expect(s.enemy.letters).toEqual(['א', 'ב', null]);
    expect(s.fallen).toHaveLength(1);
    expect(telegraphTiles(s)).toEqual([]);

    endPlayerTurn(s); // staggered: does not act
    expect(s.player.hp).toBe(20);

    const r = implantLetter(s, 'ק');
    expect(r.ok).toBe(true);
    expect(s.enemy.status).toBe('defeated');
    expect(s.phase).toBe('won');
  });

  it('the torn letter grows back after the stagger', () => {
    const s = fresh();
    castRoot(s, root('root_dismantle'), { slot: 2 });
    endPlayerTurn(s);
    endPlayerTurn(s);
    expect(s.enemy.letters).toEqual(['א', 'ב', 'נ']);
    expect(telegraphTiles(s).length).toBeGreaterThan(0);
  });

  it('a meaningless word wastes the letter and keeps the gap', () => {
    const s = fresh();
    castRoot(s, root('root_dismantle'), { slot: 2 });
    endPlayerTurn(s);
    implantLetter(s, 'ר');
    expect(s.enemy.letters).toEqual(['א', 'ב', null]);
    expect(s.enemy.status).toBe('active');
  });

  it('walking over the torn letter collects it', () => {
    const s = fresh();
    castRoot(s, root('root_dismantle'), { slot: 2 });
    const spot = s.fallen[0].pos;
    s.player.pos = { x: spot.x + 1, y: spot.y };
    const r = movePlayer(s, spot);
    expect(r.events).toContainEqual({ t: 'letterCollected', at: spot, letter: 'נ' });
  });
});

describe('losing', () => {
  it('three hits defeat Bezalel', () => {
    const s = fresh();
    for (let i = 0; i < 3; i++) {
      // Stand right in front of the golem, inside its eastward charge.
      s.enemy.pos = { x: 0, y: 2 };
      s.player.pos = { x: 1, y: 2 };
      endPlayerTurn(s);
    }
    expect(s.phase).toBe('lost');
  });
});
