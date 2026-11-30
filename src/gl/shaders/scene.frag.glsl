#version 300 es
precision highp float;

uniform vec2 uRes;
uniform float uTime;
uniform float uDpr;

// tinta / acuarela
uniform vec3 uColA;
uniform vec3 uColB;
uniform float uInk;
uniform vec2 uOrigin;

// ajolote
uniform vec3 uBody;
uniform vec3 uBelly;
uniform vec3 uGill;
uniform vec4 uObj;   // x, y, escala, intensidad de nado
uniform vec3 uRot;
uniform float uReveal;
uniform float uSteps;

// post
uniform float uPixel;
uniform vec2 uMouse;
uniform float uMouseVel;

out vec4 outColor;

// ───────────────────────── ruido ─────────────────────────
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) { v += a * vnoise(p); p = m * p; a *= 0.5; }
  return v;
}

// ───────────────────────── SDF ajolote ─────────────────────────
float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
float sdEll(vec3 p, vec3 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-5);
}
float sdCone(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(r1, r2, h);
}

const float CX = 0.31; // centrado del modelo

// devuelve (distancia, material)  material: 1 cuerpo · 2 branquias · 3 ojo
vec2 map(vec3 p) {
  p.x -= CX;
  float t = uTime;
  float sw = uObj.w;

  vec3 q = p;
  float tailW = smoothstep(0.35, -1.4, q.x);
  q.z += (sin(q.x * 2.6 - t * 2.8) * 0.13 * tailW + sin(t * 0.9) * 0.03 * smoothstep(0.7, -0.8, q.x)) * sw;
  q.y += sin(q.x * 2.0 - t * 2.0 + 1.0) * 0.03 * tailW * sw;
  vec3 s = vec3(q.x, q.y, abs(q.z));
  float side = q.z >= 0.0 ? 1.0 : -1.0;

  // cuerpo + cabeza ancha
  float body = sdEll(q, vec3(0.62, 0.22, 0.27));
  float head = sdEll(q - vec3(0.64, -0.01, 0.0), vec3(0.39, 0.185, 0.35));
  float d = smin(body, head, 0.14);

  // cola comprimida lateralmente + aleta
  vec3 tq = vec3(q.x, q.y * 0.78, q.z * 1.9);
  float tail = sdCone(tq, vec3(-0.3, 0.0, 0.0), vec3(-1.62, 0.0, 0.0), 0.19, 0.024) / 1.9;
  float fin = sdEll(q - vec3(-0.92, 0.05, 0.0), vec3(0.78, 0.3, 0.026));
  float ridge = sdEll(q - vec3(-0.14, 0.2, 0.0), vec3(0.55, 0.075, 0.02));
  d = smin(d, tail, 0.16);
  d = smin(d, fin, 0.07);
  d = smin(d, ridge, 0.06);

  // patas
  float lg = sin(t * 2.2) * 0.07 * sw * side;
  vec3 f2 = vec3(0.42 + lg, -0.33, 0.37);
  vec3 h2 = vec3(-0.46 - lg, -0.31, 0.39);
  float legs = min(
    sdCone(s, vec3(0.3, -0.12, 0.18), f2, 0.08, 0.05),
    sdCone(s, vec3(-0.28, -0.12, 0.18), h2, 0.08, 0.05)
  );
  float feet = min(
    sdEll(s - f2 - vec3(0.04, -0.02, 0.03), vec3(0.1, 0.035, 0.07)),
    sdEll(s - h2 - vec3(0.04, -0.02, 0.03), vec3(0.1, 0.035, 0.07))
  );
  d = smin(d, min(legs, feet), 0.09);

  // branquias plumosas (3 por lado)
  float gl = 1e5;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec3 a, dir;
    float len;
    if (i == 0) { a = vec3(0.46, 0.11, 0.2); dir = normalize(vec3(-0.4, 0.78, 0.5)); len = 0.52; }
    else if (i == 1) { a = vec3(0.5, 0.03, 0.245); dir = normalize(vec3(-0.5, 0.28, 0.82)); len = 0.58; }
    else { a = vec3(0.54, -0.05, 0.25); dir = normalize(vec3(-0.38, -0.32, 0.86)); len = 0.48; }
    vec3 wob = vec3(0.0, sin(t * 3.0 + fi * 1.7), sin(t * 2.3 + fi * 2.1)) * 0.05 * sw
             + vec3(0.0, sin(t * 0.8 + fi) * 0.02, 0.0);
    vec3 b = a + dir * len + wob;
    float g = sdCone(s, a, b, 0.042, 0.014);
    vec3 u = normalize(cross(b - a, vec3(0.0, 0.0, 1.0)));
    vec3 m1 = mix(a, b, 0.5);
    vec3 m2 = mix(a, b, 0.75);
    vec3 ab = b - a;
    vec3 m0 = mix(a, b, 0.28);
    g = min(g, sdCone(s, m0, m0 + u * 0.17 + ab * 0.22, 0.019, 0.008));
    g = min(g, sdCone(s, m0, m0 - u * 0.17 + ab * 0.22, 0.019, 0.008));
    g = min(g, sdCone(s, m1, m1 + u * 0.2 + ab * 0.24, 0.019, 0.007));
    g = min(g, sdCone(s, m1, m1 - u * 0.2 + ab * 0.24, 0.019, 0.007));
    g = min(g, sdCone(s, m2, m2 + u * 0.15 + ab * 0.18, 0.02, 0.007));
    g = min(g, sdCone(s, m2, m2 - u * 0.15 + ab * 0.18, 0.02, 0.007));
    gl = min(gl, g);
  }
  float dd = smin(d, gl, 0.045);
  float mat = 1.0 + clamp(0.5 + 0.5 * (d - gl) / 0.06, 0.0, 1.0);

  // ojos
  float eye = length(s - vec3(0.82, 0.125, 0.22)) - 0.042;
  if (eye < dd) return vec2(eye, 3.0);
  return vec2(dd, mat);
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(1.0, -1.0) * 0.004;
  return normalize(
    e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x +
    e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x);
}

