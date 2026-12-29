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
  /** Itens equipados no avatar, por slot */
  visual?: Partial<Record<'top' | 'short' | 'cintura' | 'punhos' | 'cabeca' | 'pes', string>>
  /** Conquistas já obtidas (id → data). Fica salvo para o item não sumir se um registro for apagado. */
  conquistas?: Record<string, string>
  /** O que o cartão de amigo mostra além do avatar */
  compartilhar?: { peso: boolean; gordura: boolean }
  /** Participar do ranking público de força, mostrando apenas nome, @ e três recordes. */
  rankingPublico?: boolean
  /** Preferências da dieta automática */
  dieta?: PrefsDieta
}

export type RestricaoDieta = 'nenhuma' | 'vegetariana' | 'sem_lactose'
export interface PrefsDieta {
  /** refeições por dia (3 a 6); sem valor, o app escolhe pelo objetivo */
  refeicoes?: number
  restricao?: RestricaoDieta
  /** usar whey, albumina e outros suplementos (padrão: sim) */
  suplementos?: boolean
  /** alimentos que a pessoa não quer no plano */
  excluir?: string[]
}

/** Conta do usuário. Hoje fica só no aparelho; com o Supabase ligado, vira a conta da nuvem. */
export interface Conta {
  id: 'me'
  usuario: string
  nome: string
  email: string
  criadoEm: string
  modo: 'local' | 'nuvem'
  /** id do usuário no Supabase (auth.users.id), quando houver */
  nuvemId?: string
}

/** Cartão público de um amigo (vem do código que ele compartilhou) */
export interface Amigo {
  usuario: string
  nome: string
  sexo: Sexo
  alturaCm: number
  gordura: number
  musculo: number
  estado: string
  visual: Profile['visual']
  recordes: { supino: number; agachamento: number; terra: number }
  treinos: number
  conquistas: string[]
  pesoKg?: number
  bf?: number
  geradoEm: string
  adicionadoEm: string
  /** Amigo da nuvem: id do perfil e da amizade no Supabase (sem isso, veio de um código) */
  nuvemId?: string
  amizadeId?: string
}

export interface WeightEntry { id?: number; date: string; kg: number }

export interface SetEntry { kg: number; reps: number; rir?: number }
export interface WorkoutExercise { exerciseId: string; sets: SetEntry[]; alvo?: string }
export interface Workout {
  id?: number
  /** id do registro na nuvem (uuid), criado junto com o registro */
  nuvemId?: string
  date: string
  nome: string
  exercises: WorkoutExercise[]
  duracaoMin?: number
  splitDay?: string
}

/** Item comido. `plano` marca que veio do plano alimentar (marcado como comido no diário). */
export interface MealItem { foodId: string; grams: number; plano?: boolean }
export interface Meal { id?: number; nuvemId?: string; date: string; nome: string; items: MealItem[] }

export interface CardioEntry { id?: number; nuvemId?: string; date: string; cardioId: string; minutos: number; kcal: number }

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
