import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

export function lightAxolotl(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  const pmrem = new THREE.PMREMGenerator(renderer)
  const studio = new RoomEnvironment()
  const environment = pmrem.fromScene(studio, 0.04)
  scene.environment = environment.texture
  scene.environmentIntensity = 0.24
  studio.dispose()
  pmrem.dispose()

  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const ambient = new THREE.HemisphereLight('#fff2f0', '#a46f77', 0.79)
  const key = new THREE.DirectionalLight('#fff3ec', 2.6)
  key.position.set(2.6, 5.8, 2)
  key.castShadow = true
  const resolution = window.matchMedia('(pointer: coarse)').matches ? 512 : 1024
  key.shadow.mapSize.set(resolution, resolution)
  Object.assign(key.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5, near: 1, far: 12 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = 0.008
  key.shadow.bias = -0.00025
  key.shadow.radius = 3.5
  key.shadow.intensity = 0.54
  const rim = new THREE.DirectionalLight('#efddff', 1.46)
  rim.position.set(-3, 2.2, -3)
  const bounce = new THREE.DirectionalLight('#ffc7a9', 0.68)
  bounce.position.set(4, -1.8, 3)
  scene.add(ambient, key, rim, bounce)
  return environment
}
