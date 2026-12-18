import * as THREE from 'three'

const WOOD = 0x4a2c17
const LAMP_LIGHT = 0xffb46b

function createBookcase(): THREE.Group {
  // bookcase created as a single grouped object
  const wood = new THREE.MeshStandardMaterial({ color: WOOD, roughness: 0.8 })
  const bookcase = new THREE.Group()

  const width = 2.2
  const height = 3.6
  const depth = 0.5
  const t = 0.08 // thickness

  function plank( //helper to create planks and add to book case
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

  plank(t, height, depth, -width / 2, 0, 0) //left side
  plank(t, height, depth, width / 2, 0, 0) //right side
  plank(width, t, depth, 0, height / 2, 0) //top
  plank(width, t, depth, 0, -height / 2, 0) //bottom
  plank(width, height, t, 0, 0, -depth / 2) //back panel

  for (let i = 1; i <= 3; i++) // thrre shelves in between evenly spaced
  {
    const y = -height / 2 + (height / 4) * 1
    plank(width - t, t, depth - t, 0, y, t / 2)
  }

  return bookcase
}

export function startScene(canvas: HTMLCanvasElement) {
  // 1. Renderer - draws 3d world on canvas
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

  // 2. Scene - container for the 3d world
  const scene = new THREE.Scene()

  // 3. Camera - aspect, field of view, perspective, where we look from
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50)
  camera.position.set(0, 0, 8.5)

  // 4. Lights - lights up the scene
  scene.add(new THREE.AmbientLight(0xffe2c0, 0.25))
  const lantern = new THREE.PointLight(LAMP_LIGHT, 18, 12)
  lantern.position.set(0, 1, 1.5)
  scene.add(lantern)

  // 5. Objects - two bookcases, one on each side, turned slightly inwards
  const left = createBookcase()
  left.position.set(-3, -0.2, 0)
  left.rotation.y = 0.3
  const right = createBookcase()
  right.position.set(3, -0.2, 0)
  right.rotation.y = -0.3
  scene.add(left, right)

  // to get rid of stretching, softness and pixelation
  function resize() {
    const { innerWidth: w, innerHeight: h } = window
    renderer.setSize(w, h)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)

  // reduced motion settings dealt with here
  const still = window.matchMedia('(prefres-reduces-motion: reduce)').matches
  if (still) {
    renderer.render(scene, camera)
    window.addEventListener('resize', () => renderer.render(scene, camera))
    return
  }

  const target = { x: 0, y: 0 }
  window.addEventListener('pointermove', (e) => {
    target.x = (e.clientX / window.innerWidth - 0.5) * 0.6
    target.y = (e.clientY / window.innerHeight - 0.5) * -0.3
  })

  // The render lopp - runs about 60X/sec
  renderer.setAnimationLoop(() => {
    camera.position.x += (target.x - camera.position.x) * 0.05
    camera.position.y += (target.y - camera.position.y) * 0.05
    camera.lookAt(0, 0, 0)
    renderer.render(scene, camera)
  })
}
