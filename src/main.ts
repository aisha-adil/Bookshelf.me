// Entry point. Vite starts here and pulls in everything this file imports.
// For now it only loads the styles; the 3D shelf will live here later.
import './style.css'
import { startScene } from './scene'
import '@fontsource/monsieur-la-doulaise'
import '@fontsource/im-fell-english'

// ?render hides the page text, for clean screenshots of the room.
// location.search is the "?..." part of the address; URLSearchParams
// reads it, and .has('render') is true if ?render is there.
// querySelectorAll finds every <main> and <footer>, and the hidden
// attribute hides each one (like display: none).
if (new URLSearchParams(location.search).has('render'))
  document
    .querySelectorAll('main, footer')
    .forEach((el) => el.setAttribute('hidden', ''))

// Find the <canvas id="scene"> in index.html. querySelector<HTMLCanvasElement>
// tells TypeScript what kind of element to expect. It returns null if the
// element isn't there, so we only start the scene if it was found.

const canvas = document.querySelector<HTMLCanvasElement>('#scene')
if (canvas) startScene(canvas)
