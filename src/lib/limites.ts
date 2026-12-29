import { EX_MAP } from './data'

// Limites dos campos numéricos. Fontes e motivos em docs/03-ciencia-e-formulas.md ("Limites dos campos").
// Os limites da nuvem (supabase/migrations) são mais largos, então tudo que passa aqui também passa lá.

export interface Limite { min: number; max: number; un?: string; casas?: number }

export const LIMITES = {
  /** Mifflin-St Jeor foi validada em adultos; de 14 a 17 anos o app avisa e evita metas agressivas */
  idade: { min: 14, max: 100, un: 'anos' },
  alturaCm: { min: 120, max: 230, un: 'cm' },
  pesoKg: { min: 30, max: 300, un: 'kg', casas: 1 },
  /** Gordura essencial ~3% (H) e ~12% (M), ACE; acima de 60% as estimativas perdem sentido */
  gorduraPct: { min: 3, max: 60, un: '%', casas: 1 },
  cintura: { min: 40, max: 200, un: 'cm' },
  pescoco: { min: 20, max: 70, un: 'cm' },
  quadril: { min: 50, max: 200, un: 'cm' },
  /** R$ por mês. Abaixo disso nenhuma combinação fecha as metas; o gerador mostra o mais barato possível */
  orcamentoMensal: { min: 150, max: 20000, un: 'R$' },
  /** Por alimento, em gramas */
  porcaoG: { min: 1, max: 2000, un: 'g' },
  /** Por alimento, em unidades (ovos, fatias, colheres) */
  porcaoUn: { min: 0.5, max: 30 },
  cardioMin: { min: 5, max: 600, un: 'min' },
  sonoH: { min: 0, max: 16, un: 'h', casas: 1 },
  cargaKg: { min: 0, max: 1500, un: 'kg', casas: 1 },
  reps: { min: 0, max: 100 },
} satisfies Record<string, Limite>

/**
 * Teto amplo anti-abuso por exercício para registros e ranking. Não representa recorde mundial:
 * é uma barreira de plausibilidade que aceita cargas avançadas e variações de equipamento.
 */
export function cargaMaximaExercicio(exercicioId: string) {
  const ex = EX_MAP.get(exercicioId)
  if (!ex) return 600
  const inferior = ex.primarios.some((m) => ['quadriceps', 'posteriores', 'gluteos', 'panturrilhas'].includes(m))
  if (ex.equipamento === 'peso_corporal') return 350
  if (ex.equipamento === 'halteres') return 200
  if (ex.equipamento === 'kettlebell') return 250
  if (ex.equipamento === 'cabo') return ex.tipo === 'isolado' ? 250 : 350
  if (ex.equipamento === 'maquina') {
    if (ex.id.startsWith('leg_press_')) return 1500
    return inferior ? 750 : 500
  }
  if (ex.equipamento === 'barra' || ex.equipamento === 'smith') return ex.tipo === 'isolado' ? 300 : inferior ? 750 : 450
  return 600
}

/** IMC aceito para o peso-meta: 18,5 é o limite de baixo peso da OMS; acima de 35 deixa de ser meta de físico */
export const IMC_META = { min: 18.5, max: 35 }

export function dentro(v: number | undefined, l: Limite): v is number {
  return v !== undefined && Number.isFinite(v) && v >= l.min && v <= l.max
}

export function limitar(v: number, l: Limite) {
  if (!Number.isFinite(v)) return l.min
  return Math.min(l.max, Math.max(l.min, v))
}

const num = (n: number, casas = 0) => n.toLocaleString('pt-BR', { maximumFractionDigits: casas })

/** Texto do tipo "Entre 14 e 100 anos." */
export function textoFaixa(l: Limite) {
  if (l.un === 'R$') return `Entre R$ ${num(l.min)} e R$ ${num(l.max)}.`
  return `Entre ${num(l.min, l.casas)} e ${num(l.max, l.casas)}${l.un ? ` ${l.un}` : ''}.`
}

/** Mensagem de erro quando o valor está fora da faixa; vazio ou zero conta como não preenchido */
export function erroFaixa(v: number | undefined, l: Limite, obrigatorio = true) {
  if (v === undefined || !Number.isFinite(v) || v === 0) return obrigatorio && l.min > 0 ? 'Preencha este campo.' : undefined
  return dentro(v, l) ? undefined : textoFaixa(l)
}

/** Faixa de peso-meta para a altura (kg), pelo IMC */
export function faixaPesoMeta(alturaCm: number): Limite {
  const h = alturaCm / 100
  const min = Math.max(LIMITES.pesoKg.min, Math.ceil(IMC_META.min * h * h * 2) / 2)
  const max = Math.min(LIMITES.pesoKg.max, Math.floor(IMC_META.max * h * h * 2) / 2)
  return { min, max, un: 'kg', casas: 1 }
}
