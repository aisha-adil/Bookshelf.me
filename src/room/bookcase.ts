// `import * as THREE` loads the whole Three.js library under one name, so
// every class we use is written THREE.Something (THREE.Mesh, THREE.Group...)
import * as THREE from 'three'
// RoundedBoxGeometry isn't part of the core library. It lives in the
// "examples" add-ons that ship with Three.js, so it's imported on its own.
// It makes a box with softly rounded edges and corners (used for books).
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
// Our own texture painters from textures.ts (see that file for how each works)
import {
  filigreeBand,
  rosetteTexture,
  seeded,
  spineTexture,
  woodTexture,
} from './textures'
import { createReviewedBook, REVIEWED_WIDTH } from '../books/books'
import type { Book } from '../books/library'

// Leather colours for the book spines (oxblood, forest, navy, tan, plum,
// black), written as hex colour codes like in CSS
const LEATHER = [
  '#5a1a14',
  '#1f3a2a',
  '#1c2640',
  '#7a5230',
  '#3d1f33',
  '#1a1512',
]

// Sizes, in scene units. Three.js has no built-in unit: we decide that
// 1 unit = 1 metre, and keep every size consistent with that.
const DEPTH = 0.55 // how deep the shelves are (front to back)
const T = 0.08 // thickness of a plank
const POST = 0.22 // width of the carved posts on each side
const SHELF_GAP = 1.05 // height of one compartment

// Seeded random: books look random, but the same on every reload.
// rand() returns a new number between 0 and 1 each time it's called.
const rand = seeded(2026)
// A tiny helper: a random number between min and max.
// rand() * (max - min) stretches 0..1 to 0..(max-min), then + min shifts it.
const between = (min: number, max: number) => min + rand() * (max - min)

/*
 * MATERIALS
 * A material decides how a surface looks when light hits it: its colour,
 * how shiny it is, and any pictures (textures) painted on it.
 *
 * MeshStandardMaterial is Three.js's realistic, "physically based" material.
 * Underneath, Three.js turns it into a small program for the graphics card
 * (a shader) that, for every pixel, works out how much light arrives from
 * each lamp and how much bounces towards the camera.
 *
 * Materials are made once and shared. A wall of shelves holds hundreds of
 * books; giving each its own texture would waste graphics memory, so we
 * paint 18 spines and reuse them.
 */
const woodMap = woodTexture() // the wood-grain picture, painted in code

// Plain wood
const wood = new THREE.MeshStandardMaterial({
  // map: the colour picture wrapped onto the surface
  map: woodMap,
  // bumpMap: a picture the light reads as tiny bumps (light = raised,
  // dark = sunken). Reusing the grain picture makes the grain catch light.
  bumpMap: woodMap,
  // how strong the bumps look. Higher = deeper-looking grooves
  bumpScale: 1.2,
  // roughness: 0 = mirror-like shine, 1 = completely matt.
  // Old waxed wood sits in between.
  roughness: 0.75,
})
// The inside back of the case is in shadow, so a darker wood reads better
const darkWood = new THREE.MeshStandardMaterial({
  map: woodMap,
  // color is MULTIPLIED with the texture: each pixel's red, green and blue
  // are scaled by this colour's. A greyish-brown darkens and cools it.
  // 0x6a5a4a is a hex number (0x = hex), the same as '#6a5a4a' in CSS.
  color: 0x6a5a4a,
  roughness: 0.8,
})
// Carving only on the borders. Same wood colour, different bump picture:
// the flat band (rails, base, top beam) and the upright reeds (posts)
const carvedFlat = new THREE.MeshStandardMaterial({
  map: woodMap,
  bumpMap: filigreeBand(false), // false = the horizontal arcade pattern
  bumpScale: 4, // carving is deeper than grain, so a stronger bump
  roughness: 0.7,
})
const carvedUpright = new THREE.MeshStandardMaterial({
  map: woodMap,
  bumpMap: filigreeBand(true), // true = the vertical reeds
  bumpScale: 4,
  roughness: 0.7,
})
// The square blocks at the top of each post, with the window's star raised
const capital = new THREE.MeshStandardMaterial({
  map: woodMap,
  bumpMap: rosetteTexture(),
  bumpScale: 4,
  roughness: 0.7,
})
// 18 book looks. Array.from({ length: 18 }, fn) makes an array of 18 items
// by calling fn 18 times. Each item holds two materials: plain leather for
// the book's sides, and a painted spine (bands, title area) for its front.
const spines = Array.from({ length: 18 }, () => {
  // pick a random leather: rand() * 6 gives 0..5.99, Math.floor drops the
  // decimals, so we get a whole index 0..5
  const color = LEATHER[Math.floor(rand() * LEATHER.length)]
  return {
    leather: new THREE.MeshStandardMaterial({ color, roughness: 0.7 }),
    spine: new THREE.MeshStandardMaterial({
      map: spineTexture(color, rand),
      roughness: 0.6, // the gilded spine is a little shinier
    }),
  }
})

