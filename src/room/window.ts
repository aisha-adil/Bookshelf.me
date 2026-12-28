import * as THREE from 'three'

/*
 * THE STAINED-GLASS WINDOW
 * The glass is not built from hundreds of 3D pieces. glassTexture() paints
 * the whole window flat on a canvas, like an artist's drawing, and
 * createWindow() stretches that picture over ONE flat arch-shaped mesh.
 * Then a stone surround is built around it in 3D.
 * Canvas reminder: (0, 0) is the top-left and y grows DOWNWARDS.
 */

// A "marker" colour. Lines drawn in exactly this colour get turned into
// silver metal by metalLeading() below. It's never seen on screen itself.
const LEAD = '#0d0906'

// The leading between the panes is silver: a dark edge with a lighter
// shine down the middle (Ash's pick, 24 Dec)
const METAL = { edge: '#3c4048', shine: '#b8c0cc' }

/**
 * Makes every lead-coloured line on this canvas look like metal: drawn
 * once wide in the dark edge colour, then again thinner in the shine.
 *
 * How: in JavaScript, an object's functions can be replaced. We keep the
 * real stroke function as `plain`, then put our own function in its place.
 * From then on, every ctx.stroke() in this file runs ours first.
 * .bind(ctx) fixes `this` inside the saved function to the canvas context,
 * so calling plain() on its own still draws on the right canvas.
 */
function metalLeading(ctx: CanvasRenderingContext2D) {
  const plain = ctx.stroke.bind(ctx)
  ctx.stroke = () => {
    // not a lead line? draw it normally and stop here
    if (ctx.strokeStyle !== LEAD) return plain()
    const width = ctx.lineWidth
    // save() remembers the current drawing settings (colour, width...),
    // restore() puts them back, so our changes don't leak out
    ctx.save()
    ctx.strokeStyle = METAL.edge
    plain() // 1st pass: the full-width dark edge
    ctx.strokeStyle = METAL.shine
    // Math.max(1, ...) means never thinner than 1 px
    ctx.lineWidth = Math.max(1, width * 0.35)
    plain() // 2nd pass: a thinner bright line down the middle
    ctx.restore()
  }
}

/**
 * Pointed Gothic arch outline (straight sides, two arcs meeting in a
 * point) as a THREE.Shape, for building 3D pieces. Same idea as
 * gothicArch() in bookcase.ts. Origin = middle of the base.
 * sharp: arc radius as a multiple of halfWidth (1 = round, 2 = equilateral)
 */
function lancet(halfWidth: number, rise: number, sharp = 2): THREE.Shape {
  const s = new THREE.Shape()
  const w = halfWidth * sharp // arc radius; 2 = equilateral, 1 = round
  const c = w - halfWidth // how far each arc's centre sits past the middle
  // the angle where each arc reaches the tip (cos of it = c / w)
  const angle = Math.acos(c / w)
  s.moveTo(-halfWidth, 0)
  s.lineTo(-halfWidth, rise)
  s.absarc(c, rise, w, Math.PI, Math.PI - angle, true)
  s.absarc(-c, rise, w, angle, 0, true)
  s.lineTo(halfWidth, 0)
  s.lineTo(-halfWidth, 0)
  return s
}

/**
 * Same arch, as a canvas path (for painting, not 3D).
 * (cx, bottom) is the middle of its base. Because canvas y grows down,
 * "up" means subtracting, and the arc angles are flipped compared with
 * lancet() above.
 */
function lancetPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  bottom: number,
  halfWidth: number,
  rise: number,
  sharp = 2,
) {
  const w = halfWidth * sharp
  const c = w - halfWidth
  const angle = Math.acos(c / w)
  const top = bottom - rise // canvas y grows downwards
  ctx.beginPath()
  ctx.moveTo(cx - halfWidth, bottom)
  ctx.lineTo(cx - halfWidth, top)
  ctx.arc(cx + c, top, w, Math.PI, Math.PI + angle)
  ctx.arc(cx - c, top, w, -angle, 0)
  ctx.lineTo(cx + halfWidth, bottom)
  ctx.closePath()
}

/**
 * Real stained glass is cut pane by pane, and no two panes are quite the
 * same. This fills each diamond of the big lattice with its own colour:
 * the hue moves from blue at the bottom to purple higher up, and every
 * pane gets a small random shift in lightness.
 * W, H: the canvas size. size: one diamond's width in px.
 * pale: true for the two middle lancets, which are lighter.
 */
