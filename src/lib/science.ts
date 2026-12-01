// Fórmulas e constantes baseadas no documento "Ciência da hipertrofia, dieta e composição corporal".
import type { CheckIn, Experiencia, MuscleId, Objetivo, Profile, WeightEntry, Workout, Exercise, CardioEntry, Meal } from './types'
import { addDays, daysBetween, today } from './date'

export const FATOR_ATIVIDADE = [1.2, 1.375, 1.55, 1.725, 1.9] as const
export const NIVEL_ATIVIDADE = [
  { n: 1, nome: 'Sedentário', desc: 'Trabalho sentado, menos de 5 mil passos/dia' },
  { n: 2, nome: 'Levemente ativo', desc: 'Treino 1–3×/semana ou 5–7,5 mil passos' },
  { n: 3, nome: 'Moderadamente ativo', desc: 'Treino 3–5×/semana ou 7,5–10 mil passos' },
  { n: 4, nome: 'Muito ativo', desc: 'Treino 6–7×/semana ou mais de 10 mil passos' },
  { n: 5, nome: 'Extremamente ativo', desc: 'Trabalho braçal + treino, ou 2 treinos/dia' },
] as const

export const OBJETIVOS: Record<Objetivo, { nome: string; desc: string }> = {
  cutting: { nome: 'Cutting', desc: 'Perder gordura preservando músculo (−0,5 a −1% do peso/semana)' },
  manutencao: { nome: 'Manutenção', desc: 'Manter o peso e melhorar desempenho' },
  recomp: { nome: 'Recomposição', desc: 'Perder gordura e ganhar músculo devagar, com proteína alta' },
  bulking_limpo: { nome: 'Bulking limpo', desc: 'Superávit pequeno para ganhar músculo com pouca gordura' },
  bulking_sujo: { nome: 'Bulking agressivo', desc: 'Superávit grande, aceita comida "suja". Ganha mais rápido, com mais gordura' },
}

/** Ritmo-alvo de peso, em % do peso corporal por semana */
export function ritmoSemanalPct(obj: Objetivo, exp: Experiencia) {
  switch (obj) {
    case 'cutting': return -0.75
    case 'manutencao': return 0
    case 'recomp': return -0.15
    case 'bulking_limpo': return exp === 'iniciante' ? 0.5 : exp === 'intermediario' ? 0.375 : 0.25
    case 'bulking_sujo': return exp === 'avancado' ? 0.75 : 1.0
  }
}

const KCAL_MIN = { M: 1500, F: 1200 }

export function imc(peso: number, alturaCm: number) {
  const h = alturaCm / 100
  return peso / (h * h)
}

export function massaMagra(peso: number, gorduraPct?: number) {
  return gorduraPct ? peso * (1 - gorduraPct / 100) : undefined
}

export function mifflin(p: Pick<Profile, 'sexo' | 'idade' | 'alturaCm'>, peso: number) {
  return 10 * peso + 6.25 * p.alturaCm - 5 * p.idade + (p.sexo === 'M' ? 5 : -161)
}

export function tmb(p: Profile, peso: number) {
  const mlg = massaMagra(peso, p.gorduraPct)
  if (mlg && imc(peso, p.alturaCm) < 30) return { valor: 500 + 22 * mlg, formula: 'Cunningham' }
  return { valor: mifflin(p, peso), formula: 'Mifflin-St Jeor' }
}

export function getFormula(p: Profile, peso: number) {
  return tmb(p, peso).valor * FATOR_ATIVIDADE[p.nivelAtividade - 1]
}

export interface Metas {
  tmb: number
  formulaTmb: string
  get: number
  getFonte: 'fórmula' | 'adaptativo'
  kcal: number
  proteina: number
  gordura: number
  carbo: number
  fibra: number
  ritmoKgSemana: number
  alertas: string[]
}