mat3 rotX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
mat3 rotY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c); }
mat3 rotZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }

// ───────────────────────── fondo acuarela ─────────────────────────
vec3 inkBackground(vec2 p) {
  float n1 = fbm(p * 1.25 + vec2(0.0, uTime * 0.012));
  float n2 = fbm(p * 4.3 + 7.0);
  float n3 = vnoise(p * 34.0);

  // tres focos de pigmento que se funden: la tinta nunca es un círculo
  float d1 = length(p - uOrigin);
  float d2 = length(p - (uOrigin + vec2(-1.15, 0.75))) * 1.16;
  float d3 = length(p - (uOrigin + vec2(1.05, -0.95))) * 1.32;
  float dist = min(d1, min(d2, d3));

  float R = mix(-1.1, 5.7, uInk);
  float f = R - dist + (n1 - 0.5) * 1.15 + (n2 - 0.5) * 0.28;

  float inside = smoothstep(-0.012, 0.012, f);
  float edge = smoothstep(0.0, 0.014, f) * (1.0 - smoothstep(0.014, 0.17, f));
  float bleed = smoothstep(-0.4, 0.0, f) * (1.0 - inside);

  vec3 a = uColA * (0.965 + 0.07 * n1);
  vec3 b = uColB * (0.955 + 0.09 * n2);
  vec3 col = mix(a, b, inside);
  col = mix(col, mix(uColA, uColB, 0.5), bleed * 0.35);
  col = mix(col, uColB * 0.86, edge * 0.5);            // pigmento acumulado en el borde

  // curvas de nivel de agua: muy tenues, dan textura editorial
  float c = abs(fract(n1 * 6.5) - 0.5);
  col *= 1.0 - smoothstep(0.482, 0.5, c) * 0.035;

  // granulación del papel
  col *= 1.0 - 0.04 * n3;
  col *= 1.0 - 0.025 * vnoise(p * vec2(220.0, 9.0));
  return col;
}

float bayer4(vec2 c) {
  vec2 m = mod(floor(c), 4.0);
  int i = int(m.x) + int(m.y) * 4;
  float b[16] = float[16](0., 8., 2., 10., 12., 4., 14., 6., 3., 11., 1., 9., 15., 7., 13., 5.);
  return b[i] / 16.0 - 0.5;
}

