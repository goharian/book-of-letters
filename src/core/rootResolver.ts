/**
 * Root Resolver (GDD §6.5): validates a 3-letter combination before any effect runs.
 * Pure: it never changes the game; the caller applies the effect and pays the SP.
 */
import { ROOTS_BY_KEY, type RootDefinition } from '../data/roots';
import { rootKey, toBase } from './hebrew';

export type ResolveFailure = 'WRONG_LENGTH' | 'MISSING_LETTER' | 'UNKNOWN_ROOT' | 'NOT_ENOUGH_SP';

export type ResolveResult =
  | { ok: true; root: RootDefinition; key: string }
  | { ok: false; reason: ResolveFailure; key: string; root?: RootDefinition };

export function resolveRoot(
  selected: readonly string[],
  inventory: ReadonlySet<string>,
  sp: number,
): ResolveResult {
  const key = rootKey(selected);
  if (selected.length !== 3) return { ok: false, reason: 'WRONG_LENGTH', key };
  if (!selected.every((l) => inventory.has(toBase(l)))) return { ok: false, reason: 'MISSING_LETTER', key };

  const root = ROOTS_BY_KEY.get(key);
  if (!root) return { ok: false, reason: 'UNKNOWN_ROOT', key };
  if (sp < root.sp_cost) return { ok: false, reason: 'NOT_ENOUGH_SP', key, root };
  return { ok: true, root, key };
}
