import { escape } from './escape.ts'
import { type Book, hasTake } from './library.ts'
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
  return `<li>
    <button type="button" data-book="${escape(book.id)}">${escape(book.title)}</button>
    <p class="by">${escape(book.author)} · ${book.year}</p>
    ${review}
  </li>`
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
