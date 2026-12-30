/**
 * Words taken out of a review before it is shown (owner, 2026-12-30): insults, sexual and violent words, in English,
 * Luganda and Swahili. Whole words only, so "skills", "class" and "Dickens" stay. What a parent needs to say
 * ("teachers beat children") is not in the list. Add a word: small letters, no spaces.
 */
const BAD = [
  // insults and swearing
  'fuck\\w*', 'motherfuck\\w*', 'shit', 'shits', 'shitty', 'bullshit', 'bitch', 'bitches', 'bastard', 'bastards',
  'asshole', 'assholes', 'arsehole', 'dickhead', 'cunt', 'cunts', 'idiot', 'idiots', 'idiotic', 'stupid', 'moron',
  'morons', 'imbecile', 'retard', 'retarded', 'nigger', 'niggers', 'nigga', 'faggot', 'faggots', 'whore', 'whores',
  'slut', 'sluts', 'prostitute', 'prostitutes',
  // sexual
  'pussy', 'penis', 'vagina', 'porn', 'porno', 'pornography', 'blowjob', 'boobs', 'horny',
  // violent
  'kill', 'kills', 'killed', 'killing', 'killer', 'murder', 'murders', 'murdered', 'murderer', 'murderers', 'stab',
  'stabbed', 'strangle', 'strangled', 'behead', 'beheaded', 'slaughter', 'slaughtered', 'rape', 'raped', 'rapist',
  'rapists', 'bomb', 'bombs',
  // Luganda and Swahili
  'kasiru', 'kasilu', 'musiru', 'musilu', 'omusiru', 'omusilu', 'basiru', 'basilu', 'abasiru', 'abasilu',
  'mbwa', 'embwa', 'malaya', 'malaaya', 'bamalaya', 'bamalaaya', 'kumanyoko', 'nyoko', 'mavi', 'mjinga', 'wajinga',
  'kutomba', 'tomba',
]; // prettier-ignore

/** Letters written as signs: "f*ck", "sh1t", "@sshole". A star or dot inside a word stands for any one letter. */
const LOOKS: Record<string, string> = { a: '[a@4]', e: '[e3]', i: '[i1!]', o: '[o0]', s: '[s$5]', u: '[uv]' };
const loose = (word: string) => {
  if (word.includes('\\')) return `f[u*v]ck\\w*`.replace(/^/, word.startsWith('mother') ? 'mother' : '');
  return [...word]
    .map((c, n) => {
      const look = LOOKS[c] ?? c;
      // Only inside, and only for vowels: "sh*t", "b*tch".
      return n > 0 && n < word.length - 1 && 'aeiou'.includes(c) ? `(?:${look}|\\*)+` : `${look}+`;
    })
    .join('');
};
const BAD_WORDS = new RegExp(`(?<![\\p{L}\\p{N}])(?:${BAD.map(loose).join('|')})(?![\\p{L}\\p{N}])`, 'giu');
const LINKS = /\b(?:https?:\/\/|www\.)\S+|\b[\w.+-]+@[\w-]+\.[a-z.]{2,}/gi;
/** Phone numbers: nine digits or more, with spaces or dashes between them. */
const PHONES = /\+?\d(?:[\s-]?\d){8,}/g;

/** The review without bad words, links, e-mail addresses and phone numbers; null when nothing is left. */
export function cleanReview(text: string | null | undefined): string | null {
  const t = (text ?? '')
    .replace(LINKS, '***')
    .replace(PHONES, '***')
    .replace(BAD_WORDS, '***')
    .replace(/\*{3}(?:[\s,.!?-]*\*{3})+/g, '***')
    .trim();
  return /[\p{L}\p{N}]/u.test(t) ? t : null;
}
