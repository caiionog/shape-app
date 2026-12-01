import { N_CONES, N_ELIPSOIDES, N_GRUPOS } from './anatomia'

/**
 * Shader do corpo 3D: raymarching de um campo de distância (SDF).
 * Cada parte do corpo é uma elipsoide ou um cone arredondado; as partes se fundem com
 * união suave (smin), o que dá a pele contínua. Detalhes finos (abdominais, coluna,
 * umbigo) são deslocamentos pequenos na superfície.
 */

export const VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

export const FRAG = `#version 300 es
precision highp float;
precision highp int;

uniform vec4 uE[${N_ELIPSOIDES * 3}];
uniform vec4 uC[${N_CONES * 2}];
uniform vec4 uB[${N_GRUPOS * 2}];
uniform vec4 uAbs;
uniform vec4 uTop;
uniform vec4 uShort;
uniform vec4 uHair;
uniform vec4 uEye;
uniform vec4 uExtra;
uniform vec4 uCam;   // giro (yaw), escala pela altura, distância da câmera, livre
uniform vec3 uAccent;
uniform vec2 uRes;
uniform int uZero;
out vec4 outColor;

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

float ell(vec3 p, int i) {
  vec4 A = uE[i * 3], R = uE[i * 3 + 1], T = uE[i * 3 + 2];
  vec3 q = p - A.xyz;
  q.xy = vec2(T.x * q.x + T.y * q.y, -T.y * q.x + T.x * q.y);
  q.yz = vec2(T.z * q.y + T.w * q.z, -T.w * q.y + T.z * q.z);
  float k0 = length(q / R.xyz);
  float k1 = max(length(q / (R.xyz * R.xyz)), 1e-6);
  return k0 * (k0 - 1.0) / k1;
}

float cone(vec3 p, int i) {
  vec4 A = uC[i * 2], B = uC[i * 2 + 1];
  vec3 ba = B.xyz - A.xyz;
  float l2 = dot(ba, ba);
  float rr = A.w - B.w;
  float a2 = l2 - rr * rr;
  float il2 = 1.0 / l2;
  vec3 pa = p - A.xyz;
  float y = dot(pa, ba);
  float z = y - l2;
  vec3 xv = pa * l2 - ba * y;
  float x2 = dot(xv, xv);
  float y2 = y * y * l2;
  float z2 = z * z * l2;
  float k = sign(rr) * rr * rr * x2;
  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - B.w;
  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - A.w;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - A.w;
}

float envolve(vec3 p, int i) {
  vec4 A = uB[i * 2], B = uB[i * 2 + 1];
  vec3 pa = p - A.xyz, ba = B.xyz - A.xyz;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - A.w;
}

float cabelo(vec3 p) {
  float h = -smin(-ell(p, 4), -(uHair.x * p.y + uHair.y * p.z + uHair.z), 0.02);
  if (uHair.w > 0.5) {
    h = smin(h, cone(p, 6), 0.03);
    h = smin(h, cone(p, 7), 0.02);
  }
  return h;
}

float rosto(vec3 p, vec3 q) {
  float h = smin(ell(p, 0), ell(p, 1), 0.06);
  h = smin(h, ell(p, 2), 0.025);
  h = smin(h, ell(q, 3), 0.012);
  return h;
}

// Abdominais, sulco da coluna e umbigo: deslocamentos pequenos na superfície do tronco
float relevo(vec3 q) {
  float d = 0.0;
  float frente = smoothstep(0.03, 0.07, q.z);
  if (uAbs.x > 0.0) {
    // Gomos do abdômen: almofadas arredondadas em 3 fileiras, sem moldura dura
    float reg = smoothstep(0.02, 0.06, q.z);
    float lado = uAbs.w;
    vec2 c1 = vec2(lado * 0.47, 1.172), c2 = vec2(lado * 0.46, 1.105), c3 = vec2(lado * 0.44, 1.04);
    vec2 h1 = vec2(lado * 0.4, 0.03), h2 = vec2(lado * 0.39, 0.029), h3 = vec2(lado * 0.37, 0.029);
    vec2 xy = q.xy;
    vec2 e1 = abs(xy - c1) - h1 + 0.016, e2 = abs(xy - c2) - h2 + 0.016, e3 = abs(xy - c3) - h3 + 0.016;
    float s1 = length(max(e1, 0.0)) + min(max(e1.x, e1.y), 0.0) - 0.016;
    float s2 = length(max(e2, 0.0)) + min(max(e2.x, e2.y), 0.0) - 0.016;
    float s3 = length(max(e3, 0.0)) + min(max(e3.x, e3.y), 0.0) - 0.016;
    float sd = min(min(s1, s2), s3);
    float bolo = 1.0 - smoothstep(-0.012, 0.006, sd);
    d -= uAbs.x * bolo * reg;
  }
  d += uExtra.y * (1.0 - smoothstep(0.0, 0.012, length(vec2(q.x, q.y - uExtra.x)))) * frente;
  if (uShort.z > 0.0) {
    float costas = smoothstep(0.03, 0.07, -q.z);
    float reg = smoothstep(0.98, 1.05, q.y) * (1.0 - smoothstep(1.36, 1.44, q.y));
    d += uShort.z * (1.0 - smoothstep(0.0, 0.016, q.x)) * costas * reg;
  }
  return d;
}

const float MARGEM = 0.12;

// Distância de cada grupo: cabeça, tronco, braço, perna
vec4 grupos(vec3 p) {
  vec3 q = vec3(abs(p.x), p.y, p.z);
  float kg = 1.0 + uShort.w;

  float dh = envolve(p, 0);
  if (dh < MARGEM) dh = smin(rosto(p, q), cabelo(p), 0.006);

  float dt = envolve(q, 1);
  if (dt < MARGEM) {
    float t = smin(ell(q, 5), ell(q, 6), 0.09 * kg);
    t = smin(t, ell(q, 8), 0.09 * kg);
    t = smin(t, ell(q, 7), 0.08 * kg);
    t = smin(t, ell(q, 13), 0.06 * kg);
    t = smin(t, ell(q, 11), 0.07);
    t = smin(t, cone(q, 1), 0.07);
    t = smin(t, cone(q, 0), 0.05);
    t = smin(t, ell(q, 12), 0.05);
    t = smin(t, ell(q, 9), 0.05 + 0.02 * uTop.w);
    float pe = ell(q, 10);
    if (uTop.w < 0.5) pe = smin(pe, ell(vec3(-q.x, q.yz), 10), 0.025); // vale suave entre os peitorais
    t = smin(t, pe, 0.035 + 0.03 * uTop.w);
    dt = t + relevo(q);
  }

  float da = envolve(q, 2);
  if (da < MARGEM) {
    float a = cone(q, 2);
    a = smin(a, ell(q, 14), 0.03);
    a = smin(a, ell(q, 15), 0.03);
    a = smin(a, cone(q, 3), 0.03);
    a = smin(a, ell(q, 16), 0.03);
    a = smin(a, ell(q, 17), 0.025);
    a = smin(a, ell(q, 18), 0.012);
    da = a;
  }

  float dl = envolve(q, 3);
  if (dl < MARGEM) {
    float l = cone(q, 4);
    l = smin(l, ell(q, 19), 0.05);
    l = smin(l, cone(q, 5), 0.045);
    l = smin(l, ell(q, 20), 0.04);
    l = smin(l, ell(q, 21), 0.03);
    dl = l;
  }
  return vec4(dh, dt, da, dl);
}

float uniao(vec4 g) {
  float d = smin(g.y, g.x, 0.03);
  d = smin(d, g.w, 0.06 + 0.03 * uShort.w);
  return smin(d, g.z, 0.022);
}

float mapa(vec3 p) {
  float s = uCam.y;
  return uniao(grupos(p / s)) * s;
}

vec3 normal(vec3 p) {
  vec3 n = vec3(0.0);
  for (int i = uZero; i < 4; i++) {
    vec3 e = 0.5773 * (2.0 * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.0);
    n += e * mapa(p + 0.0006 * e);
  }
  return normalize(n);
}

float oclusao(vec3 p, vec3 n) {
  float occ = 0.0, sca = 1.0;
  for (int i = uZero; i < 5; i++) {
    float h = 0.01 + 0.09 * float(i) / 4.0;
    occ += (h - mapa(p + h * n)) * sca;
    sca *= 0.85;
  }
  return clamp(1.0 - 2.2 * occ, 0.0, 1.0);
}

float sombra(vec3 ro, vec3 rd, float k) {
  float res = 1.0, t = 0.012;
  for (int i = uZero; i < 36; i++) {
    float h = mapa(ro + rd * t);
    res = min(res, k * h / t);
    t += clamp(h, 0.008, 0.12);
    if (res < 0.002 || t > 2.4) break;
  }
  res = clamp(res, 0.0, 1.0);
  return res * res * (3.0 - 2.0 * res);
}

vec3 material(vec3 p, out float brilho, out float tecido) {
  vec3 q = vec3(abs(p.x), p.y, p.z);
  vec4 g = grupos(p);
  vec3 pele = vec3(0.36, 0.315, 0.285);
  vec3 pano = vec3(0.028, 0.03, 0.037);
  vec3 faixa = mix(pano, uAccent, 0.4);
  brilho = 0.45; tecido = 0.0;
  float mn = min(min(g.x, g.y), min(g.z, g.w));
  if (g.x <= mn) {
    if (cabelo(p) < rosto(p, q) + 0.002) { brilho = 0.7; return vec3(0.035, 0.03, 0.028); }
    return pele;
  }
  if (g.w <= mn) {
    float barra = uShort.y + 0.035 * (1.0 - smoothstep(0.03, 0.12, q.x));
    if (p.y > barra) { brilho = 0.12; tecido = 1.0; return p.y < barra + 0.014 ? faixa : pano; }
    return pele;
  }
  if (g.y <= mn) {
    if (p.y < uShort.x) { brilho = 0.12; tecido = 1.0; return p.y > uShort.x - 0.018 ? faixa : pano; }
    if (uTop.w > 0.5 && p.y > uTop.x) {
      // Top esportivo: decote baixo na frente, cava sob o braço e alças sobre os ombros
      float base = p.z > 0.0 ? uTop.y + 0.024 * smoothstep(0.0, 0.07, q.x) : uTop.y + 0.02;
      base = mix(base, uTop.y - 0.05, smoothstep(0.098, uTop.z + 0.004, q.x));
      float alca = 1.0 - smoothstep(0.011, 0.017, abs(q.x - 0.086));
      float borda = mix(base, 1.47, alca);
      if (p.y < borda) { brilho = 0.12; tecido = 1.0; return p.y < uTop.x + 0.02 ? faixa : pano; }
    }
  }
  return pele;
}

vec3 paraCorpo(vec3 v) {
  float c = cos(uCam.x), s = sin(uCam.x);
  return vec3(v.x * c - v.z * s, v.y, v.x * s + v.z * c);
}

vec3 aces(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float S = uCam.y;
  vec3 roW = vec3(0.0, 1.5, uCam.z);
  vec3 alvo = vec3(0.0, 0.865, 0.0);
  vec3 cw = normalize(alvo - roW);
  vec3 cu = normalize(cross(cw, vec3(0.0, 1.0, 0.0)));
  vec3 cv = cross(cu, cw);
  float fl = 0.5 / tan(radians(10.6));
  vec3 rdW = normalize(uv.x * cu + uv.y * cv + fl * cw);
  float px = 1.0 / (uRes.y * fl);

  vec3 ro = paraCorpo(roW);
  vec3 rd = paraCorpo(rdW);

  // Cilindro envolvente do corpo
  float R = uExtra.w * S, topo = uExtra.z * S;
  float a = dot(rd.xz, rd.xz), b = dot(ro.xz, rd.xz), c = dot(ro.xz, ro.xz) - R * R;
  float disc = b * b - a * c;
  bool acertou = false;
  float t = 0.0, tm = 0.0, mr = 1e9;
  if (disc > 0.0) {
    float sq = sqrt(disc);
    float t0 = (-b - sq) / a, t1 = (-b + sq) / a;
    float ty0 = (0.0 - ro.y) / rd.y, ty1 = (topo - ro.y) / rd.y;
    t0 = max(t0, min(ty0, ty1));
    t1 = min(t1, max(ty0, ty1));
    t = max(t0, 0.0);
    tm = t;
    for (int i = uZero; i < 120; i++) {
      if (t > t1) break;
      float d = mapa(ro + rd * t);
      float r = d / (t * px);
      if (r < mr) { mr = r; tm = t; }
      if (d < 0.00035 * t) { acertou = true; break; }
      t += d * 0.85;
    }
  }

  vec3 Lk = paraCorpo(normalize(vec3(0.85, 0.7, 0.5)));
  vec3 Ls = paraCorpo(normalize(vec3(0.25, 1.0, 0.4)));
  vec4 chao = vec4(0.0);
  vec3 acc = pow(uAccent, vec3(1.0 / 2.2));

  // Plataforma: disco, anel com marcas que giram junto e a sombra do corpo
  if (!acertou && rd.y < 0.0) {
    float tg = -ro.y / rd.y;
    vec3 pg = ro + rd * tg;
    float rr = length(pg.xz) / S;
    float aa = px * tg * 1.4 / S;
    float poca = 1.0 - smoothstep(0.0, 0.62, rr);
    vec3 col = acc * 0.06 * poca;
    float al = 0.22 * poca;
    float anel = 1.0 - smoothstep(0.003, 0.003 + aa, abs(rr - 0.5));
    float ang = atan(pg.z, pg.x);
    float passo = 6.2831853 / 24.0;
    float arco = abs(fract(ang / passo + 0.5) - 0.5) * passo * rr;
    float maior = step(abs(fract(ang / (passo * 6.0) + 0.5) - 0.5) * passo * 6.0 * rr, 0.01);
    float marca = (1.0 - smoothstep(0.0025, 0.0025 + aa, arco)) * step(0.515, rr) * step(rr, 0.54 + 0.025 * maior);
    float frente = 1.0 - smoothstep(0.014, 0.014 + aa, length(pg.xz / S - vec2(0.0, 0.6)));
    float linhas = max(anel * 0.55, marca * (0.35 + 0.35 * maior));
    col += acc * linhas;
    al += linhas * 0.9;
    col += acc * frente;
    al = max(al, frente);
    if (rr < 0.95) {
      float sh = sombra(pg + vec3(0.0, 0.002, 0.0), Ls, 5.0);
      float k = (1.0 - sh) * (1.0 - smoothstep(0.25, 0.95, rr));
      col *= 1.0 - k * 0.8;
      al = al + k * 0.6 * (1.0 - al);
    }
    chao = vec4(col, al);
  }

  vec4 corpo = vec4(0.0);
  if (acertou || mr < 1.0) {
    float tt = acertou ? t : tm;
    vec3 p = ro + rd * tt;
    vec3 n = normal(p);
    float brilho, tecido;
    vec3 alb = material(p / S, brilho, tecido);
    float ao = oclusao(p, n);
    vec3 V = -rd;
    vec3 L2 = paraCorpo(normalize(vec3(-0.85, 0.25, 0.45)));
    vec3 L3 = paraCorpo(normalize(vec3(-0.4, 0.5, -0.85)));
    vec3 L4 = paraCorpo(normalize(vec3(0.65, 0.35, -0.75)));
    float sh = acertou ? mix(0.3, 1.0, sombra(p + n * 0.002, Lk, 5.0)) : 1.0;
    float dif = clamp((dot(n, Lk) + 0.12) / 1.12, 0.0, 1.0) * sh;
    float fill = clamp(dot(n, L2) * 0.5 + 0.5, 0.0, 1.0);
    vec3 lin = dif * vec3(1.0, 0.94, 0.86) * 1.5 * mix(1.0, ao, 0.5);
    lin += fill * fill * vec3(0.42, 0.5, 0.7) * 0.32 * ao;
    lin += (0.5 + 0.5 * n.y) * vec3(0.11, 0.12, 0.15) * ao;
    lin += (0.5 - 0.5 * n.y) * vec3(0.03, 0.03, 0.035) * ao;
    // leve espalhamento sob a pele nas bordas da luz
    lin += vec3(0.35, 0.12, 0.06) * smoothstep(0.0, 0.5, dif) * (1.0 - smoothstep(0.5, 1.0, dif)) * (1.0 - tecido) * 0.5;
    vec3 col = alb * lin;
    vec3 H = normalize(Lk + V);
    float fr = 0.04 + 0.96 * pow(1.0 - max(dot(H, V), 0.0), 5.0);
    col += pow(max(dot(n, H), 0.0), mix(18.0, 40.0, brilho)) * brilho * fr * sh * 4.0 * vec3(1.0, 0.97, 0.92);
    float fres = pow(1.0 - max(dot(n, V), 0.0), 3.0);
    col += uAccent * (clamp(dot(n, L3), 0.0, 1.0) * 1.15 + fres * 0.3) * ao;
    col += vec3(0.75, 0.82, 1.0) * clamp(dot(n, L4), 0.0, 1.0) * 0.4 * ao;
    col += tecido * fres * vec3(0.06, 0.065, 0.08);
    col = pow(aces(col), vec3(1.0 / 2.2));
    float cob = acertou ? 1.0 : (1.0 - smoothstep(0.0, 1.0, mr)) * 0.7;
    corpo = vec4(col * cob, cob);
  }

  vec4 res = corpo + chao * (1.0 - corpo.a);
  res.rgb += (hash(gl_FragCoord.xy) - 0.5) / 255.0 * res.a;
  outColor = res;
}`
