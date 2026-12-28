/*
 * RATINGS
 * Shared by the review card (card.ts) and the About page (about.ts).
 * Kept apart from books.ts on purpose: books.ts loads Three.js, and the
 * About page shouldn't download a 3D engine just to show a list.
 */

/*
 * The six ratings, as short keys. In books.json you write the key, e.g.
 * "rating": "worth". A "union type" (A | B | C) means the value must be
 * exactly one of these strings; TypeScript flags a typo like "wroth".
 */
export type Rating =
  'dont-touch' | 'hours' | 'read' | 'worth' | 'best' | 'speechless'

// What each key shows as on the review card. Record<Rating, string> = an
// object with one string for EVERY rating key; leave one out and tsc fails.
export const RATING_LABELS: Record<Rating, string> = {
  'dont-touch': "Don't touch it",
  hours: "Hours I'll never get back",
  read: 'Read it',
  worth: 'Worth reading',
  best: 'Best read of your life',
  speechless: 'Speechless',
}

// The one-line meaning of each rating, shown when you hover a rating on
// the card and listed on the About page. DRAFTS except "Don't touch it",
// which is yours: rewrite the others in your own words.
export const RATING_MEANINGS: Record<Rating, string> = {
  'dont-touch': "Nope, dont't touch, don’t even think about it.",
  hours:
    'I finished it so you don’t have to, I regret continuing after somewehre in there',
  read: 'It did its job. No regrets, no fireworks.',
  worth: 'Good enough that I’d lend you my copy.',
  best: 'Drop whatever you’re reading.',
  speechless: 'I still don’t have words.',
}

// The ratings in order, worst to best: the card's checklist uses this.
// Object.keys gives the keys of an object as an array of strings.
export const RATING_ORDER = Object.keys(RATING_LABELS) as Rating[]
