import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { Axolotl } from './three/axolotl/Axolotl'

// Laboratorio de desarrollo: ?az=0.6&el=0.2&d=4&skin=0
const q = new URLSearchParams(location.search)
const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
renderer.setSize(innerWidth, innerHeight)
renderer.toneMapping = THREE.NeutralToneMapping
renderer.toneMappingExposure = 0.92
document.body.appendChild(renderer.domElement)
const scene = new THREE.Scene()
scene.background = new THREE.Color(q.get('bg') ?? '#D3E8F5')
const pm = new THREE.PMREMGenerator(renderer)
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture
scene.add(new THREE.HemisphereLight('#fff6f0', '#b9a4e0', 0.9))
const key = new THREE.DirectionalLight('#fff3ea', 1.6); key.position.set(-2, 4, 3); scene.add(key)
const rim = new THREE.DirectionalLight('#bfe9ff', 1.6); rim.position.set(2, 1.5, -3); scene.add(rim)
const cam = new THREE.PerspectiveCamera(32, innerWidth / innerHeight, 0.1, 50)
const az = +(q.get('az') ?? 0.55), el = +(q.get('el') ?? 0.22), d = +(q.get('d') ?? 5.2)
cam.position.set(Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d)
cam.lookAt(0, 0, 0)
const axo = new Axolotl()
scene.add(axo.group)
const SK = [
  { body: '#F4A6BC', belly: '#FFE6EC', gill: '#E0668C', spots: 0.12 },
  { body: '#F6C377', belly: '#FFF1D6', gill: '#EE8A5C', spots: 0.25 },
  { body: '#B9A2EC', belly: '#F0EAFD', gill: '#8A6AD8', spots: 0.35 },
  { body: '#8ED8BD', belly: '#E6F8F0', gill: '#3FAF8F', spots: 0.55 },
]
axo.setSkin(SK[+(q.get('skin') ?? 0)])
let t = +(q.get('t') ?? 1.0)
axo.ready.then(() => {
  const steps = +(q.get('n') ?? 150)
  for (let i = 0; i < steps; i++) axo.update(1 / 60, t + i / 60, { x: +(q.get('lx') ?? 0), y: +(q.get('ly') ?? 0) }, +(q.get('e') ?? 0.4), +(q.get('f') ?? 0), +(q.get('turn') ?? 0))
  renderer.render(scene, cam)
  ;(window as any).__ready = true
})