function panes(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  size: number,
  pale: boolean,
) {
  // a different seed for pale and dark lancets, so they don't match
  const rand = seededRandom(pale ? 7 : 3)
  const half = size / 2
  // The lattice is two families of diagonal lines: x - y = constant and
  // x + y = constant, one every `size` px. a and b count along each family.
  for (let a = -20; a < 20; a++) {
    for (let b = -20; b < 20; b++) {
      // centres sit between the two families of lattice lines
      const d1 = size * (a + 0.5) // x - y
      const d2 = W + size * (b + 0.5) // x + y
      // solve x - y = d1 and x + y = d2 for x and y
      const cx = (d1 + d2) / 2
      const cy = (d2 - d1) / 2
      // skip diamonds that fall completely off the canvas
      if (cx < -half || cx > W + half || cy < -half || cy > H + half) continue
      const height = 1 - cy / H // 0 at the bottom, 1 at the top
      const hue = 228 + height * 38 // blue (228) up to violet (266)
      const sat = pale ? 70 : 62
      const light =
        (pale ? 62 : 38) + height * (pale ? 12 : 10) + (rand() - 0.5) * 12
      // hsl(hue°, saturation%, lightness%): a colour described as a
      // position on the colour wheel, how vivid it is, and how light.
      // Much easier than hex for "same colour, a bit lighter".
      // The `backticks` make a template string: ${...} inserts a value.
      ctx.fillStyle = `hsl(${hue}, ${sat}%, ${light}%)`
      // a diamond: left point, top point, right point, bottom point
      ctx.beginPath()
      ctx.moveTo(cx - half, cy)
      ctx.lineTo(cx, cy - half)
      ctx.lineTo(cx + half, cy)
      ctx.lineTo(cx, cy + half)
      ctx.closePath()
      ctx.fill()
    }
  }
}

/**
 * Small seeded random numbers, so the glass looks the same every visit.
 * A very old, simple generator (Park–Miller): multiply by 16807, keep the
 * remainder after dividing by 2147483647 (% is "remainder"), and scale to
 * 0..1. Seed must not be 0.
 */
function seededRandom(seed: number) {
  let t = seed
  return () => {
    t = (t * 16807) % 2147483647
    return t / 2147483647
  }
}

/**
 * A four-pointed star outline at (x, y), points r px long. It only builds
 * the path; the caller decides to fill() and/or stroke() it.
 */
function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath()
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 - Math.PI / 2 // 45° steps, starting at the top
    const d = k % 2 ? r * 0.32 : r // even k = point, odd k = narrow waist
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
  }
  ctx.closePath()
}

/**
 * Long thin diamond leading over whatever is already painted.
 * Draws two families of parallel diagonal lines across the box (x0, y0) to
 * (x1, y1). w, h: one diamond's width and height. width: line thickness.
 * Drawn in LEAD, so metalLeading turns every line silver.
 */
function lattice(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  w: number,
  h: number,
  width = 2,
) {
  ctx.strokeStyle = LEAD
  ctx.lineWidth = width
  // how far the diagonals must sweep sideways to cover the whole box
  const span = (y1 - y0) * (w / h) + (x1 - x0)
  // start on a whole number of steps, so lines land on a fixed grid
  // (Math.ceil rounds up to a whole number)
  for (let k = -Math.ceil(span / w) * w; k < span; k += w) {
    ctx.beginPath()
    // one line leaning one way...
    ctx.moveTo(x0 + k, y0)
    ctx.lineTo(x0 + k + (y1 - y0) * (w / h), y1)
    // ...and its mirror leaning the other way
    ctx.moveTo(x1 - k, y0)
    ctx.lineTo(x1 - k - (y1 - y0) * (w / h), y1)
    ctx.stroke()
  }
}

/**
 * The window painted flat, after reference #4: four lancets with thin
 * diamond leading (a pale glowing pair in the middle, purple outer pair
 * with star ornaments), and Ash's own curved head design.
 *
 * aspect: height ÷ width of the real window, so the painting has the same
 * proportions and nothing gets stretched. headRatio: how much of the
 * height is the pointed head. sharp: how pointed (as in lancet()).
 */
