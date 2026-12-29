import * as THREE from 'three'
import type { Book } from './library'

/*
 * THE BOOK OPENING
 * Click a book and it comes off the shelf, floats up to you, turns to show
 * its cover, opens, and its pages flip. Then the review card rises out of it
 * (card.ts and style.css do that part).
 *
 * A book on the shelf is one solid box, so it can't open. When you click it
 * we hide the box and put a second book in exactly the same place: one with
 * a hinge. Like a stunt double in a film. There's only one double in the
 * room, and it's dressed as whichever book was clicked.
 *
 * The whole movement depends on ONE number, `clock`: how many seconds in we
 * are. Every position and angle is worked out from it. So to put the book
 * back, we just run the clock backwards.
 */

// The timetable, in seconds. Change these to make it faster or slower.
const SLIDE = [0, 0.4] // off the shelf, straight towards you
const TRAVEL = [0.2, 1.05] // floating to the middle of the screen
const TURN = [0.3, 1.05] // turning from its spine to its cover
const UNFOLD = [0.95, 1.75] // the cover opening
const FLIP = [1.05, 2.0] // the pages flipping over
const CARD_AT = 1.65 // when the card starts to come out
const END = 2.0 // everything has stopped
const BACK_SPEED = 2.2 // going back is this many times faster

// How far the two halves open, in radians. Math.PI (180°) would be flat;
// a little less looks like a real book held in your hands.
const OPEN_ANGLE = Math.PI * 0.88
const SHEETS = 7 // loose pages that flip
const STRIPS = 8 // each page is cut in 8 strips, so that it can bend

/**
 * How far along one step of the timetable is: 0 before it starts, 1 after it
 * ends, and in between it speeds up and slows down gently (smoothstep).
 */
const during = ([from, to]: number[], clock: number) =>
  THREE.MathUtils.smoothstep(clock, from, to)
const { lerp } = THREE.MathUtils // lerp(a, b, p) = the point p of the way from a to b

/** The front cover: leather with a gold frame, the title and a star */
function paintCover(canvas: HTMLCanvasElement, color: THREE.Color, book: Book) {
  const ctx = canvas.getContext('2d')!
  const { width: W, height: H } = canvas
  const font = (px: number) => `${px}px "IM Fell English", Georgia, serif`
  ctx.fillStyle = `#${color.getHexString()}`
  ctx.fillRect(0, 0, W, H)
  // Leather grain, like the spines: many tiny lighter and darker specks
  for (let i = 0; i < 3000; i++) {
    ctx.fillStyle =
      Math.random() > 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.05)'
    ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2)
  }
  const gold = '#c9a36a'
  ctx.strokeStyle = ctx.fillStyle = gold
  ctx.lineWidth = 5
  ctx.strokeRect(20, 20, W - 40, H - 40)
  ctx.lineWidth = 1.5
  ctx.strokeRect(31, 31, W - 62, H - 62)

  // The title, a word at a time: when a word no longer fits, start a new line
  ctx.font = font(38)
  ctx.textAlign = 'center'
  const lines = ['']
  for (const word of book.title.split(' ')) {
    const longer = `${lines[lines.length - 1]} ${word}`.trim()
    if (ctx.measureText(longer).width < W - 90) lines[lines.length - 1] = longer
    else lines.push(word)
  }
  // The last number is the widest a line may be, for one very long word
  lines.forEach((line, i) =>
    ctx.fillText(line, W / 2, H * 0.27 + i * 44, W - 80),
  )
  ctx.font = font(22)
  ctx.fillText(book.author, W / 2, H - 58, W - 80)

  // The window's four-point star: 8 points around a circle, far, near, far...
  ctx.beginPath()
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4
    const r = k % 2 ? 8 : 30
    ctx.lineTo(W / 2 + Math.sin(a) * r, H * 0.68 - Math.cos(a) * r)
  }
  ctx.fill()
}

/** A page: cream paper with rows of grey dashes that look like print */
function pageTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 192
  canvas.height = 332
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#e8dabb'
  ctx.fillRect(0, 0, 192, 332)
  ctx.fillStyle = 'rgba(60, 42, 24, 0.5)'
  for (let y = 34; y < 300; y += 9)
    for (let x = 24; x < 160;) {
      const word = 6 + Math.random() * 16 // a "word" is a dash
      ctx.fillRect(x, y, Math.min(word, 168 - x), 2)
      x += word + 4
    }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/**
 * Makes the double and returns the functions that run it:
 *   open(group, onCard): start with this book. onCard runs when it's time for
 *     the card, and is told where on the screen the open book is.
 *   close(): put it back.
 *   update(seconds): the animation loop calls this every frame, with the time
 *     since the last one.
 *   moving(): is it on its way out or back right now?
 *   away(): is it off the shelf at all?
 */
