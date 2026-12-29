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
    // On the dim area outside the parchment, or on the ×. Only when it's a
    // pop-up (:modal): as a pile or a plain list there's nothing to close.
    if (
      dialog.matches(':modal') &&
      (clicked === dialog || clicked.closest('.close'))
    ) {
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
    const from = {
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
    }
    if (!document.body.classList.contains('pile')) {
      showCard(book, from)
      return
    }
    // In the pile, the book slides out first (.out in style.css moves it) and
    // the card follows a moment later. toggle isn't needed: adding a class
    // that's already there does nothing, so a double tap is harmless.
    const spine = button.closest('li')!
    if (spine.classList.contains('out')) return
    spine.classList.add('out')
    setTimeout(() => showCard(book, from, true), 280)
  })

  // The card closed: whichever book was out slides back into the pile
  document
    .querySelector('dialog.review')!
    .addEventListener('close', () =>
      dialog.querySelector('li.out')?.classList.remove('out'),
    )

  const open = () => {
    if (!dialog.open) dialog.showModal() // it's an error to open it twice
  }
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