/**
 * A pointed Gothic arch as a flat outline (a THREE.Shape).
 *
 * A Shape is a 2D drawing, like a path on a canvas: you move a pen
 * (moveTo), draw straight lines (lineTo) and arcs (absarc). On its own it
 * isn't 3D. Later we either fill it flat (ShapeGeometry) or push it
 * backwards to give it thickness (ExtrudeGeometry).
 *
 * The arch is two arcs meeting in a point. Each arc's centre sits inside
 * the opening (a "drop" arch), which keeps it lower than a full
 * equilateral arch so it fits above the shelves.
 *
 * halfWidth: half the arch's width. rise: the straight part of the sides
 * before the curve starts. sharpness: arc radius as a multiple of
 * halfWidth (1 = round, 2 = equilateral, in between = drop arch).
 */
function gothicArch(
  halfWidth: number,
  rise: number,
  sharpness = 1.4, // default value, used when the caller leaves it out
): THREE.Shape {
  const s = new THREE.Shape()
  const r = halfWidth * sharpness // radius of each arc
  const c = r - halfWidth // how far each centre sits past the middle
  // Where do the two arcs meet? At x = 0. For a circle centred at (c, 0),
  // the point at angle a is (c + r·cos a, r·sin a). Setting x = 0 gives
  // cos a = -c / r, and Math.acos turns that back into the angle.
  const meet = Math.acos(-c / r)
  s.moveTo(-halfWidth, 0) // bottom left corner
  s.lineTo(-halfWidth, rise) // up the straight left side
  // absarc(centreX, centreY, radius, startAngle, endAngle, clockwise)
  // Angles are in radians: Math.PI = 180°, Math.PI / 2 = 90°.
  // Left arc: centre on the right (c), from 180° round to the meeting point
  s.absarc(c, rise, r, Math.PI, meet, true)
  // Right arc: centre on the left (-c), from the meeting point down to 0°
  s.absarc(-c, rise, r, Math.PI - meet, 0, true)
  s.lineTo(halfWidth, 0) // down the right side
  s.lineTo(-halfWidth, 0) // along the bottom, back to the start
  return s
}

const TILE = 0.45 // one repeat of the wood and carving patterns, in units

/**
 * UVs: how a texture is placed on a surface.
 *
 * Every corner point (vertex) of a 3D shape carries two numbers, u and v,
 * saying which spot of the picture it shows: (0, 0) is the picture's
 * bottom-left, (1, 1) its top-right. By default each face of a box gets
 * the whole picture once, stretched to fit, so a tall thin post would get
 * one long smeared grain. Multiplying the UVs (say by 4) makes the face
 * read the picture 4 times over; the texture repeats if its wrap mode is
 * RepeatWrapping (set in textures.ts).
 *
 * geometry.attributes.uv is the list of all those (u, v) pairs.
 * uv.count is how many vertices there are; getX/getY read u and v of one
 * vertex, setXY writes them back.
 */
export function tileUVs(geometry: THREE.BufferGeometry, u: number, v: number) {
  const uv = geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v)
  }
}

/**
 * A box-shaped piece of the case that casts and catches shadows.
 *
 * A Mesh is a visible object: a geometry (its shape, made of triangles)
 * plus a material (how its surface looks). parent.add(mesh) puts it inside
 * the bookcase group, so it moves with the bookcase.
 *
 * size: [width, height, depth]. pos: [x, y, z] of the box's centre.
 * In Three.js, x goes right, y goes up, and z comes towards the camera.
 */
