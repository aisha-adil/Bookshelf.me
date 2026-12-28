import * as THREE from 'three'

/**
 * Textures drawn in code. Each one paints a small picture on an invisible
 * <canvas> (the normal 2D one, like MS Paint), then hands it to Three.js
 * to wrap around a 3D object. No image files to download.
 */

/** A seeded random: the same seed always gives the same "random" numbers */
export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return { canvas, ctx: canvas.getContext('2d')! }
}

function toTexture(canvas: HTMLCanvasElement) {
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace // these are colours, not data
  texture.anisotropy = 4 // stays sharp when seen at an angle
  return texture
}

/** Wood: a brown base with many thin, slightly wavy darker lines (grain) */
//wood stain: espresso
//metal work: base color, dark grain, light grain
const STAIN = ['#3a2b27', '#211816', '#5a463e']

export function woodTexture(): THREE.Texture {
  const rand = seeded(7)
  const { canvas, ctx } = makeCanvas(512, 512)
  ctx.fillStyle = STAIN[0]
  ctx.fillRect(0, 0, 512, 512)

  for (let i = 0; i < 140; i++) {
    const x = rand() * 512
    const wave = 2 + rand() * 6
    ctx.strokeStyle = rand() > 0.5 ? STAIN[1] : STAIN[2]
    ctx.globalAlpha = 0.15 + rand() * 0.35
    ctx.lineWidth = 0.5 + rand() * 2
    ctx.beginPath()
    for (let y = 0; y <= 512; y += 8) {
      ctx.lineTo(x + Math.sin(y / 40 + i) * wave, y)
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  const texture = toTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping // tile it
  return texture
}

/**
 * A book spine: leather colour, a little mottling (wear), and gold
 * bands near the top and bottom, like old bound books.
 */
export function spineTexture(color: string, rand: () => number) {
  const { canvas, ctx } = makeCanvas(64, 256)
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 64, 256)

  // Wear: lots of tiny dark and light dots
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.05)'
    ctx.fillRect(rand() * 64, rand() * 256, 2, 2)
  }

  // Gold bands: some books get two, some four, some none
  const bands = [0, 2, 2, 4][Math.floor(rand() * 4)]
  ctx.fillStyle = '#c9a36a'
  for (let b = 0; b < bands / 2; b++) {
    const y = 18 + b * 14
    ctx.fillRect(0, y, 64, 3) // near the top
    ctx.fillRect(0, 256 - y - 3, 64, 3) // mirrored near the bottom
  }

  // A small label box where the title would go (titles come with books.json)
  if (rand() > 0.5) {
    ctx.strokeStyle = 'rgba(201,163,106,0.35)'
    ctx.lineWidth = 2
    ctx.strokeRect(12, 90, 40, 60)
  }

  return toTexture(canvas)
}

/*
  Carving for borders only, as a bump map (white = raised, black = cut in).
  Flat bands (bases, beams, cornices): a row of small pointed arches between two
  mouldings. Upright posts: reeding, thin rounded ridges running up the post
  like a bundle of slim columns.
 */

export function filigreeBand(vertical: boolean): THREE.Texture {
  if (vertical) {
    const { canvas, ctx } = makeCanvas(128, 256)
    //Five reeds across the post , each as a gradient of dark-light-dark
    const reeds = 5
    const w = 128 / reeds
    for (let i = 0; i < reeds; i++) {
      const g = ctx.createLinearGradient(i * w, 0, (i + 1) * w, 0)
      g.addColorStop(0, '#303030')
      g.addColorStop(0.5, '#e0e0e0')
      g.addColorStop(1, '#303030')
      ctx.fillStyle = g
      ctx.fillRect(i * w, 0, w, 256)
    }
    const texture = new THREE.CanvasTexture(canvas)
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    return texture
  }

  const { canvas, ctx } = makeCanvas(256, 128)
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, 256, 128)
  // Mouldings along bothe edges
  for (const [y, color] of [
    [8, '#e0e0e0'],
    [14, '#303030'],
    [120, '#e0e0e0'],
    [114, '#303030'],
  ] as const) {
    ctx.fillStyle = color
    ctx.fillRect(0, y - 3, 256, 6)
  }

  // a blind arcade: a row of small pointed arches cut into the wood

  const arch = (cx: number, grow: number) => {
    const hw = 11 + grow
    const bottom = 104 + grow
    const spring = 58
    ctx.beginPath()
    ctx.moveTo(cx - hw, bottom)
    ctx.lineTo(cx - hw, spring)
    ctx.arc(cx + hw, spring, hw * 2, Math.PI, Math.PI + Math.PI / 3)
    ctx.arc(cx - hw, spring, hw * 2, -Math.PI / 3, 0)
    ctx.lineTo(cx + hw, bottom)
    ctx.closePath()
  }

  for (let cx = 16; cx < 256; cx += 32) {
    arch(cx, 3)
    ctx.fillStyle = '#d8d8d8' //raised rim
    ctx.fill()
    arch(cx, 0)
    ctx.fillStyle = '#2a2a2a' //cut in
    ctx.fill()
    //four pointed star like in the window
    ctx.fillStyle = '#b0b0b0'
    ctx.beginPath()
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4 - Math.PI / 2
      const d = k % 2 ? 2.2 : 7
      ctx.lineTo(cx + Math.cos(a) * d, 52 + Math.sin(a) * d)
    }
    ctx.closePath()
    ctx.fill()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  return texture
}

