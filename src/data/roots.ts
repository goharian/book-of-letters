/**
 * The 12 base roots (GDD §4.4), in the spirit of the RootDefinition JSON schema (GDD §6.3).
 * `letters` are stored in base form; display code turns the last one into its final form.
 */

export type RootCategory = 'CREATION' | 'REVELATION' | 'MOTION' | 'ELEMENT' | 'SPIRIT';

export type ExplorationAction =
  | 'RESTORE_TILE'
  | 'ILLUMINATE'
  | 'UNLOCK'
  | 'ENCLOSE'
  | 'PUSH_BOULDER'
  | 'DISARM'
  | 'FILL_WATER'
  | 'BURN'
  | 'POWER'
  | 'CALM'
  | 'BLOOM'
  | 'CLEAVE';

export type CombatAction =
  | 'SPAWN_OBSTACLE'
  | 'BLIND'
  | 'ARMOR_BREAK'
  | 'PUSH'
  | 'DETACH_LETTER'
  | 'FLOOD'
  | 'IGNITE'
  | 'LIGHTNING'
  | 'SILENCE'
  | 'HEAL'
  | 'PIERCE';

export interface Bilingual {
  he: string;
  en: string;
}

export interface RootDefinition {
  id: string;
  letters: readonly [string, string, string];
  name: Bilingual;
  sp_cost: number;
  category: RootCategory;
  exploration_effect: { action: ExplorationAction; text: Bilingual };
  combat_effect: {
    action: CombatAction;
    text: Bilingual;
    /** damage, heal amount, durability or push distance, depending on the action */
    power?: number;
    /** does the root need the player to pick a grid tile? */
    targetsTile?: boolean;
  };
}

