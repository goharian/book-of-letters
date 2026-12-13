/**
 * Hebrew letter utilities.
 *
 * Every comparison in the game is done on the *base* form of a letter, so
 * ן and נ (or ף and פ) are the same letter for the rules. The final form is
 * only a matter of display: the last letter of a word is drawn in its final form.
 */

export const ALPHABET = 'אבגדהוזחטיכלמנסעפצקרשת'.split('');

/** base form -> final form */
export const FINAL_FORMS: Readonly<Record<string, string>> = {
  כ: 'ך',
  מ: 'ם',
  נ: 'ן',
  פ: 'ף',
  צ: 'ץ',
};

const FINAL_TO_BASE: Readonly<Record<string, string>> = Object.fromEntries(
  Object.entries(FINAL_FORMS).map(([base, fin]) => [fin, base]),
);

/** Transliteration shown above letters in the English (international) mode. */
export const TRANSLIT: Readonly<Record<string, string>> = {
  א: 'ʾ', ב: 'B', ג: 'G', ד: 'D', ה: 'H', ו: 'W', ז: 'Z', ח: 'Ḥ', ט: 'Ṭ', י: 'Y', כ: 'K',
  ל: 'L', מ: 'M', נ: 'N', ס: 'S', ע: 'ʿ', פ: 'P', צ: 'Ts', ק: 'Q', ר: 'R', ש: 'Sh', ת: 'T',
};

/** Letter names, used by the Lexicon and by screen readers. */
export const LETTER_NAMES: Readonly<Record<string, { he: string; en: string }>> = {
  א: { he: 'אָלֶף', en: 'Alef' }, ב: { he: 'בֵּית', en: 'Bet' }, ג: { he: 'גִּימֶל', en: 'Gimel' },
  ד: { he: 'דָּלֶת', en: 'Dalet' }, ה: { he: 'הֵא', en: 'He' }, ו: { he: 'וָו', en: 'Vav' },
  ז: { he: 'זַיִן', en: 'Zayin' }, ח: { he: 'חֵית', en: 'Het' }, ט: { he: 'טֵית', en: 'Tet' },
  י: { he: 'יוֹד', en: 'Yod' }, כ: { he: 'כַּף', en: 'Kaf' }, ל: { he: 'לָמֶד', en: 'Lamed' },
  מ: { he: 'מֵם', en: 'Mem' }, נ: { he: 'נוּן', en: 'Nun' }, ס: { he: 'סָמֶךְ', en: 'Samekh' },
  ע: { he: 'עַיִן', en: 'Ayin' }, פ: { he: 'פֵּא', en: 'Pe' }, צ: { he: 'צָדִי', en: 'Tsadi' },
  ק: { he: 'קוֹף', en: 'Qof' }, ר: { he: 'רֵישׁ', en: 'Resh' }, ש: { he: 'שִׁין', en: 'Shin' },
  ת: { he: 'תָּו', en: 'Tav' },
};

export function toBase(letter: string): string {
  return FINAL_TO_BASE[letter] ?? letter;
}

export function isHebrewLetter(ch: string): boolean {
  return ALPHABET.includes(toBase(ch));
}

/** Canonical lookup key of a word: its letters in base form, joined. */
export function rootKey(letters: readonly string[]): string {
  return letters.map(toBase).join('');
}

/**
 * Letters as they should be drawn: the last present letter takes its final form.
 * Empty slots (null) stay empty.
 */
export function toDisplay(letters: readonly (string | null)[]): (string | null)[] {
  const out = letters.map((l) => (l === null ? null : toBase(l)));
  // Only a complete word gets a final letter: "אב_" is not a word yet.
  if (out.length > 0 && out.every((l) => l !== null)) {
    const last = out.length - 1;
    out[last] = FINAL_FORMS[out[last] as string] ?? out[last];
  }
  return out;
}

export function displayWord(letters: readonly string[], sep = ''): string {
  return toDisplay(letters).join(sep);
}

export function translit(letters: readonly (string | null)[]): string {
  return letters.map((l) => (l === null ? '_' : TRANSLIT[toBase(l)] ?? '?')).join('-');
}
