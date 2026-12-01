/**
 * Personagem 2D em vetor, de frente e de lado. Lógica pura: devolve caminhos SVG.
 *
 * Estilo (adaptado da skill "illustration-flat", MengTo/skills): formas chapadas sem contorno,
 * volume por sombra em meia-lua no lado oposto à luz e linhas finas na cor da sombra da pele
 * para separar músculos. As medidas seguem proporções de corpo adulto (~7,8 cabeças) e mudam
 * de forma contínua com gordura (0–1), músculo (0–1) e sexo.
 *
 * Unidades em centímetros de um corpo de 175 cm. O SVG usa y para baixo com o chão em y = 180;
 * as medidas abaixo são escritas com y para cima (altura a partir do chão) e convertidas em `p()`.
 */
import type { Sexo } from './types'

export type Pt = [number, number] | [number, number, 1]
export interface Linha { d: string; a: number; w?: number }
export interface Desenho {
  /** Tronco, pescoço e pernas num caminho só */
  corpo: string
  /** Braços (por cima do corpo), na ordem de desenho */
  bracos: string[]
  cabeca: string
  /** Sombra do queixo no pescoço */
  sombraQueixo: string
  orelhas: string[]
  cabelo: string
  /** Cabelo atrás do corpo (rabo de cavalo) */
  cabeloAtras?: string
  olhos: { x: number; y: number; r: number }[]
  /** Traços do rosto (sobrancelha, nariz, boca) */
  rosto: Linha[]
  boca?: string
  /** Linhas de músculo e dobras, com opacidade */
  linhas: Linha[]
  /** Linhas de cada braço, na mesma ordem de `bracos` */
  linhasBraco: Linha[][]
  /** Manchas de sombra (embaixo do peitoral, embaixo dos seios) */
  sombras: Linha[]
  umbigo?: { x: number; y: number; rx: number; ry: number }
  roupa: {
    shorts: string
    cos: string
    barra: Linha[]
    top?: string
    alcas?: Linha[]
    /** Dobras do tecido do top (volume dos seios) */
    topLinhas?: Linha[]
    regata: string
    regataBorda: Linha[]
    emblema: { x: number; y: number; s: number }
    faixasLaterais: string
    cinto: string
    fivela: { x: number; y: number; w: number; h: number }
    munhequeiras: string[]
    faixa: string
    tenis: string
    sola: string
  }
  /** Caixa horizontal fixa da vista (mesma escala para todos os corpos) */
  caixa: { x: number; w: number }
}

const Y0 = 180
const p = (x: number, y: number) => `${r(x)} ${r(Y0 - y)}`
const r = (n: number) => Math.round(n * 100) / 100
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/** Catmull-Rom uniforme para curvas de Bézier. Pontos com terceiro valor 1 são cantos. */
export function curva(pts: Pt[], fechada = true): string {
  const n = pts.length
  const P = (i: number) => (fechada ? pts[(i + n) % n] : pts[Math.min(n - 1, Math.max(0, i))])
  let d = `M ${p(pts[0][0], pts[0][1])}`
  const ult = fechada ? n : n - 1
  for (let i = 0; i < ult; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2)
    const k1 = p1[2] ? 0 : 1 / 6
    const k2 = p2[2] ? 0 : 1 / 6
    const c1x = p1[0] + (p2[0] - p0[0]) * k1
    const c1y = p1[1] + (p2[1] - p0[1]) * k1
    const c2x = p2[0] - (p3[0] - p1[0]) * k2
    const c2y = p2[1] - (p3[1] - p1[1]) * k2
    d += ` C ${p(c1x, c1y)} ${p(c2x, c2y)} ${p(p2[0], p2[1])}`
  }
  return fechada ? d + ' Z' : d
}

const espelho = (pts: Pt[]): Pt[] => pts.map((q) => (q[2] ? [-q[0], q[1], 1] : [-q[0], q[1]]))
const linha = (pts: Pt[], a: number, w?: number): Linha => ({ d: curva(pts, false), a, w })
const poligono = (pts: [number, number][]) => 'M ' + pts.map(([x, y]) => p(x, y)).join(' L ') + ' Z'

/** Braço por estações ao longo do eixo ombro, cotovelo, punho e ponta dos dedos */
type Estacao = [t: number, pos: number, neg: number]
interface Eixo { S: [number, number]; E: [number, number]; W: [number, number]; T: [number, number] }
function pontoEixo(e: Eixo, seg: 0 | 1 | 2, t: number, off: number): [number, number] {
  const a = seg === 0 ? e.S : seg === 1 ? e.E : e.W
  const b = seg === 0 ? e.E : seg === 1 ? e.W : e.T
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const L = Math.hypot(dx, dy)
  // Normal para o lado positivo (+x quando o braço aponta para baixo)
  const nx = -dy / L, ny = dx / L
  return [a[0] + dx * t + nx * off, a[1] + dy * t + ny * off]
}
function contornoBraco(e: Eixo, est: Estacao[][], inicio: Pt[], fim: Pt[]): Pt[] {
  const pos: Pt[] = []
  const neg: Pt[] = []
  est.forEach((lista, seg) => {
    for (const [t, a, b] of lista) {
      pos.push(pontoEixo(e, seg as 0 | 1 | 2, t, a))
      neg.push(pontoEixo(e, seg as 0 | 1 | 2, t, -b))
    }
  })
  return [...inicio, ...pos, e.T, ...neg.reverse(), ...fim]
}

