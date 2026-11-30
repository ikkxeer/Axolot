import * as THREE from 'three'
import { lightAxolotl } from './three/axolotl/lighting'
import { Axolotl } from './three/axolotl/Axolotl'
import { BODY_CENTER_X } from './three/axolotl/sdf'
import { SKINS } from './lib/palette'

// Laboratorio de desarrollo: ?az=1&el=0.2&d=5&skin=0
const q = new URLSearchParams(location.search)
const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.setSize(innerWidth, innerHeight)
renderer.toneMapping = THREE.NeutralToneMapping
renderer.toneMappingExposure = 0.92
document.body.appendChild(renderer.domElement)
const scene = new THREE.Scene()
scene.background = new THREE.Color(q.get('bg') ?? '#D3E8F5')
lightAxolotl(scene, renderer)
const cam = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 50)
const az = +(q.get('az') ?? 0.72), el = +(q.get('el') ?? 0.11), d = +(q.get('d') ?? 5.2)
cam.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d)
cam.lookAt(0, 0, 0)
const axo = new Axolotl()
scene.add(axo.group)
axo.U.uPortrait.value = Number(q.get('portrait') ?? (q.has('az') ? 0 : 1))
if (axo.U.uPortrait.value > 0) {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), new THREE.ShadowMaterial({ opacity: 0.26 }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.487
  floor.receiveShadow = true
  scene.add(floor)
}
axo.setExpression(q.get('expression') ?? 'smile')
axo.setSkin(SKINS[+(q.get('skin') ?? 0)])
let t = +(q.get('t') ?? 1.0)
axo.ready.then(() => {
  const steps = +(q.get('n') ?? 150)
  for (let i = 0; i < steps; i++) axo.update(1 / 60, t + i / 60, { x: +(q.get('lx') ?? 0), y: +(q.get('ly') ?? 0) }, +(q.get('e') ?? 0.4), +(q.get('f') ?? 0), +(q.get('turn') ?? 0))
  renderer.render(scene, cam)
  ;(window as any).__ready = true
})
// encuadre de primer plano: ?tx=0.9&ty=-0.05 apunta la cámara a ese punto (relativo al centro del modelo)
if (q.get('tx')) {
  const tx = +(q.get('tx') ?? 0) + BODY_CENTER_X, ty = +(q.get('ty') ?? 0)
  cam.position.add(new THREE.Vector3(tx, ty, 0))
  cam.lookAt(tx, ty, 0)
}