function piece(
  parent: THREE.Object3D, // Object3D: anything that can be placed in a scene
  material: THREE.Material,
  size: [number, number, number],
  pos: [number, number, number],
) {
  // ...size "spreads" the array: BoxGeometry(...[1, 2, 3]) is the same as
  // BoxGeometry(1, 2, 3)
  const geometry = new THREE.BoxGeometry(...size)
  // repeat the grain once every TILE units across and up the box
  tileUVs(geometry, size[0] / TILE, size[1] / TILE)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(...pos)
  // Shadows only appear if the light casts them, this object casts them
  // (blocks light), and the object behind receives them (shows them)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
}

/**
 * A border piece with the carved band fitted to its front face once.
 * upright = true for posts (reeds run up), false for rails (arcade runs
 * across). The UV scale is worked out so the carving keeps its shape
 * instead of stretching with the piece's length.
 */
function band(
  parent: THREE.Object3D,
  size: [number, number, number],
  pos: [number, number, number],
  upright = false,
) {
  const geometry = new THREE.BoxGeometry(...size)
  // A post: the pattern fits once across, and repeats every 2 post-widths
  // upwards. A rail: fits once top to bottom, repeats every 2 heights along.
  if (upright) tileUVs(geometry, 1, size[1] / (size[0] * 2))
  else tileUVs(geometry, size[0] / (size[1] * 2), 1)
  // condition ? a : b picks a if the condition is true, otherwise b
  const mesh = new THREE.Mesh(geometry, upright ? carvedUpright : carvedFlat)
  mesh.position.set(...pos)
  mesh.castShadow = true
  mesh.receiveShadow = true
  parent.add(mesh)
}

/** One book with rounded edges; only the face towards us gets the spine */
function createBook(width: number, height: number): THREE.Mesh {
  // pick one of the 18 looks. { leather, spine } pulls both fields out of
  // the object into two variables at once ("destructuring")
  const { leather, spine } = spines[Math.floor(rand() * spines.length)]
  // RoundedBoxGeometry(width, height, depth, segments, radius):
  // segments = how many little steps make up each rounded edge (more =
  // smoother but more triangles); radius = how round the edges are
  const geometry = new RoundedBoxGeometry(width, height, DEPTH * 0.7, 2, 0.012)
  // A box has 6 faces, so a Mesh can take an array of 6 materials, one per
  // face. Face order: right, left, top, bottom, front, back
  const book = new THREE.Mesh(geometry, [
    leather,
    leather,
    leather,
    leather,
    spine, // the front: the face pointing at the camera
    leather,
  ])
  book.castShadow = true
  book.receiveShadow = true
  return book
}

/**
 * Lines books up along one shelf from left to right, sometimes ending with
 * a leaning one. left/right: where the shelf's free space starts and ends
 * (x). y: the height of the shelf surface.
 * reviewed: your reviewed books for this shelf (can be empty). They're
 * spread out evenly along it, with filler books in between, and each one
 * is also pushed into `found` so the scene can make it clickable.
 * maxHeight: the tallest book that fits under the shelf above.
 */
