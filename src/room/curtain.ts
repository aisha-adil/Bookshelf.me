import * as THREE from 'three'

/**
 * A heavy velvet curtain, gathered and tied back to one side.
 *
 * It starts as a flat sheet (a plane split into many small squares) and
 * every corner point of those squares is then moved:
 *  - in and out (z) along a wave, which makes the vertical folds
 *  - sideways (x), squeezing the sheet narrow at the tie-back and letting
 *    it spread out again below, like real fabric pulled into a band
 *
 * Underneath, every 3D shape is just a list of corner points (vertices)
 * joined into triangles. The graphics card only draws triangles. Moving
 * the vertices reshapes the surface; the triangles follow.
 *
 * width: how wide it hangs at the top. height: rod to floor.
 * tieY: height of the tie-back above the floor.
 * pull: +1 gathers towards +x, -1 towards -x.
 * `1 | -1` in TypeScript means "only the number 1 or the number -1".
 */
export function createCurtain(
  width: number,
  height: number,
  tieY: number,
  pull: 1 | -1,
) {
  const group = new THREE.Group()
  const across = 120 // how many squares across the sheet
  const down = 160 // and how many down: 121 × 161 ≈ 19,500 vertices
  // PlaneGeometry(width, height, widthSegments, heightSegments): a flat
  // rectangle facing the camera, centred on (0, 0), cut into a grid
  const geometry = new THREE.PlaneGeometry(width, height, across, down)
  // attributes.position: the list of every vertex's x, y, z
  const pos = geometry.attributes.position
  // Real folds are never even: mix three waves of different sizes, with
  // fixed random offsets, so the folds vary in width and depth.
  // f = how many waves across the sheet, a = how strong, p = phase (shift)
  const rand = seeded(pull > 0 ? 11 : 5)
  const waves = [
    { f: 7, a: 1, p: rand() * 6 },
    { f: 13, a: 0.45, p: rand() * 6 },
    { f: 23, a: 0.18, p: rand() * 6 },
  ]
  // which edge the fabric is gathered towards, as a 0..1 position
  const anchor = pull > 0 ? 1 : 0
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    let y = pos.getY(i) + height / 2 // 0 at the floor, height at the rod
    const u = x / width + 0.5 // 0..1 across the sheet
    // How much of the width survives at this height: all of it at the
    // rod, about a fifth at the tie-back, then flaring out to the floor
    let keep: number // declared here, set in one of the two branches
    if (y > tieY) {
      // t: 0 at the tie-back, 1 at the rod
      const t = (y - tieY) / (height - tieY)
      // Math.pow(t, 0.8) is t to the power 0.8: a gentle curve, so the
      // fabric narrows smoothly rather than in a straight V
      keep = 0.2 + 0.8 * Math.pow(t, 0.8)
    } else {
      // t: 0 at the tie-back, 1 at the floor
      const t = 1 - y / tieY
      keep = 0.2 + 0.35 * Math.pow(t, 1.4)
    }
    // squeeze towards the gathered side: the distance from the anchor edge
    // shrinks to `keep` of what it was
    const nu = anchor + (u - anchor) * keep
    // folds get deeper where the fabric is bunched up
    const depth = 0.06 + 0.14 * (1 - keep)
    let z = 0
    // add the three waves together. Math.sin goes up and down between -1
    // and 1; u * f * 2π makes f full waves across the sheet
    for (const w of waves) z += Math.sin(u * w.f * Math.PI * 2 + w.p) * w.a
    z *= depth // *= multiplies and stores: z = z * depth
    // the fabric puffs forward just above the tie-back (it is pulled up a
    // little and drapes over the band). Math.exp(-(d²)/0.08) is a "bell
    // curve": 1 right at the spot 25 cm above the tie, fading to 0 away from it
    const overTie = y - tieY
    z += 0.18 * Math.exp(-((overTie - 0.25) ** 2) / 0.08) * (1 - keep * 0.6)
    // and pools on the floor: the last bit bends forward along the ground
    if (y < 0.12) {
      z += (0.12 - y) * 1.6
      y = Math.max(0.01, y * 0.4) // squash it down, but never below 1 cm
    }
    // write the moved vertex back (turning u and y back into real x and y)
    pos.setXYZ(i, (nu - 0.5) * width, y - height / 2, z)
  }
  // Normals: every vertex stores which way the surface faces there. The
  // lighting uses them to decide how bright each spot is. We moved the
  // vertices, so the old normals (all pointing straight out of a flat
  // sheet) are wrong. This recalculates them from the new triangles, so
  // the folds get light on one side and shadow on the other.
  geometry.computeVertexNormals()

  const nap = velvetTexture()
  // repeat the small velvet picture 3 times across and 6 times down
  nap.repeat.set(3, 6)
  // MeshPhysicalMaterial: MeshStandardMaterial plus extra real-world
  // effects (sheen, clearcoat, see-through glass...). Slower to draw, so we
  // only use it where we need one of those extras: here, sheen.
  const velvet = new THREE.MeshPhysicalMaterial({
    color: 0x4a1844, // deep plum
    map: nap,
    bumpMap: nap, // the soft, slightly uneven surface of the pile
    bumpScale: 0.6,
    roughness: 0.95,
    specularIntensity: 0.15, // velvet has almost no shine of its own
    // a faint glow of its own colour, so the plum still reads in the dark.
    // emissive light is added on top, whatever the lamps are doing
    emissive: 0x1a0618,
    // sheen: the soft bright edge real velvet gets where its tiny fibres
    // face sideways to you, strongest on folds seen at a grazing angle
    sheen: 0.35,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color(0x7a4a88),
    // By default only the front of a surface is drawn (to save work).
    // DoubleSide draws both, so the curtain's back shows in the folds.
    side: THREE.DoubleSide,
  })
  const cloth = new THREE.Mesh(geometry, velvet)
  cloth.position.y = height / 2 // the plane is centred; lift it to stand on y = 0
  cloth.receiveShadow = true
  group.add(cloth)

  // metalness: 0 = not metal (wood, cloth), 1 = pure metal. Metals reflect
  // their surroundings tinted by their own colour, which is why they need
  // the room's environment light (set in scene.ts) to look like metal.
  const silver = new THREE.MeshStandardMaterial({
    color: 0xc4cad4,
    metalness: 0.9,
    roughness: 0.3,
  })

  // The tie-back: a rope of two twisted strands, pulled tight round the
  // gathered fabric, with a tassel hanging from the front
  const gx = pull * width * 0.4 // middle of the gathered fabric
  // CatmullRomCurve3: a smooth curve through a list of 3D points.
  // Vector3 is a point (or direction) in 3D: x, y, z.
  // Array.from({ length: 24 }, (_, k) => ...) makes 24 points; `_` is the
  // unused first argument, k counts 0..23.
  const loop = new THREE.CatmullRomCurve3(
    Array.from({ length: 24 }, (_, k) => {
      const a = (k / 24) * Math.PI * 2 // once round a full circle
      return new THREE.Vector3(
        gx + Math.cos(a) * width * 0.105, // an oval round the fabric...
        tieY + Math.sin(a * 2) * 0.015, // ...that dips a little, like rope
        0.06 + Math.sin(a) * 0.2, // ...and wraps front to back
      )
    }),
    true, // closed: the curve joins back to its start
  )
  const plum = new THREE.MeshStandardMaterial({
    color: 0x5a2456,
    roughness: 0.75,
  })
  const silverThread = new THREE.MeshStandardMaterial({
    color: 0xb8bcc8,
    metalness: 0.6,
    roughness: 0.4,
  })
  // rope() returns two meshes (one per strand); ... spreads them into add()
  group.add(...rope(loop, 0.022, 26, true, plum, silverThread))

  // getPoint(0.25): the point a quarter of the way round the loop, which
  // is its front (closest to the camera)
  const start = loop.getPoint(0.25)
  // a knot where the loop is tied off, at the front: a small trefoil
  // knot shape (the simplest real knot), in the same two colours.
  // TorusKnotGeometry(radius, tube, tubularSegments, radialSegments, p, q):
  // a tube that winds p times round one way and q times the other; 2 and 3
  // make the classic trefoil knot
  const knot = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.035, 0.014, 64, 8, 2, 3),
    plum,
  )
  // .copy(start) sets the position to start's x, y, z; .add(...) nudges it.
  // Vectors are changed in place, and each method returns the vector, so
  // calls can be chained.
  knot.position.copy(start).add(new THREE.Vector3(0, -0.01, 0.03))
  // a thinner silver knot over it, turned a little, like a woven thread
  const knotShine = new THREE.Mesh(
    new THREE.TorusKnotGeometry(0.035, 0.008, 64, 6, 2, 3),
    silverThread,
  )
  knotShine.position.copy(knot.position)
  knotShine.rotation.z = 0.5
  group.add(knot, knotShine)
  // the cord drops from the front of the loop in a slight curve
  const capY = start.y - 0.42 // where the tassel head hangs
  const dropCurve = new THREE.CatmullRomCurve3([
    // .clone() makes a copy, so .add() doesn't change `start` itself
    start.clone().add(new THREE.Vector3(0, -0.04, 0.03)),
    new THREE.Vector3(start.x + 0.01, start.y - 0.2, start.z + 0.05),
    new THREE.Vector3(start.x, capY + 0.05, start.z + 0.06),
  ])
  group.add(...rope(dropCurve, 0.014, 6, false, plum, silverThread))

  // The tassel head: a silver knob with a beaded band and a flared collar
  const head = new THREE.Group()
  head.position.set(start.x, capY, start.z + 0.06)
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 20, 14), silver)
  // scale stretches an object along each axis: 1.25 tall makes an egg shape
  knob.scale.set(1, 1.25, 1)
  // TorusGeometry(radius, tube, radialSegments, tubularSegments): a ring
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(0.06, 0.012, 8, 24),
    silver,
  )
  band.rotation.x = Math.PI / 2 // a torus stands upright; lay it flat
  // CylinderGeometry(radiusTop, radiusBottom, height, radialSegments,
  // heightSegments, openEnded): wider at the bottom = a flared collar;
  // openEnded = true leaves off the top and bottom caps
  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.08, 0.07, 20, 1, true),
    silver,
  )
  collar.position.y = -0.09
  head.add(knob, band, collar)
  // the skirt: dozens of single threads hanging from the collar, fanning
  // out a little, of slightly uneven length, a few of them silver
  const pick = seeded(21)
  // one thin cylinder, 1 unit tall, shared by all 70 threads. Each thread
  // scales it to its own length (cheaper than 70 separate geometries).
  // 4 sides is enough: the threads are far too thin to see the corners
  const thread = new THREE.CylinderGeometry(0.004, 0.004, 1, 4)
  for (let k = 0; k < 70; k++) {
    const a = pick() * Math.PI * 2 // where round the collar
    const r = 0.03 + pick() * 0.04 // how far from the middle
    const len = 0.34 + pick() * 0.06
    // 1 in 5 threads silver (pick() < 0.2 is true 20% of the time)
    const strand = new THREE.Mesh(thread, pick() < 0.2 ? silverThread : plum)
    strand.scale.y = len
    // lean outwards from the middle, more for the outer threads
    strand.position.set(Math.cos(a) * r, -0.12 - len / 2, Math.sin(a) * r)
    // rotation.set(x, y, z): tilting round x and z by amounts that depend
    // on where the thread sits makes each one lean away from the centre
    strand.rotation.set(Math.sin(a) * r * 1.6, 0, -Math.cos(a) * r * 1.6)
    head.add(strand)
  }
  group.add(head)

  // Rings along the rod: 11 of them, spread evenly over the curtain's width
  const ringGeo = new THREE.TorusGeometry(0.06, 0.012, 8, 20)
  for (let k = 0; k <= 10; k++) {
    const r = new THREE.Mesh(ringGeo, silver)
    // k / 10 - 0.5 runs from -0.5 to 0.5, so the rings centre on the curtain
    r.position.set((k / 10 - 0.5) * width * 0.96, height + 0.02, 0)
    group.add(r)
  }
  return group
}