/** Medidas que mudam com o corpo */
function medidas(sexo: Sexo, gordura: number, musculo: number) {
  const g = clamp01(gordura)
  const m = clamp01(musculo)
  const f = sexo === 'F' ? 1 : 0
  // Definição: aparece com músculo e some com a gordura; mais suave na mulher
  const def = clamp01((0.2 + 0.8 * m) * (1 - 1.9 * g)) * (f ? 0.55 : 1)
  const dobra = clamp01((g - 0.45) * 2.2)
  return { g, m, f, def, dobra }
}

// ---------------------------------------------------------------------------------------
// Frente
// ---------------------------------------------------------------------------------------
export function frente(sexo: Sexo, gordura: number, musculo: number): Desenho {
  const { g, m, f, def, dobra } = medidas(sexo, gordura, musculo)

  const pescoco = 5.2 + 1.3 * m + 1.6 * g - 1.1 * f
  const ombro = 17.2 + 1.6 * m + 1.5 * g - 2.3 * f
  const axila = 14.8 + 2.3 * m + 3.3 * g - 1.9 * f
  const dorsal = 15.0 + 3.3 * m + 4.4 * g - 2.4 * f
  const costela = 13.8 + 2.0 * m + 6.6 * g - 2.6 * f
  const cintura = 13.0 + 1.0 * m + 10.5 * g - 2.8 * f
  const iliaca = 13.9 + 0.8 * m + 10.0 * g - 0.4 * f
  const quadril = 16.4 + 1.2 * m + 8.0 * g + 2.4 * f
  const coxaTopo = 16.0 + 1.8 * m + 7.5 * g + 2.6 * f
  const coxaMeio = 15.0 + 2.2 * m + 5.6 * g + 1.4 * f
  const joelhoAlto = 12.4 + 1.4 * m + 3.5 * g + 0.5 * f
  const joelho = 11.6 + 0.6 * m + 2.2 * g
  const joelhoBaixo = 11.2 + 0.8 * m + 2.0 * g
  const pantu = 12.4 + 1.6 * m + 2.4 * g - 0.4 * f
  const pantuBaixa = 10.2 + 0.6 * m + 1.4 * g
  const tornozelo = 8.8 + 0.4 * g
  const virilha = 81.5 - 0.6 * f
  const trap = 0.8 * m + 0.3 * g - 0.4 * f

  const lado: Pt[] = [
    [pescoco - 0.4, 156.5],
    [pescoco, 151.5],
    [pescoco + 0.4, 149.2 + trap * 0.5],
    [pescoco + (ombro - pescoco) * 0.5, 147.4 + trap],
    [ombro, 144.8],
    [ombro + 0.4, 139],
    [axila, 131],
    [dorsal, 125],
    [costela, 115],
    [cintura, 105.5 + 1.5 * f],
    [iliaca, 99],
    [quadril, 90.5 - 1.5 * f],
    [coxaTopo, 80],
    [coxaMeio, 66],
    [joelhoAlto, 55],
    [joelho, 49],
    [joelhoBaixo, 44],
    [pantu, 37],
    [pantuBaixa, 24],
    [tornozelo, 9],
    [10.2, 3.6],
    [10.0, 0.4, 1],
    [2.6, 0.4, 1],
    [2.4, 3.2],
    [3.0, 10],
    [2.8, 22],
    [Math.max(0.5, 1.8 - 0.6 * m - 0.6 * g), 33],
    [2.2 - 0.4 * g, 48],
    [Math.max(0.3, 1.6 - 0.6 * m - 0.8 * g), 54],
    [Math.max(0.15, 1.0 - 1.0 * g - 0.4 * m - 0.3 * f), 66],
    [Math.max(0.15, 0.6 - 0.5 * g), 76],
  ]
  const corpo = curva([...lado, [0, virilha], ...espelho(lado).reverse()])

  // Braços
  const ang = ((6 + 6.5 * g + 3 * m - 1 * f) * Math.PI) / 180
  const sx = ombro - 1.6
  const S: [number, number] = [sx, 141.5]
  const dir = (a: number, L: number, o: [number, number]): [number, number] => [o[0] + Math.sin(a) * L, o[1] - Math.cos(a) * L]
  const E = dir(ang, 29.5, S)
  const W = dir(ang * 0.75 + 0.02, 25.5, E)
  const T = dir(ang * 0.6 + 0.02, 18.5, W)
  const eixo: Eixo = { S, E, W, T }
  const delt = 5.0 + 2.6 * m + 1.6 * g - 1.0 * f
  const bra = 4.0 + 2.0 * m + 2.6 * g - 0.8 * f
  const bic = 0.5 + 1.1 * m
  const cot = 3.4 + 0.8 * m + 1.5 * g - 0.4 * f
  const ant = 3.7 + 1.5 * m + 1.3 * g - 0.5 * f
  const pun = 2.6 + 0.4 * m + 0.5 * g - 0.3 * f
  const mao = 2.5 - 0.2 * f
  const est: Estacao[][] = [
    [[0.06, delt, delt * 0.7], [0.32, delt * 0.85, bra], [0.52, bra, bra + bic], [0.8, bra * 0.9, bra * 0.92], [1, cot, cot * 0.92]],
    [[0.2, ant + 0.3, ant * 0.95], [0.45, ant * 0.9, ant * 0.86], [0.82, pun * 1.15, pun * 1.1], [1, pun, pun]],
    [[0.2, mao * 1.05, mao], [0.5, mao * 1.1, mao], [0.82, mao * 0.85, mao * 0.75]],
  ]
  const ini: Pt[] = [[sx - 2.6, 145.6 + trap * 0.6], [sx + delt * 0.55, 145.2 + trap * 0.5]]
  const fimB: Pt[] = [[axila - 0.6, 131.5], [sx - 3.6, 137.5], [sx - 4.2, 143.8]]
  const bracoD = contornoBraco(eixo, est, ini, fimB)
  const bracos = [curva(espelho(bracoD)), curva(bracoD)]
  const arm = (lado: 1 | -1, seg: 0 | 1 | 2, t: number, off: number): [number, number] => {
    const q = pontoEixo(eixo, seg, t, off)
    return [q[0] * lado, q[1]]
  }

  // Cabeça
  const mand = 6.0 - 0.8 * f + 1.4 * g
  const bochecha = 7.3 - 0.3 * f + 1.0 * g
  const cabLado: Pt[] = [
    [4.6, 174.4], [7.0, 170.8], [7.5 + 0.2 * g, 166], [bochecha, 161.5], [mand + 0.3, 157.8],
    [mand - 0.6, 155.2], [3.0 + 0.6 * g - 0.3 * f, 153.0],
  ]
  const queixo = 152.3 - 0.8 * g
  const cabecaPts: Pt[] = [[0, 175.6], ...cabLado, [0, queixo], ...espelho(cabLado).reverse()]
  const cabeca = curva(cabecaPts)
  const sombraQueixo = curva(cabecaPts.map(([x, y]) => [x * 0.96, y - 2.4] as Pt))
  const orelha = (s: number) => curva([[7.0 * s, 163.6], [8.4 * s, 163.2], [8.8 * s, 161.0], [8.2 * s, 158.6], [7.0 * s, 158.8]])
  const cabelo = f
    ? curva([[-7.7, 160.5], [-8.1, 166.8], [-6.7, 172.9], [-2.6, 176.4], [2.6, 176.4], [6.7, 172.9], [8.1, 166.8], [7.7, 160.5], [7.0, 161.6], [6.8, 166.4], [4.6, 169.3], [1.0, 170.2], [-3.6, 169.8], [-6.6, 166.8], [-7.0, 161.6]])
    : curva([[-7.5, 163.2], [-7.8, 167.6], [-6.4, 172.7], [-2.5, 175.9], [2.5, 175.9], [6.4, 172.7], [7.8, 167.6], [7.5, 163.2], [6.9, 163.6], [6.6, 168.0], [4.2, 170.0], [0.5, 170.5], [-3.8, 170.2], [-6.6, 168.2], [-6.9, 163.6]])
  const cabeloAtras = f ? curva([[3.2, 158], [6.6, 154.5], [8.0, 149.0], [6.8, 144.8], [5.8, 148.6], [4.6, 153.4]]) : undefined

  const rosto: Linha[] = [
    linha([[-4.3, 164.4 + 0.3 * f], [-2.9, 164.9 + 0.3 * f], [-1.6, 164.3]], 0.8, f ? 0.4 : 0.6),
    linha([[1.6, 164.3], [2.9, 164.9 + 0.3 * f], [4.3, 164.4 + 0.3 * f]], 0.8, f ? 0.4 : 0.6),
    linha([[0.7, 161.0], [1.1, 158.6], [0.2, 157.9]], 0.45, 0.4),
  ]
  const boca = f
    ? curva([[-1.8, 155.9], [0, 156.5], [1.8, 155.9], [0, 155.0]])
    : undefined
  if (!f) rosto.push(linha([[-1.7, 155.95], [0, 155.6], [1.7, 155.95]], 0.7, 0.45))

  // Músculos e dobras
  const L: Linha[] = []
  const LB: Record<number, Linha[]> = { 1: [], [-1]: [] }
  const sombras: Linha[] = []
  const ambos = (pts: Pt[], a: number, w?: number) => {
    if (a <= 0.01) return
    L.push(linha(pts, a, w), linha(espelho(pts), a, w))
  }
  ambos([[1.8, 146.2], [7, 145.6], [ombro - 4.2, 146.4]], 0.32 * (1 - g))
  if (!f) {
    // Peitoral: meia-lua de sombra embaixo
    const yP = 121.5 - 0.6 * m - 1.6 * g
    const pec = (s: number) => curva([
      [0.6 * s, 125.2], [5 * s, yP + 0.2], [9.5 * s, yP + 1.2], [axila * s - 1.2 * s, 128.5],
      [axila * s - 2.6 * s, 128.6], [9 * s, yP + 2.6], [5 * s, yP + 1.8], [0.6 * s, 126.4],
    ])
    const ap = 0.18 + 0.45 * def + 0.3 * dobra
    sombras.push({ d: pec(1), a: ap }, { d: pec(-1), a: ap })
    L.push(linha([[0, 139], [0, 126.5]], 0.35 * def * m))
    // Abdômen
    L.push(linha([[0, 118.5], [0, 101]], 0.55 * def))
    for (const [y, w] of [[113.8, 4.2], [108.8, 4.5], [104.2, 4.7]] as const) {
      L.push(linha([[-w, y - 0.3], [-w / 2, y + 0.25], [0, y], [w / 2, y + 0.25], [w, y - 0.3]], 0.5 * def))
    }
    ambos([[6.0, 119.5], [6.7, 109], [4.8, 98]], 0.45 * def)
    ambos([[costela - 1.6, 124], [costela - 0.4, 122.6]], 0.45 * def * m, 0.5)
    ambos([[costela - 1.4, 120.8], [costela - 0.2, 119.4]], 0.45 * def * m, 0.5)
  } else {
    L.push(linha([[0, 116], [0, 106]], 0.3 * def))
    ambos([[5.2, 114], [5.6, 107]], 0.25 * def)
  }
  // "V" do abdômen
  ambos([[iliaca - 2.6, 101.5], [8.4, 92.5], [3.4, 85.5]], 0.12 + 0.5 * def)
  // Braços: borda do deltoide, bíceps, antebraço
  for (const s of [1, -1] as const) {
    LB[s].push(linha([arm(s, 0, 0.38, delt * 0.8), arm(s, 0, 0.26, 0), arm(s, 0, 0.16, -delt * 0.5)], 0.12 + 0.45 * def))
    LB[s].push(linha([arm(s, 0, 0.45, bra * 0.45), arm(s, 0, 0.88, bra * 0.4)], 0.42 * def))
    LB[s].push(linha([arm(s, 1, 0.06, -cot * 0.5), arm(s, 1, 0.02, 0), arm(s, 1, 0.06, cot * 0.4)], 0.22))
    LB[s].push(linha([arm(s, 1, 0.1, 0.2), arm(s, 1, 0.55, ant * 0.55)], 0.35 * def))
    LB[s].push(linha([arm(s, 2, 0.25, -mao * 0.2), arm(s, 2, 0.55, -mao * 0.55)], 0.4, 0.4))
  }
  // Pernas
  ambos([[4.6, 62], [3.2, 55], [5.6, 51.5]], 0.12 + 0.45 * def)
  ambos([[coxaTopo - 3.2, 75], [coxaMeio - 3.6, 63], [joelhoAlto - 3.0, 54]], 0.4 * def)
  ambos([[coxaTopo - 2.4, 82], [9, 70], [5.0, 60]], 0.3 * def)
  ambos([[5.2, 51.6], [7.2, 53.0], [9.2, 51.6]], 0.2 + 0.25 * def)
  ambos([[5.8, 46.4], [7.3, 45.6], [8.8, 46.4]], 0.18 + 0.12 * def)
  ambos([[4.6, 43], [3.6, 35], [5.2, 28]], 0.35 * def)
  ambos([[8.4, 44], [8.8, 30], [7.4, 14]], 0.22 * def)
  ambos([[3.4, 10.6], [3.9, 9.4], [3.4, 8.2]], 0.3, 0.4)
  for (const x of [3.6, 5.2, 6.8, 8.4]) ambos([[x, 0.6], [x + 0.1, 1.8]], 0.35, 0.35)
  // Dobras de gordura
  if (dobra > 0) {
    L.push(linha([[-cintura + 1, 93 - 2 * g], [0, 89.5 - 3 * dobra], [cintura - 1, 93 - 2 * g]], 0.45 * dobra, 0.7))
    ambos([[cintura - 0.4, 103], [cintura - 2.6, 101.6]], 0.4 * dobra)
    L.push(linha([[-3.2, 151.2], [0, 150.2 - g], [3.2, 151.2]], 0.35 * dobra))
  }
  // Seios (por baixo do top)
  if (f) {
    const ys = 120.6 - 1.4 * g
    const rs = 5.2 + 2.6 * g
    ambos([[1.2, ys + 2.6], [3.2, ys], [5.6, ys - 0.6], [5.6 + rs * 0.6, ys + 0.6], [5.6 + rs * 0.95, ys + 3.4]], 0.5, 0.55)
    L.push(linha([[0, 127.2], [0, 124.0]], 0.35, 0.45))
  }

  // Roupas (recortadas pelo corpo no componente)
  const cos = f ? 97.6 : 99.8
  const bOut = f ? 76.5 : 69.5
  const bIn = f ? 78 : 71.5
  const shorts = poligono([[-40, cos], [40, cos], [40, bOut], [coxaMeio * 0.5, (bOut + bIn) / 2], [0, bIn], [-coxaMeio * 0.5, (bOut + bIn) / 2], [-40, bOut]])
  const cosFaixa = poligono([[-40, cos], [40, cos], [40, cos - 2.2], [-40, cos - 2.2]])
  const barra = [linha([[-30, bOut + 0.4], [-coxaMeio * 0.5, (bOut + bIn) / 2 + 0.4], [0, bIn + 0.4]], 1, 0.7), linha([[30, bOut + 0.4], [coxaMeio * 0.5, (bOut + bIn) / 2 + 0.4], [0, bIn + 0.4]], 1, 0.7)]
  const top = f ? curva([[-30, 116.2, 1], [30, 116.2, 1], [30, 131.5, 1], [axila - 0.6, 132.2], [8.2, 134.4], [4.6, 131.8], [0, 128.8], [-4.6, 131.8], [-8.2, 134.4], [-(axila - 0.6), 132.2], [-30, 131.5, 1]]) : undefined
  const alcas = f ? [linha([[-8.0, 133.6], [-7.6, 141], [-7.0, 148]], 1, 2.0), linha([[8.0, 133.6], [7.6, 141], [7.0, 148]], 1, 2.0)] : undefined
  const ysT = 120.6 - 1.4 * g
  const rsT = 5.2 + 2.6 * g
  const topLinhas = f ? [
    linha([[1.0, ysT + 3.2], [3.2, ysT + 0.6], [5.6, ysT], [5.6 + rsT * 0.6, ysT + 1.0], [5.6 + rsT * 0.95, ysT + 3.8]], 0.9, 0.7),
    linha([[-1.0, ysT + 3.2], [-3.2, ysT + 0.6], [-5.6, ysT], [-5.6 - rsT * 0.6, ysT + 1.0], [-5.6 - rsT * 0.95, ysT + 3.8]], 0.9, 0.7),
    linha([[0, 128.2], [0, ysT + 3.6]], 0.6, 0.5),
  ] : undefined
  const decote = f ? 137.2 : 139.2
  const regataPts: Pt[] = [
    [-40, 95.5, 1], [40, 95.5, 1], [40, 120, 1], [axila + 0.4, 121.5], [axila - 1.2, 128], [ombro - 4.6, 140.5], [pescoco + 3.6, 148.6, 1],
    [pescoco + 0.9, 148.6, 1], [3.6, 144], [0, decote], [-3.6, 144], [-(pescoco + 0.9), 148.6, 1], [-(pescoco + 3.6), 148.6, 1], [-(ombro - 4.6), 140.5],
    [-(axila - 1.2), 128], [-(axila + 0.4), 121.5], [-40, 120, 1],
  ]
  const regata = curva(regataPts)
  const regataBorda = [
    linha([[-(pescoco + 0.9), 148.4], [-3.6, 143.8], [0, decote - 0.2], [3.6, 143.8], [pescoco + 0.9, 148.4]], 1, 0.8),
    linha([[pescoco + 3.6, 148.4], [ombro - 4.6, 140.3], [axila - 1.2, 127.8], [axila + 0.4, 121.3]], 1, 0.8),
    linha([[-(pescoco + 3.6), 148.4], [-(ombro - 4.6), 140.3], [-(axila - 1.2), 127.8], [-(axila + 0.4), 121.3]], 1, 0.8),
    linha([[-40, 95.9], [40, 95.9]], 1, 0.8),
  ]
  const faixasLaterais = poligono([[cintura - 2.2, 95.5], [40, 95.5], [40, 125], [axila - 1.6, 124]]) + ' ' + poligono([[-(cintura - 2.2), 95.5], [-40, 95.5], [-40, 125], [-(axila - 1.6), 124]])
  const cinto = poligono([[-40, 102.4], [40, 102.4], [40, 96.2], [-40, 96.2]])
  const munhequeiras = [-1, 1].map((s) => {
    const a = arm(s as 1 | -1, 1, 0.74, pun * 1.6), b = arm(s as 1 | -1, 1, 0.74, -pun * 1.6)
    const c = arm(s as 1 | -1, 1, 0.94, -pun * 1.6), d = arm(s as 1 | -1, 1, 0.94, pun * 1.6)
    return poligono([a, b, c, d])
  })
  const faixa = poligono([[-12, 171.2], [12, 171.2], [12, 168.6], [-12, 168.6]])
  const pe: Pt[] = [[1.8, 0, 1], [11.2, 0, 1], [11.4, 4.6], [10.0, 7.6], [8.6, 9.8], [2.4, 9.8], [1.8, 5.2]]
  const tenis = curva(pe) + ' ' + curva(espelho(pe))
  const sola = poligono([[-12, 1.4], [12, 1.4], [12, -1], [-12, -1]])

  return {
    corpo, bracos, cabeca, sombraQueixo, orelhas: [orelha(1), orelha(-1)], cabelo, cabeloAtras,
    olhos: [{ x: -2.85, y: Y0 - 162.3, r: 0.62 }, { x: 2.85, y: Y0 - 162.3, r: 0.62 }],
    rosto, boca, linhas: L, linhasBraco: [LB[-1], LB[1]], sombras,
    umbigo: { x: 0, y: Y0 - 104.6, rx: 0.55 + 0.3 * g, ry: 0.8 + 0.5 * g },
    roupa: {
      shorts, cos: cosFaixa, barra, top, alcas, topLinhas, regata, regataBorda, emblema: { x: 0, y: Y0 - 130, s: 2.4 },
      faixasLaterais, cinto, fivela: { x: 0, y: Y0 - 99.3, w: 5.2, h: 4.2 }, munhequeiras, faixa, tenis, sola,
    },
    caixa: { x: -36, w: 72 },
  }
}

