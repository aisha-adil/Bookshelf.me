import type { Book } from './books'
import { RATING_LABELS, RATING_MEANINGS, RATING_ORDER } from './ratings'
import { sealSvg } from './seal'

/*
 * THE REVIEW CARD
 * A long, narrow, off-white hard card: title, the author · year ·
 * category line, your take handwritten on ruled lines, a printed
 * checklist of ratings with yours ticked in ink, and a kraft-paper band
 * at the foot with the wax seal and your signature.
 *
 * It's plain HTML, not 3D: text stays sharp, it can be selected and read
 * aloud by screen readers, and CSS can animate it.
 *
 * It lives in a <dialog>, an HTML element made for pop-ups. Opened with
 * showModal() it:
 *   - sits above everything, with a dim layer behind it (::backdrop)
 *   - keeps keyboard focus inside it, so Tab can't wander off behind
 *   - closes itself when Esc is pressed
 */

/** Sets up the card once. Returns a function that opens it for a book. */
export function createCard() {
  const dialog = document.createElement('dialog')
  dialog.className = 'review'
  // aria-labelledby: screen readers announce the dialog by the text of the
  // element with this id (the title), e.g. "Jane Eyre, dialog"
  dialog.setAttribute('aria-labelledby', 'review-title')
  document.body.append(dialog)

  // A click on the dim area outside the card lands on the <dialog> itself
  // (the card is a child inside it), so e.target === dialog means "outside"
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close()
  })

  /**
   * Fills the card for one book and opens it.
   * from: where the book is on screen, in pixels, so the card can fly
   * out from it.
   */
  return function show(book: Book, from: { x: number; y: number }) {
    const speechless = book.rating === 'speechless'
    // The 5 printed boxes. Speechless isn't one of them: it's written
    // across all five instead (your idea), so we leave it off the list.
    // .filter keeps only the items where the function returns true.
    const boxes = RATING_ORDER.filter((r) => r !== 'speechless')
      .map(
        (r) => `<li title="${RATING_MEANINGS[r]}">
          <span class="box">${r === book.rating ? TICK : ''}</span>${RATING_LABELS[r]}
        </li>`,
      )
      .join('') // join the array of strings into one long string

    /*
     * innerHTML replaces everything inside the dialog with this HTML.
     * The `...${x}...` is a template string: ${x} drops a value in.
     * escape() makes sure a title like "Pride & Prejudice" or a take
     * with < in it shows as text instead of being read as HTML.
     */
    // tabindex="-1" + autofocus on the card: when the dialog opens, focus
    // goes to the card itself instead of the × button, so no focus ring
    // flashes on the ×. Keyboard users can still Tab to it.
    dialog.innerHTML = `
      <article class="card" tabindex="-1" autofocus>
        <button class="close" type="button" aria-label="Close">×</button>
        <h2 id="review-title">${escape(book.title)}</h2>
        <p class="meta">${escape(book.author)} · ${book.year} · ${escape(book.category)}</p>
        <p class="dots" aria-hidden="true">· · ✦ · ·</p>
        <p class="take">${escape(book.take)}</p>
        <ul class="rates" aria-label="Rating: ${RATING_LABELS[book.rating]}">
          ${boxes}
          ${speechless ? '<li class="scrawl" aria-hidden="true">Speechless</li>' : ''}
        </ul>
        <div class="band">${sealSvg(book.rating)}<p class="sign">— Ash</p></div>
      </article>`

    dialog
      .querySelector('.close')!
      .addEventListener('click', () => dialog.close())

    // CSS custom properties ("variables") can be set from code. The
    // fly-in animation in style.css starts the card at --from-x/--from-y,
    // measured from the middle of the window, where the book is.
    dialog.style.setProperty('--from-x', `${from.x - window.innerWidth / 2}px`)
    dialog.style.setProperty('--from-y', `${from.y - window.innerHeight / 2}px`)
    dialog.showModal()
  }
}

// The ink tick: one hand-drawn stroke. style.css animates it being drawn.
const TICK =
  '<svg class="tick" viewBox="0 0 26 26" aria-hidden="true"><path d="M4 14c3 2 5 5 6 8 4-9 9-15 15-20"/></svg>'

/**
 * Turns the 5 characters that mean something in HTML into their safe
 * "entity" forms, so text is always shown as text.
 */
function escape(text: string) {
  return text
    .replaceAll('&', '&amp;') // first, or it would re-escape the others
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}