/** Small seeded random numbers, so the folds are the same every visit */
function seeded(seed: number) {
  let t = seed
  return () => {
    t = (t * 16807) % 2147483647
    return t / 2147483647
  }
}

/**
 * Velvet up close: fine speckled pile with faint vertical streaks where
 * the nap lies differently. Mid grey, so it darkens and lightens the plum.
 * (A colour map is multiplied with the material's color: grey 200 out of
 * 255 keeps about 78% of the plum, so lighter and darker speckles vary it.)
 */
function velvetTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const rand = seeded(3)
  ctx.fillStyle = '#c8c8c8'
  ctx.fillRect(0, 0, 256, 256)
  // thin vertical streaks, 2 px wide, each a slightly different grey
  for (let x = 0; x < 256; x += 2) {
    const v = 180 + rand() * 60
    ctx.fillStyle = `rgba(${v},${v},${v},0.5)`
    ctx.fillRect(x, 0, 2, 256)
  }
  // 9,000 single-pixel speckles: the fuzzy pile
  for (let k = 0; k < 9000; k++) {
    const v = 150 + rand() * 105
    ctx.fillStyle = `rgb(${v},${v},${v})`
    ctx.fillRect(rand() * 256, rand() * 256, 1, 1)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  return texture
}

/**
 * A rope: two thin strands wound round each other along a path. Each
 * strand is a tube whose centre circles the path as it goes.
 *
 * path: the line the rope follows. radius: how far each strand sits from
 * that line. turns: how many twists along the whole rope. closed: whether
 * the path is a loop. ...materials: any number of materials, one strand
 * each (the ... collects the remaining arguments into an array).
 */
