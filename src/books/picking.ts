import * as THREE from 'three'
import type { Book } from './library'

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
 * Makes the reviewed books (and links, like the Ash plaque) hoverable
 * and clickable.
 * canvas: where the room is drawn, to measure the pointer against.
 * books: the Groups made by createReviewedBook.
 * links: other clickable objects (the Ash plaque, the scroll). Each one's
 *   userData holds run (a function: what a click does) and label (what the
 *   hover label says).
 * onOpen: what to do when a book is clicked (open it, show its card).
 * isAway: is a book off the shelf right now? Then the room ignores the
 *   mouse, so you can't take out a second one.
 * Returns two functions:
 *   update(instant): for the animation loop to call every frame.
 *     instant = true jumps books straight to place (for people who asked
 *     their system for reduced motion).
 *   putBack(): slides the open book back onto its shelf.
 */
export function enableBookPicking(
  canvas: HTMLCanvasElement,
  camera: THREE.Camera,
  books: THREE.Group[],
  links: THREE.Object3D[],
  onOpen: (book: Book, group: THREE.Group) => void,
  isAway: () => boolean,
) {
  const raycaster = new THREE.Raycaster()
  // The pointer in "normalised device coordinates": the screen as a box
  // from -1 to 1 both ways, (0, 0) in the middle, +1 at the top. This is
  // what setFromCamera expects. Starts far off-screen = pointing at nothing.
  const pointer = new THREE.Vector2(10, 10)
  // The rays only need to test the invisible hit boxes, not the books
  // [...a, ...b] = one new array with everything from a, then from b
  const targets = [
    ...books.map((g) => g.userData.hitBox as THREE.Mesh),
    ...links,
  ]
  let hovered: THREE.Object3D | null = null // "|" = it can also be nothing
  let opened: THREE.Group | null = null
  // What the label and cursor are currently showing. Separate from hovered,
  // because a click can change hovered before the next frame is drawn.
  let shown: THREE.Object3D | null = null

  // A small label that follows the pointer with the book's title. It's
  // plain HTML laid over the canvas, styled in style.css (.book-label).
  const label = document.createElement('div')
  label.className = 'book-label'
  label.hidden = true
  document.body.append(label)

  /** Points the ray at the mouse or finger. Used by moves AND clicks. */
  function aim(e: MouseEvent) {
    // Pixels to -1..1: divide by the canvas size (0..1), double it (0..2),
    // shift down by 1 (-1..1). y is flipped: pixels count DOWN from the
    // top, but the -1..1 box counts UP.
    pointer.x = (e.clientX / canvas.clientWidth) * 2 - 1
    pointer.y = -(e.clientY / canvas.clientHeight) * 2 + 1
    // Keep the label just below-right of the pointer
    label.style.left = `${e.clientX + 16}px`
    label.style.top = `${e.clientY + 18}px`
  }
  // A moving finger is scrolling, not pointing, so only a mouse hovers
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'touch') aim(e)
  })
  // Pointer left the window: hover nothing
  document.addEventListener('pointerleave', () => pointer.set(10, 10))

  // While a pop-up (the review card) is open or a book is on its way to or
  // from the shelf, the room ignores the mouse.
  // 'dialog[open]' is a CSS selector: a <dialog> that's currently open.
  const busy = () => isAway() || document.querySelector('dialog[open]') !== null

  /** What's under the pointer right now: a book's Group, a link, or null */
  function pick(): THREE.Object3D | null {
    raycaster.setFromCamera(pointer, camera) // aim the ray
    // intersectObjects(list, false): test only these objects, not their
    // children. Returns hits sorted nearest first; [0] is the nearest.
    // With a pop-up open we pretend nothing is under the pointer.
    const hit = busy()
      ? undefined
      : raycaster.intersectObjects(targets, false)[0]
    // ?. = "if hit exists, read .object; otherwise give undefined".
    // A book's hit box points to its group; a link is hit directly.
    // ?? = "if the left side is missing, use the right side".
    return hit ? (hit.object.userData.group ?? hit.object) : null
  }

  window.addEventListener('click', (e) => {
    if (busy()) return
    // A mouse always moves onto a book before clicking it. A finger doesn't:
    // it lands straight on it, with no pointermove first. So a click aims
    // and picks for itself instead of trusting the last hover.
    aim(e)
    hovered = pick()
    if (hovered?.userData.run) {
      hovered.userData.run() // a link: do whatever it was given to do
    } else if (hovered) {
      opened = hovered as THREE.Group
      onOpen(hovered.userData.book, opened)
    } else {
      opened = null // click on anything else puts the book back
    }
    // After a tap there's no finger left on the screen, so point at nothing
    // again. Otherwise the book would stay "hovered" once its card closes.
    if ((e as PointerEvent).pointerType === 'touch') pointer.set(10, 10)
  })
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') opened = null
  })

  /** Puts the open book back on the shelf (called when the card closes) */
  function putBack() {
    opened = null
  }

  function update(instant: boolean) {
    const now = pick()
    if (now !== shown) {
      shown = now
      hovered = now
      // The hand cursor tells people "this can be clicked"
      document.body.style.cursor = hovered ? 'pointer' : ''
      if (hovered?.userData.run) {
        label.textContent = hovered.userData.label
      } else if (hovered) {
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

  return { update, putBack }
}