function glassTexture(
  aspect: number,
  headRatio: number,
  sharp: number,
): THREE.Texture {
  const W = 512 // canvas width in px; the height follows from the aspect
  const H = Math.round(W * aspect) // same scale both ways, so arcs stay true
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  metalLeading(ctx) // from now on, LEAD lines become silver
  // behind everything: the metal frame the panes sit in
  ctx.fillStyle = METAL.edge
  ctx.fillRect(0, 0, W, H)

  // The window's own outline on the canvas: straight sides, pointed top
  const spring = H * headRatio // where the arch begins
  const outline = () => lancetPath(ctx, W / 2, H, W / 2, H - spring, sharp)
  ctx.save()
  outline()
  // clip(): from now on, nothing gets painted outside the current path.
  // Like masking tape around the window shape. restore() removes it.
  ctx.clip()

  // Four lancets: their sizes, used by the head too
  const side = 26 // the border band inside the frame
  const gap = 12 // space between lancets (where the mullions go)
  const lw = (W - side * 2 - gap * 3) / 4 // one lancet's width
  const bottom = H - 14
  const top = spring // lancets' straight sides end
  // .map turns [0..4] into the x of each mullion line (the 5 edges)
  const edges = [0, 1, 2, 3, 4].map((i) => side - gap / 2 + i * (lw + gap))

  // The head is Ash's own design (her coloured drawing).
  // Every line up here is a curve; the criss-cross lattice stays below.
  //   blue:   two arches nested inside the outline
  //   yellow: a row of small pointed arches linking the lancet tips
  //   purple: a curved V rising from the middle mullion to the blue arches
  //   teal:   a spade hanging from the inner arch's tip
  // Heights are a share of the head (0 = where the arch starts, 1 = the tip)
  const at = (share: number) => spring - share * spring
  const hw = W / 2 - side // nested arches start at the border's inner edge
  // an arch from the same feet with radius hw × k; returns its radius r,
  // centre offset c, and apex (the y of its tip)
  const nested = (k: number) => {
    const r = hw * k
    const c = r - hw
    return { r, c, apex: spring - Math.sqrt(r * r - c * c) }
  }
  // an arch springing from the same line, with its tip at height y.
  // (The formula solves "which k puts the tip exactly at y?" with algebra.)
  const tipAt = (y: number) =>
    nested(((spring - y) ** 2 + hw * hw) / (2 * hw * hw))
  const archB = tipAt(at(0.845)) // the outer nested arch (blue in the drawing)
  const archC = tipAt(at(0.69)) // the inner one
  // builds an arch's path; `a: { r: number; c: number }` says a must be an
  // object with r and c numbers (TypeScript checks this)
  const archPath = (a: { r: number; c: number }) => {
    const ang = Math.acos(a.c / a.r)
    ctx.beginPath()
    ctx.moveTo(W / 2 - hw, spring)
    ctx.arc(W / 2 + a.c, spring, a.r, Math.PI, Math.PI + ang)
    ctx.arc(W / 2 - a.c, spring, a.r, -ang, 0)
  }

  // Purple V: each arm leaves the middle mullion's top steeply and leans
  // out as it rises, ending on arch B (left arm here; the right mirrors it)
  const yEnd = at(0.51)
  // x where arch B is at height yEnd (from the circle equation)
  const xEnd = W / 2 + archB.c - Math.sqrt(archB.r ** 2 - (spring - yEnd) ** 2)
  // A quadratic curve goes from a start point to an end point, bending
  // towards a "control point" in between (it doesn't pass through it).
  const vCtrl = [W / 2 - 14, at(0.36)]
  // the point at fraction t (0..1) along that curve: the standard formula
  // (1-t)²·start + 2(1-t)t·control + t²·end, for x and for y
  const vPoint = (t: number) => [
    (1 - t) ** 2 * (W / 2) + 2 * (1 - t) * t * vCtrl[0] + t * t * xEnd,
    (1 - t) ** 2 * top + 2 * (1 - t) * t * vCtrl[1] + t * t * yEnd,
  ]
  const vArm = (mirror: boolean) => {
    ctx.beginPath()
    ctx.moveTo(W / 2, top)
    // quadraticCurveTo(controlX, controlY, endX, endY); W - x mirrors x
    ctx.quadraticCurveTo(
      mirror ? W - vCtrl[0] : vCtrl[0],
      vCtrl[1],
      mirror ? W - xEnd : xEnd,
      yEnd,
    )
  }
  // where the left arm is at height y: try 201 points along the curve and
  // keep the one whose height is closest (simple, and plenty accurate)
  const vX = (y: number) => {
    let best = [W / 2, top]
    for (let k = 0; k <= 200; k++) {
      const p = vPoint(k / 200)
      if (Math.abs(p[1] - y) < Math.abs(best[1] - y)) best = p
    }
    return best[0]
  }

  // Teal spade: a stem down from arch C's tip, inward-curving sides out to
  // the V's arms, and a shallow curved bottom
  const yT = at(0.5) // top of the spade
  const ySide = at(0.3) // its widest point, touching the V's arms
  const yBot = at(0.26) // its bottom
  const spade = () => {
    const xl = vX(ySide)
    const xr = W - xl
    ctx.beginPath()
    ctx.moveTo(W / 2, yT)
    ctx.quadraticCurveTo(W / 2 + 4, ySide - 30, xr, ySide)
    ctx.quadraticCurveTo(W / 2 + 18, yBot, W / 2, yBot)
    ctx.quadraticCurveTo(W / 2 - 18, yBot, xl, ySide)
    ctx.quadraticCurveTo(W / 2 - 4, ySide - 30, W / 2, yT)
    ctx.closePath()
  }

  // Yellow: small pointed arches from one lancet tip to the next, peaking
  // over each mullion
  // a lancet with sharp 2 has its tip √3 × half-width above its sides
  const lancetTip = top - (lw / 2) * Math.sqrt(3)
  const centres = [0, 1, 2, 3].map((i) => side + lw / 2 + i * (lw + gap))
  const yPeak = at(0.24)
  const linkArches = () => {
    ctx.beginPath()
    for (let i = 0; i < 3; i++) {
      const x0 = centres[i]
      const x1 = centres[i + 1]
      const xm = (x0 + x1) / 2 // the peak sits halfway between two tips
      // each side starts steep and meets the other at an angle, so the
      // top comes to a point instead of rounding over
      const lift = lancetTip - yPeak
      ctx.moveTo(x0, lancetTip)
      // bezierCurveTo(c1x, c1y, c2x, c2y, endX, endY): like a quadratic
      // curve but with TWO control points, so the start and end can each
      // leave at their own angle
      ctx.bezierCurveTo(
        x0 + (xm - x0) * 0.3,
        lancetTip - lift,
        xm - (xm - x0) * 0.3,
        yPeak + lift * 0.2,
        xm,
        yPeak,
      )
      ctx.moveTo(x1, lancetTip)
      ctx.bezierCurveTo(
        x1 - (x1 - xm) * 0.3,
        lancetTip - lift,
        xm + (x1 - xm) * 0.3,
        yPeak + lift * 0.2,
        xm,
        yPeak,
      )
    }
  }

  // (A bare { } block just groups these lines together; it changes nothing)
  {
    // Each section of the head gets its own glass:
    // outer band deep blue, middle band violet, the field inside rich purple.
    // Painted biggest first, each smaller shape on top of the last.
    ctx.fillStyle = '#2a3cb4'
    ctx.fillRect(0, 0, W, spring + 4)
    archPath(archB)
    ctx.fillStyle = '#5b36c8'
    ctx.fill()
    archPath(archC)
    const field = ctx.createLinearGradient(0, archC.apex, 0, spring)
    field.addColorStop(0, '#4a24a8')
    field.addColorStop(1, '#6a3cd0')
    ctx.fillStyle = field
    ctx.fill()
    // inside the V: paler blue, carrying the middle lancets' light upwards
    ctx.save()
    archPath(archC)
    ctx.clip() // only paint inside arch C
    // (closed far above, so arch C's curve is the top edge)
    vArm(false)
    ctx.lineTo(xEnd, 0)
    ctx.lineTo(W - xEnd, 0)
    ctx.lineTo(W - xEnd, yEnd)
    ctx.quadraticCurveTo(W - vCtrl[0], vCtrl[1], W / 2, top)
    const vGlow = ctx.createLinearGradient(0, yEnd, 0, top)
    vGlow.addColorStop(0, '#6a5ee0')
    vGlow.addColorStop(1, '#9aa6f4')
    ctx.fillStyle = vGlow
    ctx.fill()
    ctx.restore() // remove the arch C clip
    // the small arches over the lancet tips: lighter lilac. The path runs
    // over the link arches, then back along the lancet tops to close it.
    linkArches()
    for (let i = 3; i >= 0; i--) ctx.lineTo(centres[i], top)
    ctx.fillStyle = 'rgba(190,170,255,0.35)' // 35% see-through lilac
    ctx.fill()
    // the spade glows: brightest in its middle
    spade()
    // createRadialGradient(x0, y0, r0, x1, y1, r1): a blend between two
    // circles, here from a tiny bright centre out to a 70 px edge
    const glow = ctx.createRadialGradient(
      W / 2,
      ySide - 10,
      4,
      W / 2,
      ySide - 10,
      70,
    )
    glow.addColorStop(0, '#f4f2ff')
    glow.addColorStop(1, '#b8b0f8')
    ctx.fillStyle = glow
    ctx.fill()
  }

  // The four lancets
  for (let i = 0; i < 4; i++) {
    const cx = side + lw / 2 + i * (lw + gap) // this lancet's centre x
    const inner = i === 1 || i === 2 // || means "or": the middle two
    ctx.save()
    lancetPath(ctx, cx, bottom, lw / 2, bottom - top)
    ctx.clip() // paint only inside this lancet
    panes(ctx, W, H, 128, inner)
    // one big lattice laid over the whole window (as in the drawing), so
    // its lines carry on across the mullions
    lattice(ctx, 0, W, 0, H, 128, 128, 4)
    // one star near the top of each lancet
    star(ctx, cx, top + 73, 17)
    ctx.fillStyle = '#d8d0ff'
    ctx.fill()
    ctx.lineWidth = 2
    ctx.stroke() // still LEAD from lattice(), so a silver outline
    ctx.restore()
    ctx.strokeStyle = LEAD
    ctx.lineWidth = 8 // stone mullions between the lancets
    lancetPath(ctx, cx, bottom, lw / 2, bottom - top)
    ctx.stroke()
  }

  // The head's stone lines, drawn over the glass (all in LEAD → silver)
  ctx.strokeStyle = LEAD
  ctx.lineWidth = 8
  {
    archPath(archB)
    ctx.stroke()
    archPath(archC)
    ctx.stroke()
    linkArches()
    ctx.stroke()
    vArm(false)
    ctx.stroke()
    vArm(true)
    ctx.stroke()
    spade()
    ctx.stroke()
    // the spade's stem, from arch C's tip down to the spade
    ctx.beginPath()
    ctx.moveTo(W / 2, archC.apex)
    ctx.lineTo(W / 2, yT)
    ctx.stroke()
    // stars in the head's spaces, where the drawing has them: [x, y, size]
    for (const [x, y, rr] of [
      [W / 2, (archB.apex + archC.apex) / 2 + 6, 15],
      [W / 2 - 128, at(0.36), 15],
      [W / 2 + 128, at(0.36), 15],
      [edges[1], (yPeak + lancetTip) / 2 + 4, 12],
      [edges[3], (yPeak + lancetTip) / 2 + 4, 12],
    ]) {
      star(ctx, x, y, rr)
      ctx.fillStyle = '#d8d0ff'
      ctx.fill()
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.lineWidth = 8 // back to mullion thickness for the next lines
    }
  }

  // Solder joints: a small silver blob wherever lead lines meet, as on
  // real handmade glass. First every crossing of the diamond lattice that
  // falls inside a lancet...
  const joints: number[][] = [] // a list of [x, y] pairs, empty to start
  for (let i = 0; i < 4; i++) {
    const cx = side + lw / 2 + i * (lw + gap)
    lancetPath(ctx, cx, bottom, lw / 2, bottom - top)
    for (let k = -W; k <= W * 2; k += 128) {
      for (let m = -W; m <= H + W; m += 128) {
        // lines x - y = k and x + y = m cross here
        const x = (k + m) / 2
        const y = (m - k) / 2
        // isPointInPath(x, y): is this point inside the path just built
        // (this lancet)? We test the point and 4 neighbours 7 px away, so
        // blobs right on the lancet's edge (under the mullion) are skipped.
        // .every(...) is true only if the test passes for all five.
        const inside = [
          [0, 0],
          [7, 0],
          [-7, 0],
          [0, 7],
          [0, -7],
        ].every(([dx, dy]) => ctx.isPointInPath(x + dx, y + dy))
        if (inside) joints.push([x, y]) // push adds to the end of the list
      }
    }
  }
  // ...then the points where the head's lines meet
  const xl = vX(ySide)
  joints.push(
    [W / 2, top],
    [xEnd, yEnd],
    [W - xEnd, yEnd],
    [W / 2, archC.apex],
    [W / 2, yT],
    [xl, ySide],
    [W - xl, ySide],
    // ...spreads a list into separate items: one joint per lancet tip...
    ...centres.map((x) => [x, lancetTip]),
    // ...and one at the peak of each link arch
    ...[0, 1, 2].map((i) => [(centres[i] + centres[i + 1]) / 2, yPeak]),
  )
  for (const [x, y] of joints) {
    // a tiny ball: bright highlight a little up-left of centre, fading to
    // the dark metal edge, which reads as a rounded blob of solder
    const blob = ctx.createRadialGradient(x - 1.5, y - 1.5, 0.5, x, y, 6)
    blob.addColorStop(0, '#eef2f8')
    blob.addColorStop(0.5, METAL.shine)
    blob.addColorStop(1, METAL.edge)
    ctx.fillStyle = blob
    ctx.beginPath()
    ctx.arc(x, y, 6, 0, Math.PI * 2) // a full circle, radius 6 px
    ctx.fill()
  }

  ctx.restore() // remove the window-outline clip

  // Border band just inside the frame: small purple and blue panes.
  // A very thick stroke along the outline: half of it falls outside the
  // canvas window shape, half inside, making a band.
  ctx.save()
  outline()
  ctx.lineWidth = side * 2
  ctx.strokeStyle = '#3a2a9a'
  ctx.stroke()
  // setLineDash([16, 4]): draw 16 px, skip 4 px, repeat. The gaps show the
  // colour underneath, so the band looks like a row of small panes.
  ctx.setLineDash([16, 4])
  ctx.lineWidth = side * 2 - 16
  ctx.strokeStyle = '#2440b0'
  ctx.stroke()
  ctx.restore()

  // Brightest in the middle, as if the moon were behind the window: a
  // see-through gradient from clear in the middle to 50% black at the edges
  const fade = ctx.createRadialGradient(
    W / 2,
    H * 0.4,
    W * 0.15,
    W / 2,
    H * 0.45,
    H * 0.7,
  )
  fade.addColorStop(0, 'rgba(0,0,0,0)')
  fade.addColorStop(1, 'rgba(0,0,0,0.5)')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, W, H)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace // these are real colours
  texture.anisotropy = 8 // keep it sharp even from the side
  return texture
}

