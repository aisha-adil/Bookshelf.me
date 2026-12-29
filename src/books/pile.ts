/*
 * THE PILE (upright phones)
 * A bookcase is wide and a phone is narrow, so an upright phone shows the
 * books lying in a pile instead, over a blurred picture of the room, with a
 * sign hanging at the top that leads to the About page.
 *
 * It's not a second list. It's the same list as the scroll, already in
 * index.html; the .pile class makes style.css draw it differently. There's
 * no 3D here, so a phone never has to download Three.js.
 */

const list = document.querySelector<HTMLDialogElement>('#book-list')!

/** Shows the list as a pile */
export function showPile() {
  if (list.open) list.close() // the scroll was open when the phone was turned
  document.body.classList.remove('no-scene')
  document.body.classList.add('pile')
  // The open attribute shows a dialog as part of the page, not as a pop-up
  list.setAttribute('open', '')
}

/** Back to the room: the list is hidden again until the scroll is clicked */
export function hidePile() {
  if (!document.body.classList.contains('pile')) return
  document.body.classList.remove('pile')
  list.removeAttribute('open')
}

/** The hanging sign: the screen goes dark first, like the plaque's does */
export function setUpSign() {
  const sign = document.querySelector<HTMLAnchorElement>('.shop-sign a')!
  sign.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return // new tab: leave it alone
    e.preventDefault() // don't follow the link yet
    document.body.classList.add('leaving')
    setTimeout(() => {
      location.href = sign.href
    }, 600)
  })
  // Came back with the Back button: take the dark layer off again
  window.addEventListener('pageshow', () =>
    document.body.classList.remove('leaving'),
  )
}
