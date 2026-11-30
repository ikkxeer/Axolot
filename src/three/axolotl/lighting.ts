import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

export function lightAxolotl(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  const pmrem = new THREE.PMREMGenerator(renderer)
  const studio = new RoomEnvironment()
  const environment = pmrem.fromScene(studio, 0.04)
  scene.environment = environment.texture
  studio.dispose()
  pmrem.dispose()

  const ambient = new THREE.HemisphereLight('#fff2f0', '#80596f', 1.05)
  const key = new THREE.DirectionalLight('#fff2e8', 2.05)
  key.position.set(3, 5, 4)
  const rim = new THREE.DirectionalLight('#e1ddff', 0.95)
  rim.position.set(-3, 2.2, -3)
  scene.add(ambient, key, rim)
  return environment
}
