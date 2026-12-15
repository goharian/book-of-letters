/**
 * UI strings. Hebrew is the source language; English is the international version
 * (GDD §4.3): the letters themselves always stay in Hebrew, with a transliteration.
 */
import { displayWord } from '../core/hebrew';
import type { LogLine } from '../core/combat';

export type Lang = 'he' | 'en';

type Table = Record<string, string>;

const HE: Table = {
  // ---- UI chrome
  'ui.name': 'בצלאל',
  'ui.cast': 'צרף',
  'ui.implant': 'השתל אות',
  'ui.clear': 'נקה',
  'ui.cancel': 'בטל',
  'ui.endTurn': 'סיים תור',
  'ui.lexicon': 'ספר השורשים',
  'ui.close': 'סגור',
  'ui.lang': 'English',
  'ui.continue': 'המשך',
  'ui.skip': 'דלג על הפתיחה',
  'ui.retry': 'נסה שוב',
  'ui.keepExploring': 'המשך לשוטט',
  'ui.slateTitle': 'לוח האותיות',
  'ui.turnInfo': 'תור {turn} · צעדים: {moves} · פעולה: {action}',
  'ui.actionReady': 'זמינה',
  'ui.actionUsed': 'נוצלה',
  'ui.composeHint': 'בחר 3 אותיות מהלוח (או הקלד/י 1-9 / אותיות עבריות)',
  'ui.implantHint': 'לשורש הגולם חסרה אות: בחר/י אות אחת והשתל/י אותה ({cost} SP)',
  'ui.chooseSlot': 'איזו אות לנתק משורש האויב?',
  'ui.chooseTile': 'בחר/י משבצת על הרשת להצבת {name}',
  'ui.controls': 'תנועה: חיצים / WASD / הקלקה · צירוף: הקלקה על אותיות · Enter: אישור · Esc: ביטול · L: ספר השורשים',
  'ui.victoryTitle': 'הגולם הובס!',
  'ui.victoryText':
    'רצפת הפסיפס נרגעת. בצלאל עולה לדרגה {lv}. מאחורי הגולם נשמע קול פטיש מכה בנחושת — אומן משבט דן מחכה בהמשך הדרך…',
  'ui.endDemo': 'כאן מסתיים אב-הטיפוס של פרק 1. בפרק 2: אהליאב בן אחיסמך.',
  'ui.lostTitle': 'בצלאל נפל',
  'ui.lostText': 'הגולם הכריע אותך. נשום/נשמי עמוק — וקרא/י את כוונות האויב על הרצפה.',

  // ---- Prologue (GDD §2.2)
  'pro.title': 'ספר השמות והאותיות',
  'pro.subtitle': 'פרק 1 · למרגלות ההר',
  'pro.sound': 'מומלץ לשחק עם צליל',
  'pro.context': 'לפני שבצלאל יצא לדרך — כך התנפץ העולם.',
  'pro.controls': 'המשך: Enter או רווח · דילוג על הפתיחה: Esc · צליל: 🔊',
  'ui.start': 'התחל',
  'ui.begin': 'צא לדרך',
  'ui.soundOn': 'הפעל צליל',
  'ui.soundOff': 'השתק',
  'pro.1.title': 'מערכה 1 · טירוף העגל',
  'pro.1.text':
    'לילה חם למרגלות הר סיני. המון העם מקיף במעגלים סוערים את עגל הזהב. בצלאל בן ה-13 ניצב בשולי המחנה, אוחז בכנף בגדו של סבו, חוּר.',
  'pro.2.title': 'מערכה 2 · מסירות הנפש של חור',
  'pro.2.text':
    'חור פוסע אל לב הרחבה ומנסה לבלום את ההילולה. ההמון סוגר עליו. בצלאל פורץ קדימה — ומגיע באיחור של רגע. מפסלת החריטה של סבו נשמטת אל אריחי הפסיפס.',
  'pro.3.title': 'מערכה 3 · שבירת הלוחות',
  'pro.3.text':
    'משה יורד מן ההר ומשליך את לוחות הספיר. האבן מתנפצת, ועשרים ושתיים אותיות הבריאה פורחות כניצוצות זהב אל קצוות המדבר. צבעי העולם כבים.',
  'pro.4.title': 'מערכה 4 · הדממה שלמחרת',
  'pro.4.text':
    'בצלאל כורע ליד השברים ומרים את מפסלת סבו. לידה פועם שבר קטן: האות א׳ זוהרת בזהב חם. המסע לאיסוף האותיות ולתיקון העולם מתחיל.',

  // ---- Exploration
  'explore.start': 'האות א׳ נאספה. האותיות פרחו לכל עבר — מצא/י אותן כדי להשיב לעולם את צבעיו.',
  'explore.letterFound': 'נמצאה האות {letter} ({name})! היא נוספה ללוח האותיות.',
  'explore.newRootPossible': 'האותיות שבידך מצטרפות לשורש חדש — נסה/י לצרף אותו.',
  'explore.bridgeHint': 'שרידי גשר עתיק. דרוש שורש ייצוב ובנייה.',
  'explore.bridgeFixed': 'אריחי פסיפס חדשים מתחברים יש מאין — הגשר שוקם!',
  'explore.caveDark': 'מערה חשוכה. אי אפשר לראות דבר… דרוש שורש של אור.',
  'explore.caveLit': 'אור זהוב ממלא את המערה וחושף את מה שהוסתר בה.',
  'explore.gateHint': 'שער אבן חתום בחותם עתיק. דרוש שורש פתיחה.',
  'explore.gateOpened': 'החותם נשבר והשער נפתח לרווחה.',
  'explore.arenaHint': 'רצפת פסיפס עגולה. גולם אבן שומר על המעבר, ועל ראשו מרחף השורש א-ב-ן.',
  'explore.arenaLocked': 'עוד לא — הגולם חזק מדי. אסוף/י קודם את כל האותיות שבדרך.',
  'explore.bloom': 'צמחי מרפא פורחים סביבך. (+{n} HP)',
  'explore.tablets': 'שברי לוחות הספיר. האותיות שפרחו מהם מחכות במדבר.',
  'explore.cleared': 'רצפת הפסיפס שקטה. אבק הגולם עוד מנצנץ באוויר.',

  // ---- Casting
  'cast.success': 'השורש {word} ({name}) הופעל!',
  'cast.noSp': 'אין מספיק נקודות שורש (SP).',
  'cast.wrongLength': 'שורש חייב להכיל בדיוק 3 אותיות.',
  'cast.missing': 'האות הזו עוד לא נמצאת על הלוח שלך.',
  'cast.unknown': 'הצירוף {word} אינו שורש בריאה ידוע.',
  'cast.noTarget': 'אין כאן דבר שהשורש {word} יכול לשנות.',
  'cast.newRoot': 'שורש חדש נרשם בספר השורשים: {word}',

  // ---- Combat
  'combat.start': 'גולם המדבר מתעורר! רשת הפסיפס נדלקת. המשבצות האדומות מראות את נתיב ההסתערות שלו.',
  'combat.tip': 'רמז: חומה (ג-ד-ר) בולמת את ההסתערות. פ-ר-ק מנתק אות משורש האויב.',
  'combat.notYourTurn': 'זה לא התור שלך.',
  'combat.cannotReach': 'אי אפשר להגיע לשם בתור הזה.',
  'combat.actionUsed': 'כבר ביצעת פעולה בתור הזה. סיים/י את התור.',
  'combat.badTile': 'צריך לבחור משבצת פנויה על הרשת.',
  'combat.wallRaised': 'חומת פסיפס מוזהבת קמה מן הרצפה!',
  'combat.coverRaised': 'מדרגת אבן מתרוממת כמחסה.',
  'combat.noEnemy': 'אין אויב פעיל.',
  'combat.blinded': 'אור מסנוור! הגולם יחטיא את פעולתו הבאה.',
  'combat.silenced': 'שקט יורד על הרצפה. הגולם מושתק.',
  'combat.alreadyOpen': 'המגננה של האויב כבר פרוצה.',
  'combat.armorBroken': 'מגננת האבן נפרצה — הגולם כבר לא חסין לנזק פיזי!',
  'combat.pushed': 'הגולם נהדף {n} משבצות.',
  'combat.alreadyBroken': 'לשורש האויב כבר חסרה אות.',
  'combat.badSlot': 'בחירת אות לא תקינה.',
  'combat.detached': 'האות {letter} נתלשה משורש הגולם ונפלה לרצפה! בלי שורש שלם הוא מאבד את שיווי משקלו.',
  'combat.flooded': 'מים חיים מציפים את המשבצות.',
  'combat.healed': 'כוח מרפא זורם בך. (+{n} HP)',
  'combat.noGap': 'אין חלל בשורש האויב. נתק/י קודם אות בעזרת פ-ר-ק.',
  'combat.rewriteFailed': 'הצירוף {word} אינו משנה את מהות הגולם — האות מתפוגגת.',
  'combat.regrown': 'האות שנתלשה צומחת מחדש — הגולם שוב אֶבֶן שלמה.',
  'combat.staggered': 'הגולם מתנודד בלי שורש שלם ואינו מסוגל לפעול.',
  'combat.blindMiss': 'הגולם המסונוור מגשש באוויר ומחטיא.',
  'combat.silentTurn': 'הגולם המושתק עומד דומם.',
  'combat.chargeBlocked': 'הגולם מסתער אל החומה!',
  'combat.chargeHit': 'הגולם פוגע בבצלאל! (-{n} HP)',
  'combat.chargeMiss': 'ההסתערות פוגעת באוויר.',
  'combat.wallBroken': 'החומה מתנפצת לאריחים.',
  'combat.enemyDefeated': 'הגולם קורס!',
  'combat.lost': 'בצלאל נפל…',
  'combat.immune': 'חסין!',
  'combat.letterBack': 'אספת את האות {letter} מן הרצפה.',

  // ---- Lexicon
  'lex.title': 'ספר השורשים',
  'lex.subtitle': 'שורשים שצירפת נרשמים כאן לצמיתות. הקלקה על שורש ממלאת אותו בלוח.',
  'lex.unknown': 'שורש שטרם נחשף',
  'lex.explore': 'בחקירה',
  'lex.combat': 'בקרב',
  'lex.letters': 'אותיות שנאספו: {n} / 22',
  'lex.missing': 'חסרות אותיות',
  'lex.use': 'צרף',

  'cat.CREATION': 'בריאה',
  'cat.REVELATION': 'גילוי',
  'cat.MOTION': 'תנועה',
  'cat.ELEMENT': 'יסודות',
  'cat.SPIRIT': 'רוח',
};

