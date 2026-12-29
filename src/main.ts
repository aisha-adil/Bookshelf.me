// Entry point. Vite starts here and pulls in everything this file imports.
// Importing a CSS file from JavaScript is a Vite feature: Vite adds the
// styles to the page for us.
import './styles/style.css'
import { setUpBookList, showPlainList } from './books/book-list'
import { createCard } from './books/card'
import { hidePile, setUpSign, showPile } from './books/pile'
// Fontsource packages: importing them adds the font files to the site, so
// the fonts load from our own server instead of Google's
import '@fontsource/monsieur-la-doulaise'
import '@fontsource/im-fell-english'
import '@fontsource/homemade-apple' // your handwriting font: takes + signature

// ?render hides the page text, for clean screenshots of the room.
// location.search is the "?..." part of the address; URLSearchParams
// reads it, and .has('render') is true if ?render is there.
// querySelectorAll finds <main> and the loading line, and the hidden
// attribute hides each one (like display: none).
if (new URLSearchParams(location.search).has('render'))
  document
    .querySelectorAll('main, #loading')
    .forEach((el) => el.setAttribute('hidden', ''))

// The card and the list are plain HTML, so they're ready straight away,
// before (or without) the 3D room.
const showCard = createCard()
const openList = setUpBookList(showCard)

// Find the <canvas id="scene"> in index.html. querySelector<HTMLCanvasElement>
// tells TypeScript what kind of element to expect. The ! says "it's there".
const canvas = document.querySelector<HTMLCanvasElement>('#scene')!

/*
 * An import at the top of a file loads before anything runs. import() with
 * brackets is different: it downloads the file only when this line is
 * reached, and gives back a Promise ("I'll have it for you later"). Vite
 * sees it and puts scene.ts, and all of Three.js, in a separate file. So
 * the page appears first and the heavy part follows.
 *   .then(...)    runs when the download has finished
 *   .catch(...)   runs if anything failed: the download, or WebGL itself
 *   .finally(...) runs either way
 */
let started = false // has the room been asked for yet?
let broken = false // could it not start?
function showRoom() {
  if (broken) showPlainList()
  if (started) return // it's already there, or on its way
  started = true
  import('./room/scene')
    .then(({ startScene }) => {
      startScene(canvas, showCard, openList)
      canvas.classList.add('ready') // style.css fades the room in
    })
    .catch((error) => {
      console.error('The 3D room could not start:', error)
      broken = true
      // The phone may have been turned upright while it was loading
      if (!upright.matches) showPlainList()
    })
    .finally(() => document.querySelector('#loading')!.remove())
}

/*
 * Which of the two does this screen get? matchMedia checks a CSS media query
 * from JavaScript. max-aspect-ratio: 4/5 = the width is at most 4/5 of the
 * height, so an upright phone or tablet. 'change' fires when the answer
 * changes, which is when someone turns their phone.
 */
const upright = window.matchMedia('(max-aspect-ratio: 4/5)')
function choose() {
  if (upright.matches) {
    showPile()
  } else {
    hidePile()
    showRoom()
  }
}
setUpSign()
upright.addEventListener('change', choose)
choose()
