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
export function woodTexture(): THREE.Texture {
  const rand = seeded(7)
  const { canvas, ctx } = makeCanvas(512, 512)
  ctx.fillStyle = '#4a2c17'
  ctx.fillRect(0, 0, 512, 512)

  for (let i = 0; i < 140; i++) {
    const x = rand() * 512
    const wave = 2 + rand() * 6
    ctx.strokeStyle = rand() > 0.5 ? '#2e1a0c' : '#5e3a1f'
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
