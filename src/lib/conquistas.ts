import { addDays, parseISO, toISO } from './date'
import type { CardioEntry, Meal, Profile, Sexo, WeightEntry, Workout } from './types'

/**
 * Conquistas e os itens que elas dão. Tudo é calculado a partir dos registros (treinos,
 * pesagens, refeições, cardio), então não há o que salvar além do que o usuário já registra.
 *
 * Metas de força para mulheres: cerca de 60–65% das masculinas, a mesma proporção entre
 * os níveis "avançado" das tabelas de padrões de força por sexo (ex.: Strength Level,
 * strengthlevel.com, e ExRx). É uma regra de jogo, não um critério científico.
 */

export type Categoria = 'forca' | 'constancia' | 'corpo' | 'dieta'

export interface Dados {
  profile: Profile
  workouts: Workout[]
  weights: WeightEntry[]
  meals: Meal[]
  cardio: CardioEntry[]
}

export interface Conquista {
  id: string
  nome: string
  descricao: (sexo: Sexo) => string
  categoria: Categoria
  item: string
  unidade: string
  alvo: (d: Dados) => number
  /** Valor atual e a data em que o alvo foi atingido (se foi) */
  medir: (d: Dados, alvo: number) => { atual: number; data?: string }
}

export interface Estado {
  conquista: Conquista
  atual: number
  alvo: number
  progresso: number
  obtida: boolean
  data?: string
}

export const CATEGORIAS: Record<Categoria, string> = {
  forca: 'Força',
  constancia: 'Constância',
  corpo: 'Corpo',
  dieta: 'Dieta',
}

/** Exercícios que valem para cada recorde (só a barra livre, para valer o mesmo para todos) */
export const RECORDES = {
  supino: { nome: 'Supino', ids: ['supino_reto_barra'] },
  agachamento: { nome: 'Agachamento', ids: ['agachamento_livre'] },
  terra: { nome: 'Terra', ids: ['levantamento_terra', 'levantamento_terra_sumo'] },
} as const
export type Recorde = keyof typeof RECORDES

const porData = (ws: Workout[]) => [...ws].sort((a, b) => a.date.localeCompare(b.date))

/** Maior carga levantada (pelo menos 1 repetição) num conjunto de exercícios */
export function maiorCarga(workouts: Workout[], ids: readonly string[]) {
  let max = 0
  for (const w of workouts) for (const e of w.exercises) if (ids.includes(e.exerciseId)) for (const s of e.sets) if (s.reps >= 1 && s.kg > max) max = s.kg
  return max
}

export function recordes(workouts: Workout[]): Record<Recorde, number> {
  return {
    supino: maiorCarga(workouts, RECORDES.supino.ids),
    agachamento: maiorCarga(workouts, RECORDES.agachamento.ids),
    terra: maiorCarga(workouts, RECORDES.terra.ids),
  }
}

/** Primeira data em que a carga chegou ao alvo */
function cargaAte(d: Dados, ids: readonly string[], alvo: number) {
  let max = 0
  let data: string | undefined
  for (const w of porData(d.workouts)) {
    const m = maiorCarga([w], ids)
    if (m > max) max = m
    if (!data && max >= alvo && alvo > 0) data = w.date
  }
  return { atual: max, data }
}

/** n-ésimo registro (por data) */
function contagem<T extends { date: string }>(lista: T[], alvo: number) {
  const s = [...lista].sort((a, b) => a.date.localeCompare(b.date))
  return { atual: s.length, data: s.length >= alvo ? s[alvo - 1].date : undefined }
}

/** Séries de trabalho concluídas (ao menos uma repetição), com data do marco. */
function contarSeries(workouts: Workout[], alvo: number) {
  let total = 0
  let data: string | undefined
  for (const w of porData(workouts)) {
    total += w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.reps >= 1).length, 0)
    if (!data && total >= alvo) data = w.date
  }
  return { atual: total, data }
}

/** Quantos exercícios diferentes têm uma série válida com carga anotada. */
function exerciciosComCarga(workouts: Workout[], alvo: number) {
  const ids = new Set<string>()
  let data: string | undefined
  for (const w of porData(workouts)) {
    for (const e of w.exercises) if (e.sets.some((s) => s.reps >= 1 && s.kg > 0)) ids.add(e.exerciseId)
    if (!data && ids.size >= alvo) data = w.date
  }
  return { atual: ids.size, data }
}

/** Segunda-feira da semana de uma data (YYYY-MM-DD) */
export function inicioSemana(s: string) {
  const d = parseISO(s)
  const dow = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - dow)
  return toISO(d)
}

