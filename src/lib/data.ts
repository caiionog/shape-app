import alimentosRaw from '../data/alimentos_precos_br.json'
import exerciciosRaw from '../data/exercicios.json'
import cardiosRaw from '../data/cardios.json'
import type { Cardio, Exercise, Experiencia, Food, MuscleId } from './types'

export const FOODS = (alimentosRaw as unknown as { alimentos: Food[] }).alimentos
export const FOOD_MAP = new Map(FOODS.map((f) => [f.id, f]))

interface RawEx { id: string; nome: string; musculos_primarios: MuscleId[]; musculos_secundarios: MuscleId[]; equipamento?: string; tipo?: 'composto' | 'isolado' }
interface RawGroup { id: MuscleId; nome: string; regiao?: string; series_semanais: { minimo: number; alvo_min: number; alvo_max: number; maximo_recuperavel: number }; frequencia_semanal_recomendada: number }

const exData = exerciciosRaw as unknown as { exercicios: RawEx[]; grupos_musculares: RawGroup[] }
export const EXERCISES: Exercise[] = exData.exercicios.map((e) => ({
  id: e.id, nome: e.nome, primarios: e.musculos_primarios, secundarios: e.musculos_secundarios, equipamento: e.equipamento, tipo: e.tipo,
}))
export const EX_MAP = new Map(EXERCISES.map((e) => [e.id, e]))
export const GROUPS = exData.grupos_musculares
export const GROUP_MAP = new Map(GROUPS.map((g) => [g.id, g]))

export const CARDIOS = (cardiosRaw as unknown as { cardios: (Cardio & { intensidade?: string; grupos_afetados?: MuscleId[] })[] }).cardios
export const CARDIO_MAP = new Map(CARDIOS.map((c) => [c.id, c]))

export const CATEGORIAS_CARDIO: Record<string, string> = {
  caminhada: 'Caminhada', escada: 'Escada', corrida: 'Corrida', ciclismo: 'Ciclismo', aparelho: 'Aparelhos',
  condicionamento: 'Condicionamento', danca_aula: 'Dança e aulas', mobilidade: 'Mobilidade', esporte: 'Esportes',
  natacao: 'Natação', luta: 'Lutas',
}

export const CATEGORIAS_ALIMENTO: Record<string, string> = {
  proteina_animal: 'Proteína animal', proteina_vegetal: 'Proteína vegetal', laticinios: 'Laticínios', carboidrato: 'Carboidratos',
  fruta: 'Frutas', vegetal: 'Vegetais', gordura: 'Gorduras', suplemento: 'Suplementos', ultraprocessado: 'Ultraprocessados',
}

export const EQUIPAMENTOS: Record<string, string> = {
  barra: 'Barra', halteres: 'Halteres', maquina: 'Máquina', cabo: 'Polia', smith: 'Smith', peso_corporal: 'Peso corporal', kettlebell: 'Kettlebell',
}

/** Faixa de séries semanais por grupo, ajustada pela experiência */
export function faixaGrupo(id: MuscleId, exp: Experiencia): [number, number] {
  const g = GROUP_MAP.get(id)
  if (!g) return [10, 20]
  const s = g.series_semanais
  if (exp === 'iniciante') return [s.minimo, s.alvo_min]
  if (exp === 'avancado') return [s.alvo_min, s.maximo_recuperavel]
  return [s.alvo_min, s.alvo_max]
}

export function precoKgComestivel(f: Food) {
  return f.custos_derivados?.brl_por_kg_comestivel ?? f.preco.brl_por_kg / (f.fator_aproveitamento || 1)
}

export function macrosDe(foodId: string, grams: number) {
  const f = FOOD_MAP.get(foodId)
  if (!f) return { kcal: 0, p: 0, c: 0, g: 0, custo: 0 }
  const m = f.macros_por_100g
  const k = grams / 100
  return { kcal: m.kcal * k, p: m.proteina_g * k, c: m.carboidrato_g * k, g: m.gordura_g * k, custo: (precoKgComestivel(f) * grams) / 1000 }
}

export function somaMacros(items: { foodId: string; grams: number }[]) {
  return items.reduce(
    (acc, it) => {
      const m = macrosDe(it.foodId, it.grams)
      return { kcal: acc.kcal + m.kcal, p: acc.p + m.p, c: acc.c + m.c, g: acc.g + m.g, custo: acc.custo + m.custo }
    },
    { kcal: 0, p: 0, c: 0, g: 0, custo: 0 },
  )
}

export function normalizar(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}
