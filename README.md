# Axolot — web

Landing inmersiva de una mascota de escritorio (ajolote pixel art). React + TypeScript + GSAP/ScrollTrigger + Lenis + OGL (shaders GLSL propios).

## Desarrollo
```bash
npm install && npm run dev        # http://localhost:5173
```
## Docker
```bash
docker compose up --build         # producción (nginx) → http://localhost:8080
docker compose --profile dev up dev   # desarrollo con HMR → http://localhost:5173
```
