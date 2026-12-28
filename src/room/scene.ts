import * as THREE from 'three'
// RoomEnvironment: a ready-made, invisible "room" that Three.js can use as
// soft light coming from all around (see scene.environment below)
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { type Book, books } from '../books/books'
import { createBookcase, tileUVs } from './bookcase'
import { createCurtain, createRod } from './curtain'
import { createLamp } from './lamp'
import { createCard } from '../books/card'
import { enableBookPicking } from '../books/picking'
import { createScroll } from './scroll'
import { woodTexture, filigreeBand } from './textures'
import { createWindow } from './window'

/*
 * THE ROOM
 * This file doesn't build any object's details. It sets up WebGL, places
 * everything the other files make, adds the lights and camera, and runs
 * the animation loop.
 *
 * WebGL is the browser's way of letting JavaScript use the graphics card.
 * On its own it only knows how to draw triangles very fast. Three.js sits
 * on top and gives us scenes, cameras, lights and materials, then turns
 * them into WebGL calls for us.
 */

// The wall, left to right: window | bookcase | pillar | bookcase | window
// (1 unit is roughly 1 metre)
const CASE_WIDTH = 4
const PILLAR_WIDTH = 0.7 // just wide enough for the lantern
const SHELVES = 5
const FLOOR = -3.6 // the floor's height (y). Everything stands on this.
const WINDOW_WIDTH = 3
const WINDOW_HEIGHT = 7.9
const WINDOW_SILL = 0.35 // how high the window starts above the floor
// Window centres sit near the screen edges, so they get partly cut off
const WINDOW_X = 8.2

// What must always fit on screen: both bookcases plus a little margin...
const VIEW_WIDTH = (PILLAR_WIDTH / 2 + CASE_WIDTH + 0.4) * 2
// ...and the full height of the room
const VIEW_HEIGHT = 10.0
// Eye level, looking straight at the wall
const EYE = new THREE.Vector3(0, FLOOR + VIEW_HEIGHT / 2 - 0.35, 0)

const LAMP_BRIGHTNESS = 13

/**
 * The narrow carved pillar between the bookcases: a board, a carved
 * skirting and cornice, a spire on top, the lamp bracket and the Ash
 * plaque. height: up to where the bookcase arches begin. topY: the
 * bookcase tips, so the spire can rise between them.
 * Returns the pillar and where the lamp should hang.
 */