void main() {
  vec2 fc = gl_FragCoord.xy;
  float cell = 1.0;
  float pk = smoothstep(0.0, 1.0, uPixel);
  if (uPixel > 0.001) {
    cell = mix(1.0, 7.0 * uDpr, pk);
    fc = (floor(fc / cell) + 0.5) * cell;
  }
  vec2 p = (fc * 2.0 - uRes) / uRes.y;

  // distorsión líquida alrededor del cursor
  vec2 dm = p - uMouse;
  float r = length(dm);
  float infl = exp(-r * r * 4.5);
  vec2 pw = p + dm / (r + 0.06) * infl * (0.012 + uMouseVel * 0.07) * sin(r * 15.0 - uTime * 4.0);

  vec3 col = inkBackground(pw);

  // ───── ajolote: raymarching ─────
  float scale = max(uObj.z, 0.001) * uReveal;
  if (scale > 0.01) {
    const float F = 2.2;
    const float CAM = 5.0;
    float wunit = CAM / F;
    vec3 center = vec3(uObj.xy * wunit, 0.0);
    mat3 R = rotY(uRot.y) * rotX(uRot.x) * rotZ(uRot.z);
    mat3 Ri = transpose(R);
    vec3 ro = Ri * ((vec3(0.0, 0.0, CAM) - center) / scale);
    vec3 rdw = normalize(vec3(p, -F));
    vec3 rd = Ri * rdw;
    float pxw = (2.0 / uRes.y) * wunit / scale * cell;

    float bR = 1.5;
    float bb = dot(ro, rd);
    float cc = dot(ro, ro) - bR * bR;
    float h = bb * bb - cc;
    if (h > 0.0) {
      float sq = sqrt(h);
      float t = max(-bb - sq, 0.0);
      float tmax = -bb + sq;
      float dmin = 1e5, tmn = t, matm = 1.0;
      bool hit = false;
      int N = int(uSteps);
      for (int i = 0; i < 96; i++) {
        if (i >= N) break;
        vec2 res = map(ro + rd * t);
        if (res.x < dmin) { dmin = res.x; tmn = t; matm = res.y; }
        if (res.x < pxw * 0.35) { hit = true; tmn = t; matm = res.y; dmin = 0.0; break; }
        t += res.x * 0.85;
        if (t > tmax) break;
      }

      float edgeW = pxw * 1.6;
      if (hit || dmin < edgeW) {
        float alpha = hit ? 1.0 : 1.0 - smoothstep(0.0, edgeW, dmin);
        vec3 po = ro + rd * tmn;
        vec3 n = calcNormal(po);
        vec3 nW = R * n;
        vec3 L = normalize(vec3(-0.55, 0.75, 0.7));
        float ndl = dot(nW, L);
        float wrap = clamp(ndl * 0.5 + 0.5, 0.0, 1.0);
        wrap = wrap * wrap * (3.0 - 2.0 * wrap);
        float fres = pow(1.0 - clamp(dot(nW, -rdw), 0.0, 1.0), 2.6);

        vec3 m = po - vec3(CX, 0.0, 0.0); // espacio del modelo
        float belly = smoothstep(-0.02, -0.2, m.y);
        float gillMix = clamp(matm - 1.0, 0.0, 1.0);
        vec3 base = mix(uBody, uBelly, belly * 0.92);
        base = mix(base, uGill, gillMix);
        // pecas suaves en el lomo
        float sp = smoothstep(0.74, 0.84, vnoise(m.xz * 12.0 + 3.0)) * smoothstep(0.06, 0.18, m.y);
        base = mix(base, base * 0.8, sp * 0.45);
        // mejillas
        vec3 cp = vec3(m.x - 0.72, m.y + 0.045, abs(m.z) - 0.235) * vec3(1.0, 1.5, 1.7);
        base = mix(base, mix(uGill, vec3(1.0, 0.6, 0.7), 0.4), exp(-dot(cp, cp) * 110.0) * 0.55);
        // sonrisa
        float ml = abs(m.y - (-0.062 + 0.95 * m.z * m.z));
        float mouth = smoothstep(0.016, 0.007, ml) * smoothstep(0.8, 0.9, m.x) * step(m.y, 0.0);
        base = mix(base, uGill * 0.55, mouth * 0.9);

        // aleta: más fina y saturada, con radios
        float tr = mix(0.19, 0.024, clamp((m.x + 0.3) / -1.32, 0.0, 1.0)) / 0.78;
        float finM = smoothstep(tr * 0.85, tr * 1.25, abs(m.y)) * step(m.x, -0.05) * (1.0 - gillMix);
        float rays = 0.5 + 0.5 * sin(m.x * 64.0 + m.y * 9.0);
        base = mix(base, mix(uBody, uGill, 0.4 + 0.18 * rays), finM * 0.85);

        float ao = clamp(1.0 - (0.09 - map(po + n * 0.09).x) * 3.2, 0.55, 1.0);

        vec3 lit = base * (0.6 + 0.52 * wrap) * ao;
        lit = mix(lit * vec3(0.84, 0.78, 0.97), lit, wrap);           // sombras lavanda
        lit += fres * mix(uGill, vec3(1.0), 0.45) * 0.34;               // luz de contorno
        lit += pow(max(dot(reflect(-L, nW), -rdw), 0.0), 18.0) * 0.1;   // arcilla satinada
        lit += gillMix * 0.06;

        if (matm > 2.5) {
          vec3 eyeC = vec3(0.2, 0.13, 0.27);
          float sp2 = pow(max(dot(reflect(-L, nW), -rdw), 0.0), 50.0);
          lit = eyeC + sp2 * 0.9;
        }

        col = mix(col, lit, alpha);
      }
    }
  }

  // ───── pixel art: pérdida de resolución + paleta reducida con tramado ─────
  if (uPixel > 0.001) {
    float lv = mix(64.0, 13.0, pk);
    float dth = bayer4(floor(gl_FragCoord.xy / cell)) * pk * 0.42;
    col = floor(col * (lv - 1.0) + 0.5 + dth) / (lv - 1.0);
  }

  // grano de película muy suave
  col += (hash21(gl_FragCoord.xy + fract(uTime) * 91.0) - 0.5) * 0.018;
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
