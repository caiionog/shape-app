import type { Sexo } from './types'

/**
 * Anatomia paramétrica do corpo 3D.
 *
 * O corpo é descrito por primitivas (elipsoides e cones arredondados) num esqueleto de
 * referência com 1,75 m, pés em y = 0, frente para +z e lado esquerdo do personagem em +x.
 * As partes pares (braços, pernas, peitoral...) são descritas só do lado +x: o shader
 * espelha com abs(x). Gordura (g) e músculo (m) vão de 0 a 1 e mudam medidas e posições.
 *
 * Tudo que depende só de g, m e sexo é calculado aqui, uma vez, e vai para o shader
 * como uniforms. O shader só avalia as distâncias.
 */

export type V3 = [number, number, number]
interface Elipsoide { c: V3; r: V3; rz?: number; rx?: number }
interface Cone { a: V3; b: V3; r1: number; r2: number }

/** Índices das elipsoides (iguais aos usados no shader) */
export const E = {
  cranio: 0, mandibula: 1, nariz: 2, orelha: 3, cabelo: 4,
  peito: 5, abdomen: 6, barriga: 7, pelve: 8, gluteo: 9, peitoral: 10, dorsal: 11, deltoide: 12, flanco: 13,
  biceps: 14, triceps: 15, antebraco: 16, mao: 17, polegar: 18,
  quadriceps: 19, panturrilha: 20, pe: 21,
} as const
export const N_ELIPSOIDES = 22

/** Índices dos cones arredondados */
export const C = { pescoco: 0, trapezio: 1, braco: 2, antebraco: 3, coxa: 4, canela: 5, rabo1: 6, rabo2: 7 } as const
export const N_CONES = 8

/** Grupos com volume envolvente (cápsula) para acelerar o raymarching */
export const N_GRUPOS = 4 // cabeça, tronco, braço, perna

export interface Anatomia {
  elipsoides: Float32Array // 3 vec4 por elipsoide: centro, raios, rotação (cos z, sen z, cos x, sen x)
  cones: Float32Array // 2 vec4 por cone: (a, r1), (b, r2)
  grupos: Float32Array // 2 vec4 por grupo: (a, raio), (b, 0)
  abdominais: [number, number, number, number] // amplitude, y inicial, y final, x da borda
  roupaTop: [number, number, number, number] // y0, y1, x máximo, ligado
  roupaShort: [number, number, number, number] // cintura, barra, sulco das costas, gordura
  cabelo: [number, number, number, number] // plano da linha do cabelo (a·y + b·z + c) e rabo de cavalo
  olho: [number, number, number, number] // órbita: centro e raio
  extra: [number, number, number, number] // umbigo y, umbigo profundidade, topo, raio do cilindro envolvente
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
const soma = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const comp = (a: V3) => Math.hypot(a[0], a[1], a[2])
const escala = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s]
/** Ângulo (rotação em z) que alinha o eixo y da primitiva com o segmento a→b */
const anguloZ = (a: V3, b: V3) => Math.atan2(b[0] - a[0], a[1] - b[1])

function distSegmento(p: V3, a: V3, b: V3) {
  const ba = sub(b, a)
  const pa = sub(p, a)
  const h = clamp01((pa[0] * ba[0] + pa[1] * ba[1] + pa[2] * ba[2]) / (ba[0] ** 2 + ba[1] ** 2 + ba[2] ** 2 || 1))
  return comp(sub(pa, escala(ba, h)))
}