function createPillar(height: number, topY: number) {
  const pillar = new THREE.Group()
  const woodMap = woodTexture()
  // the same two wood materials as the bookcases (see bookcase.ts)
  const plain = new THREE.MeshStandardMaterial({
    map: woodMap,
    bumpMap: woodMap,
    bumpScale: 1.2,
    roughness: 0.75,
  })
  const carved = new THREE.MeshStandardMaterial({
    map: woodMap,
    bumpMap: filigreeBand(false),
    bumpScale: 4,
    roughness: 0.7,
  })
  const depth = 0.6
  const boardGeometry = new THREE.BoxGeometry(PILLAR_WIDTH, height, depth)
  // repeat the grain every 0.45 units, like the bookcases
  tileUVs(boardGeometry, PILLAR_WIDTH / 0.45, height / 0.45)
  const board = new THREE.Mesh(boardGeometry, plain)
  board.position.y = height / 2 // a box's position is its centre
  board.receiveShadow = true
  pillar.add(board)

  // Skirting (the base) and cornice (the top ledge), matching the cases
  const skirtingGeometry = new THREE.BoxGeometry(
    PILLAR_WIDTH,
    0.25,
    depth + 0.1,
  )
  tileUVs(skirtingGeometry, PILLAR_WIDTH / 0.5, 1)
  const skirting = new THREE.Mesh(skirtingGeometry, carved)
  skirting.position.y = 0.125
  const corniceGeometry = new THREE.BoxGeometry(PILLAR_WIDTH + 0.02, 0.18, 0.75)
  tileUVs(corniceGeometry, PILLAR_WIDTH / 0.36, 1)
  const cornice = new THREE.Mesh(corniceGeometry, carved)
  cornice.position.set(0, height - 0.09, 0.05)
  pillar.add(skirting, cornice)

  // A tall spire rising into the gap between the two pointed tops:
  // a square shaft (45% of its height) topped by a 4-sided cone (55%)
  const spireHeight = topY - height + 0.2
  const shaft = new THREE.Mesh(
    new THREE.BoxGeometry(
      PILLAR_WIDTH * 0.55,
      spireHeight * 0.45,
      PILLAR_WIDTH * 0.55,
    ),
    plain,
  )
  shaft.position.set(0, height + (spireHeight * 0.45) / 2, 0.05)
  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(PILLAR_WIDTH * 0.42, spireHeight * 0.55, 4),
    plain,
  )
  spire.rotation.y = Math.PI / 4 // line the cone's faces up with the shaft
  spire.position.set(
    0,
    height + spireHeight * 0.45 + (spireHeight * 0.55) / 2,
    0.05,
  )
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), plain)
  knob.position.set(0, height + spireHeight + 0.03, 0.05)
  // a = b = true sets both in one line
  shaft.castShadow = spire.castShadow = true
  pillar.add(shaft, spire, knob)

  const front = depth / 2 // the pillar's front face (z)
  const silver = new THREE.MeshStandardMaterial({
    color: 0xc4cad4,
    metalness: 0.9,
    roughness: 0.35,
  })
  // The lamp bracket: a round wall plate and an arm sticking out from it
  const lampHeight = height * 0.8
  const arm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.6, 12),
    silver,
  )
  arm.rotation.x = Math.PI / 2 // tip the cylinder forward, out of the wall
  arm.position.set(0, lampHeight, front + 0.3)
  const plate = new THREE.Mesh(
    new THREE.CylinderGeometry(0.1, 0.1, 0.03, 24), // a flat disc
    silver,
  )
  plate.rotation.x = Math.PI / 2
  plate.position.set(0, lampHeight, front + 0.01)
  pillar.add(arm, plate)

  // The Ash plaque, on the skirting: the engraving is painted on a canvas
  const plaqueCanvas = document.createElement('canvas')
  plaqueCanvas.width = 256
  plaqueCanvas.height = 96
  const ctx = plaqueCanvas.getContext('2d')!
  ctx.fillStyle = '#b8c0cc' // silver face
  ctx.fillRect(0, 0, 256, 96)
  ctx.strokeStyle = '#3c4048' // engraved border line
  ctx.lineWidth = 4
  ctx.strokeRect(8, 8, 240, 80)
  ctx.fillStyle = '#2a2e36'
  // ctx.font works like the CSS font property: size, then font family
  ctx.font = '56px "IM Fell English", Georgia, serif'
  ctx.textAlign = 'center' // x is the text's middle, not its left edge
  ctx.textBaseline = 'middle' // y is the text's middle, not its baseline
  ctx.fillText('Ash', 128, 52)
  const plaqueTexture = new THREE.CanvasTexture(plaqueCanvas)
  plaqueTexture.colorSpace = THREE.SRGBColorSpace
  const face = new THREE.MeshStandardMaterial({
    map: plaqueTexture,
    metalness: 0.6,
    roughness: 0.4,
  })
  // a thin box: plain silver on 5 faces, the engraving on the front (the
  // 5th in the face order right, left, top, bottom, FRONT, back)
  const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.19, 0.02), [
    silver,
    silver,
    silver,
    silver,
    face,
    silver,
  ])
  plaque.position.set(0, 0.13, front + 0.06)
  // Clicking the plaque opens the About page (picking.ts reads these)
  plaque.userData = { href: '/about/', label: 'About Ash' }
  pillar.add(plaque)

  return {
    pillar,
    plaque,
    // the end of the bracket arm, where the lantern hangs
    lampAt: new THREE.Vector3(0, lampHeight, front + 0.58),
  }
}

/**
 * Moonlight. The moon is high up outside, so its light comes steeply
 * down through each window. A spotlight can carry a picture (its "map"),
 * like a projector: we give it the window's own glass, so the coloured
 * panes land on the floor and the lower shelves.
 * side: -1 for the left window, 1 for the right.
 */