export const ROOTS: readonly RootDefinition[] = [
  {
    id: 'root_build',
    letters: ['ב', 'נ', 'ה'],
    name: { he: 'בנייה / שיקום', en: 'Build / Restore' },
    sp_cost: 3,
    category: 'CREATION',
    exploration_effect: {
      action: 'RESTORE_TILE',
      text: { he: 'תיקון גשרים, מדרגות ואריחים שבורים', en: 'Repairs bridges, stairs and broken tiles' },
    },
    combat_effect: {
      action: 'SPAWN_OBSTACLE',
      power: 15,
      targetsTile: true,
      text: { he: 'מדרגת מחסה מאבן לבלימת קליעים', en: 'Raises a stone step of cover' },
    },
  },
  {
    id: 'root_light',
    letters: ['א', 'ו', 'ר'],
    name: { he: 'אור / הארה', en: 'Light / Illuminate' },
    sp_cost: 2,
    category: 'REVELATION',
    exploration_effect: {
      action: 'ILLUMINATE',
      text: { he: 'הארת חללים חשוכים ומערות עמוקות', en: 'Lights up dark halls and deep caves' },
    },
    combat_effect: {
      action: 'BLIND',
      text: { he: 'סנוור האויב: ביטול הפעולה הבאה שלו', en: "Blinds the enemy: cancels its next action" },
    },
  },
  {
    id: 'root_open',
    letters: ['פ', 'ת', 'ח'],
    name: { he: 'פתיחה', en: 'Open / Unlock' },
    sp_cost: 2,
    category: 'REVELATION',
    exploration_effect: {
      action: 'UNLOCK',
      text: { he: 'שחרור שערים נעולים, תיבות ודלתות אבן', en: 'Unseals gates, chests and stone doors' },
    },
    combat_effect: {
      action: 'ARMOR_BREAK',
      text: { he: 'פריצת המגננה: האויב מאבד חסינות לנזק פיזי', en: 'Breaks the guard: the enemy loses physical immunity' },
    },
  },
  {
    id: 'root_wall',
    letters: ['ג', 'ד', 'ר'],
    name: { he: 'גדר / חומה', en: 'Wall / Enclose' },
    sp_cost: 3,
    category: 'CREATION',
    exploration_effect: {
      action: 'ENCLOSE',
      text: { he: 'יצירת מעבר צר או חסימת זרימת מים', en: 'Narrows a passage or dams running water' },
    },
    combat_effect: {
      action: 'SPAWN_OBSTACLE',
      power: 15,
      targetsTile: true,
      text: { he: 'חומת פסיפס החוסמת מעבר ובולמת נזק ישיר', en: 'A mosaic wall that blocks movement and direct damage' },
    },
  },
  {
    id: 'root_push',
    letters: ['ד', 'ח', 'פ'],
    name: { he: 'דחיפה / הדיפה', en: 'Push / Repel' },
    sp_cost: 2,
    category: 'MOTION',
    exploration_effect: {
      action: 'PUSH_BOULDER',
      text: { he: 'הזזת סלעים כבדים מעל מתגים', en: 'Moves heavy boulders onto switches' },
    },
    combat_effect: {
      action: 'PUSH',
      power: 2,
      text: { he: 'הדיפת האויב 2 משבצות לאחור (התנגשות גורמת נזק)', en: 'Pushes the enemy back 2 tiles (collisions hurt)' },
    },
  },
  {
    id: 'root_dismantle',
    letters: ['פ', 'ר', 'ק'],
    name: { he: 'פירוק / ניתוק', en: 'Dismantle / Detach' },
    sp_cost: 4,
    category: 'SPIRIT',
    exploration_effect: {
      action: 'DISARM',
      text: { he: 'פירוק מלכודות ואבני חסימה', en: 'Disarms traps and blocking stones' },
    },
    combat_effect: {
      action: 'DETACH_LETTER',
      text: { he: 'ניתוק אות משורש האויב; האות נופלת לרצפה', en: "Tears a letter out of the enemy's root; it drops to the floor" },
    },
  },
  {
    id: 'root_water',
    letters: ['מ', 'י', 'מ'],
    name: { he: 'מים', en: 'Water / Hydrate' },
    sp_cost: 3,
    category: 'ELEMENT',
    exploration_effect: {
      action: 'FILL_WATER',
      text: { he: 'מילוי תעלות פסיפס יבשות במים חיים', en: 'Fills dry mosaic channels with living water' },
    },
    combat_effect: {
      action: 'FLOOD',
      targetsTile: true,
      text: { he: 'הצפת משבצות במים; משנה את מוליכות המשבצת', en: 'Floods tiles; water conducts lightning' },
    },
  },
  {
    id: 'root_burn',
    letters: ['ש', 'ר', 'פ'],
    name: { he: 'שריפה', en: 'Burn / Ignite' },
    sp_cost: 3,
    category: 'ELEMENT',
    exploration_effect: {
      action: 'BURN',
      text: { he: 'שריפת קוצים, סבכים ומחסומי עץ', en: 'Burns thorns, thickets and wooden barriers' },
    },
    combat_effect: {
      action: 'IGNITE',
      power: 4,
      text: { he: 'הצתה: 4 נזק אש', en: 'Ignites: 4 fire damage' },
    },
  },
  {
    id: 'root_lightning',
    letters: ['ב', 'ר', 'ק'],
    name: { he: 'ברק', en: 'Lightning / Strike' },
    sp_cost: 4,
    category: 'ELEMENT',
    exploration_effect: {
      action: 'POWER',
      text: { he: 'הפעלת מנגנוני נחושת ומוליכים עתיקים', en: 'Powers ancient copper mechanisms' },
    },
    combat_effect: {
      action: 'LIGHTNING',
      power: 8,
      text: { he: 'מכת ברק של 8 נזק (לא פיזי)', en: 'A lightning strike: 8 damage (not physical)' },
    },
  },
  {
    id: 'root_silence',
    letters: ['ש', 'ק', 'ט'],
    name: { he: 'שקט / הרגעה', en: 'Silence / Calm' },
    sp_cost: 2,
    category: 'SPIRIT',
    exploration_effect: {
      action: 'CALM',
      text: { he: 'הרגעת חיות בר תוקפניות', en: 'Calms aggressive wild animals' },
    },
    combat_effect: {
      action: 'SILENCE',
      text: { he: 'השתקת ההתקפה של האויב ל-2 תורות', en: "Silences the enemy's attack for 2 turns" },
    },
  },
  {
    id: 'root_heal',
    letters: ['ר', 'פ', 'א'],
    name: { he: 'ריפוי', en: 'Heal / Restore Life' },
    sp_cost: 3,
    category: 'SPIRIT',
    exploration_effect: {
      action: 'BLOOM',
      text: { he: 'פריחת צמחי מרפא באדמת המדבר', en: 'Healing plants bloom in the desert soil' },
    },
    combat_effect: {
      action: 'HEAL',
      power: 10,
      text: { he: 'ריפוי מיידי של 10 נקודות חיים', en: 'Instantly heals 10 HP' },
    },
  },
  {
    id: 'root_quarry',
    letters: ['ח', 'צ', 'ב'],
    name: { he: 'חציבה / ביקוע', en: 'Quarry / Cleave' },
    sp_cost: 3,
    category: 'MOTION',
    exploration_effect: {
      action: 'CLEAVE',
      text: { he: 'ביקוע קירות סלע וחשיפת מעברים סודיים', en: 'Splits rock walls to reveal secret passages' },
    },
    combat_effect: {
      action: 'PIERCE',
      power: 6,
      text: { he: 'מכה חודרת שריון: 6 נזק פיזי', en: 'Armor-piercing blow: 6 physical damage' },
    },
  },
];

export const ROOTS_BY_KEY: ReadonlyMap<string, RootDefinition> = new Map(
  ROOTS.map((r) => [r.letters.join(''), r]),
);

export const ROOTS_BY_ID: ReadonlyMap<string, RootDefinition> = new Map(ROOTS.map((r) => [r.id, r]));