/*A square block with the window's four-point star raised on it, for the
  post capitals. Also a bump map: a light rim, a dark sunken square
 inside it, and a light (raised) star in the middle.*/

export function rosetteTexture(): THREE.Texture {
  const { canvas, ctx } = makeCanvas(128, 128)
  ctx.fillStyle = '#d0d0d0'
  ctx.fillRect(0, 0, 128, 128)
  ctx.fillStyle = '#404040'
  ctx.fillRect(10, 10, 108, 108)
  ctx.fillStyle = '#e0e0e0'
  ctx.beginPath()
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 - Math.PI / 2
    const d = k % 2 ? 15 : 48
    ctx.lineTo(64 + Math.cos(a) * d, 64 + Math.sin(a) * d)
  }
  ctx.closePath()
  ctx.fill()
  return new THREE.CanvasTexture(canvas)
}

export function titledSpine(color: string, title: string, author: string) {
  const W = 128 // canvas width = the spine's width
  const H = 480 // height: same proportions as a 24 cm × 90 cm spine
  const { canvas, ctx } = makeCanvas(W, H)
  const texture = toTexture(canvas)
  const gold = '#c9a36a'
  const font = (px: number) => `${px}px "IM Fell English", Georgia, serif`

  function paint() {
    ctx.fillStyle = color
    ctx.fillRect(0, 0, W, H)
    // Same speckled leather grain as the filler spines
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle =
        Math.random() > 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.05)'
      ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2)
    }
    // Raised bands: a thick gold line with a thin one either side
    ctx.fillStyle = gold
    for (const y of [34, H - 92]) {
      ctx.fillRect(0, y, W, 6)
      ctx.fillRect(0, y - 8, W, 2)
      ctx.fillRect(0, y + 12, W, 2)
    }

    // The title, turned on its side. A canvas draws text left to right,
    // so we turn the whole canvas a quarter turn first:
    //   save()      remember the current position and angle
    //   translate() move the pen's origin to the spine's middle
    //   rotate()    turn by 90° (Math.PI / 2 radians), clockwise
    //   restore()   go back to the remembered state afterwards
    const room = H - 92 - 34 - 50 // free length between the bands
    let size = 64
    ctx.font = font(size)
    // measureText tells us how long the text comes out. Shrink the font
    // until the title fits between the bands and across the spine.
    while (size > 18 && ctx.measureText(title).width > room) {
      size -= 2
      ctx.font = font(size)
    }
    ctx.save()
    ctx.translate(W / 2, 34 + 25 + room / 2)
    ctx.rotate(Math.PI / 2)
    ctx.fillStyle = gold
    ctx.textAlign = 'center' // x is the middle of the text
    ctx.textBaseline = 'middle' // y is the middle of the text
    // shadow = a soft dark copy behind the text, so it looks pressed in
    ctx.shadowColor = 'rgba(0,0,0,0.6)'
    ctx.shadowBlur = 3
    ctx.fillText(title, 0, 0)
    ctx.restore() // undoes the translate, rotate AND the shadow

    // Surname across the bottom panel, small capitals
    const surname = author.split(' ').pop() ?? author // last word of the name
    ctx.font = font(22)
    ctx.fillStyle = gold
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(surname.toUpperCase(), W / 2, H - 46, W - 16) // last number = max width
    texture.needsUpdate = true // "the picture changed, send it to the GPU again"
  }

  paint()
  // document.fonts.load() returns a Promise: a value that arrives later.
  // .then(paint) = "when the font has arrived, run paint again".
  document.fonts.load(font(40)).then(paint)
  return texture
}
