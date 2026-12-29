/** Short names that stay in capitals. */
const CAPITALS = new Set(
  'SS SSS PS CS CU COU RC SDA UMEA YMCA YWCA KCCA UCU KIU MUBS IUIU UTC PTC NTC ICT UNEB NCHE UPDF UPE USE UK USA'.split(
    ' ',
  ),
);
const SMALL = new Set(['of', 'and', 'the', 'for', 'in', 'at', 'on', 'to', 'with', 'by']);

/**
 * "SANDMART SECONDARY SCHOOL" and "sandmart secondary school" become "Sandmart Secondary School" (owner, 2026-12-29).
 * A name that already mixes capitals and small letters is left as it was typed. So is one short word ("MUBS").
 */
export function niceName(name: string): string {
  const loud = name === name.toUpperCase();
  if (!loud && name !== name.toLowerCase()) return name;
  if (loud && !/\s/.test(name.trim()) && name.trim().length <= 6) return name;
  let first = true;
  return name.replace(/[\p{L}\p{N}][\p{L}\p{N}'’.]*/gu, (word) => {
    const letters = word.replace(/[^\p{L}]/gu, '').toUpperCase();
    const start = first;
    first = false;
    // Initials ("S.S.", "ST. MARY'S S.S") and Roman numerals too.
    if (
      CAPITALS.has(letters) ||
      /^(\p{L}\.)+\p{L}?$/u.test(word) ||
      /^(II|III|IV|VI|VII|VIII|IX)$/.test(letters)
    )
      return word.toUpperCase();
    const low = word.toLowerCase();
    if (!start && SMALL.has(low)) return low;
    // The first letter, and the one after O' or D' ("O'Brien"), not the s of "Joseph's".
    return low
      .replace(/^\p{L}/u, (l) => l.toUpperCase())
      .replace(/^([OD]['’])(\p{L})/u, (_, a: string, b: string) => a + b.toUpperCase());
  });
}
