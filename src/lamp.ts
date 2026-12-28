import * as THREE from 'three'

// One shared silver material for every metal part of the lantern.
// metalness 0.9: metals don't scatter light like wood; they mirror their
// surroundings, tinted by their own colour. roughness 0.35 blurs that
// mirror a little, like old polished silver.
const SILVER = new THREE.MeshStandardMaterial({
  color: 0xc4cad4,
  metalness: 0.9, // metals reflect their surroundings instead of scattering light
  roughness: 0.35,
})

/**
 * A soft round glow around the flame. A Sprite is a flat picture that
 * always turns to face the camera, so it looks like a halo from any angle.
 */
function glow(size: number): THREE.Sprite {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  // a radial gradient from the centre (radius 0) to the edge (radius 64):
  // bright warm in the middle, fading to fully see-through at the edge
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,200,130,0.9)')
  g.addColorStop(0.25, 'rgba(255,170,90,0.35)')
  g.addColorStop(1, 'rgba(255,150,60,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(canvas),
      // Normally a pixel REPLACES what's behind it. AdditiveBlending ADDS
      // its colour to what's behind instead, so the halo can only brighten,
      // never darken: exactly how real glowing light looks
      blending: THREE.AdditiveBlending,
      // The depth buffer is the graphics card's memory of how far away the
      // nearest thing drawn at each pixel is, so near things hide far ones.
      // depthWrite: false means the halo doesn't record itself there, so it
      // never hides the lantern's own glass and metal behind it
      depthWrite: false,
    }),
  )
  sprite.scale.set(size, size, 1) // a sprite is 1 × 1 unit until scaled
  return sprite
}

/**
 * The hanging lantern: a short chain from a bracket, a silver cap, a glass
 * body with a glowing flame inside, and a real light that casts shadows.
 * Returns the group plus the light, so the scene can make it flicker.
 */
export function createLamp(chainLength: number) {
  const lamp = new THREE.Group() // its origin is where it hangs from
  const body = new THREE.Group() // the lantern itself, at the chain's end
  body.position.y = -chainLength
  lamp.add(body) // body is inside lamp, so it moves with it

  // Chain: small rings, each turned 90 degrees from the last
  const link = new THREE.TorusGeometry(0.035, 0.009, 6, 12) // shared by all links
  for (let y = 0; y < chainLength; y += 0.06) {
    const ring = new THREE.Mesh(link, SILVER)
    ring.position.y = -y // downwards from the ceiling
    // y / 0.06 is the link number; % 2 is 0 or 1 (even or odd).
    // Odd links turn 90° (π/2) round the vertical axis, like a real chain
    ring.rotation.y = (y / 0.06) % 2 ? Math.PI / 2 : 0
    lamp.add(ring)
  }

  // Glass body: a lathe spins a 2D outline around the vertical axis,
  // like a potter's wheel. The outline is half of the lantern's shape.
  // Vector2 is a 2D point (x, y): x = distance from the axis, y = height.
  const outline = []
  for (let i = 0; i <= 20; i++) {
    const t = i / 20 // 0 = bottom, 1 = top
    // sin(t × π) goes 0 → 1 → 0, so the outline bulges in the middle:
    // a rounded lantern 17 cm wide (radius) and 50 cm tall
    outline.push(new THREE.Vector2(Math.sin(t * Math.PI) * 0.17, t * 0.5))
  }
  const glass = new THREE.Mesh(
    // LatheGeometry(points, segments): 32 slices around the spin
    new THREE.LatheGeometry(outline, 32),
    new THREE.MeshStandardMaterial({
      color: 0xffd9a0,
      emissive: 0xffa040, // emissive = glows on its own, needs no light
      emissiveIntensity: 0.6,
      // transparent + opacity: see-through. 0.45 = 45% solid, so the flame
      // and the halo show through the glass
      transparent: true,
      opacity: 0.45,
      roughness: 0.2, // glass is smooth and shiny
    }),
  )
  glass.position.y = -0.62
  body.add(glass)

  // Silver cap on top and a small base underneath (cylinders that are
  // narrower at one end: radiusTop, radiusBottom, height, segments)
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.11, 0.1, 24),
    SILVER,
  )
  cap.position.y = -0.1
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.03, 0.06, 24),
    SILVER,
  )
  base.position.y = -0.65
  body.add(cap, base)

  // The flame: a small bright ball inside the glass. MeshBasicMaterial
  // ignores lights, so it always shows at full brightness, like a flame
  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xfff0c8 }),
  )
  flame.position.y = -0.38
  body.add(flame)

  // The real light, at the flame. Everything above only LOOKS bright;
  // this is what actually lights the books.
  // PointLight(colour, intensity, distance): shines equally in every
  // direction from one point, like a bare bulb or a flame. distance 16 =
  // its light fades to nothing 16 units away.
  const light = new THREE.PointLight(0xffb46b, 16, 16)
  light.position.y = -0.38
  light.castShadow = true
  // How shadows work: the graphics card renders the scene from the light's
  // point of view into a hidden picture (the shadow map), recording how
  // far away the nearest thing is in each direction. When drawing a
  // surface, anything further from the light than that recorded distance
  // is in shadow. A point light needs 6 such pictures (one per direction,
  // like the faces of a cube).
  // mapSize: the shadow map's resolution. Bigger = sharper shadow edges
  // but more work. 1024 × 1024 is a good middle.
  light.shadow.mapSize.set(1024, 1024)
  // bias: a tiny nudge that stops surfaces wrongly shadowing themselves
  // (stripy "shadow acne" from rounding errors)
  light.shadow.bias = -0.002
  // radius: blurs the shadow's edge, like a soft flame's light
  light.shadow.radius = 4
  body.add(light)

  // A warm halo around the flame
  const halo = glow(1.4)
  halo.position.y = -0.38
  body.add(halo)

  // Note: none of the lamp's parts cast shadows (that is the default).
  // The light sits inside the glass, so if the glass cast a shadow it
  // would block its own light completely.

  // return two things at once as an object; scene.ts unpacks them with
  // const { lamp, light } = createLamp(...)
  return { lamp, light }
}