function fillShelf(
  parent: THREE.Group,
  left: number,
  right: number,
  y: number,
  reviewed: Book[] = [], // "= []" is the default when the caller leaves it out
  found: THREE.Group[] = [],
  maxHeight = 0.95,
) {
  let x = left // where the next book starts ("let" because it changes)
  // stop a random distance short of the end, so shelves aren't all full
  const stopAt = right - between(0, 0.5)
  // Where each reviewed book should start. Cut the shelf into equal parts,
  // one per reviewed book, and put each book somewhere in the middle half of
  // its part. Always the exact middle would line them up in a column when
  // there's only one on every shelf, which no real bookcase does.
  // .map() makes a new array by running the function on every item;
  // (_, i) means "ignore the item itself, I only need its position i".
  const span = right - left - REVIEWED_WIDTH
  const targets = reviewed.map(
    (_, i) => left + (span * (i + between(0.25, 0.75))) / reviewed.length,
  )
  let next = 0 // which reviewed book comes next
  while (true) {
    // Reached the spot for the next reviewed book? Place it instead of a filler.
    if (next < reviewed.length && x >= targets[next]) {
      const height = maxHeight // as tall as the space allows
      const big = createReviewedBook(reviewed[next], height, DEPTH * 0.75)
      big.position.set(x + REVIEWED_WIDTH / 2, y, 0.02)
      parent.add(big)
      found.push(big)
      x += REVIEWED_WIDTH + 0.006
      next++
      continue // back to the top of the loop
    }
    const width = between(0.06, 0.13) // 6 to 13 cm thick
    // Math.min picks the smaller number, so no book pokes into the shelf above
    const height = Math.min(between(0.65, 0.95), maxHeight)
    // no room for this book: leave the loop, unless a reviewed book is
    // still waiting (they always get a place)
    if (x + width > stopAt && next >= reviewed.length) break
    if (next < reviewed.length && x + width > targets[next]) {
      x = targets[next] // skip the small gap left before the reviewed book
      continue
    }
    const book = createBook(width, height)
    // position is the book's CENTRE, so add half its width and height.
    // A small random z pushes some books in or out, like real shelves.
    book.position.set(x + width / 2, y + height / 2, between(-0.02, 0.03))
    parent.add(book)
    x += width + 0.004 // move along, leaving a 4 mm gap
  }
  // If there's a big enough gap left, lean one book into it
  if (right - x > 0.25) {
    const height = Math.min(between(0.65, 0.8), maxHeight)
    const tilt = 0.35 // radians, about 20°
    const book = createBook(0.08, height)
    // rotation.z spins it in the wall's plane (around the axis pointing at
    // us). Negative = clockwise, so it leans right against the books.
    book.rotation.z = -tilt
    // A tilted book's centre moves: sin and cos of the tilt work out how far
    // across and how high its centre ends up, so its corner sits on the shelf
    book.position.set(
      x + Math.sin(tilt) * (height / 2) + 0.06,
      y + Math.cos(tilt) * (height / 2) + 0.01,
      0,
    )
    parent.add(book)
  }
}

/**
 * The tracery panel's outline: the head of a pointed arch, with two
 * smaller pointed arches cut up into it from below, and a four-point star
 * as a hole above them. Origin = middle of its base.
 * half: half the panel's width. sharp: how pointed (as in gothicArch).
 * Returns the shape, plus the star's height (cy) and size (lobe), which
 * the round frame around the star needs.
 */
function traceryShape(half: number, sharp: number) {
  const s = new THREE.Shape()
  const r = half * sharp
  const c = r - half
  const meet = Math.acos(-c / r)
  // Over the top, left to right (the same two arcs as gothicArch)
  s.moveTo(-half, 0)
  s.absarc(c, 0, r, Math.PI, meet, true)
  s.absarc(-c, 0, r, Math.PI - meet, 0, true)
  // Back along the bottom, through two small pointed arches. Because the
  // outline itself dips up into them, they become openings in the panel.
  const q = half / 2 // half-width of each small arch
  const qr = q * 1.4 // their arc radius (sharpness 1.4)
  const qc = qr - q // how far each of their arc centres sits off-middle
  const t = Math.acos(qc / qr) // the angle at their tip
  for (const mid of [q, -q]) {
    // right small arch first, then left (we're travelling right to left).
    // false = anticlockwise, the opposite direction to the outer arcs
    s.absarc(mid - qc, 0, qr, 0, t, false)
    s.absarc(mid + qc, 0, qr, Math.PI - t, Math.PI, false)
  }
  // The opening: the same four-pointed star as in the windows' glass.
  // How tall are the small arches and the big one? (Pythagoras on the arc.)
  const smallApex = q * Math.sqrt(1.4 ** 2 - 0.4 ** 2)
  const bigApex = half * Math.sqrt(sharp ** 2 - (sharp - 1) ** 2)
  // put the star halfway between them, a touch lower
  const cy = (smallApex + bigApex) / 2 - 0.04
  // size it to the space, but never bigger than 0.13
  const lobe = Math.min(0.13, (bigApex - smallApex) / 4.5)
  // A Path is like a Shape but only used as a hole (or a line)
  const hole = new THREE.Path()
  const tip = lobe * 2.05 // how far the star's points reach
  // 8 corners going round: point, waist, point, waist...
  for (let k = 0; k < 8; k++) {
    // each step turns 45° (PI / 4); + PI / 2 starts straight up
    const a = (k * Math.PI) / 4 + Math.PI / 2
    // k % 2 is the remainder after dividing by 2: 0 for even k (a point),
    // 1 for odd k (a waist, pulled in to 32% of the tip distance)
    const d = k % 2 ? tip * 0.32 : tip
    // turn an angle + distance into x and y (cos = across, sin = up)
    const x = Math.cos(a) * d
    const y = cy + Math.sin(a) * d
    if (k === 0) hole.moveTo(x, y)
    else hole.lineTo(x, y)
  }
  hole.closePath()
  // Any path in shape.holes is cut out when the shape is filled or extruded
  s.holes.push(hole)
  return { shape: s, cy, lobe }
}

