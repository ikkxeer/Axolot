import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

// Huella del generador de la malla: si cambia el modelo, la caché del navegador se invalida sola.
const meshVersion = createHash('sha1')
  .update(['sdf.ts', 'build.worker.ts'].map((f) => readFileSync(`src/three/axolotl/${f}`, 'utf8')).join('\n'))
  .digest('hex')
  .slice(0, 12)

export default defineConfig({
  plugins: [react()],
  define: { __MESH_VERSION__: JSON.stringify(meshVersion) },
  server: { host: '0.0.0.0', port: 5173, watch: { usePolling: true } },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
})
