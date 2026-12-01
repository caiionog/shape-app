import type { Sexo } from './types'

/**
 * Anatomia paramétrica do corpo 3D.
 *
 * O corpo é descrito por primitivas (elipsoides e cones arredondados) num esqueleto de
 * referência com 1,75 m, pés em y = 0, frente para +z e lado esquerdo do personagem em +x.
 * As partes pares (braços, pernas, peitoral...) são descritas só do lado +x: o shader
 * espelha com sqrt(x² + ε²), um abs(x) sem vinco no meio. Gordura (g) e músculo (m) vão de 0 a 1 e mudam medidas e posições.
 *
 * As primitivas se organizam em grupos (cabeça, tronco superior, braço, coxa...). Cada
 * grupo tem um volume envolvente (cápsula) e o shader só calcula o grupo quando o raio
 * passa perto dele. O código GLSL dos grupos é gerado a partir de GRUPOS (glslGrupos),
 * então esta lista é a única fonte: não há índice para manter igual à mão.
 */

export type V3 = [number, number, number]
interface Elipsoide { c: V3; r: V3; rz?: number; rx?: number; k?: number }
interface Cone { a: V3; b: V3; r1: number; r2: number; k?: number }

// ---------- Primitivas (a ordem define os índices no shader) ----------
const NOMES_E = [
  // cabeça
  'cranio', 'boca', 'mandibula', 'queixo', 'macas', 'sobrancelha', 'orbita', 'narizPonta', 'narina', 'labioSup', 'labioInf', 'orelha',
  // cabelo
  'cabeloCap', 'prendedor',
  // tronco superior
  'trapMeio', 'costelas', 'peito1', 'peito2', 'dorsal', 'escapula', 'infraespinhal', 'redondoMaior', 'deltoide', 'deltAnt', 'deltPost',
  // tronco inferior
  'abdomen', 'barriga', 'flanco', 'obliquo', 'pelve', 'gluteo', 'gluteoMedio', 'quadril',
  // braço
  'biceps', 'braquial', 'tricepsLongo', 'tricepsLateral',
  // antebraço e mão
  'braquiorradial', 'flexores', 'extensores', 'palma',
  // coxa
  'vastoLateral', 'retoFemoral', 'vastoMedial', 'adutor', 'isquio', 'culote',
  // perna e pé
  'patela', 'tibialAnt', 'soleo', 'gastroMed', 'gastroLat', 'calcanhar', 'peCorpo', 'dedosPe', 'maleolo',
] as const
const NOMES_C = [
  'nariz', 'rabo1', 'rabo2', 'rabo3',
  'pescoco', 'ecm', 'trapezio', 'clavicula',
  'braco', 'antebraco', 'indicador', 'medio', 'anelar', 'minimo', 'polegar',
  'coxa', 'canela',
] as const
type NomeE = (typeof NOMES_E)[number]
/** Músculos (não estrutura): a união deles encurta com a definição */
const MUSCULOS = new Set<string>([
  'deltoide', 'deltAnt', 'deltPost', 'dorsal', 'escapula', 'infraespinhal', 'redondoMaior', 'trapMeio', 'obliquo',
  'gluteo', 'gluteoMedio', 'biceps', 'braquial', 'tricepsLongo', 'tricepsLateral', 'braquiorradial', 'flexores', 'extensores',
  'vastoLateral', 'retoFemoral', 'vastoMedial', 'adutor', 'isquio', 'patela', 'tibialAnt', 'soleo', 'gastroMed', 'gastroLat',
])
type NomeC = (typeof NOMES_C)[number]
export const N_E = NOMES_E.length
export const N_C = NOMES_C.length

const IE = Object.fromEntries(NOMES_E.map((n, i) => [n, i])) as Record<NomeE, number>
const IC = Object.fromEntries(NOMES_C.map((n, i) => [n, i])) as Record<NomeC, number>

/**
 * Grupos: membros em ordem de união suave. "e:" elipsoide, "c:" cone, "-e:" esculpe
 * (subtrai), "!" é GLSL literal. `k` é a suavidade padrão da união dentro do grupo.
 */
