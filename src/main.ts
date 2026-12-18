// Entry point. Vite starts here and pulls in everything this file imports.
// For now it only loads the styles; the 3D shelf will live here later.
import './style.css'
import { startScene } from './scene'
import '@fontsource/monsieur-la-doulaise'
import '@fontsource/im-fell-english'

const canvas = document.querySelector<HTMLCanvasElement>('#scene')
if (canvas) startScene(canvas)
