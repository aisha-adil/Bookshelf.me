import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import data from './books.json'
import { titledSpine } from './textures'

/*
 * THE BOOKS YOU'VE REVIEWED
 * books.json is the list you edit by hand: one { ... } per book. This file
 * reads that list, checks it, and builds the 3D book for each entry: a
 * thick volume with its title in gold on the spine, plus an invisible,
 * slightly bigger box around it that the mouse can hit easily.
 */

/*
 * The six ratings, as short keys. In books.json you write the key, e.g.
 * "rating": "worth". A "union type" (A | B | C) means the value must be
 * exactly one of these strings; TypeScript flags a typo like "wroth".
 */
export type Rating =
  'dont-touch' | 'hours' | 'read' | 'worth' | 'best' | 'speechless'

// What each key shows as on the review card. Record<Rating, string> = an
// object with one string for EVERY rating key; leave one out and tsc fails.
export const RATING_LABELS: Record<Rating, string> = {
  'dont-touch': "Don't touch it",
  hours: "Hours I'll never get back",
  read: 'Read it',
  worth: 'Worth reading',
  best: 'Best read of your life',
  speechless: 'Speechless',
}

/*
 * The shape of one entry in books.json. An "interface" describes an
 * object's fields and their types. The ? after a name = optional.
 */
export interface Book {
  id: string // short, unique, lowercase-with-dashes. Becomes the page URL later.
  title: string
  author: string
  year: number // year first published
  category: string // e.g. "Dark academia". Books of a category stand together.
  rating: Rating
  take: string // your review text
  leather?: string // spine colour as a hex code. Leave out for a random one.
}

/*
 * Vite lets us import a .json file directly: `data` is the parsed array.
 * TypeScript only sees plain strings in it, so "as Book[]" tells it to
 * treat the list as Books (it trusts us; the check below makes sure).
 */
export const books = data as Book[]

// Catch mistakes in books.json early, with a clear message in the console
// (F12 in the browser) instead of a mystery later.
for (const book of books) {
  if (!(book.rating in RATING_LABELS))
    console.warn(
      `books.json: "${book.title}" has unknown rating "${book.rating}"`,
    )
}

// Leathers for books without a "leather" colour (same set as the fillers)
const LEATHER = ['#5a1a14', '#1f3a2a', '#1c2640', '#7a5230', '#3d1f33']

export const REVIEWED_WIDTH = 0.24 // 24 cm: about 25 px on a laptop screen
const PAD = 0.06 // how much bigger the invisible hit box is, on each side

/**
 * One reviewed book, as a Group (a container that moves its children
 * together) holding:
 *   - the visible book, which slides forward on hover (userData.slide)
 *   - the invisible hit box, which stays put so the hover doesn't flicker
 *     as the book moves under the pointer
 * The group's origin is the middle of the book's bottom edge.
 * depth: how deep the book is (front to back), to match the shelf.
 */
export function createReviewedBook(book: Book, height: number, depth: number) {
  const group = new THREE.Group()
  const color =
    book.leather ?? // ?? = "if this is missing, use what's on the right"
    LEATHER[book.id.length % LEATHER.length] // same book = same colour every time

  const leather = new THREE.MeshStandardMaterial({ color, roughness: 0.7 })
  const spine = new THREE.MeshStandardMaterial({
    map: titledSpine(color, book.title, book.author),
    roughness: 0.55,
  })
  // Same rounded box as the filler books, a bit rounder because it's bigger
  const geometry = new RoundedBoxGeometry(
    REVIEWED_WIDTH,
    height,
    depth,
    3,
    0.018,
  )
  // 6 materials, one per face: right, left, top, bottom, FRONT (the spine), back
  const mesh = new THREE.Mesh(geometry, [
    leather,
    leather,
    leather,
    leather,
    spine,
    leather,
  ])
  mesh.position.y = height / 2 // the box's centre, so its bottom sits at 0
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)

  /*
   * The hit box. The raycaster (see picking.ts) tests the pointer against
   * whatever objects we hand it, even invisible ones. visible = false only
   * stops it being DRAWN. Padding it makes a 25 px book feel like 35 px.
   */
  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(REVIEWED_WIDTH + PAD * 2, height + PAD, depth),
    new THREE.MeshBasicMaterial(),
  )
  hitBox.position.y = height / 2
  hitBox.visible = false
  group.add(hitBox)

  // userData is a free "notes" object Three.js gives every object.
  // We keep what picking.ts needs to find and move this book.
  group.userData = { book, mesh, hitBox, slide: 0 }
  hitBox.userData.group = group // so a hit on the box leads back to its book
  return group
}