/**
 * A curved moulding strip following a pointed arch (no straight sides):
 * the outer arch outline, then back along the same arch made smaller by
 * `thick`. Filled, that leaves a curved strip of even width.
 */
function archBand(half: number, sharp: number, thick: number): THREE.Shape {
  const r = half * sharp
  const c = r - half
  const top = Math.acos(c / r) // angle at the outer tip
  const topIn = Math.acos(c / (r - thick)) // angle at the inner tip
  const s = new THREE.Shape()
  s.moveTo(-half, 0)
  // out along the outer arch...
  s.absarc(c, 0, r, Math.PI, Math.PI - top, true)
  s.absarc(-c, 0, r, top, 0, true)
  // ...step in by the strip's thickness...
  s.lineTo(half - thick, 0)
  // ...and back along the inner, smaller arch the other way round
  s.absarc(-c, 0, r - thick, 0, topIn, false)
  s.absarc(c, 0, r - thick, Math.PI - topIn, Math.PI, false)
  s.closePath() // a straight line back to where we started
  return s
}

/**
 * A pinnacle: a square shaft topped with a four-sided spire and a knob.
 * Used for the finial at the tip of each crown.
 * A THREE.Group is an invisible container: anything added to it moves,
 * turns and scales together when the group does.
 */
function createPinnacle(size: number, shaft: number, spire: number) {
  const group = new THREE.Group()
  if (shaft > 0) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(size, shaft, size), wood)
    body.position.y = shaft / 2 // lift it so its bottom sits at y = 0
    body.castShadow = true
    group.add(body)
  }
  // ConeGeometry(radius, height, radialSegments). A cone is really a
  // many-sided pyramid; with only 4 sides it IS a square pyramid.
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(size * 0.72, spire, 4),
    wood,
  )
  cone.rotation.y = Math.PI / 4 // turn 45° so its faces line up with the shaft
  cone.position.y = shaft + spire / 2
  cone.castShadow = true
  // SphereGeometry(radius, widthSegments, heightSegments): more segments =
  // rounder; this knob is tiny, so 12 × 8 is plenty
  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(size * 0.18, 12, 8),
    wood,
  )
  knob.position.y = shaft + spire + size * 0.1
  group.add(cone, knob) // add() takes several objects at once
  return group
}

/**
 * A tall bookcase with carved posts and a pointed Gothic top.
 * Its origin (0, 0, 0) is the middle of its bottom edge, so placing
 * it at y = floor stands it on the floor.
 * nicheBooks: whether the niche on top gets a few books (the other case
 * holds the scroll there instead).
 * reviewed: your reviewed books, one list per shelf, bottom shelf first.
 * The finished case keeps the clickable ones in userData.reviewed.
 */
