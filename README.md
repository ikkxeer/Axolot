# Axolot — web

Landing de Axolot, una mascota de escritorio (ajolote en pixel art), con la estética "Axolot OS": un escritorio de golosina.

- **3D**: Three.js. El ajolote se genera por código: malla *surface nets* sobre un SDF (en un Web Worker), branquias plumosas, aletas translúcidas y animación de nado en el shader de vértices.
- **Movimiento**: GSAP + ScrollTrigger + Lenis, con shaders GLSL propios (tinta, cáusticas y pixelado).
- **Interfaz**: React + TypeScript.

## Desarrollo
```bash
npm install && npm run dev            # http://localhost:5173
```
`lab.html` es un banco de pruebas del modelo 3D (`/lab.html?az=0.6&el=0.2&skin=0`).

La pose de portada se abre en `/lab.html?portrait=1`. El parámetro `expression` admite `smile`, `happy`, `surprised`, `sleepy` y `puzzled`. [Ver las vistas y expresiones del modelo](docs/ajolote-3d.webp).

## Docker
```bash
docker compose up --build             # producción (nginx) → http://localhost:8080
docker compose --profile dev up dev   # desarrollo con HMR → http://localhost:5173
```

## Modelo 3D externo (opcional)
Coloca un `axolotl.glb` en `public/models/` y se usará en lugar del procedural.
