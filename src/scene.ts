import * as THREE from 'three'

// Colours for the wood and the lantern light
const WOOD = 0x4a2c17
const LAMP_LIGHT = 0xffb46b

// Leather colours for the book spines (oxblood, forest, navy, tan, plum, black)
const LEATHER = [0x5a1a14, 0x1f3a2a, 0x1c2640, 0x7a5230, 0x3d1f33, 0x1a1512]

// Size of one bookcase (1 unit is roughly 1 metre)
const WIDTH = 2.2
const HEIGHT = 3.6
const DEPTH = 0.5
const T = 0.08 // thickness of each plank
const SHELVES = 3

/** A random number between min and max */
function between(min: number, max: number) {
  return min + Math.random() * (max - min)
}

/**
 * Draws the outline of an arch as a flat 2D Shape: straight sides
 * of height `rise`, then a half circle across the top.
 */
function archShape(radius: number, rise: number): THREE.Shape {
  const shape = new THREE.Shape()
  shape.moveTo(-radius, 0)
  shape.lineTo(-radius, rise)
  shape.absarc(0, rise, radius, Math.PI, 0, true) // half circle, left to right
  shape.lineTo(radius, 0)
  shape.lineTo(-radius, 0)
  return shape
}

/**
 * The arched frame on top. We take the big arch outline, cut a smaller
 * arch out of it as a hole, then "extrude" it: push the flat outline out
 * into 3D, like pressing dough through a cookie cutter.
 */
function createArchFrame(material: THREE.Material): THREE.Mesh {
  const outer = archShape(WIDTH / 2, 0.3)
  outer.holes.push(archShape(WIDTH / 2 - 0.18, 0.3))
  const geometry = new THREE.ExtrudeGeometry(outer, {
    depth: T * 1.5,
    bevelEnabled: true, // rounds the edges a little, like sanded wood
    bevelSize: 0.015,
    bevelThickness: 0.015,
    bevelSegments: 2,
  })
  return new THREE.Mesh(geometry, material)
}

/** One book: a box standing on its bottom edge, spine facing us */
function createBook(width: number, height: number): THREE.Mesh {
  const color = LEATHER[Math.floor(Math.random() * LEATHER.length)]
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.6 })
  const book = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, DEPTH * 0.7),
    material,
  )
  return book
}

/** Lines up books from the left wall to the right wall of one shelf */
function fillShelf(group: THREE.Group, floorY: number) {
  let x = -WIDTH / 2 + T // start just inside the left side
  const end = WIDTH / 2 - T
  while (true) {
    const width = between(0.06, 0.13)
    const height = between(0.55, 0.8)
    if (x + width > end) break // no room for this book, the shelf is full
    const book = createBook(width, height)
    // x is the book's left edge, but position means its centre
    book.position.set(x + width / 2, floorY + height / 2, 0.02)
    group.add(book)
    x += width + 0.005 // a hair of space between books
  }
}

/**
 * Builds one bookcase out of simple boxes and returns it as a group,
 * so we can place, turn and copy it as one object.
 */
function createBookcase(): THREE.Group {
  const wood = new THREE.MeshStandardMaterial({ color: WOOD, roughness: 0.8 })
  const bookcase = new THREE.Group()

  // A helper that makes one plank (a box) and adds it to the bookcase
  function plank(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
  ) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood)
    mesh.position.set(x, y, z)
    bookcase.add(mesh)
  }

  plank(T, HEIGHT, DEPTH, -WIDTH / 2, 0, 0) // left side
  plank(T, HEIGHT, DEPTH, WIDTH / 2, 0, 0) // right side
  plank(WIDTH, T, DEPTH, 0, HEIGHT / 2, 0) // top
  plank(WIDTH, T, DEPTH, 0, -HEIGHT / 2, 0) // bottom
  plank(WIDTH, HEIGHT, T, 0, 0, -DEPTH / 2) // back panel

  const gap = HEIGHT / (SHELVES + 1)
  for (let i = 0; i <= SHELVES; i++) {
    const y = -HEIGHT / 2 + gap * i
    // i = 0 is the bottom plank, which already exists, so only add shelves
    if (i > 0) plank(WIDTH - T, T, DEPTH - T, 0, y, T / 2)
    // every compartment, including the bottom one, gets books
    fillShelf(bookcase, y + T / 2)
  }

  // The arched frame sits on top, flush with the front edge
  const frame = createArchFrame(wood)
  frame.position.set(0, HEIGHT / 2, DEPTH / 2 - T * 1.5)
  bookcase.add(frame)

  // A flat, solid arch at the back, so the opening shows wood, not sky
  const archBack = new THREE.Mesh(
    new THREE.ShapeGeometry(archShape(WIDTH / 2, 0.3)),
    wood,
  )
  archBack.position.set(0, HEIGHT / 2, -DEPTH / 2)
  bookcase.add(archBack)

  return bookcase
}

export function startScene(canvas: HTMLCanvasElement) {
  // 1. Renderer: draws the 3D world into the canvas
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

  // 2. Scene: the container for everything in the world
  const scene = new THREE.Scene()

  // 3. Camera: where we look from (field of view, aspect, near, far)
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50)
  camera.position.set(0, 0, 9.5)

  // 4. Lights: a dim warm room light, plus the lantern glow in the middle
  scene.add(new THREE.AmbientLight(0xffe2c0, 0.25))
  const lantern = new THREE.PointLight(LAMP_LIGHT, 18, 12)
  lantern.position.set(0, 1, 1.5)
  scene.add(lantern)

  // 5. Objects: two bookcases, one on each side, turned slightly inwards
  const left = createBookcase()
  left.position.set(-3.2, -0.7, 0)
  left.rotation.y = 0.3
  const right = createBookcase()
  right.position.set(3.2, -0.7, 0)
  right.rotation.y = -0.3
  scene.add(left, right)

  // Keep the picture sharp and unstretched when the window size changes
  function resize() {
    const { innerWidth: w, innerHeight: h } = window
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)

  // People who turn off animation in their OS get a still picture
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (still) {
    renderer.render(scene, camera)
    window.addEventListener('resize', () => renderer.render(scene, camera))
    return
  }

  // Gentle parallax: the camera drifts a little towards the mouse
  const target = { x: 0, y: 0 }
  window.addEventListener('pointermove', (e) => {
    target.x = (e.clientX / window.innerWidth - 0.5) * 0.6
    target.y = (e.clientY / window.innerHeight - 0.5) * -0.3
  })

  // The render loop: runs about 60 times a second
  renderer.setAnimationLoop(() => {
    camera.position.x += (target.x - camera.position.x) * 0.05
    camera.position.y += (target.y - camera.position.y) * 0.05
    camera.lookAt(0, 0, 0)
    renderer.render(scene, camera)
  })
}
