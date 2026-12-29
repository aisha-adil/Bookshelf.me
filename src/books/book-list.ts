import { type Book, books } from './library'

/*
 * THE BOOK LIST (the unrolled scroll)
 * The list itself is already in index.html: it was written there when the
 * site was built. This file only makes it work: opening, closing, and
 * opening a book's card when its title is clicked.
 */

// What a function that opens a review card looks like: it takes a book and
// a spot on the screen, and returns nothing (void). fromPages = true when it
// comes out of an open book. The ? means you can leave that one out.
export type ShowCard = (
  book: Book,
  from: { x: number; y: number },
  fromPages?: boolean,
) => void

/** Sets the list up once. Returns a function that opens it. */
export function setUpBookList(showCard: ShowCard) {
  const dialog = document.querySelector<HTMLDialogElement>('#book-list')!

  // One listener for everything in the list, instead of one per book.
  // Clicks "bubble": a click on a button also reaches every element around
  // it, so the dialog hears them all. This is called event delegation.
  dialog.addEventListener('click', (e) => {
    const clicked = e.target as HTMLElement
    // On the dim area outside the parchment, or on the ×
    if (clicked === dialog || clicked.closest('.close')) {
      dialog.close()
      return
    }
    // closest() walks up from the clicked element to the nearest match.
    // dataset.book reads the data-book="..." attribute.
    const button = clicked.closest<HTMLElement>('[data-book]')
    const book = books.find((b) => b.id === button?.dataset.book)
    if (!button || !book) return
    // Fly the card out of the title. getBoundingClientRect() = where an
    // element is on screen right now, in pixels.
    const box = button.getBoundingClientRect()
    showCard(book, {
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
    })
  })

  const open = () => dialog.showModal()
  // The hidden button in index.html, for keyboards and screen readers
  document.querySelector('#open-list')!.addEventListener('click', open)
  return open
}

/**
 * Turns the page into the plain list, for devices that can't draw the
 * 3D room. style.css does the rest through the .no-scene class.
 */
export function showPlainList() {
  document.body.classList.add('no-scene')
  // The open attribute shows a dialog as part of the page instead of as a
  // pop-up: no dim layer, nothing behind it blocked
  document.querySelector('#book-list')!.setAttribute('open', '')
}
