/**
 * Turns the 5 characters that mean something in HTML into their safe
 * "entity" forms, so text is always shown as text. Moved out of card.ts
 * because the book list needs it too.
 */
export function escape(text: string) {
  return text
    .replaceAll('&', '&amp;') // first, or it would re-escape the others
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