const EN: Table = {
  'ui.name': 'Bezalel',
  'ui.cast': 'Combine',
  'ui.implant': 'Implant letter',
  'ui.clear': 'Clear',
  'ui.cancel': 'Cancel',
  'ui.endTurn': 'End turn',
  'ui.lexicon': 'Book of Roots',
  'ui.close': 'Close',
  'ui.lang': 'עברית',
  'ui.continue': 'Continue',
  'ui.skip': 'Skip prologue',
  'ui.retry': 'Try again',
  'ui.keepExploring': 'Keep exploring',
  'ui.slateTitle': 'Letter slate',
  'ui.turnInfo': 'Turn {turn} · Steps: {moves} · Action: {action}',
  'ui.actionReady': 'ready',
  'ui.actionUsed': 'used',
  'ui.composeHint': 'Pick 3 letters from the slate (or press 1-9 / type Hebrew letters)',
  'ui.implantHint': "The golem's root is missing a letter: pick one letter to implant ({cost} SP)",
  'ui.chooseSlot': "Which letter should be torn from the enemy's root?",
  'ui.chooseTile': 'Pick a grid tile for {name}',
  'ui.controls': 'Move: arrows / WASD / click · Combine: click letters · Enter: confirm · Esc: cancel · L: Book of Roots',
  'ui.victoryTitle': 'The golem is defeated!',
  'ui.victoryText':
    'The mosaic floor grows calm. Bezalel reaches level {lv}. Beyond the golem, a hammer rings on copper — a craftsman of the tribe of Dan waits down the road…',
  'ui.endDemo': 'This is the end of the Chapter 1 prototype. Next, in Chapter 2: Oholiab son of Ahisamach.',
  'ui.lostTitle': 'Bezalel has fallen',
  'ui.lostText': 'The golem overpowered you. Breathe — and read the enemy’s intent on the floor.',

  'pro.title': 'The Book of Names & Letters',
  'pro.subtitle': 'Chapter 1 · At the Foot of the Mountain',
  'pro.sound': 'Best played with sound on',
  'pro.context': 'Before Bezalel set out — this is how the world shattered.',
  'pro.controls': 'Enter / Space: continue · Esc: skip the opening · 🔊: sound',
  'ui.start': 'Start',
  'ui.begin': 'Set out',
  'ui.soundOn': 'Sound on',
  'ui.soundOff': 'Mute',
  'pro.1.title': 'Act 1 · The Madness of the Calf',
  'pro.1.text':
    'A hot night at the foot of Mount Sinai. The crowd circles the golden calf. Thirteen-year-old Bezalel stands at the edge of the camp, holding the hem of his grandfather Hur’s robe.',
  'pro.2.title': 'Act 2 · Hur’s Stand',
  'pro.2.text':
    'Hur steps into the square and tries to stop the revel. The mob closes in on him. Bezalel pushes through — a moment too late. His grandfather’s engraving chisel falls onto the mosaic tiles.',
  'pro.3.title': 'Act 3 · The Shattering',
  'pro.3.text':
    'Moses comes down the mountain and casts down the sapphire tablets. The stone shatters, and the twenty-two letters of creation scatter like golden sparks across the desert. The colours of the world go out.',
  'pro.4.title': 'Act 4 · The Silence After',
  'pro.4.text':
    'Bezalel kneels by the shards and lifts his grandfather’s chisel. Beside it, a small fragment pulses: the letter Alef glows warm gold. The journey to gather the letters and mend the world begins.',

  'explore.start': 'Alef collected. The letters have scattered everywhere — find them to bring back the colours of the world.',
  'explore.letterFound': 'Found the letter {letter} ({name})! It joins your slate.',
  'explore.newRootPossible': 'Your letters can now form a new root — try combining it.',
  'explore.bridgeHint': 'Remains of an ancient bridge. A root of building is needed.',
  'explore.bridgeFixed': 'New mosaic tiles knit together out of nothing — the bridge is restored!',
  'explore.caveDark': 'A dark cave. You can’t see a thing… a root of light is needed.',
  'explore.caveLit': 'Golden light fills the cave and reveals what it was hiding.',
  'explore.gateHint': 'A stone gate sealed with an ancient seal. A root of opening is needed.',
  'explore.gateOpened': 'The seal breaks and the gate swings open.',
  'explore.arenaHint': 'A round mosaic floor. A stone golem guards the passage; the root א-ב-ן floats above it.',
  'explore.arenaLocked': 'Not yet — the golem is too strong. Collect all the letters on the way first.',
  'explore.bloom': 'Healing plants bloom around you. (+{n} HP)',
  'explore.tablets': 'Shards of the sapphire tablets. The letters that flew from them wait in the desert.',
  'explore.cleared': 'The mosaic floor is quiet. Golem dust still glitters in the air.',

  'cast.success': 'The root {word} ({name}) takes effect!',
  'cast.noSp': 'Not enough Root Points (SP).',
  'cast.wrongLength': 'A root needs exactly 3 letters.',
  'cast.missing': 'That letter is not on your slate yet.',
  'cast.unknown': '{word} is not a known root of creation.',
  'cast.noTarget': 'Nothing here can be changed by {word}.',
  'cast.newRoot': 'New root written in the Book of Roots: {word}',

  'combat.start': 'The Desert Golem awakens! The mosaic grid lights up. Red tiles show the path of its charge.',
  'combat.tip': 'Tip: a wall (ג-ד-ר) stops the charge. פ-ר-ק tears a letter out of the enemy’s root.',
  'combat.notYourTurn': 'It is not your turn.',
  'combat.cannotReach': 'You can’t reach that tile this turn.',
  'combat.actionUsed': 'You already acted this turn. End the turn.',
  'combat.badTile': 'Pick a free tile on the grid.',
  'combat.wallRaised': 'A golden mosaic wall rises from the floor!',
  'combat.coverRaised': 'A stone step rises as cover.',
  'combat.noEnemy': 'No active enemy.',
  'combat.blinded': 'Blinding light! The golem will miss its next action.',
  'combat.silenced': 'Silence falls. The golem is muted.',
  'combat.alreadyOpen': 'The enemy’s guard is already broken.',
  'combat.armorBroken': 'The stone guard is broken — the golem is no longer immune to physical damage!',
  'combat.pushed': 'The golem is pushed back {n} tiles.',
  'combat.alreadyBroken': 'The enemy’s root is already missing a letter.',
  'combat.badSlot': 'Invalid letter choice.',
  'combat.detached': 'The letter {letter} is torn from the golem’s root and drops to the floor! Without a whole root it loses its balance.',
  'combat.flooded': 'Living water floods the tiles.',
  'combat.healed': 'Healing flows through you. (+{n} HP)',
  'combat.noGap': 'The enemy’s root has no gap. Tear a letter out first with פ-ר-ק.',
  'combat.rewriteFailed': '{word} does not change the golem’s essence — the letter fades.',
  'combat.regrown': 'The torn letter grows back — the golem is whole stone again.',
  'combat.staggered': 'Without a whole root, the golem staggers and cannot act.',
  'combat.blindMiss': 'The blinded golem gropes at the air and misses.',
  'combat.silentTurn': 'The silenced golem stands still.',
  'combat.chargeBlocked': 'The golem charges into the wall!',
  'combat.chargeHit': 'The golem hits Bezalel! (-{n} HP)',
  'combat.chargeMiss': 'The charge hits only air.',
  'combat.wallBroken': 'The wall shatters into tiles.',
  'combat.enemyDefeated': 'The golem collapses!',
  'combat.lost': 'Bezalel has fallen…',
  'combat.immune': 'Immune!',
  'combat.letterBack': 'You picked the letter {letter} up from the floor.',

  'lex.title': 'Book of Roots',
  'lex.subtitle': 'Roots you combine are written here for good. Click a root to fill it on the slate.',
  'lex.unknown': 'Undiscovered root',
  'lex.explore': 'Exploring',
  'lex.combat': 'Combat',
  'lex.letters': 'Letters gathered: {n} / 22',
  'lex.missing': 'Letters missing',
  'lex.use': 'Combine',

  'cat.CREATION': 'Creation',
  'cat.REVELATION': 'Revelation',
  'cat.MOTION': 'Motion',
  'cat.ELEMENT': 'Elements',
  'cat.SPIRIT': 'Spirit',
};

const TABLES: Record<Lang, Table> = { he: HE, en: EN };

export function t(lang: Lang, key: string, params: Record<string, string | number> = {}): string {
  if (key === 'raw') return String(params[lang] ?? '');
  const template = TABLES[lang][key] ?? TABLES.he[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_, name: string) => {
    const v = params[name];
    if (v === undefined) return `{${name}}`;
    // Words are stored in base form; show them with a final letter, dash-separated.
    if (name === 'word') return displayWord(String(v).split(''), '-');
    return String(v);
  });
}

export const tLine = (lang: Lang, line: LogLine) => t(lang, line.key, line.params);
