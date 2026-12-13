import { describe, expect, it } from 'vitest';
import { displayWord, rootKey, toBase, toDisplay, translit } from '../src/core/hebrew';
import { resolveRoot } from '../src/core/rootResolver';
import { ROOTS } from '../src/data/roots';

describe('hebrew letters', () => {
  it('treats final forms as their base letter', () => {
    expect(toBase('ן')).toBe('נ');
    expect(toBase('ף')).toBe('פ');
    expect(rootKey(['א', 'ב', 'ן'])).toBe(rootKey(['א', 'ב', 'נ']));
  });

  it('draws the last letter of a complete word in final form', () => {
    expect(displayWord(['א', 'ב', 'נ'])).toBe('אבן');
    expect(displayWord(['ד', 'ח', 'פ'])).toBe('דחף');
    expect(toDisplay(['א', 'ב', null])).toEqual(['א', 'ב', null]);
  });

  it('transliterates', () => {
    expect(translit(['ב', 'נ', 'ה'])).toBe('B-N-H');
  });
});

describe('root table', () => {
  it('has 12 unique roots of 3 base letters', () => {
    expect(ROOTS).toHaveLength(12);
    expect(new Set(ROOTS.map((r) => r.letters.join(''))).size).toBe(12);
    for (const r of ROOTS) for (const l of r.letters) expect(toBase(l)).toBe(l);
  });
});

describe('resolveRoot', () => {
  const inv = new Set(['ב', 'נ', 'ה', 'ד', 'ח', 'פ']);
  it('accepts a known root the player can spell and afford', () => {
    const r = resolveRoot(['ב', 'נ', 'ה'], inv, 12);
    expect(r.ok && r.root.id).toBe('root_build');
  });
  it('accepts final letters typed by the player', () => {
    const r = resolveRoot(['ד', 'ח', 'ף'], inv, 12);
    expect(r.ok && r.root.id).toBe('root_push');
  });
  it('rejects in the documented order', () => {
    expect(resolveRoot(['ב', 'נ'], inv, 12)).toMatchObject({ ok: false, reason: 'WRONG_LENGTH' });
    expect(resolveRoot(['א', 'ו', 'ר'], inv, 12)).toMatchObject({ ok: false, reason: 'MISSING_LETTER' });
    expect(resolveRoot(['ה', 'נ', 'ב'], inv, 12)).toMatchObject({ ok: false, reason: 'UNKNOWN_ROOT' });
    expect(resolveRoot(['ב', 'נ', 'ה'], inv, 2)).toMatchObject({ ok: false, reason: 'NOT_ENOUGH_SP' });
  });
});