function rope(
  path: THREE.Curve<THREE.Vector3>,
  radius: number,
  turns: number,
  closed: boolean,
  ...materials: THREE.Material[]
) {
  const steps = 400 // how many points along the rope
  // Frenet frames: at each step along a curve, three directions at right
  // angles: the tangent (the way the curve is heading), the normal and the
  // binormal (two sideways directions). Like knowing "forward", "left" and
  // "up" for a car driving along the curve. We circle the strands round
  // the path using the two sideways directions.
  const frames = path.computeFrenetFrames(steps, closed)
  // .map over the materials gives one strand each; `strand` is its index
  return materials.map((material, strand) => {
    const points: THREE.Vector3[] = []
    for (let i = 0; i <= steps; i++) {
      const t = i / steps // 0..1 along the rope
      // how far round the path this strand is here. The second strand is
      // half a turn (π) behind the first, so they stay on opposite sides.
      const angle = t * turns * Math.PI * 2 + strand * Math.PI
      // sideways offset = normal × cos(angle) + binormal × sin(angle):
      // a point on a small circle around the path
      const offset = frames.normals[i]
        .clone()
        .multiplyScalar(Math.cos(angle) * radius)
        .add(
          frames.binormals[i].clone().multiplyScalar(Math.sin(angle) * radius),
        )
      // getPointAt(t): the point at fraction t of the path's length
      points.push(path.getPointAt(t).add(offset))
    }
    const curve = new THREE.CatmullRomCurve3(points, closed)
    // TubeGeometry(path, tubularSegments, radius, radialSegments, closed):
    // wraps a round tube along the curve, like piping icing along a line.
    // radius × 1.05 makes the two strands overlap slightly, so no gap shows.
    return new THREE.Mesh(
      new THREE.TubeGeometry(curve, steps, radius * 1.05, 8, closed),
      material,
    )
  })
}

/** A silver curtain rod with round finials (knobs at each end) */
export function createRod(length: number) {
  const silver = new THREE.MeshStandardMaterial({
    color: 0xc4cad4,
    metalness: 0.9,
    roughness: 0.3,
  })
  const group = new THREE.Group()
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.035, length, 16),
    silver,
  )
  rod.rotation.z = Math.PI / 2 // cylinders stand upright; turn it sideways
  group.add(rod)
  for (const end of [-1, 1]) {
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), silver)
    knob.position.x = (end * length) / 2 // one at each end
    group.add(knob)
  }
  return group
}
