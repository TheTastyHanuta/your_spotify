import { escapeRegExp } from "./misc";

// Letters without a separate accent, and apostrophes, as people type them
const TYPED: Record<string, string> = {
  æ: "ae",
  œ: "oe",
  ß: "ss",
  ø: "o",
  đ: "d",
  ð: "d",
  ł: "l",
  ı: "i",
  þ: "th",
  "’": "'",
  "‘": "'",
};

// Lowercase, without accents. NFC puts Korean and Japanese letters, which NFD
// takes apart too, back together.
export const foldText = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC")
    .replace(/[æœßøđðłıþ’‘]/g, (letter) => TYPED[letter]!);

// Every way to write a folded letter: "e" → "éèêÉ…". Up to U+1FFF are all
// alphabets with accented letters.
const WRITTEN = new Map<string, string>();
for (const letter of [
  ...Array.from({ length: 0x2000 - 0xc0 }, (_, i) =>
    String.fromCharCode(0xc0 + i),
  ),
  "’",
  "‘",
]) {
  const folded = foldText(letter);
  if (folded && folded !== letter) {
    WRITTEN.set(folded, (WRITTEN.get(folded) ?? "") + letter);
  }
}

// Finds names holding the query whatever their case and accents: "beyonce"
// finds "Beyoncé", "coeur" finds "Cœur"
export const nameHolding = (query: string) => {
  const folded = foldText(query).replace(/ae|oe|ss|th|[^]/gu, (part) => {
    const letters = [...part]
      .map((l) =>
        WRITTEN.has(l) ? `[${l}${WRITTEN.get(l)}]` : escapeRegExp(l),
      )
      .join("");
    return part.length === 2 && WRITTEN.has(part)
      ? `(?:${letters}|[${WRITTEN.get(part)}])`
      : letters;
  });
  // Also as typed: folding takes some letters apart (Hindi, "≠"), and leaves
  // nothing of a query of accents only, which would match every name
  return new RegExp(
    [escapeRegExp(query), folded].filter(Boolean).join("|"),
    "i",
  );
};

// How many results of each kind (songs, albums, artists) a search returns. A
// three-letter search matches thousands of items, megabytes the popup cannot
// show anyway.
export const SEARCH_LIMIT = 20;

// Lower is better: the whole name, its start, the start of a word, anywhere.
const matchRank = (name: string, query: string) => {
  const n = foldText(name);
  const q = foldText(query);
  if (n === q) {
    return 0;
  }
  if (n.startsWith(q)) {
    return 1;
  }
  // shortcut: only a space starts a word, add punctuation if "(feat" ever matters
  if (n.includes(` ${q}`)) {
    return 2;
  }
  return 3;
};

// The best matches first, shorter names first among equals. Exact matches are
// never cut, so typing a whole name finds every item called that, even when
// more than the limit share it.
export const bestNameMatches = <T extends { name: string }>(
  items: T[],
  query: string,
  limit = SEARCH_LIMIT,
) =>
  items
    .map((item) => ({ item, rank: matchRank(item.name, query) }))
    .sort((a, b) => a.rank - b.rank || a.item.name.length - b.item.name.length)
    .filter(({ rank }, index) => index < limit || rank === 0)
    .map(({ item }) => item);
