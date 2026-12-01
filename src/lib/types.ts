export type Sexo = 'M' | 'F'
export type Experiencia = 'iniciante' | 'intermediario' | 'avancado'
export type Objetivo = 'cutting' | 'manutencao' | 'recomp' | 'bulking_limpo' | 'bulking_sujo'
export type ModeloPeriodizacao = 'linear' | 'ondulatoria' | 'blocos' | 'autorregulada'
export type MuscleId =
  | 'peito' | 'costas' | 'ombros' | 'biceps' | 'triceps' | 'antebraco' | 'trapezio'
  | 'quadriceps' | 'posteriores' | 'gluteos' | 'panturrilhas' | 'abdomen'

export interface Profile {
  id: 'me'
  nome: string
  sexo: Sexo
  nascimento?: string
  idade: number
  alturaCm: number
  pesoInicial: number
  gorduraPct?: number
  gorduraFonte?: 'manual' | 'questionario' | 'marinha'
  meta?: { pesoKg: number; estado: string }
  periodizacao?: { modelo: ModeloPeriodizacao; inicio: string; semanas: number }
  nivelAtividade: 1 | 2 | 3 | 4 | 5
  experiencia: Experiencia
  objetivo: Objetivo
  diasTreino: number
  orcamentoMensal: number
  splitId?: string
  somarCardio: boolean
  criadoEm: string
  /** GET ajustado pelo peso real (kcal), quando houver dados suficientes */
  getAdaptativo?: number
}

export interface WeightEntry { id?: number; date: string; kg: number }

export interface SetEntry { kg: number; reps: number; rir?: number }
export interface WorkoutExercise { exerciseId: string; sets: SetEntry[]; alvo?: string }
export interface Workout {
  id?: number
  date: string
  nome: string
  exercises: WorkoutExercise[]
  duracaoMin?: number
  splitDay?: string
}

export interface MealItem { foodId: string; grams: number }
export interface Meal { id?: number; date: string; nome: string; items: MealItem[] }

export interface CardioEntry { id?: number; date: string; cardioId: string; minutos: number; kcal: number }

export interface CheckIn {
  date: string
  fadiga: number // 1 (descansado) a 10 (exausto)
  sono?: number // horas
  dor?: number // 1-5 dor muscular
}

export interface DietPlan {
  id: 'atual'
  criadoEm: string
  objetivo: Objetivo
  kcal: number
  meals: { nome: string; items: MealItem[] }[]
  custoDia: number
  seed: number
}

export interface Food {
  id: string
  nome: string
  categoria: string
  subcategoria?: string
  qualidade?: 'limpo' | 'moderado' | 'sujo'
  permitido_em?: string[]
  fator_aproveitamento?: number
  preco: { brl_por_kg: number }
  macros_por_100g: { estado?: string; kcal: number; proteina_g: number; carboidrato_g: number; gordura_g: number; fibra_g?: number }
  custos_derivados?: { brl_por_kg_comestivel?: number }
}

export interface Exercise {
  id: string
  nome: string
  primarios: MuscleId[]
  secundarios: MuscleId[]
  equipamento?: string
  tipo?: 'composto' | 'isolado'
}

export interface Cardio { id: string; nome: string; met: number; categoria?: string }
