import * as THREE from 'three'

/**
 * Aged parchment: warm cream with blotches and darker ends.
 * The picture wraps round the roll: left to right on the canvas becomes
 * once round the cylinder. The gradient darkens both ends of the canvas,
 * which meet at the back of the roll, so the back looks shadowed.
 */
function parchmentTexture(): THREE.Texture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  // a left-to-right blend: dark brown edges, cream middle
  const g = ctx.createLinearGradient(0, 0, 256, 0)
  g.addColorStop(0, '#6e4c24')
  g.addColorStop(0.1, '#c9a96e')
  g.addColorStop(0.5, '#d8bd86')
  g.addColorStop(0.9, '#c9a96e')
  g.addColorStop(1, '#6e4c24')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 128)
  // The edge of the outer sheet, running along the roll
  ctx.fillStyle = 'rgba(90,60,25,0.55)'
  ctx.fillRect(0, 84, 256, 3)
  // 40 faint brown blotches (age stains) of random size and darkness.
  // Math.random is fine here: no one will notice the stains move between
  // visits, so there's no need for a seeded random.
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(110,70,25,${Math.random() * 0.14})`
    ctx.beginPath()
    // a circle: angle 0 to 7 radians (a bit more than a full turn, 2π ≈ 6.28)
    ctx.arc(
      Math.random() * 256,
      Math.random() * 128,
      4 + Math.random() * 18,
      0,
      7,
    )
    ctx.fill()
  }
  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/**
 * The book scroll: a rolled parchment tied with a red ribbon. Lies on
 * its side; its origin is the middle of the roll, resting on y = 0.
 * length, radius: its size, with default values if the caller leaves
 * them out.
 */
export function createScroll(length = 0.62, radius = 0.075) {
  const group = new THREE.Group()
  const paper = new THREE.MeshStandardMaterial({
    map: parchmentTexture(),
    roughness: 0.85, // paper is matt
  })
  // an open-ended tube (no caps); the ends get their own spiral picture
  const roll = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, length, 32, 1, true),
    paper,
  )
  roll.rotation.z = Math.PI / 2 // lie it down along x
  roll.castShadow = true
  roll.receiveShadow = true
  group.add(roll)

  // The ends: a spiral of paper seen end-on, painted on a small canvas
  const endCanvas = document.createElement('canvas')
  endCanvas.width = endCanvas.height = 128
  const ec = endCanvas.getContext('2d')!
  ec.fillStyle = '#d8bc84'
  ec.fillRect(0, 0, 128, 128)
  ec.strokeStyle = '#7a5428'
  ec.lineWidth = 2
  ec.beginPath()
  // a spiral: as the angle a grows (6 full turns, 12π), the distance from
  // the centre r grows with it
  for (let a = 0; a < Math.PI * 12; a += 0.1) {
    const r = 6 + a * 1.5
    ec.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r)
  }
  ec.stroke()
  const endTexture = new THREE.CanvasTexture(endCanvas)
  endTexture.colorSpace = THREE.SRGBColorSpace
  for (const side of [-1, 1]) {
    // CircleGeometry(radius, segments): a flat disc
    const end = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 32),
      new THREE.MeshStandardMaterial({ map: endTexture, roughness: 0.9 }),
    )
    // a disc faces the camera; turn it 90° to face along the roll, outwards
    end.rotation.y = (side * Math.PI) / 2
    end.position.x = (side * length) / 2
    group.add(end)
  }

  // Ribbon: a thin band round the middle, plus two loose tails
  const ribbon = new THREE.MeshStandardMaterial({
    color: 0x7a1418, // deep red
    roughness: 0.5, // satin, a little shiny
  })
  // a ring just 4 mm bigger than the roll, so it sits on its surface
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(radius + 0.004, 0.012, 8, 32),
    ribbon,
  )
  band.rotation.y = Math.PI / 2 // turn it to wrap around the lying roll
  group.add(band)
  for (const side of [-1, 1]) {
    // each tail is a thin flat box, tilted down and slightly apart
    const tail = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.005, 0.16),
      ribbon,
    )
    tail.position.set(side * 0.025, -radius * 0.7, radius + 0.06)
    tail.rotation.set(-0.9, side * 0.4, 0)
    tail.castShadow = true
    group.add(tail)
  }

  // A soft dark patch underneath, so it sits on the wood, not over it.
  // (Real shadows from the lamp are too soft to show the tight dark line
  // where a round object touches a surface, so we paint one.)
  const shadowCanvas = document.createElement('canvas')
  shadowCanvas.width = shadowCanvas.height = 64
  const sc = shadowCanvas.getContext('2d')!
  const sg = sc.createRadialGradient(32, 32, 4, 32, 32, 32)
  sg.addColorStop(0, 'rgba(0,0,0,0.75)')
  sg.addColorStop(1, 'rgba(0,0,0,0)')
  sc.fillStyle = sg
  sc.fillRect(0, 0, 64, 64)
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(length * 1.15, radius * 3.2),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(shadowCanvas),
      transparent: true, // use the picture's see-through parts
      depthWrite: false, // don't hide anything behind it (see lamp.ts)
    }),
  )
  contact.rotation.x = -Math.PI / 2 // lay the plane flat on the shelf
  contact.position.y = -radius + 0.003 // just above the shelf, under the roll
  group.add(contact)

  // lift everything by the radius, so the roll rests ON y = 0 instead of
  // being half sunk into the shelf
  group.position.y = radius
  return group
}