interface GrupoDef { nome: string; k: number; membros: string[] }
export const GRUPOS: GrupoDef[] = [
  { nome: 'troncoSup', k: 0.05, membros: ['e:costelas', 'c:pescoco', 'c:ecm', 'c:trapezio', 'e:trapMeio', 'c:clavicula', 'e:dorsal', 'e:escapula', 'e:infraespinhal', 'e:redondoMaior', 'e:deltoide', 'e:deltAnt', 'e:deltPost', 'e:peito2', 'e:peito1', '!d += relevo(q);'] },
  { nome: 'troncoInf', k: 0.08, membros: ['e:abdomen', 'e:pelve', 'e:barriga', 'e:flanco', 'e:obliquo', 'e:gluteoMedio', 'e:quadril', 'e:gluteo', '!d += relevo(q);'] },
  { nome: 'cabeca', k: 0.03, membros: ['e:cranio', 'e:boca', 'e:mandibula', 'e:queixo', 'e:macas', 'e:sobrancelha', '-e:orbita', 'c:nariz', 'e:narizPonta', 'e:narina', 'e:labioSup', 'e:labioInf', 'e:orelha'] },
  { nome: 'cabelo', k: 0.02, membros: ['e:cabeloCap', '!d = -smin(-d, -(uHair.x * q.y + uHair.y * q.z + uHair.z), 0.02);', 'c:rabo1', 'c:rabo2', 'c:rabo3', 'e:prendedor'] },
  { nome: 'braco', k: 0.03, membros: ['c:braco', 'e:biceps', 'e:braquial', 'e:tricepsLongo', 'e:tricepsLateral'] },
  { nome: 'antebraco', k: 0.03, membros: ['c:antebraco', 'e:braquiorradial', 'e:flexores', 'e:extensores'] },
  { nome: 'mao', k: 0.006, membros: ['e:palma', 'c:indicador', 'c:medio', 'c:anelar', 'c:minimo', 'c:polegar'] },
  { nome: 'coxa', k: 0.04, membros: ['c:coxa', 'e:adutor', 'e:isquio', 'e:vastoLateral', 'e:retoFemoral', 'e:vastoMedial', 'e:culote'] },
  { nome: 'canela', k: 0.03, membros: ['c:canela', 'e:patela', 'e:tibialAnt', 'e:soleo', 'e:gastroMed', 'e:gastroLat'] },
  { nome: 'pe', k: 0.025, membros: ['e:maleolo', 'e:calcanhar', 'e:peCorpo', 'e:dedosPe'] },
]
export const N_G = GRUPOS.length
const IG = Object.fromEntries(GRUPOS.map((g, i) => [g.nome, i])) as Record<string, number>

/** União entre grupos (ordem e suavidade; multiplicada pela gordura no shader) */
const UNIAO: [string, number][] = [
  ['troncoInf', 0.07], ['cabeca', 0.025], ['cabelo', 0.004], ['braco', 0.03], ['antebraco', 0.03], ['mao', 0.015], ['coxa', 0.05], ['canela', 0.035], ['pe', 0.03],
]

const PRIMITIVAS_GLSL = `
// Margem do volume envolvente: maior que a suavidade da união entre grupos (0,07 × uSuave).
// Na faixa final da margem o grupo se funde à distância da cápsula, para o campo não saltar
// (um salto ali vira pontos claros na normal).
#define MARGEM (0.07 * uSuave + 0.045)
float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}
float ell(vec3 p, int i) {
  vec4 A = U[OE + i * 3], R = U[OE + i * 3 + 1], T = U[OE + i * 3 + 2];
  vec3 q = p - A.xyz;
  q.xy = vec2(T.x * q.x + T.y * q.y, -T.y * q.x + T.x * q.y);
  q.yz = vec2(T.z * q.y + T.w * q.z, -T.w * q.y + T.z * q.z);
  float k0 = length(q / R.xyz);
  float k1 = max(length(q / (R.xyz * R.xyz)), 1e-6);
  return k0 * (k0 - 1.0) / k1;
}
float cone(vec3 p, int i) {
  vec4 A = U[OC + i * 3], B = U[OC + i * 3 + 1];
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
  vec4 A = U[OB + i * 2], B = U[OB + i * 2 + 1];
  vec3 pa = p - A.xyz, ba = B.xyz - A.xyz;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - A.w;
}`

/**
 * GLSL gerado: bloco de uniforms, uma função por grupo e `corpo`, que une tudo e diz
 * qual grupo está mais perto (usado para escolher pele, cabelo ou roupa). A função
 * `relevo(q)` e o uniform `uHair` vêm do shader principal.
 */
export function glslGrupos() {
  const OC = N_E * 3
  const OB = OC + N_C * 3
  let s = `#define NU ${OB + N_G * 2}\n#define OE 0\n#define OC ${OC}\n#define OB ${OB}\n`
  GRUPOS.forEach((g, i) => (s += `#define G_${g.nome} ${i}\n`))
  s += `layout(std140) uniform Corpo { vec4 U[NU]; };\n${PRIMITIVAS_GLSL}\n`
  return s
}