export function createBookcase(
  width: number,
  shelves: number,
  nicheBooks = true,
  reviewed: Book[][] = [],
): THREE.Group {
  const found: THREE.Group[] = [] // fillShelf adds each reviewed book here
  const group = new THREE.Group()
  const height = shelves * SHELF_GAP + T // total height of the shelf part
  const inner = width - POST * 2 // space between the posts

  // Back wall, plinth (base), carved posts, and a beam across the top.
  // The back sits at the back (z = -DEPTH / 2); its centre is half its
  // height up.
  piece(group, darkWood, [width, height, T], [0, height / 2, -DEPTH / 2])
  // the plinth is a bit wider and deeper than the case, like a real base
  band(group, [width + 0.1, 0.25, DEPTH + 0.1], [0, 0.125, 0])
  for (const side of [-1, 1]) {
    // side is -1 (left post) then 1 (right post): multiplying by it
    // mirrors the same x position to either side
    band(
      group,
      [POST, height, DEPTH + 0.06],
      [side * (width / 2 - POST / 2), height / 2, 0.03],
      true,
    )
  }
  band(group, [width, 0.2, DEPTH + 0.06], [0, height, 0.03])

  // Shelves and their books
  for (let i = 0; i < shelves; i++) {
    const y = 0.25 + i * SHELF_GAP // shelf i's surface (0.25 = plinth top)
    // the bottom shelf is the plinth itself, so only add planks for i > 0
    if (i > 0) piece(group, wood, [inner, T, DEPTH - T], [0, y, T / 2])
    // reviewed[i] ?? [] = this shelf's list, or an empty one if there's none
    fillShelf(
      group,
      -inner / 2 + 0.02,
      inner / 2 - 0.02,
      y + T / 2,
      reviewed[i] ?? [],
      found,
      // Space above this shelf: up to the underside of the next shelf, or
      // for the top one, of the beam (at height - 0.1). Minus 3 cm of air,
      // and never more than 95 cm.
      Math.min(
        0.95,
        (i === shelves - 1 ? height - 0.1 : y + SHELF_GAP - T / 2) -
          (y + T / 2) -
          0.03,
      ),
    )
  }

  // ---- The Gothic top ----
  // The case's own outline rises into a pointed arch (the crown), with a
  // pointed niche cut through it. The head of the niche is filled with a
  // tracery panel: two small pointed arches and a star opening above them.
  const base = height + 0.1 // top of the beam: the niche floor
  const SPRING = 0.5 // straight part before the arches start to curve
  const SHARP = 1.55 // lower = rounder arch, higher = more pointed
  const niche = inner / 2 - 0.05 // half-width of the niche opening
  // how high the crown's tip is above `base` (Pythagoras, as in traceryShape)
  const outerApex =
    SPRING + (width / 2) * Math.sqrt(SHARP ** 2 - (SHARP - 1) ** 2)

  /*
   * ExtrudeGeometry: turns a flat Shape into a solid by pushing it
   * backwards, like pressing a cookie cutter through dough. Holes go all
   * the way through.
   *   depth: how thick the solid is
   *   curveSegments: how many straight pieces make up each curve (more =
   *     smoother arches, but more triangles for the graphics card)
   *   bevelEnabled: round off the front and back edges a little, so they
   *     catch a thin line of light like real cut wood
   *   bevelSize / bevelThickness: how far the bevel reaches in and back
   *   bevelSegments: how many steps make up the bevel's curve
   * This helper makes one with our settings and tiles the grain over it.
   */
  const extrude = (shape: THREE.Shape, depth: number) => {
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      curveSegments: 32,
      bevelEnabled: true,
      bevelSize: 0.02,
      bevelThickness: 0.02,
      bevelSegments: 3,
    })
    // An extruded shape's UVs are its x/y position in units, so dividing
    // by TILE repeats the grain every TILE units, matching the boxes
    tileUVs(geometry, 1 / TILE, 1 / TILE)
    return geometry
  }

  // The crown: a big arch as wide as the case, with the niche arch cut out
  const crownShape = gothicArch(width / 2, SPRING, SHARP)
  crownShape.holes.push(gothicArch(niche, SPRING, SHARP))
  const crown = new THREE.Mesh(extrude(crownShape, 0.12), wood)
  crown.position.set(0, base, DEPTH / 2 - 0.07) // near the front
  crown.castShadow = true
  crown.receiveShadow = true
  group.add(crown)

  // Raised moulding tracing the inside of the arch: a thin arch-shaped ring
  // (a 9 cm wider arch with the niche cut out), sitting in front of the crown
  const ring = gothicArch(niche + 0.09, SPRING, SHARP)
  ring.holes.push(gothicArch(niche, SPRING, SHARP))
  const moulding = new THREE.Mesh(extrude(ring, 0.05), wood)
  moulding.position.set(0, base, DEPTH / 2 + 0.07)
  moulding.castShadow = true
  group.add(moulding)

  // Tracery panel in the head of the niche, starting where the arch curves
  const tracery = traceryShape(niche, SHARP)
  const panel = new THREE.Mesh(extrude(tracery.shape, 0.05), wood)
  panel.position.set(0, base + SPRING, DEPTH / 2 - 0.02)
  panel.castShadow = true
  group.add(panel)
  // The same raised moulding as the big arch, along both small arches
  for (const mid of [-niche / 2, niche / 2]) {
    const small = new THREE.Mesh(
      extrude(archBand(niche / 2, 1.4, 0.07), 0.05),
      wood,
    )
    small.position.set(mid, base + SPRING, DEPTH / 2 + 0.03)
    small.castShadow = true
    group.add(small)
  }
  // A round moulding framing the star: a full circle with a smaller circle
  // cut out of it. 0 to Math.PI * 2 is a whole turn (360°). The hole is
  // drawn the other way round (true = clockwise); Three.js expects holes
  // to wind opposite to their outline.
  const ringOuter = new THREE.Shape()
  ringOuter.absarc(0, 0, tracery.lobe * 2.35, 0, Math.PI * 2, false)
  const ringInner = new THREE.Path()
  ringInner.absarc(0, 0, tracery.lobe * 2.05, 0, Math.PI * 2, true)
  ringOuter.holes.push(ringInner)
  const roundel = new THREE.Mesh(extrude(ringOuter, 0.03), wood)
  roundel.position.set(0, base + SPRING + tracery.cy, DEPTH / 2 + 0.05)
  group.add(roundel)

  // Crockets: small carved leaves climbing the outside of the arch.
  // One geometry, shared by all 12 leaves (cheaper than 12 copies).
  const leaf = new THREE.ConeGeometry(0.045, 0.13, 5)
  const R = (width / 2) * SHARP // the crown's arc radius
  const C = R - width / 2 // its centre offset
  const meetAngle = Math.acos(-C / R) // the angle at the crown's tip
  for (const side of [-1, 1]) {
    for (let i = 1; i < 7; i++) {
      // walk along the arc from its foot (180°) towards the tip, in 7 steps
      const a = Math.PI - (i / 7) * (Math.PI - meetAngle)
      // (nx, ny) points straight out from the arc at that spot
      const nx = Math.cos(a)
      const ny = Math.sin(a)
      // 4 cm outside the arc
      const x = C + nx * (R + 0.04)
      const y = SPRING + ny * (R + 0.04)
      const crocket = new THREE.Mesh(leaf, wood)
      crocket.position.set(-side * x, base + y, DEPTH / 2 - 0.01)
      // Math.atan2(y, x) gives the angle of a direction. A cone points up
      // (90°), so subtract PI / 2 to point it outwards, then 0.5 radians
      // more to tip it upwards a little, like a leaf
      crocket.rotation.z = -side * (Math.atan2(ny, nx) - Math.PI / 2 - 0.5)
      crocket.castShadow = true
      group.add(crocket)
    }
  }

  // Back of the niche, cut to the same pointed shape. ShapeGeometry fills a
  // Shape flat with triangles (no thickness); 32 = curve smoothness.
  const back = new THREE.Mesh(
    new THREE.ShapeGeometry(gothicArch(width / 2, SPRING, SHARP), 32),
    darkWood,
  )
  tileUVs(back.geometry, 1 / TILE, 1 / TILE)
  back.position.set(0, base, -DEPTH / 2 + T / 2)
  back.receiveShadow = true
  group.add(back)

  // Carved star blocks on the two posts, and a finial at the very top
  for (const side of [-1, 1]) {
    // A carved capital block: the window's star in a square, a little
    // wider than the post so it reads as a separate carved piece
    const x = side * (width / 2 - POST / 2)
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(POST * 1.15, POST * 1.15, POST * 1.15),
      capital,
    )
    block.position.set(x, base + POST * 0.58, DEPTH / 2 + 0.06)
    block.castShadow = true
    group.add(block)
  }
  const finial = createPinnacle(0.14, 0.05, 0.4)
  finial.position.set(0, base + outerApex - 0.05, DEPTH / 2)
  group.add(finial)

  // A few books in the niche, kept to the middle where the arch is tall
  if (nicheBooks) fillShelf(group, -inner * 0.3, inner * 0.3, base)
  // userData is an empty object on every Three.js object, free for our own
  // notes. scene.ts reads these heights to place the scroll and the spire.
  group.userData.nicheY = base // where things in the niche rest
  group.userData.springY = base + SPRING // where the arches begin
  group.userData.topY = base + outerApex
  group.userData.reviewed = found
  return group
}
