import { escape } from './escape.ts'
import { type Book, hasTake, leatherOf } from './library.ts'
import { RATING_LABELS, RATING_ORDER } from './ratings.ts'

/*
 * WRITES THE BOOK LIST, TWICE
 * Both functions take the books and return a string:
 *   listHtml: the list as HTML, for people and screen readers
 *   listJsonLd: the same list as JSON-LD, for Google
 * They run while the site is being BUILT (see vite.config.ts), not in the
 * visitor's browser, so there's no document or window to use here. That's
 * why they build strings instead of creating elements.
 */

const SITE = 'https://bookshelf-ash.vercel.app/'

/** The list as HTML: a heading per category, then its books. */
export function listHtml(books: Book[]) {
  // A Set keeps only one of each value, so this is every category once.
  // [...set] turns it back into an array, and sort() puts it in A-Z order,
  // the same order the shelves use.
  const categories = [...new Set(books.map((b) => b.category))].sort()

  return categories
    .map((category) => {
      const items = books
        .filter((b) => b.category === category)
        .map(itemHtml) // itemHtml runs once for each book
        .join('')
      return `<h3>${escape(category)}</h3><ul>${items}</ul>`
    })
    .join('')
}

/** One book in the list. The button opens the book's review card. */
function itemHtml(book: Book) {
  // Condition ? a : b = "if the condition is true use a, otherwise b".
  // No take yet: show the title and author only.
  const review = hasTake(book)
    ? `<p class="rated">${RATING_LABELS[book.rating]}</p>
       <p class="said">${escape(book.take)}</p>`
    : ''
  // data-book is a "data attribute": your own label on an element, which
  // book-list.ts reads to know which book was clicked
  return `<li style="${pileStyle(book)}">
    <button type="button" data-book="${escape(book.id)}"><span>${escape(book.title)}</span></button>
    <p class="by">${escape(book.author)} · ${book.year}</p>
    ${review}
  </li>`
}

/**
 * How this book lies in the phone's pile (see "The pile" in style.css): its
 * colour, how thick and how long it is, and how far it's pushed to one side.
 * They're CSS variables, so the scroll, which doesn't use them, ignores them.
 */
function pileStyle(book: Book) {
  // A made-up number from the letters of the id: looks random, but it's the
  // same on every build, so the pile doesn't change by itself.
  // charCodeAt gives a letter's number; >>> 0 keeps the total positive.
  let n = 7
  for (const letter of book.id) n = (n * 31 + letter.charCodeAt(0)) >>> 0
  // % gives the remainder of a division: n % 19 is a number from 0 to 18
  const long = book.title.length > 24 ? 10 : 0 // room for a title on 2 lines
  const thick = 46 + (n % 19) + long // pixels. Under 44 is hard to tap.
  const wide = 86 + ((n >>> 5) % 11) // % of the pile's width
  const shift = ((n >>> 9) % 15) - 7 // -7 to 7 pixels
  return `--leather:${escape(leatherOf(book))};--thick:${thick}px;--wide:${wide}%;--shift:${shift}px`
}

/**
 * The list as JSON-LD. The names (@type, itemListElement...) aren't ours:
 * they come from schema.org, the vocabulary search engines agreed on.
 */
export function listJsonLd(books: Book[]) {
  const ash = { '@type': 'Person', name: 'Ash', url: `${SITE}about/` }

  const data = {
    '@context': 'https://schema.org', // which vocabulary these words are from
    '@type': 'ItemList',
    name: 'Bookshelf · Ash',
    url: SITE,
    numberOfItems: books.length,
    itemListElement: books.map((book, i) => ({
      '@type': 'ListItem',
      position: i + 1, // lists for people start at 1, arrays start at 0
      item: {
        '@type': 'Book',
        name: book.title,
        author: { '@type': 'Person', name: book.author },
        datePublished: String(book.year),
        genre: book.category,
        // ...(condition && {...}) adds these fields only if the condition
        // is true. Spreading `false` adds nothing.
        ...(hasTake(book) && {
          review: {
            '@type': 'Review',
            author: ash,
            reviewBody: book.take,
            reviewRating: {
              '@type': 'Rating',
              ratingValue: ratingNumber(book),
              worstRating: 1,
              bestRating: 5,
              alternateName: RATING_LABELS[book.rating],
            },
          },
        }),
      },
    })),
  }
  // JSON.stringify turns the object into text. Inside a <script> tag, a
  // take containing "</script>" would end the tag early, so every < is
  // written as \u003c, which JSON reads back as <.
  return JSON.stringify(data).replaceAll('<', '\\u003c')
}

/** Google wants a number. Worst = 1, best = 5, and Speechless = 5 too. */
function ratingNumber(book: Book) {
  // indexOf gives the rating's place in the worst-to-best list, from 0.
  // Speechless is 6th in that list, so Math.min caps it at 5.
  return Math.min(RATING_ORDER.indexOf(book.rating) + 1, 5)
}