// ---------------------------------------------------------------------------------------
// Lado (virado para a direita)
// ---------------------------------------------------------------------------------------
export function lado(sexo: Sexo, gordura: number, musculo: number): Desenho {
  const { g, m, f, def, dobra } = medidas(sexo, gordura, musculo)
  const bs = 1.6 + 3.6 * g // volume do seio

  const peito: Pt[] = f
    ? [[8.6, 140.5], [10.4 + 1.2 * g, 134], [12.4 + bs, 127.5], [11.6 + bs * 0.75, 122.4], [9.6 + 3.2 * g, 120.2]]
    : [[8.4 + 1.2 * m + 1.4 * g, 141], [10.8 + 2.6 * m + 2.8 * g, 131.5], [10.6 + 2.3 * m + 3.0 * g, 126.2], [9.8 + 0.6 * m + 4.0 * g, 121.8]]
  const frenteP: Pt[] = [
    [4.0 + 0.6 * g, 156.2],
    [5.0 + 0.8 * g, 151.0],
    [4.9 + 0.6 * g, 148.5],
    [5.6 + 0.5 * g, 146],
    ...peito,
    [9.6 + 0.4 * m + 5.6 * g - 0.4 * f, 117],
    [9.5 + 0.3 * m + 9.2 * g - 0.6 * f, 110.5],
    [9.4 + 0.2 * m + 14.0 * g - 0.8 * f, 102],
    [8.8 + 12.0 * g - 0.6 * f, 94],
    [7.6 + 5.0 * g, 86.5],
    [7.6 + 1.0 * m + 4.2 * g + 0.2 * f, 81],
    [8.3 + 1.8 * m + 4.6 * g + 0.6 * f, 74],
    [8.5 + 2.2 * m + 4.0 * g + 0.5 * f, 64],
    [7.1 + 1.0 * m + 2.0 * g, 54],
    [6.9 + 0.4 * g, 49.5],
    [5.7 + 0.3 * g, 45],
    [5.7 + 0.6 * m + 0.6 * g, 38],
    [4.7 + 0.3 * g, 20],
    [4.1, 9.5],
    [7.6, 5.4],
    [15.4, 2.7],
    [18.0, 1.1],
    [17.4, 0, 1],
    [-4.0, 0, 1],
    [-5.4, 2.9],
    [-3.6, 10],
    [-4.6 - 0.8 * g, 20],
    [-7.4 - 2.0 * m - 1.8 * g, 35],
    [-6.6 - 1.4 * m - 1.6 * g, 42],
    [-5.8 - 0.6 * g, 49],
    [-7.0 - 1.0 * m - 2.0 * g - 0.4 * f, 56],
    [-8.4 - 1.6 * m - 2.8 * g - 1.0 * f, 66],
    [-10.0 - 1.4 * m - 3.8 * g - 2.0 * f, 77],
    [-12.6 - 2.4 * m - 4.2 * g - 3.6 * f, 86.5],
    [-11.0 - 1.4 * m - 3.4 * g - 2.0 * f, 95.5],
    [-8.4 - 0.4 * m - 3.4 * g - 0.6 * f, 104],
    [-9.2 - 1.0 * m - 3.2 * g + 0.2 * f, 113],
    [-11.0 - 1.8 * m - 2.6 * g + 0.8 * f, 126],
    [-10.4 - 1.6 * m - 1.8 * g + 0.8 * f, 136],
    [-8.2 - 1.6 * m - 1.2 * g + 0.6 * f, 143],
    [-5.8 - 0.6 * m - 0.8 * g + 0.4 * f, 148],
    [-5.4 - 0.4 * g + 0.3 * f, 152.5],
    [-4.8, 156.5],
  ]
  const corpo = curva(frenteP)

  // Braço (lado de perto)
  const S: [number, number] = [-1.2 - 0.3 * m, 140.5]
  const E: [number, number] = [-2.6 - 0.6 * g, 111.5]
  const W: [number, number] = [0.2 + 0.4 * g, 86]
  const T: [number, number] = [2.2 + 0.4 * g, 67.5]
  const eixo: Eixo = { S, E, W, T }
  const dF = 6.0 + 2.6 * m + 1.6 * g - 1.0 * f
  const dB = 6.4 + 2.6 * m + 1.6 * g - 1.0 * f
  const bic = 4.4 + 2.4 * m + 2.4 * g - 0.7 * f
  const tri = 4.8 + 2.6 * m + 2.6 * g - 0.7 * f
  const cot = 3.6 + 0.8 * m + 1.4 * g - 0.4 * f
  const antF = 4.2 + 1.6 * m + 1.2 * g - 0.5 * f
  const antB = 3.8 + 1.2 * m + 1.2 * g - 0.5 * f
  const pun = 2.9 + 0.3 * m + 0.4 * g - 0.3 * f
  const mao = 4.1 - 0.3 * f
  const est: Estacao[][] = [
    [[0.05, dF, dB], [0.3, dF * 0.8, dB * 0.85], [0.5, bic, tri], [0.75, bic * 0.88, tri * 0.95], [1, cot, cot]],
    [[0.2, antF, antB], [0.45, antF * 0.88, antB * 0.86], [0.85, pun * 1.1, pun * 1.1], [1, pun, pun]],
    [[0.2, mao * 0.95, mao * 0.9], [0.5, mao, mao * 0.95], [0.8, mao * 0.82, mao * 0.8]],
  ]
  const topo: Pt = [S[0] - 0.4, S[1] + 6.2 + 0.6 * m]
  const braco = contornoBraco(eixo, est, [topo, [S[0] + dF * 0.78, S[1] + 4.2]], [[S[0] - dB * 0.82, S[1] + 3.8]])
  const arm = (seg: 0 | 1 | 2, t: number, off: number) => pontoEixo(eixo, seg, t, off)

  // Cabeça
  const cabecaPts: Pt[] = [
    [0.6, 175.7], [5.6, 174.0], [8.6, 170.0], [9.4, 166.0], [9.7, 163.6], [9.2, 162.6], [10.0, 161.0],
    [11.9 - 0.3 * f, 158.6], [11.2, 157.9], [10.2, 157.7], [10.6 - 0.1 * f, 156.8], [10.1, 156.0], [10.4, 155.3],
    [9.5, 154.4], [9.9 + 0.2 * g - 0.3 * f, 153.2], [9.0, 152.0 - 0.6 * g], [6.0 + 0.5 * g, 151.4 - 1.2 * g],
    [3.0, 152.6], [-1.0, 154.0], [-5.6, 154.6], [-8.4, 158.4], [-9.6, 163.5], [-8.8, 169.5], [-5.4, 174.2],
  ]
  const cabeca = curva(cabecaPts)
  const sombraQueixo = curva([[9.0, 152.2], [6.0, 151.6 - 1.2 * g], [3.0, 152.8], [1.0, 150.0], [4.4, 148.6], [7.6, 149.8]])
  const orelhas = [curva([[-0.2, 163.8], [-1.6, 164.2], [-2.8, 162.6], [-2.8, 159.6], [-1.8, 157.6], [-0.4, 158.0], [0.2, 160.6]])]
  const cabelo = f
    ? curva([[-9.9, 160.5], [-9.7, 168.5], [-6.2, 174.9], [0.4, 176.6], [6.0, 175.0], [8.9, 171.4], [8.4, 169.6], [5.2, 169.6], [2.4, 167.4], [1.4, 163.0], [0.6, 163.4], [0.2, 165.2], [-2.6, 165.4], [-3.8, 162.0], [-6.0, 157.5], [-8.4, 157.0]])
    : curva([[-9.9, 162.0], [-9.4, 168.5], [-6.0, 174.6], [0.4, 176.2], [5.8, 174.6], [8.6, 171.0], [8.2, 169.6], [5.0, 169.4], [2.6, 167.0], [1.6, 162.2], [0.6, 162.6], [0.4, 164.6], [-2.4, 164.8], [-3.6, 162.0], [-5.8, 157.2], [-8.2, 156.8], [-9.6, 159.5]])
  const cabeloAtras = f ? curva([[-8.6, 168.4], [-12.4, 165.0], [-13.6, 158.0], [-12.8, 150.0], [-11.0, 144.8], [-10.4, 149.6], [-10.6, 157.0], [-9.2, 163.0]]) : undefined

  const rosto: Linha[] = [
    linha([[6.2, 164.2], [7.8, 164.7 + 0.3 * f], [9.1, 164.4]], 0.8, f ? 0.4 : 0.6),
    linha([[10.6, 158.6], [10.0, 158.2], [10.2, 157.8]], 0.5, 0.4),
    linha([[-2.2, 162.4], [-1.4, 161.4], [-1.8, 159.8]], 0.4, 0.4),
    linha([[0.8, 157.0], [4.0, 153.8], [7.6, 152.6]], 0.18, 0.5),
  ]
  const boca = f ? curva([[8.6, 156.1], [10.4, 156.9], [10.6, 155.3]]) : undefined
  if (!f) rosto.push(linha([[8.6, 156.05], [10.0, 156.05]], 0.7, 0.45))

  const L: Linha[] = []
  const LB: Linha[] = []
  const sombras: Linha[] = []
  // Tronco
  if (!f) {
    const y = 125.4 - 1.4 * g
    const xp = peito[2][0]
    L.push(linha([[xp - 0.2, y + 1.0], [xp - 2.4, y - 0.4], [xp - 5.4, y - 0.2], [1.6, y + 2.6]], 0.2 + 0.45 * def + 0.3 * dobra, 0.75))
    L.push(linha([[7.0, 117], [7.6, 110], [6.6, 101]], 0.3 * def))
  } else {
    L.push(linha([[peito[3][0] - 0.3, 122.8], [peito[3][0] - 2.6, 121.0], [6.0, 120.6]], 0.35, 0.6))
  }
  L.push(linha([[4.6, 112], [3.6, 102], [6.2, 92], [7.4, 86]], 0.12 + 0.4 * def))
  L.push(linha([[-6.6, 124], [-4.2, 118], [-0.6, 115]], 0.4 * def * (1 - f * 0.5)))
  L.push(linha([[-7.4, 98], [-6.4, 92], [-8.2, 84]], 0.2 + 0.3 * def))
  L.push(linha([[-10.4 - 2 * m - 3.4 * g - 1.6 * f, 77.6], [-6.4, 78.6], [-3.0, 80.2]], 0.3 + 0.2 * def))
  // Pernas
  L.push(linha([[-1.8, 86], [-0.8, 70], [0.0, 56]], 0.35 * def))
  L.push(linha([[6.6, 78], [3.6, 66], [3.2, 56]], 0.3 * def))
  L.push(linha([[5.0, 53], [6.4, 52.4], [6.8, 48.6], [5.4, 46.8]], 0.25 + 0.15 * def))
  L.push(linha([[-4.6, 46], [-3.6, 36], [-2.8, 22]], 0.4 * def))
  L.push(linha([[3.2, 44], [3.8, 30], [3.0, 14]], 0.2 * def))
  L.push(linha([[0.6, 10.2], [1.2, 9.0], [0.6, 7.8]], 0.3, 0.4))
  // Braço
  LB.push(linha([arm(0, 0.36, dF * 0.85), arm(0, 0.27, 0), arm(0, 0.36, -dB * 0.85)], 0.12 + 0.45 * def))
  LB.push(linha([arm(0, 0.42, 0.2), arm(0, 0.86, -0.4)], 0.4 * def))
  LB.push(linha([arm(1, 0.08, 0), arm(1, 0.6, -0.6)], 0.3 * def))
  LB.push(linha([arm(2, 0.15, mao * 0.6), arm(2, 0.45, mao * 0.9)], 0.4, 0.4))
  for (const k of [0.62, 0.7, 0.78]) LB.push(linha([arm(2, k, -mao * 0.1), arm(2, k + 0.12, mao * 0.25)], 0.3, 0.35))
  if (dobra > 0) {
    L.push(linha([[9.6 + 11 * g, 92.4], [6.0, 89.6], [2.6, 88.8]], 0.45 * dobra, 0.7))
    L.push(linha([[-6.6 - 2 * g, 106], [-4.0, 103.4]], 0.35 * dobra))
  }

  // Roupas
  const cosF = f ? 97 : 99.2
  const cosB = cosF + 2.4
  const bF = f ? 76.5 : 69.5
  const bB = f ? 78.5 : 71.5
  const shorts = poligono([[-40, cosB], [40, cosF - (cosB - cosF) * 0.6], [40, bF - 1], [-40, bB + 1]])
  const cosFaixa = poligono([[-40, cosB], [40, cosF - 1.4], [40, cosF - 3.6], [-40, cosB - 2.2]])
  const barra = [linha([[-30, bB + 0.4 + 0.6], [30, bF + 0.4 - 0.6]], 1, 0.7)]
  const top = f ? curva([[-40, 118.0, 1], [40, 115.6, 1], [40, 129, 1], [11.2 + bs, 130.0], [8.8, 135.6], [6.0, 139.6], [-2.4, 140.2], [-8.6, 136.4], [-40, 134, 1]]) : undefined
  const alcas = f ? [linha([[-7.6, 135.6], [-5.8, 143.0], [-3.2, 148.6]], 1, 2.0)] : undefined
  const decote = f ? 137.6 : 139.6
  const regata = curva([[-40, 97.5, 1], [40, 95.0, 1], [40, 120, 1], [9.8, 136], [5.6, decote], [3.4, 145.6], [1.0, 148.6, 1], [-2.4, 148.6, 1], [-4.2, 147.4], [-8.8, 141.4], [-40, 141, 1]])
  const regataBorda = [
    linha([[1.0, 148.4], [3.4, 145.4], [5.6, decote - 0.2], [9.8, 135.8], [30, 119]], 1, 0.8),
    linha([[-2.4, 148.4], [-4.2, 147.2], [-8.8, 141.2], [-30, 140.8]], 1, 0.8),
    linha([[-40, 97.9], [40, 95.4]], 1, 0.8),
  ]
  const faixasLaterais = poligono([[-2.6, 96.5], [2.6, 96.0], [3.2, 122], [-3.2, 124]])
  const cinto = poligono([[-40, cosB + 3.0], [40, cosF + 1.4], [40, cosF - 4.4], [-40, cosB - 2.6]])
  const munhequeiras = [poligono([arm(1, 0.74, pun * 1.7), arm(1, 0.74, -pun * 1.7), arm(1, 0.94, -pun * 1.7), arm(1, 0.94, pun * 1.7)])]
  const faixa = poligono([[-12, 171.6], [12, 170.4], [12, 167.8], [-12, 169.0]])
  const tenis = curva([[-5.8, 0, 1], [18.8, 0, 1], [19.0, 2.4], [15.8, 4.2], [9.2, 7.4], [5.0, 10.6], [-1.6, 10.8], [-5.0, 8.8], [-6.0, 4.4]])
  const sola = poligono([[-8, 1.4], [21, 1.4], [21, -1], [-8, -1]])

  return {
    corpo, bracos: [curva(braco)], cabeca, sombraQueixo, orelhas, cabelo, cabeloAtras,
    olhos: [{ x: 7.55, y: Y0 - 162.3, r: 0.6 }],
    rosto, boca, linhas: L, linhasBraco: [LB], sombras,
    roupa: {
      shorts, cos: cosFaixa, barra, top, alcas, regata, regataBorda, emblema: { x: 9.6, y: Y0 - 130, s: 1.6 },
      faixasLaterais, cinto, fivela: { x: 8.4 + 0.15 * m + 13.4 * g - 0.75 * f, y: Y0 - (cosF + 0.6), w: 1.6, h: 4.2 },
      munhequeiras, faixa, tenis, sola,
    },
    caixa: { x: -22, w: 50 },
  }
}