export function anatomia(sexo: Sexo, gordura: number, musculo: number): Anatomia {
  const g = clamp01(gordura)
  const m = clamp01(musculo)
  const F = sexo === 'F' ? 1 : 0
  const el: Elipsoide[] = []
  const co: Cone[] = []
  const longe: Elipsoide = { c: [0, -9, 0], r: [0.01, 0.01, 0.01] }

  // ---------- Cabeça ----------
  const cy = 1.655 - 0.008 * F
  const cr: V3 = [0.076 - 0.005 * F, 0.093 - 0.004 * F, 0.094 - 0.004 * F]
  el[E.cranio] = { c: [0, cy, -0.008], r: cr }
  el[E.mandibula] = { c: [0, 1.578 - 0.004 * F, 0.022], r: [0.058 - 0.009 * F + 0.008 * m + 0.014 * g, 0.052 + 0.007 * g, 0.062 - 0.004 * F + 0.01 * g] }
  el[E.nariz] = { c: [0, 1.622 - 0.006 * F, 0.09 - 0.004 * F], r: [0.0085 - 0.001 * F, 0.018 - 0.002 * F, 0.011 - 0.002 * F], rx: -0.3 }
  el[E.orelha] = { c: [0.073 - 0.004 * F, 1.632 - 0.006 * F, -0.008], r: [0.011, 0.027, 0.018] }
  el[E.cabelo] = F
    ? { c: [0, cy + 0.008, -0.014], r: [cr[0] + 0.008, cr[1] + 0.008, cr[2] + 0.009] }
    : { c: [0, cy + 0.005, -0.01], r: [cr[0] + 0.004, cr[1] + 0.005, cr[2] + 0.005] }
  // Linha do cabelo: existe cabelo onde z < z0 + k (y − y0)
  const [z0, y0, k] = F ? [0.05, cy + 0.017, 0.95] : [0.042, cy + 0.02, 1.15]
  const nk = Math.hypot(1, k)
  const cabelo: Anatomia['cabelo'] = [-k / nk, 1 / nk, (k * y0 - z0) / nk, F]
  if (F) {
    co[C.rabo1] = { a: [0, cy + 0.035, -0.085], b: [0, cy - 0.055, -0.14], r1: 0.034, r2: 0.03 }
    co[C.rabo2] = { a: [0, cy - 0.055, -0.14], b: [0, cy - 0.19, -0.122], r1: 0.03, r2: 0.012 }
  } else {
    co[C.rabo1] = { a: [0, -9, 0], b: [0, -9.1, 0], r1: 0.01, r2: 0.01 }
    co[C.rabo2] = { a: [0, -9, 0], b: [0, -9.1, 0], r1: 0.01, r2: 0.01 }
  }

  // ---------- Tronco ----------
  const ombroX = 0.172 - 0.018 * F + 0.03 * m + 0.012 * g
  co[C.pescoco] = { a: [0, 1.43, -0.02], b: [0, 1.575, -0.005], r1: 0.06 + 0.028 * m + 0.022 * g - 0.013 * F, r2: 0.05 + 0.014 * m + 0.014 * g - 0.011 * F }
  co[C.trapezio] = { a: [0, 1.475 - 0.005 * g, -0.035], b: [ombroX - 0.035, 1.42, -0.03], r1: 0.035 + 0.035 * m + 0.012 * g - 0.01 * F, r2: 0.032 + 0.018 * m + 0.008 * g - 0.004 * F }
  const peitoRx = 0.148 + 0.034 * m + 0.03 * g - 0.02 * F
  el[E.peito] = { c: [0, 1.27, -0.01], r: [peitoRx, 0.17 + 0.008 * m, 0.108 + 0.022 * m + 0.035 * g - 0.01 * F] }
  el[E.abdomen] = { c: [0, 1.1, -0.004], r: [0.122 + 0.012 * m + 0.1 * g - 0.016 * F, 0.165, 0.093 + 0.008 * m + 0.07 * g - 0.006 * F] }
  const gb = g * (1 - 0.35 * F) // mulheres acumulam menos na barriga e mais no quadril
  el[E.barriga] = { c: [0, 1.045 - 0.02 * gb, 0.02 + 0.055 * gb], r: [0.095 + 0.095 * gb, 0.1 + 0.045 * gb, 0.06 + 0.09 * gb] }
  el[E.pelve] = { c: [0, 0.935, -0.008], r: [0.138 + 0.008 * m + 0.05 * g + 0.042 * F, 0.115, 0.096 + 0.028 * g + 0.012 * F] }
  el[E.gluteo] = {
    c: [0.066 + 0.012 * F + 0.012 * g, 0.87 - 0.005 * F, -0.042 - 0.012 * F - 0.006 * m - 0.01 * g],
    r: [
      0.07 + 0.012 * m + 0.03 * g + 0.02 * F + 0.008 * F * m,
      0.083 + 0.006 * m + 0.02 * g + 0.016 * F,
      0.064 + 0.012 * m + 0.028 * g + 0.034 * F + 0.02 * F * m,
    ],
  }
  el[E.peitoral] = F
    ? // Seios: grandes mesmo no corpo atlético
      { c: [0.068 + 0.004 * m, 1.262 - 0.012 * g, 0.082 + 0.012 * g], r: [0.07 + 0.008 * m + 0.03 * g, 0.066 + 0.006 * m + 0.028 * g, 0.064 + 0.008 * m + 0.03 * g], rz: -0.08 }
    : { c: [0.07 + 0.012 * m, 1.312 - 0.035 * g, 0.06 + 0.012 * m + 0.025 * g], r: [0.075 + 0.022 * m + 0.018 * g, 0.052 + 0.01 * m + 0.022 * g, 0.042 + 0.024 * m + 0.022 * g], rz: 0.2 }
  el[E.dorsal] = { c: [0.1 + 0.022 * m + 0.01 * g - 0.008 * F, 1.235, -0.03], r: [0.052 + 0.035 * m + 0.022 * g - 0.01 * F, 0.13, 0.07 + 0.012 * m + 0.01 * g], rz: -0.28 }
  el[E.deltoide] = { c: [ombroX + 0.012 + 0.008 * m, 1.39 + 0.005 * m, -0.006], r: [0.048 + 0.026 * m + 0.012 * g - 0.008 * F, 0.07 + 0.016 * m + 0.006 * g, 0.054 + 0.022 * m + 0.01 * g - 0.006 * F], rz: 0.35 }
  const gf = g * (1 - 0.4 * F)
  el[E.flanco] = { c: [0.085 + 0.075 * gf, 1.0 + 0.01 * gf, -0.01], r: [0.03 + 0.05 * gf, 0.055 + 0.03 * gf, 0.055 + 0.04 * gf] }

  // ---------- Braços (pose A relaxada) ----------
  const abre = (0.08 * m + 0.07 * g) * (1 - 0.4 * F)
  const S: V3 = [ombroX, 1.405, -0.012]
  const Co: V3 = [ombroX + 0.065 + abre, 1.125, -0.04]
  const Pu: V3 = [ombroX + 0.1 + abre * 1.25, 0.87, 0.012]
  const angBraco = anguloZ(S, Co)
  const angAnte = anguloZ(Co, Pu)
  const dirAnte = escala(sub(Pu, Co), 1 / comp(sub(Pu, Co)))
  co[C.braco] = { a: S, b: Co, r1: 0.047 + 0.02 * m + 0.026 * g - 0.007 * F, r2: 0.036 + 0.008 * m + 0.014 * g - 0.005 * F }
  el[E.biceps] = { c: soma(lerp3(S, Co, 0.55), [-0.004, 0, 0.02 + 0.012 * m]), r: [0.03 + 0.016 * m + 0.006 * g - 0.006 * F, 0.075, 0.028 + 0.022 * m - 0.005 * F], rz: angBraco }
  el[E.triceps] = { c: soma(lerp3(S, Co, 0.42), [0.006, 0, -0.024 - 0.008 * m - 0.006 * g]), r: [0.033 + 0.014 * m + 0.014 * g - 0.006 * F, 0.085, 0.03 + 0.014 * m + 0.016 * g], rz: angBraco }
  co[C.antebraco] = { a: Co, b: Pu, r1: 0.038 + 0.012 * m + 0.014 * g - 0.006 * F, r2: 0.025 + 0.004 * m + 0.005 * g - 0.004 * F }
  el[E.antebraco] = { c: soma(lerp3(Co, Pu, 0.22), [0.006, 0, 0.004]), r: [0.033 + 0.012 * m + 0.008 * g - 0.005 * F, 0.075, 0.03 + 0.01 * m + 0.008 * g - 0.005 * F], rz: angAnte }
  const mao = soma(Pu, soma(escala(dirAnte, 0.068), [0, 0, 0.004]))
  el[E.mao] = { c: mao, r: [0.019 - 0.002 * F, 0.056 - 0.005 * F, 0.04 - 0.004 * F], rz: angAnte }
  el[E.polegar] = { c: soma(Pu, soma(escala(dirAnte, 0.035), [-0.008, 0, 0.03])), r: [0.012, 0.03, 0.012], rz: angAnte + 0.3, rx: 0.4 }

  // ---------- Pernas ----------
  const Q: V3 = [0.088 + 0.014 * F + 0.022 * g, 0.89, 0]
  const J: V3 = [0.095 + 0.008 * F + 0.035 * g + 0.006 * m, 0.49, 0.012]
  const T: V3 = [0.1 + 0.025 * g, 0.078, -0.012]
  co[C.coxa] = { a: Q, b: J, r1: 0.082 + 0.024 * m + 0.058 * g + 0.014 * F, r2: 0.05 + 0.008 * m + 0.016 * g + 0.002 * F }
  el[E.quadriceps] = { c: soma(lerp3(Q, J, 0.52), [0.014, 0, 0.03 + 0.008 * m]), r: [0.048 + 0.02 * m + 0.012 * g, 0.16, 0.044 + 0.02 * m + 0.01 * g], rz: anguloZ(Q, J) }
  co[C.canela] = { a: J, b: T, r1: 0.044 + 0.006 * m + 0.014 * g, r2: 0.028 + 0.003 * m + 0.008 * g }
  el[E.panturrilha] = { c: soma(lerp3(J, T, 0.3), [0.003, 0, -0.026]), r: [0.04 + 0.016 * m + 0.018 * g - 0.003 * F, 0.1, 0.042 + 0.016 * m + 0.016 * g - 0.003 * F], rz: anguloZ(J, T) }
  const peC: V3 = [T[0] + 0.006, 0.034, T[2] + 0.052]
  el[E.pe] = { c: peC, r: [0.038 - 0.003 * F, 0.034, 0.112 - 0.008 * F] }

  for (let i = 0; i < N_ELIPSOIDES; i++) el[i] ??= longe

  // ---------- Volumes envolventes ----------
  const grupoCabeca = { a: [0, 1.52, -0.04] as V3, b: [0, 1.7, -0.03] as V3, e: [E.cranio, E.mandibula, E.nariz, E.orelha, E.cabelo], c: [C.rabo1, C.rabo2] }
  const grupoTronco = { a: [0, 0.8, -0.01] as V3, b: [0, 1.46, -0.01] as V3, e: [E.peito, E.abdomen, E.barriga, E.pelve, E.gluteo, E.peitoral, E.dorsal, E.deltoide, E.flanco], c: [C.pescoco, C.trapezio] }
  const grupoBraco = { a: S, b: mao, e: [E.biceps, E.triceps, E.antebraco, E.mao, E.polegar], c: [C.braco, C.antebraco] }
  const grupoPerna = { a: Q, b: [peC[0], 0.03, peC[2]] as V3, e: [E.quadriceps, E.panturrilha, E.pe], c: [C.coxa, C.canela] }
  const grupos = new Float32Array(N_GRUPOS * 8)
  let raioCilindro = 0
  let topo = 0
  ;[grupoCabeca, grupoTronco, grupoBraco, grupoPerna].forEach((gr, i) => {
    let r = 0
    for (const id of gr.e) {
      const e = el[id]
      if (e.c[1] < -5) continue
      const mx = Math.max(...e.r)
      r = Math.max(r, distSegmento(e.c, gr.a, gr.b) + mx)
      raioCilindro = Math.max(raioCilindro, Math.hypot(e.c[0], e.c[2]) + mx)
      topo = Math.max(topo, e.c[1] + mx)
    }
    for (const id of gr.c) {
      const c = co[id]
      if (c.a[1] < -5) continue
      r = Math.max(r, distSegmento(c.a, gr.a, gr.b) + c.r1, distSegmento(c.b, gr.a, gr.b) + c.r2)
      raioCilindro = Math.max(raioCilindro, Math.hypot(c.a[0], c.a[2]) + c.r1, Math.hypot(c.b[0], c.b[2]) + c.r2)
      topo = Math.max(topo, c.a[1] + c.r1, c.b[1] + c.r2)
    }
    grupos.set([gr.a[0], gr.a[1], gr.a[2], r + 0.01, gr.b[0], gr.b[1], gr.b[2], 0], i * 8)
  })

  const elipsoides = new Float32Array(N_ELIPSOIDES * 12)
  el.forEach((e, i) => {
    const rz = e.rz ?? 0
    const rx = e.rx ?? 0
    elipsoides.set([e.c[0], e.c[1], e.c[2], 0, e.r[0], e.r[1], e.r[2], 0, Math.cos(rz), Math.sin(rz), Math.cos(rx), Math.sin(rx)], i * 12)
  })
  const cones = new Float32Array(N_CONES * 8)
  co.forEach((c, i) => cones.set([c.a[0], c.a[1], c.a[2], c.r1, c.b[0], c.b[1], c.b[2], c.r2], i * 8))

  const ampAbs = 0.0055 * clamp01(1 - g * 2.6) * (0.3 + 0.7 * m) * (1 - 0.35 * F)
  return {
    elipsoides,
    cones,
    grupos,
    abdominais: [ampAbs, 0.995, 1.245, 0.072 + 0.008 * m - 0.006 * F],
    roupaTop: [1.165 - 0.012 * g, 1.312 + 0.01 * g, 0.128 + 0.02 * m + 0.03 * g, F],
    roupaShort: [0.985 - 0.012 * F, 0.66 + 0.09 * F, 0.004 * (0.5 + 0.5 * m) * clamp01(1 - g * 1.5), g],
    cabelo,
    olho: [0.031 - 0.002 * F, 1.638 - 0.007 * F, 0.083 - 0.004 * F, 0.0125],
    extra: [1.0 - 0.025 * gb, 0.005 + 0.004 * g, topo + 0.01, raioCilindro + 0.02],
  }
}