export function createOpeningBook(
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
) {
  // ---- Building it ----
  // `root` holds everything. Its origin is the HINGE: the middle of the
  // spine's outside face. The book reaches back from there (z below 0).
  const root = new THREE.Group()
  // The front half gets a group of its own inside root, with the same origin.
  // Turning that group swings the whole half around the hinge.
  const front = new THREE.Group()
  root.add(front)

  // emissive = light a material gives off by itself. The book floats far from
  // the lantern, so without a little of it you'd see a black rectangle.
  const pages = pageTexture()
  const paper = new THREE.MeshStandardMaterial({
    map: pages,
    roughness: 0.95,
    emissive: 0x6a5a40,
  })
  const paperEdge = new THREE.MeshStandardMaterial({
    color: 0xcdbb95,
    roughness: 1,
    emissive: 0x2e2416,
  })
  // DoubleSide: a sheet has no thickness, and we see both its sides
  const sheetPaper = paper.clone()
  sheetPaper.side = THREE.DoubleSide

  const coverCanvas = document.createElement('canvas')
  coverCanvas.width = 320
  coverCanvas.height = 552
  const coverTexture = new THREE.CanvasTexture(coverCanvas)
  coverTexture.colorSpace = THREE.SRGBColorSpace
  coverTexture.anisotropy = 4
  const cover = new THREE.MeshStandardMaterial({
    map: coverTexture,
    roughness: 0.7,
    emissive: 0x15100a,
  })
  // color multiplies the picture. Above 1 makes it brighter than it was
  // painted, because out here it only gets a little of the room's light.
  cover.color.setScalar(2.6)

  // One cube, 1 × 1 × 1. Each part is this cube, stretched with .scale, so
  // the same double fits a book of any size.
  const cube = new THREE.BoxGeometry(1, 1, 1)
  const leather = new THREE.MeshStandardMaterial() // replaced in open()
  const add = (parent: THREE.Object3D, material: THREE.Material) => {
    const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material[]>(
      cube,
      // 6 faces: right, left, top, bottom, front, back
      Array.from({ length: 6 }, () => material),
    )
    parent.add(mesh)
    return mesh
  }

  // side: -1 = the back half (left when you look at the spine), 1 = the front
  const halves = [-1, 1].map((side) => {
    const parent = side < 0 ? root : front
    const board = add(parent, leather)
    const block = add(parent, paperEdge) // all the pages in this half
    // The face you see when it's open: the back half's right side (face 0),
    // the front half's left side (face 1)
    block.material[side < 0 ? 0 : 1] = paper
    if (side > 0) board.material[0] = cover
    const strip = add(parent, leather) // this half of the spine
    // The title runs down the whole spine, so each half must show only half
    // of that picture. UVs say which part of a picture a corner gets: u is
    // left to right, 0 to 1. The front face is corners 16 to 19 of a box.
    strip.geometry = cube.clone()
    const uv = strip.geometry.getAttribute('uv')
    for (let i = 16; i < 20; i++)
      uv.setX(i, uv.getX(i) / 2 + (side < 0 ? 0 : 0.5))
    return { side, board, block, strip }
  })

  const sheets = Array.from({ length: SHEETS }, () => {
    // A flat 1 × 1 rectangle cut into strips. bend() below moves its corners.
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1, STRIPS, 1),
      sheetPaper,
    )
    mesh.frustumCulled = false // its corners move, so always draw it
    root.add(mesh)
    return mesh
  })
  scene.add(root)

  let width = 0 // of the book, from its cover to its back
  let height = 0
  let depth = 0 // from the spine to the pages' edge

  /** Bends a sheet. angle: 0 = lying on the back half, OPEN_ANGLE = turned */
  function bend(sheet: THREE.Mesh, angle: number, lift: number) {
    const at = sheet.geometry.getAttribute('position')
    const length = depth - 0.05
    // The free edge lags behind while the page is in the air. sin() is 0 at
    // both ends of the turn and 1 in the middle, so it lands flat.
    const lag = Math.sin((angle / OPEN_ANGLE) * Math.PI) * 0.9
    let x = lift
    let z = -0.012
    // Walk along the page from the hinge, one strip at a time, each strip
    // pointing a bit further back than the one before
    for (let i = 0; i <= STRIPS; i++) {
      const a = angle - lag * (i / STRIPS)
      if (i > 0) {
        x += (Math.sin(a) * length) / STRIPS
        z -= (Math.cos(a) * length) / STRIPS
      }
      // Two corners per step: i is the top one, i + STRIPS + 1 the bottom one
      at.setXYZ(i, x, (height - 0.05) / 2, z)
      at.setXYZ(i + STRIPS + 1, x, -(height - 0.05) / 2, z)
    }
    at.needsUpdate = true // send the new corners to the graphics card
    sheet.geometry.computeVertexNormals() // which way each part now faces
  }

  // ---- Running it ----
  let shelfBook: THREE.Mesh | null = null // the box we're standing in for
  let onCard: ((at: { x: number; y: number }) => void) | null = null
  let clock = 0
  let direction = 0 // 1 = opening, -1 = going back, 0 = not moving

  // Made once and reused every frame, so we don't create rubbish 60 times a
  // second for the browser to clear up
  const start = new THREE.Vector3()
  const goal = new THREE.Vector3()
  const forward = new THREE.Vector3()

  function open(group: THREE.Group, card: NonNullable<typeof onCard>) {
    if (shelfBook) finish() // another book was still on its way back
    const data = group.userData
    shelfBook = data.mesh as THREE.Mesh
    width = data.width
    height = data.height
    depth = data.depth
    onCard = card
    clock = 0
    direction = 1

    // Dress up as this book: its leather and its spine
    const [side, , , , spine] =
      shelfBook.material as THREE.MeshStandardMaterial[]
    for (const half of halves) {
      half.board.material.fill(side)
      if (half.side > 0) half.board.material[0] = cover
      half.strip.material.fill(side)
      half.strip.material[4] = spine
      // Stretch the cubes to size and put them in place. A cube's position is
      // its middle, so everything is shifted by half its own size.
      half.board.scale.set(0.018, height, depth)
      half.board.position.set(half.side * (width / 2 - 0.009), 0, -depth / 2)
      half.strip.scale.set(width / 2, height, 0.012)
      half.strip.position.set((half.side * width) / 4, 0, -0.006)
      // The pages are a bit smaller than the covers, like in a real hardback
      half.block.scale.set(width / 2 - 0.018, height - 0.04, depth - 0.04)
      half.block.position.set(
        half.side * (width / 4 - 0.009),
        0,
        -(depth - 0.04) / 2 - 0.012,
      )
    }
    paintCover(coverCanvas, side.color, data.book)
    coverTexture.needsUpdate = true

    shelfBook.visible = false
    root.visible = true
    pose()
  }

  /** Works out where everything is at this moment of the clock */
  function pose() {
    // On the shelf: wherever the hidden box is. Its origin is its middle and
    // ours is its spine, so come forward by half its depth.
    shelfBook!.getWorldPosition(start)
    start.z += depth / 2 + 0.55 * during(SLIDE, clock)

    // In front of you: how far from the camera must it be for the open book
    // to fit? The same trigonometry as in resize() in scene.ts.
    const halfV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const far = Math.max(
      height / 0.62 / 2 / halfV, // at most 62% of the screen's height
      (depth * 2) / 0.86 / 2 / (halfV * camera.aspect), // 86% of its width
    )
    camera.getWorldDirection(forward) // the way the camera looks
    goal.copy(camera.position).addScaledVector(forward, far)
    const unfold = during(UNFOLD, clock)
    // Closed, the book sticks out to the right of its hinge. Shift it left so
    // the cover is in the middle, and undo that as it opens.
    goal.x -= (depth / 2) * (1 - unfold)
    root.position.lerpVectors(start, goal, during(TRAVEL, clock))

    // y turns it from spine to cover, then a bit more, so the open pages face
    // you evenly. x leans the top away, like a book on a stand.
    const turn = during(TURN, clock)
    const evenly = -Math.PI / 2 - (Math.PI - OPEN_ANGLE) / 2
    root.rotation.y = lerp(-1.4 * turn, evenly, unfold)
    root.rotation.x = -0.22 * turn
    front.rotation.y = -OPEN_ANGLE * unfold

    sheets.forEach((sheet, i) => {
      // Each page starts a little after the one before it. It can't pass the
      // cover, so it never turns further than the cover has opened.
      const from = lerp(FLIP[0], FLIP[1] - 0.5, i / (SHEETS - 1))
      const angle = OPEN_ANGLE * during([from, from + 0.5], clock)
      sheet.visible = unfold > 0.02
      bend(sheet, Math.min(angle, OPEN_ANGLE * unfold), 0)
      // Nudge the pile apart so no two pages are in exactly the same place
      // (the graphics card can't tell which is in front, and they flicker)
      sheet.position.x = 0.002 + 0.0012 * (SHEETS - i)
    })
  }

  /** Back on the shelf: hide the double, show the real one */
  function finish() {
    if (shelfBook) shelfBook.visible = true
    shelfBook = null
    onCard = null
    direction = 0
    clock = 0
    root.visible = false
  }

  function close() {
    if (!shelfBook) return
    onCard = null // closed before the card came out: don't show it
    direction = -1
  }

  function update(seconds: number) {
    if (!shelfBook) return
    clock += seconds * (direction < 0 ? -BACK_SPEED : direction)
    if (clock <= 0 && direction < 0) return finish()
    if (clock >= END) {
      clock = END
      direction = 0
    }
    pose()
    if (onCard && clock >= CARD_AT) {
      // Where is the open book on screen? project() turns a place in the room
      // into -1..1 across the screen; then -1..1 becomes pixels.
      goal.copy(root.position).project(camera)
      onCard({
        x: ((goal.x + 1) / 2) * window.innerWidth,
        y: ((1 - goal.y) / 2) * window.innerHeight,
      })
      onCard = null // once only
    }
  }

  return {
    root,
    open,
    close,
    update,
    moving: () => direction !== 0,
    away: () => shelfBook !== null,
    /** Called once, after the first frame has been drawn with it in view */
    hide: () => {
      if (!shelfBook) root.visible = false
    },
  }
}