/** Maior sequência de semanas seguidas com pelo menos `min` treinos */
export function semanasSeguidas(workouts: Workout[], min = 3) {
  const porSemana = new Map<string, number>()
  for (const w of workouts) {
    const k = inicioSemana(w.date)
    porSemana.set(k, (porSemana.get(k) ?? 0) + 1)
  }
  const semanas = [...porSemana.entries()].filter(([, n]) => n >= min).map(([k]) => k).sort()
  let melhor = 0
  let seq = 0
  let ant: string | undefined
  let dataMelhor: string | undefined
  const fins: { seq: number; fim: string }[] = []
  for (const k of semanas) {
    seq = ant && addDays(ant, 7) === k ? seq + 1 : 1
    ant = k
    fins.push({ seq, fim: k })
    if (seq > melhor) { melhor = seq; dataMelhor = k }
  }
  return { melhor, fins, dataMelhor }
}

/** Maior sequência de dias seguidos com pelo menos uma refeição registrada */
function diasComRefeicao(meals: Meal[], alvo: number) {
  const dias = [...new Set(meals.filter((m) => m.items.length > 0).map((m) => m.date))].sort()
  let melhor = 0
  let seq = 0
  let data: string | undefined
  for (let i = 0; i < dias.length; i++) {
    seq = i > 0 && addDays(dias[i - 1], 1) === dias[i] ? seq + 1 : 1
    if (seq > melhor) melhor = seq
    if (!data && seq >= alvo) data = dias[i]
  }
  return { atual: melhor, data }
}

const pesoCorporal = (d: Dados) => {
  const ws = [...d.weights].sort((a, b) => a.date.localeCompare(b.date))
  return Math.round((ws.at(-1)?.kg ?? d.profile.pesoInicial) * 2) / 2
}

const porSexo = (m: number, f: number) => (d: Dados) => (d.profile.sexo === 'F' ? f : m)