export function glslFuncoes() {
  let s = ''
  for (const g of GRUPOS) {
    s += `float g_${g.nome}(vec3 q) {\n  float b = envolve(q, ${IG[g.nome]});\n  if (b > MARGEM) return b;\n`
    let primeiro = true
    for (const mb of g.membros) {
      if (mb.startsWith('!')) { s += `  ${mb.slice(1)}\n`; continue }
      const sub = mb.startsWith('-')
      const [t, nome] = (sub ? mb.slice(1) : mb).split(':')
      const expr = t === 'e' ? `ell(q, ${IE[nome as NomeE]})` : `cone(q, ${IC[nome as NomeC]})`
      const k = t === 'e' ? `U[OE + ${IE[nome as NomeE] * 3}].w` : `U[OC + ${IC[nome as NomeC] * 3 + 2}].x`
      if (primeiro) { s += `  float d = ${expr};\n`; primeiro = false }
      else if (sub) s += `  d = -smin(-d, ${expr}, ${k});\n`
      else s += `  d = smin(d, ${expr}, ${k});\n`
    }
    // Perto da borda do volume o valor passa aos poucos para a distância da cápsula: sem salto
    s += `  return mix(d, b, smoothstep(0.6 * MARGEM, MARGEM, b));\n}\n`
  }
  // Espelho suave: sqrt(x² + e²) no lugar de |x| evita o vinco duro no meio do corpo
  s += `float corpo(vec3 p, out int gid) {\n  vec3 q = vec3(sqrt(p.x * p.x + 0.00006), p.y, p.z);\n  float d = g_troncoSup(q);\n  float mn = d;\n  gid = G_troncoSup;\n`
  for (const [nome, k] of UNIAO) {
    s += `  { float e = g_${nome}(q); if (e < mn) { mn = e; gid = G_${nome}; } d = smin(d, e, ${k.toFixed(3)} * uSuave); }\n`
  }
  s += `  return d;\n}\n`
  return s
}

export interface Anatomia {
  dados: Float32Array // bloco de uniforms: elipsoides (3 vec4), cones (3 vec4), grupos (2 vec4)
  relevo: [number, number, number, number] // abdominais, serrátil, linhas do "V", costas
  extra: [number, number, number, number] // umbigo y, umbigo profundidade, x da borda do abdômen, mulher
  roupaTop: [number, number, number, number] // y0, y da borda, x da cava, ligado
  roupaShort: [number, number, number, number] // cintura, barra, -, gordura
  cabelo: [number, number, number, number] // plano da linha do cabelo (a·y + b·z + c), y mínimo do cabelo raspado
  limites: [number, number, number, number] // topo, raio do cilindro envolvente, -, -
  marcas: Float32Array // 2 vec4: punho (x, y, z) e centro da cabeça (y); direção do antebraço e escala da cabeça
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
const soma = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const comp = (a: V3) => Math.hypot(a[0], a[1], a[2])
const escala = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s]
const unit = (a: V3) => escala(a, 1 / (comp(a) || 1))
/** Ângulo (rotação em z) que alinha o eixo y da primitiva com o segmento a→b */
const anguloZ = (a: V3, b: V3) => Math.atan2(b[0] - a[0], a[1] - b[1])

function distSegmento(p: V3, a: V3, b: V3) {
  const ba = sub(b, a)
  const pa = sub(p, a)
  const l2 = ba[0] ** 2 + ba[1] ** 2 + ba[2] ** 2
  const h = l2 ? clamp01((pa[0] * ba[0] + pa[1] * ba[1] + pa[2] * ba[2]) / l2) : 0
  return comp(sub(pa, escala(ba, h)))
}

