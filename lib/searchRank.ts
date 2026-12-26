/** "hinges" and "hinge", "brushes" and "brush" are the same word. */
const singular = (w: string) =>
  /(ch|sh|x)es$/.test(w) ? w.slice(0, -2) : w.length > 3 && /[^s]s$/.test(w) ? w.slice(0, -1) : w;
const wordsOf = (s: string) => (s.toLowerCase().match(/[a-z0-9.]+/g) || []).map(singular);
const endsWith = (list: string[], end: string[]) =>
  list.length >= end.length && end.every((w, i) => w === list[list.length - end.length + i]);

/**
 * How well a product is what was searched for: higher comes first.
 * What it is counts most: its sub-category ("Cement"), then the last words of its name before "with", "for" or a bracket.
 * So "Claw Hammer with Handle" is a hammer, and "Cement Base Tile Adhesive" is not cement.
 */
export function searchRank(query: string, name: string, sub = ''): number {
  // Sizes say which one, not what it is
  const typed = wordsOf(query).filter((w) => !/\d/.test(w));
  if (!typed.length) return 0;
  const kinds = sub.split(/[&,()/]/).map(wordsOf).filter((k) => k.length); // "Wires & Cables" is two kinds
  const subWords = wordsOf(sub);
  const main = name.split(/\s(?:with|for|without)\s|[(,]|\s-\s/i)[0];
  const mainWords = wordsOf(main);
  const nameWords = wordsOf(name);

  const has = (list: string[]) => typed.every((w) => list.includes(w));
  const starts = (list: string[]) => typed.every((w) => list.some((s) => s === w || (w.length > 2 && s.startsWith(w))));

  let rank = 0;
  if (kinds.some((k) => k.length === typed.length && endsWith(k, typed))) rank += 10;
  else if (has(subWords)) rank += 5;
  else if (starts(subWords)) rank += starts(nameWords) && !has(nameWords) ? 6 : 4; // 6: "ply" for "Plywood"
  if (main.split('/').some((part) => endsWith(wordsOf(part), typed))) rank += 4;
  if (has(mainWords)) rank += 2;
  if (has(nameWords)) rank += 1;
  return rank;
}
