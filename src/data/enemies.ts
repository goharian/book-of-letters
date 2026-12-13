/**
 * Enemy definitions, in the spirit of the EnemyEntity JSON schema (GDD §6.4).
 * Keys of `rewrite_outcomes` are base-form words (אבן is stored as "אבנ").
 */
import type { Bilingual } from './roots';

export type RewriteEffect = 'INSTANT_DEATH' | 'RESET_DEFAULT' | 'WEAKEN' | 'NEUTRALIZE';

export interface RewriteOutcome {
  effect: RewriteEffect;
  log: Bilingual;
}

export interface EnemyDefinition {
  id: string;
  name: Bilingual;
  stats: { max_hp: number; move_range: number };
  root_slots: readonly [string, string, string];
  active_trait: 'TRAIT_IMMUNE_PHYSICAL';
  telegraphed_pattern: { type: 'LINEAR_CHARGE'; range: number; damage: number };
  /** how many enemy turns a broken root keeps it staggered before the letter grows back */
  stagger_turns: number;
  rewrite_outcomes: Readonly<Record<string, RewriteOutcome>>;
}

export const STONE_GOLEM: EnemyDefinition = {
  id: 'stone_golem_01',
  name: { he: 'גולם מדבר', en: 'Desert Golem' },
  stats: { max_hp: 30, move_range: 1 },
  root_slots: ['א', 'ב', 'נ'],
  active_trait: 'TRAIT_IMMUNE_PHYSICAL',
  telegraphed_pattern: { type: 'LINEAR_CHARGE', range: 3, damage: 8 },
  stagger_turns: 2,
  rewrite_outcomes: {
    אבק: {
      effect: 'INSTANT_DEATH',
      log: { he: 'אֶבֶן הפכה לאָבָק — הגולם מתפורר לאבק פסיפס!', en: 'Stone becomes dust — the golem crumbles!' },
    },
    אבד: {
      effect: 'INSTANT_DEATH',
      log: { he: 'אָבַד — הגולם נמוג ואובד מן העולם!', en: 'Perished — the golem fades from the world!' },
    },
    אבנ: {
      effect: 'RESET_DEFAULT',
      log: { he: 'גוף האבן מתגבש מחדש.', en: 'The stone body solidifies again.' },
    },
    תבנ: {
      effect: 'WEAKEN',
      log: { he: 'תֶּבֶן! הגולם הופך לקש שביר — החסינות אבדה.', en: 'Straw! The golem turns brittle — its immunity is gone.' },
    },
    אדנ: {
      effect: 'NEUTRALIZE',
      log: { he: 'אֶדֶן — הגולם קופא והופך לבסיס אבן דומם.', en: 'A pedestal — the golem freezes into a still stone base.' },
    },
  },
};
