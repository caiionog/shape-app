import { glslFuncoes, glslGrupos } from './anatomia'

/**
 * Shader do corpo 3D: raymarching de um campo de distância (SDF).
 * Cada músculo ou parte do corpo é uma elipsoide ou um cone arredondado; as partes se
 * fundem com união suave (smin), o que dá a pele contínua. Detalhes finos (gomos do
 * abdômen, serrátil, linhas do "V", coluna, umbigo) são deslocamentos na superfície.
 * As funções de cada grupo são geradas em anatomia.ts.
 *
 * Para compilar rápido, a função do corpo é chamada em só três lugares: no avanço do
 * raio, num laço que faz a normal e a oclusão juntas, e na sombra.
 */

export const VERT = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

export const FRAG = `#version 300 es
precision highp float;
precision highp int;

uniform vec4 uRelevo; // abdominais, serrátil, linhas do V, costas
uniform vec4 uExtra;  // umbigo y, umbigo profundidade, x da borda do abdômen, mulher
uniform vec4 uTop;    // y0, borda, x da cava, ligado
uniform vec4 uShort;  // cintura, barra, -, gordura
uniform vec4 uHair;   // plano da linha do cabelo, y mínimo do cabelo raspado
uniform vec4 uLim;    // topo, raio do cilindro
uniform vec4 uCam;    // giro (yaw), escala pela altura, distância da câmera, -
uniform vec3 uAccent;
uniform vec2 uRes;
uniform int uZero;
out vec4 outColor;
#define uSuave (1.0 + 0.8 * uShort.w)

${glslGrupos()}

float relevo(vec3 q) {
  float d = 0.0;
  float frente = smoothstep(0.02, 0.06, q.z);
  if (uRelevo.x > 0.0) {
    // Gomos do abdômen: almofadas arredondadas em 3 fileiras e a linha alba no meio
    float lado = uExtra.z;
    // Gomos do abdômen: três fileiras de cúpulas macias (o meio e os sulcos aparecem sozinhos)
    float bolo = 0.0;
    for (int i = 0; i < 3; i++) {
      float cy = 1.172 - 0.066 * float(i);
      vec2 dd = vec2((q.x - lado * 0.5) / (lado * (0.36 - 0.015 * float(i))), (q.y - cy) / 0.025);
      bolo += exp(-pow(dot(dd, dd), 1.6));
    }
    float alba = (1.0 - smoothstep(0.0, 0.008, q.x)) * smoothstep(1.0, 1.04, q.y) * (1.0 - smoothstep(1.22, 1.26, q.y));
    d -= uRelevo.x * mix(bolo, -alba * 0.6, uExtra.w * 0.6) * frente;
  }
  d += uExtra.y * (1.0 - smoothstep(0.0, 0.012, length(vec2(q.x, q.y - uExtra.x)))) * frente;
  if (uRelevo.y > 0.0) {
    // Serrátil anterior: dedos inclinados na lateral das costelas
    float mask = smoothstep(0.095, 0.115, q.x) * (1.0 - smoothstep(0.15, 0.17, q.x))
               * smoothstep(1.16, 1.19, q.y) * (1.0 - smoothstep(1.28, 1.31, q.y)) * smoothstep(-0.01, 0.04, q.z);
    float s = 0.5 + 0.5 * sin((q.y + 0.6 * (q.x - 0.13)) * 6.2831853 / 0.04);
    d -= uRelevo.y * s * s * mask;
  }
  if (uRelevo.z > 0.0) {
    // Linhas do "V" (ligamento inguinal), da crista do quadril até o púbis
    vec2 a = vec2(0.122, 1.01), b = vec2(0.035, 0.885);
    vec2 pa = q.xy - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    d += uRelevo.z * (1.0 - smoothstep(0.0, 0.02, length(pa - ba * h))) * smoothstep(0.0, 0.04, q.z);
  }
  if (uRelevo.w > 0.0) {
    // Costas: sulco da coluna e os eretores dos dois lados
    float costas = smoothstep(0.03, 0.07, -q.z);
    float reg = smoothstep(0.98, 1.05, q.y) * (1.0 - smoothstep(1.38, 1.45, q.y));
    d += uRelevo.w * (1.0 - smoothstep(0.0, 0.014, q.x)) * costas * reg;
    float ereg = smoothstep(0.93, 1.0, q.y) * (1.0 - smoothstep(1.18, 1.26, q.y));
    float er = (q.x - 0.03) / 0.017;
    d -= uRelevo.w * 1.1 * exp(-er * er) * costas * ereg;
  }
  return d;
}

${glslFuncoes()}

float mapa(vec3 p, out int gid) {
  float s = uCam.y;
  return corpo(p / s, gid) * s;
}

float sombra(vec3 ro, vec3 rd, float k) {
  float res = 1.0, t = 0.012;
  int gi;
  for (int i = uZero; i < 32; i++) {
    float h = mapa(ro + rd * t, gi);
    res = min(res, k * h / t);
    t += clamp(h, 0.008, 0.12);
    if (res < 0.002 || t > 2.4) break;
  }
  res = clamp(res, 0.0, 1.0);
  return res * res * (3.0 - 2.0 * res);
}

vec3 material(vec3 p, int gid, out float brilho, out float tecido) {
  vec3 q = vec3(abs(p.x), p.y, p.z);
  vec3 pele = vec3(0.36, 0.315, 0.285);
  vec3 cab = vec3(0.035, 0.03, 0.028);
  vec3 pano = vec3(0.028, 0.03, 0.037);
  vec3 faixa = mix(pano, uAccent, 0.4);
  brilho = 0.45; tecido = 0.0;
  if (gid == G_cabelo) { brilho = 0.7; return cab; }
  if (gid == G_cabeca) {
    // Cabelo raspado: só cor no alto da cabeça, sem cobrir orelhas e rosto
    float pl = uHair.x * q.y + uHair.y * q.z + uHair.z;
    // acima das orelhas na lateral, descendo até a nuca atrás
    float limiteY = mix(uHair.w, 1.672, smoothstep(-0.075, -0.035, q.z));
    float raspado = (1.0 - smoothstep(-0.006, 0.004, pl)) * smoothstep(limiteY - 0.008, limiteY + 0.008, p.y);
    if (uHair.w > -5.0 && raspado > 0.0) { brilho = mix(0.45, 0.55, raspado); return mix(pele, cab, 0.72 * raspado); }
    return pele;
  }
  if (gid == G_coxa) {
    float barra = uShort.y + 0.035 * (1.0 - smoothstep(0.03, 0.12, q.x));
    if (p.y > barra) { brilho = 0.12; tecido = 1.0; return p.y < barra + 0.014 ? faixa : pano; }
    return pele;
  }
  if (gid == G_troncoSup || gid == G_troncoInf) {
    if (p.y < uShort.x) { brilho = 0.12; tecido = 1.0; return p.y > uShort.x - 0.018 ? faixa : pano; }
    if (uTop.w > 0.5 && p.y > uTop.x) {
      // Top esportivo: decote na frente, cava sob o braço e alças sobre os ombros
      float base = p.z > 0.0 ? uTop.y + 0.024 * smoothstep(0.0, 0.07, q.x) : uTop.y + 0.02;
      base = mix(base, uTop.y - 0.035, smoothstep(0.075, uTop.z + 0.03, q.x));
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

  // 1. Avança o raio dentro do cilindro que envolve o corpo
  float R = uLim.y * S, topo = uLim.x * S;
  float a = dot(rd.xz, rd.xz), b = dot(ro.xz, rd.xz), c = dot(ro.xz, ro.xz) - R * R;
  float disc = b * b - a * c;
  bool acertou = false;
  float t = 0.0, tm = 0.0, mr = 1e9;
  int gid = 0, gm = 0;
  if (disc > 0.0) {
    float sq = sqrt(disc);
    float t0 = (-b - sq) / a, t1 = (-b + sq) / a;
    float ty0 = (0.0 - ro.y) / rd.y, ty1 = (topo - ro.y) / rd.y;
    t0 = max(t0, min(ty0, ty1));
    t1 = min(t1, max(ty0, ty1));
    t = max(t0, 0.0);
    tm = t;
    for (int i = uZero; i < 140; i++) {
      if (t > t1) break;
      int gi;
      float d = mapa(ro + rd * t, gi);
      float r = d / (t * px);
      if (r < mr) { mr = r; tm = t; gm = gi; }
      if (d < 0.0003 * t) { acertou = true; gid = gi; break; }
      t += d * (0.82 - 0.2 * uShort.w);
    }
  }
  bool borda = !acertou && mr < 1.0;
  if (!acertou) gid = gm;

  // 2. Normal e oclusão de ambiente no mesmo laço
  vec3 p = ro + rd * (acertou ? t : tm);
  vec3 n = vec3(0.0, 1.0, 0.0);
  float ao = 1.0;
  if (acertou || borda) {
    vec3 acc = vec3(0.0);
    float occ = 0.0, sca = 1.0;
    for (int i = uZero; i < 9; i++) {
      vec3 e = 0.5773 * (2.0 * vec3(float(((i + 3) >> 1) & 1), float((i >> 1) & 1), float(i & 1)) - 1.0);
      float h = 0.01 + 0.09 * float(i - 4) / 4.0;
      if (i == 4) n = normalize(acc);
      vec3 pos = i < 4 ? p + 0.0006 * e : p + h * n;
      int gi;
      float d = mapa(pos, gi);
      if (i < 4) acc += e * d;
      else { occ += (h - d) * sca; sca *= 0.85; }
    }
    ao = clamp(1.0 - 2.2 * occ, 0.0, 1.0);
    // No rosto a oclusão escurece demais as órbitas: metade do efeito
    if (gid == G_cabeca) ao = mix(ao, 1.0, 0.55);
  }

  // 3. Sombra: do corpo (luz principal) ou do chão (luz de cima), num só lugar
  vec3 Lk = paraCorpo(normalize(vec3(0.85, 0.7, 0.5)));
  vec3 Ls = paraCorpo(normalize(vec3(0.25, 1.0, 0.4)));
  float tg = rd.y < 0.0 ? -ro.y / rd.y : -1.0;
  vec3 pg = ro + rd * max(tg, 0.0);
  float rr = length(pg.xz) / S;
  float sh = 1.0;
  bool sombraCorpo = acertou;
  bool sombraChao = !acertou && tg > 0.0 && rr < 0.95;
  if (sombraCorpo || sombraChao) {
    vec3 so = sombraCorpo ? p + n * 0.002 : pg + vec3(0.0, 0.002, 0.0);
    sh = sombra(so, sombraCorpo ? Lk : Ls, 5.0);
  }

  // 4. Plataforma: disco, anel com marcas que giram junto e a sombra do corpo
  vec4 chao = vec4(0.0);
  vec3 accS = pow(uAccent, vec3(1.0 / 2.2));
  if (!acertou && tg > 0.0) {
    float aa = px * tg * 1.4 / S;
    float poca = 1.0 - smoothstep(0.0, 0.62, rr);
    vec3 col = accS * 0.06 * poca;
    float al = 0.22 * poca;
    float anel = 1.0 - smoothstep(0.003, 0.003 + aa, abs(rr - 0.5));
    float ang = atan(pg.z, pg.x);
    float passo = 6.2831853 / 24.0;
    float arco = abs(fract(ang / passo + 0.5) - 0.5) * passo * rr;
    float maior = step(abs(fract(ang / (passo * 6.0) + 0.5) - 0.5) * passo * 6.0 * rr, 0.01);
    float marca = (1.0 - smoothstep(0.0025, 0.0025 + aa, arco)) * step(0.515, rr) * step(rr, 0.54 + 0.025 * maior);
    float frente = 1.0 - smoothstep(0.014, 0.014 + aa, length(pg.xz / S - vec2(0.0, 0.6)));
    float linhas = max(anel * 0.55, marca * (0.35 + 0.35 * maior));
    col += accS * linhas;
    al += linhas * 0.9;
    col += accS * frente;
    al = max(al, frente);
    float k = (1.0 - sh) * (1.0 - smoothstep(0.25, 0.95, rr));
    col *= 1.0 - k * 0.8;
    al = al + k * 0.6 * (1.0 - al);
    chao = vec4(col, al);
  }

  // 5. Pele, cabelo e roupa com luz de estúdio
  vec4 corpo = vec4(0.0);
  if (acertou || borda) {
    float brilho, tecido;
    vec3 alb = material(p / S, gid, brilho, tecido);
    vec3 V = -rd;
    vec3 L2 = paraCorpo(normalize(vec3(-0.85, 0.25, 0.45)));
    vec3 L3 = paraCorpo(normalize(vec3(-0.4, 0.5, -0.85)));
    vec3 L4 = paraCorpo(normalize(vec3(0.65, 0.35, -0.75)));
    float shk = acertou ? mix(0.3, 1.0, sh) : 1.0;
    float dif = clamp((dot(n, Lk) + 0.12) / 1.12, 0.0, 1.0) * shk;
    float fill = clamp(dot(n, L2) * 0.5 + 0.5, 0.0, 1.0);
    vec3 lin = dif * vec3(1.0, 0.94, 0.86) * 1.5 * mix(1.0, ao, 0.5);
    lin += fill * fill * vec3(0.42, 0.5, 0.7) * 0.32 * ao;
    lin += (0.5 + 0.5 * n.y) * vec3(0.11, 0.12, 0.15) * ao;
    lin += (0.5 - 0.5 * n.y) * vec3(0.03, 0.03, 0.035) * ao;
    lin += vec3(0.35, 0.12, 0.06) * smoothstep(0.0, 0.5, dif) * (1.0 - smoothstep(0.5, 1.0, dif)) * (1.0 - tecido) * 0.5;
    vec3 col = alb * lin;
    vec3 H = normalize(Lk + V);
    float fr = 0.04 + 0.96 * pow(1.0 - max(dot(H, V), 0.0), 5.0);
    col += pow(max(dot(n, H), 0.0), mix(18.0, 40.0, brilho)) * brilho * fr * shk * 4.0 * vec3(1.0, 0.97, 0.92);
    float fres = pow(1.0 - max(dot(n, V), 0.0), 3.0);
    float aro = gid == G_cabeca ? 0.55 : 1.0; // contorno colorido mais leve no rosto
    col += uAccent * (clamp(dot(n, L3), 0.0, 1.0) * 1.15 + fres * 0.3) * ao * aro;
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
