# syntax=docker/dockerfile:1.7

# ───────── 1. dependencias (capa cacheable) ─────────
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# ───────── 2. desarrollo (HMR): docker compose --profile dev up ─────────
FROM node:22-alpine AS dev
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
EXPOSE 5173
CMD ["npm", "run", "dev"]

# ───────── 3. build de producción ─────────
FROM deps AS build
COPY . .
RUN npm run build

# ───────── 4. servidor estático (imagen final ~25 MB) ─────────
FROM nginx:1.27-alpine AS prod
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1/ >/dev/null || exit 1
