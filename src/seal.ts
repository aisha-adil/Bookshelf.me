/*
 * WAX SEALS
 * One seal per rating: a colour and a symbol, drawn as SVG. SVG (Scalable
 * Vector Graphics) describes a picture as shapes and lines instead of
 * pixels, so it stays sharp at any size. It's written like HTML tags:
 *   <path d="...">   a line or outline. d is a list of pen moves:
 *                    M x y = move to, L = line to, C / Q = curve to,
 *                    h / v = horizontal / vertical line, z = close it
 *   <circle>         cx, cy = centre, r = radius
 *   viewBox="0 0 100 100"  the drawing's own grid is 100 × 100,
 *                    whatever size it's shown at
 */
import type { Rating } from './ratings'

interface Seal {
  dark: string // the wax colour at the edges
  light: string // the shine where the light hits
  symbol: string // the SVG drawn on top, pressed into the wax
}

export const SEALS: Record<Rating, Seal> = {
  // A crack: black wax
  'dont-touch': {
    dark: '#1a1512',
    light: '#3a302a',
    symbol:
      '<path d="M50 26 L44 44 L56 52 L46 74" stroke="#000" stroke-width="4" fill="none"/>',
  },
  // An hourglass: grey wax
  hours: {
    dark: '#5a5a5e',
    light: '#7a7a80',
    symbol:
      '<path d="M38 30h24M38 70h24M40 30c0 14 20 14 20 20s-20 6-20 20M60 30c0 14-20 14-20 20s20 6 20 20" stroke="#2a2a2e" stroke-width="3.5" fill="none"/>',
  },
  // A tick: brown wax
  read: {
    dark: '#6a4426',
    light: '#8a5e36',
    symbol:
      '<path d="M36 52l10 10 20-24" stroke="#3a2210" stroke-width="5" fill="none" stroke-linecap="round"/>',
  },
  // An open book: red wax
  worth: {
    dark: '#7a1414',
    light: '#a02424',
    symbol:
      '<path d="M30 40c8-4 14-4 20 2 6-6 12-6 20-2v26c-8-4-14-4-20 2-6-6-12-6-20-2z" fill="none" stroke="#4a0808" stroke-width="3.5"/><path d="M50 42v26" stroke="#4a0808" stroke-width="3"/>',
  },
  // A star: gold wax
  best: {
    dark: '#b8862a',
    light: '#dcae4a',
    symbol:
      '<path d="M50 28l6 15h16l-13 10 5 16-14-10-14 10 5-16-13-10h16z" fill="#7a5410"/>',
  },
  // A quill (your pick): purple wax
  speechless: {
    dark: '#4a2a80',
    light: '#6a44a8',
    symbol:
      '<path d="M72.7 25.4Q71.7 23.2 72.5 22.6M72.7 25.4Q74.6 26.2 74.7 25.4M71.4 26.8Q70.3 23.7 71.0 22.3M71.4 26.8Q73.9 27.6 74.6 26.8M70.1 28.2Q69.0 24.4 69.6 22.3M70.1 28.2Q73.1 29.0 74.3 28.3M68.8 29.5Q67.6 25.2 68.2 22.5M68.8 29.5Q72.2 30.4 73.9 29.7M67.5 30.9Q66.3 26.1 66.8 22.9M67.5 30.9Q71.3 31.8 73.3 31.1M66.2 32.3Q64.9 27.0 65.4 23.4M66.2 32.3Q70.3 33.2 72.6 32.5M64.8 33.7Q63.6 28.1 64.1 24.1M64.8 33.7Q69.2 34.6 71.8 33.9M63.5 35.1Q62.3 29.2 62.7 24.9M63.5 35.1Q68.1 36.0 70.9 35.3M62.2 36.5Q60.9 30.4 61.4 25.9M62.2 36.5Q67.0 37.4 69.9 36.6M60.9 37.8Q59.6 31.6 60.0 27.0M60.9 37.8Q65.7 38.8 68.8 38.0M59.6 39.2Q64.5 40.2 67.6 39.4M58.3 40.6Q63.2 41.5 66.3 40.8M57.0 42.0Q55.7 35.8 56.1 31.2M57.0 42.0Q61.8 42.9 64.8 42.2M55.7 43.4Q54.4 37.3 54.8 33.0M55.7 43.4Q60.4 44.3 63.3 43.6M54.4 44.8Q53.1 39.0 53.6 34.8M54.4 44.8Q58.9 45.7 61.6 44.9M53.1 46.2Q51.8 40.7 52.3 36.8M51.8 47.5Q50.5 42.4 51.1 39.0M51.8 47.5Q55.8 48.4 58.0 47.7M50.5 48.9Q49.3 44.3 49.8 41.3M50.5 48.9Q54.1 49.8 56.0 49.1M49.2 50.3Q48.0 46.2 48.6 43.7M49.2 50.3Q52.4 51.2 53.9 50.4M47.8 51.7Q46.8 48.2 47.4 46.4M47.8 51.7Q50.7 52.6 51.7 51.8M46.5 53.1Q45.5 50.3 46.2 49.3M46.5 53.1Q48.8 53.9 49.3 53.1M45.2 54.5Q44.3 52.7 45.1 52.5M45.2 54.5Q46.8 55.3 46.6 54.5" stroke="#2a1450" stroke-width="1.9" stroke-linecap="round" fill="none"/><path d="M74 24L40 60" stroke="#2a1450" stroke-width="1.6"/><path d="M74 24L41 59" stroke="#7a58b8" stroke-width=".8"/><path d="M40.5 59.5L34 66" stroke="#2a1450" stroke-width="3.2" stroke-linecap="round"/><path d="M34.5 65.5C33 68 30 71 25.5 76.5C30 73 33 71 36 67.5Z" fill="#2a1450" stroke="#2a1450" stroke-width="1.4" stroke-linejoin="round"/><path d="M29.5 72.5l2.8-2.8" stroke="#7a58b8" stroke-width=".9"/>',
  },
}

// The wavy outline of a blob of melted wax (pen moves on the 100 × 100 grid)
const BLOB =
  'M50 6c8 0 10 5 17 7s12 2 15 9-1 11 1 17 7 9 4 17-8 7-11 13-1 12-8 15-11-2-18 0-11 7-18 5-6-8-12-11-11-1-14-8 2-11 0-17-7-9-4-16 8-6 11-12 1-12 8-14 11 2 18-1 8-4 9-4z'

let count = 0 // each seal needs its own gradient id on the page

/**
 * The SVG markup for one seal: the wax blob filled with a round gradient
 * (light near the top-left, dark at the edges, so it looks domed), a
 * pressed ring, and the rating's symbol.
 */
export function sealSvg(rating: Rating): string {
  const { dark, light, symbol } = SEALS[rating]
  const id = `wax${count++}` // two seals with the same id would share one gradient
  return `<svg class="seal" viewBox="0 0 100 100" aria-hidden="true">
    <defs><radialGradient id="${id}" cx="40%" cy="35%">
      <stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/>
    </radialGradient></defs>
    <path d="${BLOB}" fill="url(#${id})"/>
    <circle cx="50" cy="50" r="30" fill="none" stroke="${dark}" stroke-width="3" opacity=".8"/>
    ${symbol}
  </svg>`
}
