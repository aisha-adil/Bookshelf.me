import data from './books.json' with { type: 'json' }
import { type Rating, RATING_LABELS } from './ratings.ts'

/*
 * THE LIBRARY: books.json as plain data, with no 3D
 * This used to sit in books.ts, but books.ts loads Three.js. The book list,
 * the review card and the build step only need titles and takes, so the data
 * now lives here, where anything can use it without downloading a 3D engine.
 */

/*
 * The shape of one entry in books.json. An "interface" describes an
 * object's fields and their types. The ? after a name = optional.
 */
export interface Book {
  id: string // short, unique, lowercase-with-dashes. Becomes the page URL later.
  title: string
  author: string
  year: number // year first published
  category: string // e.g. "Dark academia". Books of a category stand together.
  rating: Rating
  take: string // your review text
  leather?: string // spine colour as a hex code. Leave out for a random one.
}

/*
 * Vite lets us import a .json file directly: `data` is the parsed array.
 * TypeScript only sees plain strings in it, so "as Book[]" tells it to
 * treat the list as Books (it trusts us; the check below makes sure).
 */
export const books = data as Book[]

// Catch mistakes in books.json early, with a clear message in the console
// (F12 in the browser, or PowerShell when building).
for (const book of books) {
  if (!(book.rating in RATING_LABELS))
    console.warn(
      `books.json: "${book.title}" has unknown rating "${book.rating}"`,
    )
}

// Leathers for books without a "leather" colour (same set as the fillers)
const LEATHER = ['#5a1a14', '#1f3a2a', '#1c2640', '#7a5230', '#3d1f33']

/** A book's leather colour, the same one on the shelf and in the pile. */
export function leatherOf(book: Book) {
  // ?? = "if this is missing, use what's on the right". The length of the id
  // never changes, so the same book gets the same colour every time.
  return book.leather ?? LEATHER[book.id.length % LEATHER.length]
}

/**
 * Has this book got a real take yet? Empty takes and the "Sample entry"
 * placeholders don't count. The list and the Google data use this, so an
 * unfinished book never claims a rating you haven't actually given it.
 */
export function hasTake(book: Book) {
  // trim() cuts spaces off both ends, so a take of "  " counts as empty
  return book.take.trim() !== '' && !book.take.startsWith('Sample entry')
}