/**
 * Cut stone blocks laid in courses: a cool grey with speckles, and dark
 * joints with a light edge under each one, so the joints read as cut in.
 * Used as both the colour and the bump map. One block course = 64 px.
 */
function stoneTexture(): THREE.Texture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const rand = seededRandom(41)
  ctx.fillStyle = '#5c606c'
  ctx.fillRect(0, 0, size, size)
  // each block a slightly different shade, like real cut stone
  const course = 64 // height of one row of blocks; blocks are twice as wide
  for (let row = 0; row < size / course; row++) {
    const offset = row % 2 ? course : 0 // joints staggered, like brickwork
    for (let x = -course; x < size; x += course * 2) {
      const shade = 84 + Math.floor(rand() * 22)
      // rgb(red, green, blue), each 0..255. A little more blue = cool grey
      ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 12})`
      ctx.fillRect(x + offset, row * course, course * 2, course)
    }
  }
  // speckles and small pits in the stone
  for (let i = 0; i < 2500; i++) {
    const v = Math.floor(rand() * 70 + 50)
    ctx.fillStyle = `rgba(${v},${v},${v + 8},0.35)`
    ctx.fillRect(rand() * size, rand() * size, 1 + rand() * 2, 1 + rand() * 2)
  }
  // the joints: a dark groove with a light lip just below it. Used as a
  // bump map, dark = sunken and light = raised, so it looks carved in.
  for (let row = 0; row <= size / course; row++) {
    const y = row * course
    // the horizontal joint under this row
    ctx.fillStyle = '#2e3038'
    ctx.fillRect(0, y - 2, size, 4)
    ctx.fillStyle = 'rgba(220,224,235,0.35)'
    ctx.fillRect(0, y + 2, size, 1.5)
    // the upright joints between blocks in this row
    const offset = row % 2 ? course : 0
    for (let x = offset; x < size + course; x += course * 2) {
      ctx.fillStyle = '#2e3038'
      ctx.fillRect(x - 2, y, 4, course)
      ctx.fillStyle = 'rgba(220,224,235,0.3)'
      ctx.fillRect(x + 2, y, 1.5, course)
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  // the frame's faces use metres as texture coordinates: one block course
  // is about 45 cm tall. repeat scales the UVs for us (like tileUVs):
  // 1 / 1.8 means one copy of the picture covers 1.8 units.
  texture.repeat.set(1 / 1.8, 1 / 1.8)
  return texture
}

/**
 * A tall Gothic stained-glass window in a stone surround.
 * Origin is the middle of its bottom edge.
 */
export function createWindow(width: number, height: number) {
  const group = new THREE.Group()
  // arc radius as a multiple of half the width: 2 = equilateral, higher = taller
  const sharp = 2.8
  const c = (width / 2) * (sharp - 1)
  const r = (width / 2) * sharp
  const head = Math.sqrt(r * r - c * c) // how tall the pointed part is
  const rise = height - head // the straight sides below it
  const frameWidth = 0.22

  // The glass: the arch shape filled flat (32 = how smooth the curves are)
  const glassGeometry = new THREE.ShapeGeometry(
    lancet(width / 2, rise, sharp),
    32,
  )
  // A ShapeGeometry's UVs are its x/y positions in units, but the picture
  // needs 0..1 across and up. x runs from -width/2 to +width/2, so
  // (x + width/2) / width maps it to 0..1; y / height does the same upwards.
  // This lines the painting up with the arch exactly once.
  const uv = glassGeometry.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, (uv.getX(i) + width / 2) / width, uv.getY(i) / height)
  }
  const painting = glassTexture(height / width, head / height, sharp)
  const glass = new THREE.Mesh(
    glassGeometry,
    // MeshBasicMaterial ignores all lights and always shows its colours at
    // full strength. Glass with the moon behind it glows by itself, so it
    // shouldn't get darker in the dark room.
    new THREE.MeshBasicMaterial({ map: painting }),
  )
  // The moonlight shines this same picture into the room (scene.ts reads it)
  group.userData.glass = painting
  group.add(glass)

  // The stone surround: three rings stepping back from the glass, like
  // the carved mouldings of a real Gothic window. Each ring is a pointed
  // arch with the next one cut out of it, pushed forward a different amount.
  const stoneMap = stoneTexture()
  const stone = new THREE.MeshStandardMaterial({
    map: stoneMap,
    bumpMap: stoneMap, // the same picture makes the joints look cut in
    bumpScale: 2,
    roughness: 0.9, // stone is very matt
  })
  // outer/inner: how far each ring reaches beyond the glass edge.
  // depth: how far it sticks out. The innermost ring sticks out the most.
  const rings = [
    { outer: frameWidth + 0.5, inner: frameWidth + 0.18, depth: 0.12 },
    { outer: frameWidth + 0.18, inner: frameWidth, depth: 0.26 },
    { outer: frameWidth, inner: 0, depth: 0.34 },
  ]
  for (const ring of rings) {
    const shape = lancet(width / 2 + ring.outer, rise, sharp)
    shape.holes.push(lancet(width / 2 + ring.inner, rise, sharp))
    const mesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, {
        depth: ring.depth,
        bevelEnabled: true,
        bevelSize: 0.03,
        bevelThickness: 0.03,
        bevelSegments: 2,
        curveSegments: 48, // big curves, so more segments to stay smooth
      }),
      stone,
    )
    mesh.position.z = -0.1 // start just behind the glass
    mesh.receiveShadow = true
    group.add(mesh)
  }

  // A deep stone sill under the glass, as wide as the outer ring
  const sill = new THREE.Mesh(
    new THREE.BoxGeometry(width + (frameWidth + 0.5) * 2, 0.16, 0.6),
    stone,
  )
  sill.position.set(0, -0.08, 0.12)
  sill.receiveShadow = true
  group.add(sill)

  return group
}