function moonlight(side: number, glass: THREE.Texture, scene: THREE.Scene) {
  // SpotLight(colour, intensity, distance, angle, penumbra, decay):
  //   a cone of light from one point, like a torch
  //   distance 0 = no cut-off; angle 0.42 radians ≈ 24° half-width cone;
  //   penumbra 0.3 = the cone's edge fades softly over 30% of its width;
  //   decay 2 = light weakens with the square of distance, as in real life
  //   (which is why the intensity number has to be so big)
  const light = new THREE.SpotLight(0x9aa8ff, 700, 0, 0.42, 0.3, 2)
  // high up and outside the window, shining down across the room
  light.position.set(side * (WINDOW_X + 1.5), FLOOR + 10, 1.2)
  // a spotlight points at its `target`, an invisible object we place
  light.target.position.set(-side * 1.2, FLOOR + 0.6, 1.0)
  // The light shines a softened copy of the window's picture: blurred and
  // small, so the leading falls as soft bands of light, not sharp lines
  const soft = document.createElement('canvas')
  // texture.image is the canvas the glass was painted on. `as` tells
  // TypeScript what type it is, since textures can hold other image types
  const image = glass.image as HTMLCanvasElement
  soft.width = 128 // small on purpose: fewer pixels = softer bands
  soft.height = Math.round((128 * image.height) / image.width) // same proportions
  const softCtx = soft.getContext('2d')!
  // filter works like CSS filters: blurs and brightens what's drawn next
  softCtx.filter = 'blur(3px) brightness(1.2)'
  // drawImage copies one picture onto this canvas, resized to fit
  softCtx.drawImage(image, 0, 0, soft.width, soft.height)
  const softGlass = new THREE.CanvasTexture(soft)
  softGlass.colorSpace = THREE.SRGBColorSpace
  light.map = softGlass // the projector slide
  light.castShadow = true // a map needs shadows switched on
  light.shadow.mapSize.set(1024, 1024)
  light.shadow.bias = -0.0015
  light.shadow.radius = 2
  // the target must be in the scene too, or the light can't aim at it
  scene.add(light, light.target)

  // A softer, lower fill from the same side, so the shelves stay cool
  // and readable where the projected panes do not reach
  const fill = new THREE.SpotLight(0x8ea0ff, 90, 0, 0.6, 1, 2)
  fill.position.set(side * (WINDOW_X - 0.6), FLOOR + 6.4, 2.2)
  fill.target.position.set(-side * 1.2, FLOOR + 2.8, 0)
  scene.add(fill, fill.target)
}

/**
 * Decides which shelf each reviewed book goes on.
 * Books are sorted by category, so a category stands together, then
 * shelved in reading order: the left case top to bottom, then the right
 * case top to bottom, like a real library. Inside a category they keep
 * the order of books.json, so a series stays in order.
 * Returns shelves[side][shelf] = the books for that shelf, with side
 * 0 = left case, 1 = right case, and shelf 0 = the bottom one.
 */
function shelveBooks(list: Book[]) {
  // [...list] copies the array, so sorting doesn't reorder the original.
  // localeCompare compares two strings alphabetically ("Classics" < "Fantasy").
  // sort() is "stable": books with the same category keep their order.
  const sorted = [...list].sort((a, b) => a.category.localeCompare(b.category))
  // [side, shelf] pairs in the order we fill them. Shelf 0 is the bottom,
  // so counting down from SHELVES - 1 goes top to bottom.
  const order: [number, number][] = []
  for (const side of [0, 1])
    for (let shelf = SHELVES - 1; shelf >= 0; shelf--) order.push([side, shelf])
  // How many books each shelf takes: e.g. 25 books / 10 shelves = 3 per shelf
  const perShelf = Math.ceil(sorted.length / order.length)
  // Array.from({ length: n }, fn) = an array of n things made by fn
  const shelves: Book[][][] = [0, 1].map(() =>
    Array.from({ length: SHELVES }, () => []),
  )
  sorted.forEach((book, i) => {
    const [side, shelf] = order[Math.floor(i / perShelf)]
    shelves[side][shelf].push(book)
  })
  return shelves
}

/**
 * Builds the whole room on the page's <canvas> and keeps it drawing.
 * Called once, from main.ts.
 */