export function anatomia(sexo: Sexo, gordura: number, musculo: number): Anatomia {
  const g = clamp01(gordura)
  const m = clamp01(musculo)
  const F = sexo === 'F' ? 1 : 0
  const M = 1 - F
  const el: Partial<Record<NomeE, Elipsoide>> = {}
  const co: Partial<Record<NomeC, Cone>> = {}
  // Definição muscular: aparece com músculo e some com gordura; nas mulheres é mais suave
  const def = clamp01(1 - g * 2.2) * (0.3 + 0.7 * m) * (1 - 0.6 * F)

  // ---------- Cabeça (coordenadas locais a partir do centro; menor na mulher) ----------
  const hs = 1 - 0.05 * F
  const hc: V3 = [0, 1.645, 0]
  const H = (x: number, y: number, z: number): V3 => [x * hs, hc[1] + y * hs, z * hs]
  const R = (x: number, y: number, z: number): V3 => [x * hs, y * hs, z * hs]
  el.cranio = { c: H(0, 0.012, -0.012), r: R(0.076 - 0.002 * F, 0.092, 0.094) }
  el.boca = { c: H(0, -0.052, 0.036), r: R(0.05 - 0.009 * F, 0.042 - 0.003 * F, 0.04), k: 0.045 }
  el.mandibula = { c: H(0.036 - 0.004 * F + 0.006 * g, -0.062, 0.016), r: R(0.034 - 0.005 * F + 0.012 * g, 0.042 + 0.008 * g, 0.058 + 0.006 * g), rz: 0.15 + 0.1 * F, k: 0.035 }
  el.queixo = { c: H(0, -0.094 + 0.004 * F, 0.055 - 0.003 * F), r: R(0.022 - 0.006 * F + 0.01 * g, 0.02 - 0.003 * F, 0.02 - 0.003 * F), k: 0.02 }
  el.macas = { c: H(0.044, -0.02, 0.054), r: R(0.026, 0.018 + 0.003 * F, 0.024), k: 0.035 }
  el.sobrancelha = { c: H(0, 0.024, 0.066), r: R(0.058, 0.014, 0.0155 - 0.004 * F), k: 0.035 }
  // Rosto de manequim esculpido: órbita rasa e larga sob a testa, sem globo ocular.
  // Olhos detalhados ficam com cara de máscara no tamanho em que o corpo aparece.
  el.orbita = { c: H(0.03, 0.0, 0.094), r: R(0.022, 0.014, 0.016), k: 0.03 }
  co.nariz = { a: H(0, 0.014, 0.079), b: H(0, -0.03, 0.096 - 0.004 * F), r1: 0.0065 * hs, r2: (0.0085 - 0.0015 * F) * hs, k: 0.014 }
  el.narizPonta = { c: H(0, -0.034, 0.095 - 0.004 * F), r: R(0.0105 - 0.002 * F, 0.0085 - 0.001 * F, 0.0085 - 0.001 * F), k: 0.01 }
  el.narina = { c: H(0.0092 - 0.001 * F, -0.038, 0.087 - 0.003 * F), r: R(0.005, 0.0045, 0.005), k: 0.01 }
  el.labioSup = { c: H(0, -0.061, 0.077), r: R(0.015, 0.0045 + 0.0012 * F, 0.006 + 0.0012 * F), k: 0.014 }
  el.labioInf = { c: H(0, -0.0715, 0.074), r: R(0.0135, 0.005 + 0.0015 * F, 0.0065 + 0.0015 * F), k: 0.014 }
  el.orelha = { c: H(0.075, -0.005, -0.01), r: R(0.011, 0.028 - 0.002 * F, 0.018), k: 0.01 }

  // Cabelo: mulher com rabo de cavalo alto; homem com cabelo raspado (só cor, sem volume)
  const crY = hc[1] + 0.012 * hs
  let cabelo: Anatomia['cabelo']
  if (F) {
    el.cabeloCap = { c: H(0, 0.02, -0.018), r: R(0.085, 0.1, 0.102) }
    co.rabo1 = { a: H(0, 0.078, -0.082), b: H(0, 0.03, -0.13), r1: 0.022, r2: 0.03 }
    co.rabo2 = { a: H(0, 0.03, -0.13), b: H(0, -0.12, -0.14), r1: 0.03, r2: 0.024 }
    co.rabo3 = { a: H(0, -0.12, -0.14), b: H(0, -0.25, -0.118), r1: 0.024, r2: 0.007 }
    el.prendedor = { c: H(0, 0.075, -0.086), r: R(0.021, 0.013, 0.021), k: 0.004 }
    const [z0, y0, k] = [0.066 * hs, crY + 0.012, 0.85]
    const nk = Math.hypot(1, k)
    cabelo = [-k / nk, 1 / nk, (k * y0 - z0) / nk, -9]
  } else {
    const [z0, y0, k] = [0.05, crY + 0.022, 1.05]
    const nk = Math.hypot(1, k)
    cabelo = [-k / nk, 1 / nk, (k * y0 - z0) / nk, hc[1] - 0.058]
  }

  // ---------- Tronco superior ----------
  const sw = 0.172 + 0.028 * m + 0.012 * g - 0.026 * F // ombro (x)
  co.pescoco = { a: [0, 1.42, -0.015], b: [0, 1.575, -0.008], r1: 0.058 + 0.026 * m + 0.022 * g - 0.015 * F, r2: 0.05 + 0.012 * m + 0.014 * g - 0.013 * F }
  co.ecm = { a: [0.042 - 0.004 * F, 1.595, -0.014], b: [0.016, 1.452, 0.05 - 0.004 * F], r1: (0.012 + 0.006 * m) * (1 - 0.3 * F), r2: (0.011 + 0.004 * m) * (1 - 0.3 * F), k: 0.025 }
  co.trapezio = { a: [0, 1.5, -0.04], b: [sw - 0.035, 1.425, -0.025], r1: 0.03 + 0.024 * m * (1 - 0.6 * F) + 0.012 * g - 0.012 * F, r2: 0.03 + 0.016 * m * (1 - 0.6 * F) + 0.008 * g - 0.008 * F, k: 0.06 }
  el.trapMeio = { c: [0.05, 1.36, -0.07], r: [0.06 + 0.01 * m, 0.09, 0.03 + 0.012 * m + 0.01 * g], rz: -0.35, k: 0.04 }
  co.clavicula = { a: [0.018, 1.447, 0.056 - 0.004 * F], b: [sw - 0.02, 1.455, 0.004], r1: 0.0085 - 0.001 * F, r2: 0.0085, k: 0.02 + 0.03 * g }
  const ribRx = 0.142 + 0.03 * m + 0.03 * g - 0.026 * F
  el.costelas = { c: [0, 1.285 + 0.006 * F, -0.012], r: [ribRx, 0.175 - 0.008 * F, 0.105 + 0.018 * m + 0.035 * g - 0.012 * F] }
  if (F) {
    // Seio em gota: polo inferior cheio e encosta superior mais plana, levemente para fora
    el.peito1 = { c: [0.07 + 0.004 * m, 1.252 - 0.016 * g, 0.088 + 0.012 * g], r: [0.064 + 0.008 * m + 0.028 * g, 0.061 + 0.006 * m + 0.026 * g, 0.06 + 0.008 * m + 0.028 * g], rz: -0.14, k: 0.05 }
    el.peito2 = { c: [0.064, 1.302, 0.064], r: [0.06 + 0.006 * m + 0.02 * g, 0.056 + 0.02 * g, 0.042 + 0.02 * g], rz: -0.12, k: 0.05 }
  } else {
    // Peitoral masculino: placa larga e achatada sobre as costelas, com borda de baixo marcada
    // (inclinado: a parte de cima entra no tórax e a de baixo sai, formando a borda inferior)
    el.peito1 = { c: [0.07 + 0.012 * m, 1.315 - 0.03 * g, 0.066 + 0.012 * m + 0.02 * g], r: [0.08 + 0.022 * m + 0.016 * g, 0.064 + 0.012 * m + 0.02 * g, 0.036 + 0.014 * m + 0.022 * g], rz: 0.18, rx: -0.38, k: 0.035 }
    el.peito2 = { c: [0.13 + 0.02 * m, 1.356, 0.034], r: [0.04 + 0.01 * m, 0.03 + 0.008 * m, 0.026 + 0.01 * m], rz: 0.5, k: 0.03 }
  }
  el.dorsal = { c: [0.098 + 0.024 * m + 0.01 * g - 0.012 * F, 1.235, -0.035], r: [0.05 + 0.04 * m + 0.02 * g - 0.014 * F, 0.135, 0.07 + 0.012 * m + 0.01 * g], rz: -0.3, k: 0.07 }
  el.escapula = { c: [0.086 + 0.012 * m, 1.33, -0.082 - 0.005 * m], r: [0.05 + 0.012 * m - 0.008 * F, 0.05 + 0.008 * m, 0.024 + 0.012 * m - 0.006 * F], rz: 0.3, k: 0.035 }
  // Infraespinhal e redondo maior: o relevo da escápula e a ponte até o dorsal, nas costas
  el.infraespinhal = { c: [0.094 + 0.014 * m, 1.3, -0.084 - 0.008 * m], r: [0.04 + 0.012 * m - 0.008 * F, 0.04 + 0.006 * m, 0.016 + 0.012 * m - 0.005 * F], rz: 0.5, k: 0.025 }
  el.redondoMaior = { c: [0.132 + 0.022 * m - 0.01 * F, 1.285, -0.062], r: [0.026 + 0.012 * m - 0.006 * F, 0.046, 0.022 + 0.012 * m - 0.005 * F], rz: 0.9, k: 0.03 }
  el.deltoide = { c: [sw + 0.012 + 0.008 * m * M, 1.392 + 0.005 * m, -0.006], r: [0.046 + 0.026 * m * (1 - 0.6 * F) + 0.012 * g - 0.012 * F, 0.068 + 0.016 * m * (1 - 0.5 * F) + 0.006 * g - 0.008 * F, 0.05 + 0.022 * m * (1 - 0.6 * F) + 0.01 * g - 0.01 * F], rz: 0.35, k: 0.045 + 0.02 * F }
  el.deltAnt = { c: [sw - 0.004 + 0.004 * m, 1.385, 0.036 + 0.01 * m - 0.008 * F], r: [0.024 + 0.01 * m - 0.006 * F, 0.046 + 0.008 * m, 0.022 + 0.01 * m - 0.008 * F], rz: 0.3, k: 0.03 }
  el.deltPost = { c: [sw - 0.002, 1.385, -0.044 - 0.008 * m + 0.008 * F], r: [0.024 + 0.01 * m - 0.006 * F, 0.044 + 0.008 * m, 0.02 + 0.008 * m - 0.008 * F], rz: 0.3, k: 0.03 }

  // ---------- Tronco inferior ----------
  const gb = g * (1 - 0.35 * F) // mulheres acumulam menos na barriga e mais no quadril
  const gf = g * (1 - 0.4 * F)
  el.abdomen = { c: [0, 1.1, -0.005], r: [0.12 + 0.012 * m + 0.1 * g - 0.01 * F, 0.165, 0.092 + 0.008 * m + 0.07 * g - 0.01 * F] }
  el.barriga = { c: [0, 1.045 - 0.02 * gb, 0.02 + 0.055 * gb + 0.006 * F], r: [0.095 + 0.095 * gb, 0.1 + 0.045 * gb, 0.06 + 0.09 * gb] }
  el.flanco = { c: [0.085 + 0.075 * gf, 1.0 + 0.01 * gf, -0.01], r: [0.03 + 0.05 * gf, 0.055 + 0.03 * gf, 0.055 + 0.04 * gf], k: 0.06 }
  el.obliquo = { c: [0.108 + 0.006 * m - 0.02 * F, 1.008, 0.01], r: [0.03 + 0.008 * m, 0.055, 0.05 + 0.006 * m], rz: -0.2, k: 0.05 }
  // Na mulher a parte mais larga da pelve desce (trocânter): curva da cintura ao quadril mais longa
  el.pelve = { c: [0, 0.935 - 0.022 * F, -0.01], r: [0.136 + 0.008 * m + 0.05 * g + 0.026 * F, 0.115 + 0.012 * F, 0.095 + 0.028 * g + 0.014 * F] }
  el.gluteo = F
    ? { c: [0.08 + 0.012 * g, 0.878, -0.064 - 0.004 * m], r: [0.088 + 0.01 * m + 0.028 * g, 0.1 + 0.006 * m + 0.02 * g, 0.1 + 0.02 * m + 0.028 * g], k: 0.06 }
    : { c: [0.066 + 0.012 * g, 0.875, -0.048 - 0.006 * m - 0.01 * g], r: [0.07 + 0.012 * m + 0.03 * g, 0.083 + 0.006 * m + 0.02 * g, 0.064 + 0.012 * m + 0.028 * g], k: 0.05 }
  el.gluteoMedio = { c: [0.11 - 0.004 * F + 0.02 * g, 0.945 - 0.01 * F, -0.035], r: [0.045 - 0.008 * F + 0.02 * g, 0.055, 0.05], k: 0.07 }
  el.quadril = F
    ? { c: [0.126 + 0.02 * g, 0.86, -0.008], r: [0.036 + 0.02 * g, 0.085, 0.06 + 0.01 * g], k: 0.08 }
    : { c: [0.12, 0.88, 0], r: [0.03, 0.06, 0.04], k: 0.05 }

  // ---------- Braços (pose A relaxada) ----------
  const abre = (0.08 * m + 0.07 * g) * (1 - 0.4 * F)
  const S: V3 = [sw, 1.405, -0.012]
  const Co: V3 = [sw + 0.07 + abre - 0.006 * F, 1.115, -0.035]
  const Pu: V3 = [sw + 0.105 + abre * 1.25, 0.855, 0.015]
  const angB = anguloZ(S, Co)
  const angA = anguloZ(Co, Pu)
  const dir = unit(sub(Pu, Co))
  co.braco = { a: S, b: Co, r1: 0.045 + 0.018 * m + 0.026 * g - 0.01 * F, r2: 0.034 + 0.008 * m + 0.014 * g - 0.007 * F }
  el.biceps = { c: soma(lerp3(S, Co, 0.58), [-0.004, 0, 0.02 + 0.012 * m - 0.004 * F]), r: [0.028 + 0.016 * m + 0.006 * g - 0.008 * F, 0.07, 0.026 + 0.024 * m - 0.008 * F], rz: angB }
  el.braquial = { c: soma(lerp3(S, Co, 0.72), [0.014, 0, 0.008]), r: [0.022 + 0.008 * m - 0.004 * F, 0.05, 0.022 + 0.006 * m - 0.004 * F], rz: angB }
  el.tricepsLongo = { c: soma(lerp3(S, Co, 0.4), [-0.008, 0, -0.026 - 0.008 * m - 0.006 * g]), r: [0.028 + 0.012 * m + 0.014 * g - 0.008 * F, 0.085, 0.028 + 0.014 * m + 0.016 * g - 0.004 * F], rz: angB }
  el.tricepsLateral = { c: soma(lerp3(S, Co, 0.38), [0.016, 0, -0.018 - 0.006 * m]), r: [0.024 + 0.012 * m + 0.006 * g - 0.008 * F, 0.07, 0.024 + 0.01 * m - 0.004 * F], rz: angB }
  co.antebraco = { a: Co, b: Pu, r1: 0.036 + 0.012 * m + 0.014 * g - 0.009 * F, r2: 0.023 + 0.004 * m + 0.005 * g - 0.005 * F }
  el.braquiorradial = { c: soma(lerp3(Co, Pu, 0.22), [0.012, 0, 0.01]), r: [0.024 + 0.01 * m - 0.005 * F, 0.07, 0.024 + 0.008 * m - 0.005 * F], rz: angA }
  el.flexores = { c: soma(lerp3(Co, Pu, 0.28), [-0.012, 0, 0]), r: [0.026 + 0.01 * m + 0.006 * g - 0.006 * F, 0.08, 0.026 + 0.008 * m - 0.005 * F], rz: angA }
  el.extensores = { c: soma(lerp3(Co, Pu, 0.3), [0.006, 0, -0.016]), r: [0.021 + 0.008 * m - 0.004 * F, 0.075, 0.02 + 0.008 * m - 0.004 * F], rz: angA }
  // Mão relaxada: palma virada para a coxa, dedos juntos e levemente curvados
  const ms = 1 - 0.1 * F
  el.palma = { c: soma(Pu, soma(escala(dir, 0.045 * ms), [-0.002, 0, 0.003])), r: [0.016 * ms, 0.045 * ms, 0.036 * ms], rz: angA }
  const junta = soma(Pu, escala(dir, 0.085 * ms))
  const dedo = (dz: number, len: number, r: number): Cone => {
    const a = soma(junta, [0, 0, dz * ms])
    return { a, b: soma(a, soma(escala(dir, len * ms), [-0.014 * ms, 0, 0.002])), r1: r * ms, r2: r * 0.8 * ms }
  }
  co.indicador = dedo(0.022, 0.068, 0.0085)
  co.medio = dedo(0.007, 0.075, 0.0088)
  co.anelar = dedo(-0.008, 0.07, 0.0084)
  co.minimo = dedo(-0.022, 0.055, 0.0075)
  const basePol = soma(Pu, soma(escala(dir, 0.022 * ms), [-0.008, 0, 0.026 * ms]))
  co.polegar = { a: basePol, b: soma(basePol, soma(escala(dir, 0.046 * ms), [-0.016, 0, 0.012])), r1: 0.011 * ms, r2: 0.0085 * ms, k: 0.012 }

  // ---------- Pernas ----------
  const Q: V3 = [0.09 + 0.014 * F + 0.022 * g, 0.89, 0]
  const J: V3 = [0.094 - 0.01 * F + 0.032 * g + 0.006 * m, 0.49, 0.014]
  const T: V3 = [0.098 + 0.025 * g - 0.006 * F, 0.08, -0.012]
  const angC = anguloZ(Q, J)
  const angP = anguloZ(J, T)
  co.coxa = { a: Q, b: J, r1: 0.08 + 0.022 * m + 0.058 * g + 0.008 * F, r2: 0.048 + 0.008 * m + 0.016 * g - 0.002 * F }
  el.adutor = { c: soma(lerp3(Q, J, 0.25), [-0.03, 0, 0]), r: [0.045 + 0.008 * m + 0.015 * g + 0.01 * F, 0.13, 0.05 + 0.01 * g], rz: angC, k: 0.05 }
  el.isquio = { c: soma(lerp3(Q, J, 0.5), [0, 0, -0.034]), r: [0.048 + 0.012 * m + 0.01 * g, 0.16, 0.04 + 0.012 * m + 0.01 * g], rz: angC, k: 0.05 }
  el.vastoLateral = { c: soma(lerp3(Q, J, 0.45), [0.03 + 0.006 * m - 0.004 * F, 0, 0.004]), r: [0.04 + 0.016 * m + 0.01 * g - 0.006 * F, 0.17, 0.05 + 0.014 * m - 0.004 * F], rz: angC, k: 0.035 }
  el.retoFemoral = { c: soma(lerp3(Q, J, 0.42), [0.004, 0, 0.036 + 0.008 * m]), r: [0.036 + 0.01 * m - 0.004 * F, 0.15, 0.03 + 0.014 * m - 0.004 * F], rz: angC, k: 0.03 }
  el.vastoMedial = { c: soma(lerp3(Q, J, 0.8), [-0.022, 0, 0.03]), r: [0.03 + 0.014 * m - 0.004 * F, 0.06 + 0.008 * m, 0.028 + 0.012 * m - 0.004 * F], rz: angC, k: 0.03 }
  el.culote = F
    ? { c: soma(lerp3(Q, J, 0.14), [0.03, 0, -0.01]), r: [0.032 + 0.025 * g, 0.09, 0.05 + 0.01 * g], rz: angC, k: 0.08 }
    : { c: soma(lerp3(Q, J, 0.12), [0.02, 0, 0]), r: [0.03, 0.06, 0.03], rz: angC, k: 0.05 }
  co.canela = { a: J, b: T, r1: 0.044 + 0.006 * m + 0.014 * g - 0.005 * F, r2: 0.026 + 0.003 * m + 0.007 * g - 0.004 * F }
  el.patela = { c: soma(J, [0, 0.012, 0.042]), r: [0.024 - 0.002 * F, 0.026, 0.014], k: 0.025 }
  el.tibialAnt = { c: soma(lerp3(J, T, 0.3), [0.016, 0, 0.022]), r: [0.018 + 0.006 * m - 0.003 * F, 0.1, 0.018 + 0.005 * m - 0.003 * F], rz: angP }
  // Sóleo: alarga a parte de baixo da panturrilha, por baixo do gastrocnêmio
  el.soleo = { c: soma(lerp3(J, T, 0.5), [0.008, 0, -0.018]), r: [0.03 + 0.008 * m + 0.01 * g - 0.006 * F, 0.1, 0.026 + 0.008 * m + 0.008 * g - 0.004 * F], rz: angP, k: 0.035 }
  el.gastroMed = { c: soma(lerp3(J, T, 0.3), [-0.014, 0, -0.03]), r: [0.034 + 0.014 * m + 0.012 * g - 0.007 * F, 0.09, 0.034 + 0.012 * m + 0.012 * g - 0.005 * F], rz: angP }
  el.gastroLat = { c: soma(lerp3(J, T, 0.24), [0.02, 0, -0.026]), r: [0.03 + 0.012 * m + 0.01 * g - 0.007 * F, 0.08, 0.03 + 0.01 * m + 0.01 * g - 0.005 * F], rz: angP }
  const ps = 1 - 0.08 * F
  el.maleolo = { c: [T[0] + 0.003, 0.08, T[2] - 0.004], r: [0.03 * ps, 0.022, 0.026 * ps] }
  el.calcanhar = { c: [T[0], 0.035, T[2] - 0.028], r: [0.03 * ps, 0.035, 0.035 * ps] }
  el.peCorpo = { c: [T[0] + 0.006, 0.03, T[2] + 0.05 * ps], r: [0.037 * ps, 0.028, 0.085 * ps] }
  el.dedosPe = { c: [T[0] + 0.01, 0.017, T[2] + 0.13 * ps], r: [0.04 * ps, 0.017, 0.035 * ps], k: 0.02 }

  // ---------- Empacotamento no bloco de uniforms ----------
  const longeE: Elipsoide = { c: [0, -9, 0], r: [0.001, 0.001, 0.001] }
  const longeC: Cone = { a: [0, -9, 0], b: [0, -9.01, 0], r1: 0.001, r2: 0.001 }
  const dados = new Float32Array((N_E * 3 + N_C * 3 + N_G * 2) * 4)
  const kGrupo: Record<string, number> = {}
  for (const gr of GRUPOS) for (const mb of gr.membros) if (!mb.startsWith('!')) kGrupo[mb.replace(/^-/, '')] = gr.k
  const suave = 1 + 0.8 * g // gordura deixa as transições mais macias
  // Com definição, a união entre músculos fica mais curta: aparecem os sulcos entre eles
  const sep = 1 - 0.35 * def
  NOMES_E.forEach((n, i) => {
    const e = el[n] ?? longeE
    const k = (e.k ?? kGrupo[`e:${n}`] ?? 0.03) * suave * (MUSCULOS.has(n) ? sep : 1)
    dados.set([e.c[0], e.c[1], e.c[2], k, e.r[0], e.r[1], e.r[2], 0, Math.cos(e.rz ?? 0), Math.sin(e.rz ?? 0), Math.cos(e.rx ?? 0), Math.sin(e.rx ?? 0)], i * 12)
  })
  NOMES_C.forEach((n, i) => {
    const c = co[n] ?? longeC
    const k = (c.k ?? kGrupo[`c:${n}`] ?? 0.03) * suave
    dados.set([c.a[0], c.a[1], c.a[2], c.r1, c.b[0], c.b[1], c.b[2], c.r2, k, 0, 0, 0], (N_E * 3 + i * 3) * 4)
  })

  // Volumes envolventes: cápsula ao longo do eixo de cada grupo
  const eixos: Record<string, [V3, V3]> = {
    troncoSup: [[0, 1.18, -0.01], [0, 1.5, -0.01]],
    troncoInf: [[0, 0.82, -0.02], [0, 1.16, 0]],
    cabeca: [H(0, -0.05, 0.01), H(0, 0.03, 0)],
    cabelo: [H(0, 0.06, -0.04), H(0, -0.2, -0.12)],
    braco: [S, Co],
    antebraco: [Co, Pu],
    mao: [Pu, soma(junta, escala(dir, 0.06))],
    coxa: [Q, J],
    canela: [J, T],
    pe: [[T[0], 0.04, T[2] - 0.03], [T[0], 0.03, T[2] + 0.14]],
  }
  let raio = 0
  let topo = 0
  const OB = (N_E * 3 + N_C * 3) * 4
  GRUPOS.forEach((gr, gi) => {
    const [a, b] = eixos[gr.nome]
    let r = 0
    let algum = false
    for (const mb of gr.membros) {
      if (mb.startsWith('!')) continue
      const [t, n] = mb.replace(/^-/, '').split(':')
      if (t === 'e') {
        const e = el[n as NomeE]
        if (!e) continue
        algum = true
        const mx = Math.max(...e.r)
        r = Math.max(r, distSegmento(e.c, a, b) + mx)
        raio = Math.max(raio, Math.hypot(e.c[0], e.c[2]) + mx)
        topo = Math.max(topo, e.c[1] + mx)
      } else {
        const c = co[n as NomeC]
        if (!c) continue
        algum = true
        r = Math.max(r, distSegmento(c.a, a, b) + c.r1, distSegmento(c.b, a, b) + c.r2)
        raio = Math.max(raio, Math.hypot(c.a[0], c.a[2]) + c.r1, Math.hypot(c.b[0], c.b[2]) + c.r2)
        topo = Math.max(topo, c.a[1] + c.r1, c.b[1] + c.r2)
      }
    }
    if (algum) dados.set([a[0], a[1], a[2], r + 0.012, b[0], b[1], b[2], 0], OB + gi * 8)
    else dados.set([0, -9, 0, 0.001, 0, -9, 0, 0], OB + gi * 8)
  })

  return {
    dados,
    relevo: [0.0048 * def * (1 + 0.5 * F), 0.0014 * def * M, 0.0028 * def * M, 0.004 * (0.5 + 0.5 * m) * clamp01(1 - g * 1.5)],
    extra: [1.0 - 0.025 * gb, 0.005 + 0.004 * g, 0.072 + 0.008 * m - 0.008 * F, F],
    roupaTop: [1.165 - 0.012 * g, 1.31 + 0.01 * g, 0.128 + 0.02 * m + 0.03 * g, F],
    roupaShort: [0.955 + 0.005 * F, 0.73 + 0.06 * F, 0, g],
    cabelo,
    limites: [topo + 0.01, raio + 0.02, 0, 0],
    marcas: new Float32Array([Pu[0], Pu[1], Pu[2], hc[1], dir[0], dir[1], dir[2], hs]),
  }
}
