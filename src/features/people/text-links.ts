export type TextPart = { text: string; href?: string };

const LINK = /\b(?:https?:\/\/|www\.)[^\s<>"]+/gi;
const TRAILING = /[.,;:!?'"\]]+$/;

/** Splits plain text into text and link parts, so links typed in a description can be clicked. */
export function splitTextLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    const link = trimLink(match[0]);
    const href = linkHref(link);
    if (!href) continue;
    if (match.index > last) parts.push({ text: text.slice(last, match.index) });
    parts.push({ text: link, href });
    last = match.index + link.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

/** Drops sentence punctuation after a link, and a closing bracket that has no opening one in the link. */
function trimLink(link: string) {
  let result = link.replace(TRAILING, '');
  while (result.endsWith(')') && count(result, '(') < count(result, ')')) {
    result = result.slice(0, -1).replace(TRAILING, '');
  }
  return result;
}

function count(value: string, char: string) {
  return value.split(char).length - 1;
}

function linkHref(link: string) {
  try {
    const url = new URL(/^www\./i.test(link) ? `https://${link}` : link);
    if (url.username || url.password || !url.hostname.includes('.')) return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}
