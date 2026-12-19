export type AuthorPart = { text: string; owner: boolean };

// Marks the profile owner's name in an author list, in forms such as
// "Karn, A.", "A. K. Karn", "K. Ramasubramanian" or "Ashish Karn".
export function splitOwnerName(authors: string, ownerName: string): AuthorPart[] {
  const surname =
    ownerName
      .trim()
      .split(/\s+/)
      .at(-1)
      ?.replace(/[^\p{L}-]/gu, '') ?? '';
  if (surname.length < 3) return [{ text: authors, owner: false }];
  const pattern = new RegExp(
    `(?<!\\p{L})(?:\\p{Lu}[\\p{L}]*\\.?\\s+)*${surname}(?:,\\s*(?:\\p{Lu}\\.\\s?)*\\p{Lu}\\.)?(?!\\p{L})`,
    'gu',
  );
  const parts: AuthorPart[] = [];
  let last = 0;
  for (const match of authors.matchAll(pattern)) {
    if (match.index > last) parts.push({ text: authors.slice(last, match.index), owner: false });
    parts.push({ text: match[0], owner: true });
    last = match.index + match[0].length;
  }
  if (last < authors.length) parts.push({ text: authors.slice(last), owner: false });
  return parts;
}

export function doiHref(doi: string) {
  const id = doi.trim().replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i, '');
  return id ? `https://doi.org/${encodeURIComponent(id)}` : '';
}