export function metas(p: Profile, peso: number, extraCardio = 0): Metas {
  const t = tmb(p, peso)
  const get = p.getAdaptativo ?? t.valor * FATOR_ATIVIDADE[p.nivelAtividade - 1]
  const ritmoKg = (peso * ritmoSemanalPct(p.objetivo, p.experiencia)) / 100
  const kcalPorKg = ritmoKg < 0 ? 7700 : 6500
  let kcal = get + (ritmoKg * kcalPorKg) / 7 + extraCardio
  const alertas: string[] = []
  if (kcal < KCAL_MIN[p.sexo]) {
    kcal = KCAL_MIN[p.sexo]
    alertas.push('Meta ajustada para o mínimo seguro de calorias. Considere acompanhamento profissional.')
  }
  if (kcal < t.valor) alertas.push('A meta ficou abaixo da sua TMB. Déficits assim só com acompanhamento.')
  // Proteína: em obesidade, usa o peso equivalente a IMC 25 para não inflar
  const h = p.alturaCm / 100
  const pesoRef = imc(peso, p.alturaCm) >= 30 ? 25 * h * h : peso
  const gkg = { cutting: 2.2, manutencao: 1.8, recomp: 2.2, bulking_limpo: 1.8, bulking_sujo: 1.6 }[p.objetivo]
  const proteina = pesoRef * gkg
  const pctGord = p.objetivo === 'bulking_sujo' ? 0.3 : 0.25
  let gordura = Math.max(0.6 * peso, (kcal * pctGord) / 9)
  let carbo = (kcal - proteina * 4 - gordura * 9) / 4
  if (carbo < 50) {
    gordura = Math.max(0.5 * peso, gordura + (carbo - 50) * 4 / 9)
    carbo = Math.max(0, (kcal - proteina * 4 - gordura * 9) / 4)
  }
  return {
    tmb: t.valor,
    formulaTmb: t.formula,
    get,
    getFonte: p.getAdaptativo ? 'adaptativo' : 'fórmula',
    kcal,
    proteina,
    gordura,
    carbo,
    fibra: (kcal / 1000) * 14,
    ritmoKgSemana: ritmoKg,
    alertas,
  }
}

export function ffmi(peso: number, alturaCm: number, gorduraPct?: number) {
  const mlg = massaMagra(peso, gorduraPct)
  if (!mlg) return undefined
  const h = alturaCm / 100
  return mlg / (h * h) + 6.1 * (1.8 - h)
}

/** kcal gastas acima do repouso numa atividade com MET conhecido */
export function kcalCardio(met: number, pesoKg: number, minutos: number, liquido = false) {
  return Math.max(0, (liquido ? met - 1 : met) * pesoKg * (minutos / 60))
}

export function epley(kg: number, reps: number) {
  if (reps <= 1) return kg
  return kg * (1 + Math.min(reps, 12) / 30)
}

// ---------- Peso ----------
export function tendencia(weights: WeightEntry[], alfa = 0.15) {
  const sorted = [...weights].sort((a, b) => a.date.localeCompare(b.date))
  let ema: number | undefined
  return sorted.map((w) => {
    ema = ema === undefined ? w.kg : ema + alfa * (w.kg - ema)
    return { date: w.date, kg: w.kg, tendencia: Math.round(ema * 100) / 100 }
  })
}

export function pesoAtual(weights: WeightEntry[], fallback: number) {
  const t = tendencia(weights)
  return t.length ? t[t.length - 1].tendencia : fallback
}

/** Variação da tendência em kg/semana nos últimos `dias` */
export function ritmoReal(weights: WeightEntry[], dias = 14) {
  const t = tendencia(weights)
  if (t.length < 4) return undefined
  const last = t[t.length - 1]
  const inicio = addDays(last.date, -dias)
  const first = t.find((x) => x.date >= inicio) ?? t[0]
  const d = daysBetween(first.date, last.date)
  if (d < 6) return undefined
  return ((last.tendencia - first.tendencia) / d) * 7
}

/** GET observado a partir de ingestão registrada e mudança de peso (≥14 dias) */
export function getObservado(weights: WeightEntry[], kcalPorDia: Map<string, number>) {
  const t = tendencia(weights)
  if (t.length < 6) return undefined
  const last = t[t.length - 1]
  const inicio = addDays(last.date, -21)
  const janela = t.filter((x) => x.date >= inicio)
  const d = daysBetween(janela[0].date, last.date)
  if (d < 14) return undefined
  const dias = [...kcalPorDia.entries()].filter(([date, k]) => date >= janela[0].date && date <= last.date && k > 600)
  if (dias.length < 10) return undefined
  const ingestao = dias.reduce((s, [, k]) => s + k, 0) / dias.length
  const delta = last.tendencia - janela[0].tendencia
  return ingestao - (delta * (delta < 0 ? 7700 : 6500)) / d
}

// ---------- Treino / volume ----------
export const MUSCULOS: { id: MuscleId; nome: string; grande: boolean }[] = [
  { id: 'peito', nome: 'Peito', grande: true },
  { id: 'costas', nome: 'Costas', grande: true },
  { id: 'ombros', nome: 'Ombros', grande: true },
  { id: 'biceps', nome: 'Bíceps', grande: false },
  { id: 'triceps', nome: 'Tríceps', grande: false },
  { id: 'quadriceps', nome: 'Quadríceps', grande: true },
  { id: 'posteriores', nome: 'Posteriores', grande: true },
  { id: 'gluteos', nome: 'Glúteos', grande: true },
  { id: 'panturrilhas', nome: 'Panturrilhas', grande: false },
  { id: 'abdomen', nome: 'Abdômen', grande: false },
  { id: 'trapezio', nome: 'Trapézio', grande: false },
  { id: 'antebraco', nome: 'Antebraço', grande: false },
]
export const nomeMusculo = (id: string) => MUSCULOS.find((m) => m.id === id)?.nome ?? id