export const CONQUISTAS: Conquista[] = [
  {
    id: 'primeiro_treino', nome: 'Primeiro passo', categoria: 'constancia', item: 'regata_basica', unidade: 'treino',
    descricao: () => 'Registre seu primeiro treino.',
    alvo: () => 1, medir: (d, a) => contagem(d.workouts, a),
  },
  {
    id: 'treinos_25', nome: 'Constância', categoria: 'constancia', item: 'regata_constancia', unidade: 'treinos',
    descricao: () => 'Registre 25 treinos.',
    alvo: () => 25, medir: (d, a) => contagem(d.workouts, a),
  },
  {
    id: 'treinos_100', nome: 'Veterano', categoria: 'constancia', item: 'regata_veterano', unidade: 'treinos',
    descricao: () => 'Registre 100 treinos.',
    alvo: () => 100, medir: (d, a) => contagem(d.workouts, a),
  },
  {
    id: 'treinos_10', nome: 'Ritmo criado', categoria: 'constancia', item: 'regata_primeira_dezena', unidade: 'treinos',
    descricao: () => 'Registre 10 treinos.',
    alvo: () => 10, medir: (d, a) => contagem(d.workouts, a),
  },
  {
    id: 'treinos_250', nome: 'Lenda em construção', categoria: 'constancia', item: 'regata_lenda', unidade: 'treinos',
    descricao: () => 'Registre 250 treinos.',
    alvo: () => 250, medir: (d, a) => contagem(d.workouts, a),
  },
  {
    id: 'series_1000', nome: 'Mil séries', categoria: 'constancia', item: 'munhequeiras_mil', unidade: 'séries',
    descricao: () => 'Complete mil séries com ao menos uma repetição registrada.',
    alvo: () => 1000, medir: (d, a) => contarSeries(d.workouts, a),
  },
  {
    id: 'semanas_4', nome: 'Sem falhar', categoria: 'constancia', item: 'faixa_foco', unidade: 'semanas',
    descricao: () => 'Treine 3 vezes ou mais por semana, 4 semanas seguidas.',
    alvo: () => 4,
    medir: (d, a) => {
      const s = semanasSeguidas(d.workouts, 3)
      const fim = s.fins.find((f) => f.seq >= a)?.fim
      return { atual: s.melhor, data: fim ? addDays(fim, 6) : undefined }
    },
  },
  {
    id: 'supino_100', nome: 'Clube dos 100', categoria: 'forca', item: 'regata_centuriao', unidade: 'kg',
    descricao: (s) => (s === 'F' ? 'Supino reto com barra: 60 kg.' : 'Supino reto com barra: 100 kg.'),
    alvo: porSexo(100, 60), medir: (d, a) => cargaAte(d, RECORDES.supino.ids, a),
  },
  {
    id: 'supino_peso', nome: 'O próprio peso', categoria: 'forca', item: 'munhequeiras', unidade: 'kg',
    descricao: (s) => (s === 'F' ? 'Supino reto com barra com 70% do seu peso.' : 'Supino reto com barra com o seu peso corporal.'),
    alvo: (d) => Math.round(pesoCorporal(d) * (d.profile.sexo === 'F' ? 0.7 : 1)), medir: (d, a) => cargaAte(d, RECORDES.supino.ids, a),
  },
  {
    id: 'agachamento_140', nome: 'Pernas de titã', categoria: 'forca', item: 'short_tita', unidade: 'kg',
    descricao: (s) => (s === 'F' ? 'Agachamento livre: 90 kg.' : 'Agachamento livre: 140 kg.'),
    alvo: porSexo(140, 90), medir: (d, a) => cargaAte(d, RECORDES.agachamento.ids, a),
  },
  {
    id: 'terra_180', nome: 'Puxada de ferro', categoria: 'forca', item: 'cinturao_ferro', unidade: 'kg',
    descricao: (s) => (s === 'F' ? 'Levantamento terra: 115 kg.' : 'Levantamento terra: 180 kg.'),
    alvo: porSexo(180, 115), medir: (d, a) => cargaAte(d, RECORDES.terra.ids, a),
  },
  {
    id: 'cargas_10_exercicios', nome: 'Progressão anotada', categoria: 'forca', item: 'faixa_recordes', unidade: 'exercícios',
    descricao: () => 'Registre uma série com carga em dez exercícios diferentes.',
    alvo: () => 10, medir: (d, a) => exerciciosComCarga(d.workouts, a),
  },
  {
    id: 'clube_1000', nome: 'Clube dos 1000 lb', categoria: 'forca', item: 'regata_olimpo', unidade: 'kg',
    descricao: (s) => (s === 'F' ? 'Supino + agachamento + terra somando 295 kg.' : 'Supino + agachamento + terra somando 454 kg (1000 lb).'),
    alvo: porSexo(454, 295),
    medir: (d, a) => {
      const r = { supino: 0, agachamento: 0, terra: 0 }
      let data: string | undefined
      for (const w of porData(d.workouts)) {
        r.supino = Math.max(r.supino, maiorCarga([w], RECORDES.supino.ids))
        r.agachamento = Math.max(r.agachamento, maiorCarga([w], RECORDES.agachamento.ids))
        r.terra = Math.max(r.terra, maiorCarga([w], RECORDES.terra.ids))
        if (!data && r.supino + r.agachamento + r.terra >= a) data = w.date
      }
      return { atual: r.supino + r.agachamento + r.terra, data }
    },
  },
  {
    id: 'meta_peso', nome: 'Meta alcançada', categoria: 'corpo', item: 'short_meta', unidade: 'kg',
    descricao: () => 'Chegue ao peso da sua meta (meio quilo de margem).',
    alvo: (d) => d.profile.meta?.pesoKg ?? 0,
    medir: (d, a) => {
      const ws = [...d.weights].sort((x, y) => x.date.localeCompare(y.date))
      const ini = d.profile.pesoInicial
      const atual = ws.at(-1)?.kg ?? ini
      if (!a) return { atual }
      const desce = a < ini
      const hit = ws.find((w) => (desce ? w.kg <= a + 0.5 : w.kg >= a - 0.5))
      return { atual, data: hit?.date }
    },
  },
  {
    id: 'dieta_14', nome: 'Disciplina', categoria: 'dieta', item: 'regata_disciplina', unidade: 'dias',
    descricao: () => 'Registre refeições 14 dias seguidos.',
    alvo: () => 14, medir: (d, a) => diasComRefeicao(d.meals, a),
  },
  {
    id: 'dieta_30', nome: 'Mês consistente', categoria: 'dieta', item: 'regata_disciplina_30', unidade: 'dias',
    descricao: () => 'Registre refeições por trinta dias seguidos.',
    alvo: () => 30, medir: (d, a) => diasComRefeicao(d.meals, a),
  },
  {
    id: 'cardio_10', nome: 'Fôlego', categoria: 'corpo', item: 'tenis_corrida', unidade: 'sessões',
    descricao: () => 'Registre 10 sessões de cardio.',
    alvo: () => 10, medir: (d, a) => contagem(d.cardio, a),
  },
  {
    id: 'cardio_25', nome: 'Passo firme', categoria: 'corpo', item: 'short_pista', unidade: 'sessões',
    descricao: () => 'Registre 25 sessões de cardio.',
    alvo: () => 25, medir: (d, a) => contagem(d.cardio, a),
  },
  {
    id: 'cardio_50', nome: 'Fôlego de sobra', categoria: 'corpo', item: 'tenis_maratonista', unidade: 'sessões',
    descricao: () => 'Registre 50 sessões de cardio.',
    alvo: () => 50, medir: (d, a) => contagem(d.cardio, a),
  },
]

export function avaliar(d: Dados): Estado[] {
  return CONQUISTAS.map((c) => {
    const alvo = c.alvo(d)
    const { atual, data } = c.medir(d, alvo)
    let progresso: number
    if (c.id === 'meta_peso') {
      const ini = d.profile.pesoInicial
      progresso = !alvo || ini === alvo ? (data ? 1 : 0) : Math.min(1, Math.max(0, (ini - atual) / (ini - alvo)))
    } else progresso = alvo > 0 ? Math.min(1, atual / alvo) : 0
    const obtida = !!data && alvo > 0
    return { conquista: c, atual, alvo, progresso: obtida ? 1 : progresso, obtida, data }
  })
}

/** Ids dos itens já ganhos */
export function itensGanhos(estados: Estado[]) {
  return new Set(estados.filter((e) => e.obtida).map((e) => e.conquista.item))
}