export function startScene(canvas: HTMLCanvasElement) {
  // The renderer is what actually draws: it takes the scene and camera and
  // turns them into pixels on the canvas, using WebGL.
  const renderer = new THREE.WebGLRenderer({
    canvas, // draw on our existing <canvas id="scene">
    antialias: true, // smooth the jagged "staircase" on slanted edges
    alpha: true, // let the page background show where nothing is drawn
  })
  // devicePixelRatio: how many real screen pixels per CSS pixel (2 or more
  // on sharp phone and laptop screens). Capped at 2: beyond that the
  // graphics card does 2× the work for a difference nobody can see.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  // Tone mapping: the lighting maths can produce brightness far above what
  // a screen can show. ACES Filmic squeezes it into range the way film
  // does, so bright spots roll off softly instead of clipping to flat white.
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15 // overall brightness, like a camera
  renderer.shadowMap.enabled = true // turn shadows on at all
  // PCF soft shadows: samples the shadow map several times around each
  // point and averages, which blurs the edges
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  // Nothing in the room moves, so work the shadows out once instead of
  // every frame (a big saving: each light renders the scene for its own
  // shadow map). needsUpdate = true asks for that one calculation.
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true

  // The scene: the container everything visible goes into
  const scene = new THREE.Scene()
  // Environment light: metals and shiny surfaces need something to reflect,
  // or they look black. PMREMGenerator pre-blurs a picture of the
  // RoomEnvironment into a form the materials can read fast; 0.04 = how
  // blurry. Every material in the scene then gets soft light from it.
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.08 // very faint: it's night

  // PerspectiveCamera(fov, aspect, near, far): fov = how tall the view is in
  // degrees (40 is a natural, not-fisheye lens); aspect is set in resize();
  // nothing nearer than 0.1 or further than 80 units is drawn
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 80)

  // Back wall and floor
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 20),
    new THREE.MeshStandardMaterial({ color: 0x24180f, roughness: 0.95 }),
  )
  wall.position.set(0, FLOOR + 8, -0.45)
  wall.receiveShadow = true
  // .clone() makes a separate copy, so changing its repeat doesn't change
  // the wood on the bookcases
  const floorTexture = woodTexture().clone()
  floorTexture.repeat.set(30, 8) // small floorboard grain over a big floor
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 14),
    new THREE.MeshStandardMaterial({
      map: floorTexture,
      color: 0x6a5040,
      roughness: 0.6, // a bit shinier than the shelves: polished floor
    }),
  )
  // a plane stands upright; tip it back 90° to lie flat
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, FLOOR, 6.5)
  floor.receiveShadow = true
  scene.add(wall, floor)

  // Bookcases, tight against the pillar. The left one has the scroll in
  // its niche instead of books.
  let springY = 0
  let topY = 0
  const shelved = shelveBooks(books)
  const clickable: THREE.Group[] = [] // every reviewed book in the room
  for (const side of [-1, 1]) {
    // side > 0 is true for the right bookcase: only that one gets niche books
    const bookcase = createBookcase(
      CASE_WIDTH,
      SHELVES,
      side > 0,
      shelved[side < 0 ? 0 : 1], // the left case gets list 0, the right list 1
    )
    // ... "spreads" an array: push(...a) adds each item, not the array itself
    clickable.push(...bookcase.userData.reviewed)
    bookcase.position.set(side * (PILLAR_WIDTH / 2 + CASE_WIDTH / 2), FLOOR, 0)
    scene.add(bookcase)
    // read the heights bookcase.ts left in userData, for the pillar
    topY = bookcase.userData.topY
    springY = bookcase.userData.springY
    if (side < 0) {
      const scroll = createScroll(1.15, 0.12)
      scroll.position.set(
        bookcase.position.x + 0.15,
        FLOOR + bookcase.userData.nicheY,
        -0.02,
      )
      scroll.rotation.y = 0.45 // turned a little, as if put down casually
      scene.add(scroll)
    }

    const glass = createWindow(WINDOW_WIDTH, WINDOW_HEIGHT)
    glass.position.set(side * WINDOW_X, FLOOR + WINDOW_SILL, -0.4)

    // A velvet curtain on the bookcase side of each window, tied back
    // towards the bookcase, so the wall between them isn't empty
    const caseEdge = PILLAR_WIDTH / 2 + CASE_WIDTH // outer edge of the case
    const windowEdge = WINDOW_X - WINDOW_WIDTH / 2 // inner edge of the window
    // fill the gap, overlapping the window by 35 cm
    const curtainWidth = windowEdge + 0.35 - (caseEdge + 0.25)
    const rodY = FLOOR + WINDOW_SILL + WINDOW_HEIGHT + 0.35
    const curtain = createCurtain(
      curtainWidth,
      rodY - FLOOR,
      2.6, // tie-back height
      // -side gathers it towards the bookcase. `as 1 | -1` promises
      // TypeScript the number is exactly 1 or -1, which createCurtain wants
      -side as 1 | -1,
    )
    curtain.position.set(
      side * (caseEdge + 0.25 + curtainWidth / 2),
      FLOOR,
      -0.05,
    )
    scene.add(curtain)
    const rodLength = WINDOW_WIDTH + 2 + curtainWidth
    const rod = createRod(rodLength)
    rod.position.set(side * (caseEdge + 0.15 + rodLength / 2), rodY, 0.02)
    scene.add(rod)
    scene.add(glass)
    moonlight(side, glass.userData.glass, scene)
  }

  // { pillar, lampAt } unpacks the two things createPillar returns
  const { pillar, plaque, lampAt } = createPillar(springY, topY)
  pillar.position.y = FLOOR
  scene.add(pillar)

  const { lamp, light } = createLamp(0.2)
  lamp.position.copy(lampAt)
  lamp.position.y += FLOOR // lampAt was measured from the pillar's foot
  light.intensity = LAMP_BRIGHTNESS
  light.distance = 9 // a smaller warm pool than the default
  scene.add(lamp)

  /**
   * Fits the view to the browser window. Runs at the start and whenever
   * the window changes size.
   */
  function resize() {
    // pull innerWidth and innerHeight out of window, renamed w and h
    const { innerWidth: w, innerHeight: h } = window
    renderer.setSize(w, h) // the canvas fills the window
    camera.aspect = w / h // width ÷ height, so nothing looks squashed
    // Half the camera's view angle, up-down and left-right (in radians)
    const halfV = THREE.MathUtils.degToRad(camera.fov / 2)
    const halfH = Math.atan(Math.tan(halfV) * camera.aspect)
    // Trigonometry: to see something S wide at half-angle A, you must stand
    // (S / 2) / tan(A) away. Work that out for the width and the height we
    // must fit, and stand at whichever is further, so BOTH always fit.
    camera.position.z = Math.max(
      VIEW_WIDTH / 2 / Math.tan(halfH),
      VIEW_HEIGHT / 2 / Math.tan(halfV),
    )
    camera.position.y = EYE.y
    camera.lookAt(EYE) // turn the camera to face that point
    // the camera caches its lens maths; this tells it to redo it after
    // we changed aspect
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)

  // People who've asked their system for less motion get one still frame
  // and no animation. matchMedia checks a CSS media query from JavaScript.
  // People can ask their system to cut down on motion (an accessibility
  // setting). Then: no drifting camera, no flicker, and hovered books jump
  // out instead of gliding. Hover and click still work.
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // Clicking a book opens its review card, flying out from the book.
  const showCard = createCard()
  const picking = enableBookPicking(
    camera,
    clickable,
    [plaque],
    (book, group) => {
      // Where is the book on screen? Take its 3D position in the room
      // (getWorldPosition adds up its own, its bookcase's... positions),
      // lift it to the middle of the book, then project() runs it through
      // the camera, turning it into the -1..1 screen box (the reverse of
      // what the Raycaster does). Finally -1..1 back to pixels.
      const at = group.getWorldPosition(new THREE.Vector3())
      at.y += 0.45
      at.project(camera)
      showCard(book, {
        x: ((at.x + 1) / 2) * window.innerWidth,
        y: ((1 - at.y) / 2) * window.innerHeight,
      })
    },
  )
  // When the card closes (×, Esc or a click outside), the book goes back.
  // 'close' is an event every <dialog> fires when it closes.
  document
    .querySelector('dialog.review')!
    .addEventListener('close', picking.putBack)

  // Parallax: the camera drifts slightly with the mouse, which makes the
  // room feel 3D. target is where the camera wants to be.
  const target = { x: 0, y: 0 }
  window.addEventListener('pointermove', (e) => {
    if (still) return // reduced motion: the camera stays put
    // mouse position as -0.5..0.5 across the window, scaled down to a small
    // movement (half a unit sideways, a quarter up and down)
    target.x = (e.clientX / window.innerWidth - 0.5) * 0.5
    target.y = (e.clientY / window.innerHeight - 0.5) * -0.25
  })

  // setAnimationLoop runs this function before every screen refresh
  // (usually 60 times a second). time = milliseconds since the page opened.
  renderer.setAnimationLoop((time) => {
    const t = time / 1000 // in seconds
    if (!still) {
      // flicker: two sine waves at different speeds added together, so the
      // lamp brightness wobbles a little without an obvious rhythm
      light.intensity =
        LAMP_BRIGHTNESS + Math.sin(t * 2.1) * 0.6 + Math.sin(t * 5.3) * 0.3
    }
    // Easing: each frame, move 5% of the remaining way towards the target.
    // Fast when far, slowing as it arrives, so the drift feels smooth.
    camera.position.x += (target.x - camera.position.x) * 0.05
    camera.position.y += (EYE.y + target.y - camera.position.y) * 0.05
    camera.lookAt(EYE.x, EYE.y, 0) // keep looking at the middle of the wall
    picking.update(still) // hover test + slide the books
    renderer.render(scene, camera) // draw one frame
  })
}