export type EstadoFadiga = 'baixa' | 'moderada' | 'alta'
export function analiseFadiga(checkins: CheckIn[]) {
  const ini = addDays(today(), -6)
  const semana = checkins.filter((c) => c.date >= ini)
  const hoje = checkins.find((c) => c.date === today())
  const media = semana.length ? semana.reduce((s, c) => s + c.fadiga, 0) / semana.length : undefined
  const sonoMedio = semana.filter((c) => c.sono).length
    ? semana.reduce((s, c) => s + (c.sono ?? 0), 0) / semana.filter((c) => c.sono).length
    : undefined
  const estado: EstadoFadiga = media === undefined ? 'baixa' : media >= 7 ? 'alta' : media >= 5 ? 'moderada' : 'baixa'
  // Prontidão 0–100: fadiga do dia (peso 60%), dor (20%), sono (20%)
  let prontidao: number | undefined
  if (hoje) {
    const f = (10 - hoje.fadiga) / 9
    const d = hoje.dor ? (5 - hoje.dor) / 4 : 0.7
    const s = hoje.sono ? Math.min(1, Math.max(0, (hoje.sono - 4) / 4)) : 0.7
    prontidao = Math.round((f * 0.6 + d * 0.2 + s * 0.2) * 100)
  }
  const multVolume = estado === 'alta' ? 0.6 : estado === 'moderada' ? 0.85 : 1
  let recomendacaoHoje = 'Faça o check-in de hoje para receber uma recomendação.'
  if (prontidao !== undefined) {
    if (prontidao < 35) recomendacaoHoje = 'Dia de descanso ou cardio leve (caminhada, mobilidade). Recuperar também é treino.'
    else if (prontidao < 55) recomendacaoHoje = 'Treine com 1 série a menos por exercício e pare a 2–3 repetições da falha.'
    else if (prontidao < 75) recomendacaoHoje = 'Treino normal, com séries a 1–2 repetições da falha.'
    else recomendacaoHoje = 'Você está pronto. Busque progressão de carga e leve isoladores até a falha.'
  }
  if (estado === 'alta') recomendacaoHoje += ' Sua fadiga média da semana está alta: considere uma semana de deload (−40 a 60% do volume).'
  return { media, sonoMedio, estado, prontidao, multVolume, recomendacaoHoje, hoje }
}

export function seriesPorMusculo(workouts: Workout[], exMap: Map<string, Exercise>, desde: string, ate = today()) {
  const series = new Map<MuscleId, number>()
  const porDia = new Map<string, Map<MuscleId, number>>()
  for (const w of workouts) {
    if (w.date < desde || w.date > ate) continue
    if (!porDia.has(w.date)) porDia.set(w.date, new Map())
    const dia = porDia.get(w.date)!
    for (const we of w.exercises) {
      const ex = exMap.get(we.exerciseId)
      if (!ex) continue
      const n = we.sets.length
      for (const m of ex.primarios) { series.set(m, (series.get(m) ?? 0) + n); dia.set(m, (dia.get(m) ?? 0) + n) }
      for (const m of ex.secundarios) { series.set(m, (series.get(m) ?? 0) + n * 0.5); dia.set(m, (dia.get(m) ?? 0) + n * 0.5) }
    }
  }
  // Frequência: dias distintos com crédito >= 1 série
  const dias = new Map<MuscleId, number>()
  for (const dia of porDia.values()) for (const [m, v] of dia) if (v >= 1) dias.set(m, (dias.get(m) ?? 0) + 1)
  return { series, dias }
}

export function statusVolume(series: number, faixa: [number, number]) {
  if (series < faixa[0]) return 'abaixo' as const
  if (series > faixa[1]) return 'acima' as const
  return 'ideal' as const
}

export function kcalDoDia(meals: Meal[], foodMap: Map<string, { macros_por_100g: { kcal: number } }>) {
  const m = new Map<string, number>()
  for (const meal of meals) {
    let k = 0
    for (const it of meal.items) k += ((foodMap.get(it.foodId)?.macros_por_100g.kcal ?? 0) * it.grams) / 100
    m.set(meal.date, (m.get(meal.date) ?? 0) + k)
  }
  return m
}

export function cardioExtraDoDia(cardios: CardioEntry[], date: string) {
  return cardios.filter((c) => c.date === date).reduce((s, c) => s + c.kcal, 0)
}
