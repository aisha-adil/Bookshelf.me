import * as THREE from 'three'
import type { Book } from './books'

/*
 * PICKING: which book is under the mouse?
 *
 * The screen is flat, the room is 3D. To know what the pointer is over,
 * Three.js shoots an invisible straight line ("ray") from the camera,
 * through the pointer's spot on the screen, into the room, and lists every
 * object it passes through, nearest first. That's a Raycaster.
 *
 * We do this every frame, not only when the mouse moves, because the
 * camera drifts with the parallax: a book can slide under a still pointer.
 */

const HOVER_OUT = 0.12 // how far a hovered book slides towards you (12 cm)
const OPEN_OUT = 0.3 // how far a clicked book comes out

/**
 * Makes the reviewed books hoverable and clickable.
 * books: the Groups made by createReviewedBook.
 * onOpen: what to do when one is clicked (Lesson 13: show the review card).
 * Returns an update(instant) function for the animation loop to call
 * every frame. instant = true jumps books straight to place (for people
 * who asked their system for reduced motion).
 */
export function enableBookPicking(
  camera: THREE.Camera,
  books: THREE.Group[],
  onOpen: (book: Book) => void,
) {
  const raycaster = new THREE.Raycaster()
  // The pointer in "normalised device coordinates": the screen as a box
  // from -1 to 1 both ways, (0, 0) in the middle, +1 at the top. This is
  // what setFromCamera expects. Starts far off-screen = pointing at nothing.
  const pointer = new THREE.Vector2(10, 10)
  // The rays only need to test the invisible hit boxes, not the books
  const hitBoxes = books.map((g) => g.userData.hitBox as THREE.Mesh)
  let hovered: THREE.Group | null = null // "|" = it can also be nothing
  let opened: THREE.Group | null = null

  // A small label that follows the pointer with the book's title. It's
  // plain HTML laid over the canvas, styled in style.css (.book-label).
  const label = document.createElement('div')
  label.className = 'book-label'
  label.hidden = true
  document.body.append(label)

  window.addEventListener('pointermove', (e) => {
    // Pixels to -1..1: divide by the window size (0..1), double it (0..2),
    // shift down by 1 (-1..1). y is flipped: pixels count DOWN from the
    // top, but the -1..1 box counts UP.
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1
    // Keep the label just below-right of the pointer
    label.style.left = `${e.clientX + 16}px`
    label.style.top = `${e.clientY + 18}px`
  })
  // Pointer left the window: hover nothing
  document.addEventListener('pointerleave', () => pointer.set(10, 10))

  window.addEventListener('click', () => {
    if (hovered) {
      opened = hovered
      onOpen(hovered.userData.book)
    } else {
      opened = null // click on anything else puts the book back
    }
  })
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') opened = null
  })

  return function update(instant: boolean) {
    raycaster.setFromCamera(pointer, camera) // aim the ray
    // intersectObjects(list, false): test only these objects, not their
    // children. Returns hits sorted nearest first; [0] is the nearest.
    const hit = raycaster.intersectObjects(hitBoxes, false)[0]
    // ?. = "if hit exists, read .object; otherwise give undefined".
    // ?? null turns undefined into null so the type matches.
    const now = (hit?.object.userData.group as THREE.Group) ?? null
    if (now !== hovered) {
      hovered = now
      // The hand cursor tells people "this can be clicked"
      document.body.style.cursor = hovered ? 'pointer' : ''
      if (hovered) {
        const book: Book = hovered.userData.book
        // textContent sets plain text (never HTML), so a title can't break the page
        label.textContent = `${book.title} · ${book.author}`
      }
      label.hidden = !hovered
    }

    // Slide each book towards where it should be
    for (const g of books) {
      const goal = g === opened ? OPEN_OUT : g === hovered ? HOVER_OUT : 0
      // Easing: each frame, cover 15% of the distance left. Far away = fast,
      // nearly there = slow, so it glides to a stop instead of jerking.
      g.userData.slide += instant
        ? goal - g.userData.slide
        : (goal - g.userData.slide) * 0.15
      g.userData.mesh.position.z = g.userData.slide
    }
  }
}
