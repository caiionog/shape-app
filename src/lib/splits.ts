import type { Experiencia, Sexo } from './types'
import { EX_MAP } from './data'

export interface SplitExercise { id: string; series: number; reps: string; obs?: string }
export interface SplitDay { nome: string; foco: string; exercicios: SplitExercise[] }
export interface Split {
  id: string
  sigla: string
  nome: string
  diasMin: number
  diasMax: number
  niveis: Experiencia[]
  frequencia: string
  inspiracao: string
  evidencia: 'alta' | 'moderada' | 'baixa'
  resumo: string
  porque: string
  dias: SplitDay[]
  /** Ordem dos dias numa semana típica (índices de `dias`, -1 = descanso) */
  semana: number[]
}

const e = (id: string, series: number, reps: string, obs?: string): SplitExercise => ({ id, series, reps, obs })

export const SPLITS: Split[] = [
  {
    id: 'fullbody_3x',
    sigla: 'FB',
    nome: 'Full Body 3×',
    diasMin: 2, diasMax: 3,
    niveis: ['iniciante', 'intermediario'],
    frequencia: 'Cada músculo 3× por semana',
    inspiracao: 'Eric Helms (3DMJ), Schoenfeld et al. 2016',
    evidencia: 'alta',
    resumo: 'O corpo todo em cada treino, alternando A e B. Ideal para quem treina 2–3 dias.',
    porque: 'Frequência alta com poucas séries por sessão: aproveita o limite de ~10 séries úteis por músculo por treino e acelera o aprendizado dos básicos.',
    semana: [0, -1, 1, -1, 0, -1, -1],
    dias: [
      { nome: 'Full Body A', foco: 'Agachamento, supino, remada', exercicios: [
        e('agachamento_livre', 3, '6–10'), e('supino_reto_barra', 3, '6–10'), e('remada_curvada_barra', 3, '8–12'),
        e('mesa_flexora', 2, '10–15'), e('elevacao_lateral_halteres', 2, '12–20'), e('triceps_corda', 2, '10–15'),
      ] },
      { nome: 'Full Body B', foco: 'Terra romeno, desenvolvimento, puxada', exercicios: [
        e('stiff_barra', 3, '6–10'), e('desenvolvimento_halteres', 3, '8–12'), e('puxada_frente_aberta', 3, '8–12'),
        e('leg_press_45', 2, '10–15'), e('rosca_direta_w', 2, '10–15'), e('panturrilha_em_pe', 3, '10–15'),
      ] },
    ],
  },
  {
    id: 'ab_superior_inferior',
    sigla: 'AB',
    nome: 'AB — Superiores / Inferiores',
    diasMin: 2, diasMax: 4,
    niveis: ['iniciante', 'intermediario'],
    frequencia: 'Cada músculo 1–2× por semana',
    inspiracao: 'Divisão clássica de academia no Brasil',
    evidencia: 'alta',
    resumo: 'A = parte de cima, B = pernas e core. Simples e flexível: AB, ABAB.',
    porque: 'Com 4 dias (ABAB) cada músculo é treinado 2× na semana, a frequência com melhor evidência para hipertrofia.',
    semana: [0, 1, -1, 0, 1, -1, -1],
    dias: [
      { nome: 'A — Superiores', foco: 'Peito, costas, ombros, braços', exercicios: [
        e('supino_reto_halteres', 3, '8–12'), e('puxada_frente_aberta', 3, '8–12'), e('supino_inclinado_maquina', 2, '8–12'),
        e('remada_baixa_triangulo', 3, '8–12'), e('elevacao_lateral_halteres', 3, '12–20'), e('rosca_alternada_halteres', 2, '10–15'), e('triceps_corda', 2, '10–15'),
      ] },
      { nome: 'B — Inferiores', foco: 'Quadríceps, posteriores, glúteos, panturrilha', exercicios: [
        e('agachamento_livre', 3, '6–10'), e('terra_romeno_halteres', 3, '8–12'), e('leg_press_45', 3, '10–15'),
        e('cadeira_flexora', 3, '10–15'), e('cadeira_extensora', 2, '12–15'), e('panturrilha_em_pe', 3, '10–15'), e('abdominal_polia', 3, '10–15'),
      ] },
    ],
  },
  {
    id: 'upper_lower',
    sigla: 'UL',
    nome: 'Upper / Lower 4×',
    diasMin: 4, diasMax: 4,
    niveis: ['intermediario', 'avancado'],
    frequencia: 'Cada músculo 2× por semana',
    inspiracao: 'Lyle McDonald (Generic Bulking Routine), Jeff Nippard',
    evidencia: 'alta',
    resumo: 'Dois treinos de superiores e dois de inferiores, um mais pesado e um mais volumoso.',
    porque: 'Bate 2× por músculo com volume na faixa de 10–20 séries semanais e alterna força e hipertrofia (ondulação diária).',
    semana: [0, 1, -1, 2, 3, -1, -1],
    dias: [
      { nome: 'Upper 1 (força)', foco: 'Supino e remada pesados', exercicios: [
        e('supino_reto_barra', 4, '5–8'), e('remada_curvada_barra', 4, '6–8'), e('desenvolvimento_halteres', 3, '8–10'),
        e('barra_fixa_pronada', 3, '6–10'), e('triceps_testa', 2, '8–12'), e('rosca_direta_barra', 2, '8–12'),
      ] },
      { nome: 'Lower 1 (força)', foco: 'Agachamento e terra', exercicios: [
        e('agachamento_livre', 4, '5–8'), e('stiff_barra', 3, '6–10'), e('leg_press_45', 3, '10–12'),
        e('mesa_flexora', 3, '10–12'), e('panturrilha_em_pe', 4, '8–12'),
      ] },
      { nome: 'Upper 2 (hipertrofia)', foco: 'Volume em peito, costas e ombros', exercicios: [
        e('supino_inclinado_halteres', 3, '8–12'), e('puxada_frente_triangulo', 3, '10–12'), e('crucifixo_maquina', 3, '12–15'),
        e('remada_unilateral_halter', 3, '10–12'), e('elevacao_lateral_cabo', 3, '12–20'), e('triceps_overhead_cabo', 3, '10–15'), e('rosca_inclinada_halteres', 3, '10–15'),
      ] },
      { nome: 'Lower 2 (hipertrofia)', foco: 'Volume em pernas e glúteos', exercicios: [
        e('agachamento_hack', 3, '8–12'), e('elevacao_pelvica_barra', 3, '8–12'), e('agachamento_bulgaro', 3, '10–12'),
        e('cadeira_flexora', 3, '12–15'), e('cadeira_extensora', 3, '12–15'), e('panturrilha_sentado', 3, '12–20'), e('elevacao_pernas_barra', 3, '10–15'),
      ] },
    ],
  },
  {
    id: 'abc_classico',
    sigla: 'ABC',
    nome: 'ABC clássico',
    diasMin: 3, diasMax: 6,
    niveis: ['iniciante', 'intermediario', 'avancado'],
    frequencia: '1× (3 dias) ou 2× (ABCABC, 6 dias)',
    inspiracao: 'Tradição das academias brasileiras',
    evidencia: 'moderada',
    resumo: 'A = peito e tríceps, B = costas e bíceps, C = pernas e ombros.',
    porque: 'Muito popular e fácil de seguir. Em 3 dias cada músculo treina só 1× na semana; rodando ABCABC em 6 dias, chega a 2×.',
    semana: [0, 1, 2, -1, 0, 1, 2],
    dias: [
      { nome: 'A — Peito e tríceps', foco: 'Empurrar', exercicios: [
        e('supino_reto_barra', 4, '6–10'), e('supino_inclinado_halteres', 3, '8–12'), e('crossover_polia_alta', 3, '12–15'),
        e('paralelas_peito', 2, '8–12'), e('triceps_pulley_barra', 3, '10–12'), e('triceps_frances', 3, '10–12'),
      ] },
      { nome: 'B — Costas e bíceps', foco: 'Puxar', exercicios: [
        e('barra_fixa_pronada', 3, '6–10'), e('remada_curvada_barra', 3, '8–10'), e('puxada_frente_triangulo', 3, '10–12'),
        e('remada_unilateral_halter', 3, '10–12'), e('rosca_direta_barra', 3, '8–12'), e('rosca_martelo', 3, '10–12'),
      ] },
      { nome: 'C — Pernas e ombros', foco: 'Inferiores + deltoides', exercicios: [
        e('agachamento_livre', 4, '6–10'), e('leg_press_45', 3, '10–12'), e('stiff_barra', 3, '8–10'), e('cadeira_flexora', 3, '10–15'),
        e('desenvolvimento_halteres', 3, '8–12'), e('elevacao_lateral_halteres', 3, '12–20'), e('panturrilha_em_pe', 3, '10–15'),
      ] },
    ],
  },
  {
    id: 'ppl',
    sigla: 'PPL',
    nome: 'Push / Pull / Legs',
    diasMin: 3, diasMax: 6,
    niveis: ['intermediario', 'avancado'],
    frequencia: '1× (3 dias) ou 2× (6 dias)',
    inspiracao: 'Jeff Nippard, Mike Israetel (RP), r/Fitness PPL',
    evidencia: 'alta',
    resumo: 'Empurrar (peito, ombro, tríceps), Puxar (costas, bíceps) e Pernas. Em 6 dias vira PPLx2.',
    porque: 'Agrupa músculos que trabalham juntos, então os secundários (tríceps no supino, bíceps na remada) somam volume sem atrapalhar a recuperação.',
    semana: [0, 1, 2, -1, 0, 1, 2],
    dias: [
      { nome: 'Push', foco: 'Peito, ombros, tríceps', exercicios: [
        e('supino_reto_barra', 3, '5–8'), e('desenvolvimento_halteres', 3, '8–12'), e('supino_inclinado_halteres', 3, '8–12'),
        e('elevacao_lateral_cabo', 3, '12–20'), e('triceps_corda', 3, '10–15'), e('triceps_overhead_cabo', 2, '10–15'),
      ] },
      { nome: 'Pull', foco: 'Costas, bíceps, deltoide posterior', exercicios: [
        e('levantamento_terra', 3, '4–6'), e('barra_fixa_pronada', 3, '6–10'), e('remada_baixa_triangulo', 3, '8–12'),
        e('face_pull', 3, '12–20'), e('rosca_bayesian', 3, '10–15'), e('rosca_martelo', 2, '10–15'),
      ] },
      { nome: 'Legs', foco: 'Quadríceps, posteriores, glúteos', exercicios: [
        e('agachamento_livre', 3, '5–8'), e('terra_romeno_halteres', 3, '8–10'), e('leg_press_45', 3, '10–15'),
        e('mesa_flexora', 3, '10–15'), e('panturrilha_em_pe', 4, '10–15'), e('abdominal_polia', 3, '10–15'),
      ] },
    ],
  },
  {
    id: 'abcd',
    sigla: 'ABCD',
    nome: 'ABCD',
    diasMin: 4, diasMax: 5,
    niveis: ['intermediario', 'avancado'],
    frequencia: 'Cada músculo ~1–1,5× por semana',
    inspiracao: 'Fisiculturismo clássico adaptado',
    evidencia: 'moderada',
    resumo: 'A = peito e tríceps, B = costas e bíceps, C = pernas, D = ombros, trapézio e abdômen.',
    porque: 'Permite mais exercícios por músculo em cada sessão. Para chegar a 2× por semana, repita A e B no 5º dia.',
    semana: [0, 1, -1, 2, 3, -1, -1],
    dias: [
      { nome: 'A — Peito e tríceps', foco: 'Empurrar horizontal', exercicios: [
        e('supino_reto_barra', 4, '6–10'), e('supino_inclinado_halteres', 3, '8–12'), e('crucifixo_maquina', 3, '12–15'),
        e('triceps_testa', 3, '8–12'), e('triceps_corda', 3, '12–15'),
      ] },
      { nome: 'B — Costas e bíceps', foco: 'Puxar', exercicios: [
        e('puxada_frente_aberta', 4, '8–12'), e('remada_curvada_barra', 3, '8–10'), e('remada_maquina', 3, '10–12'),
        e('pulldown_braco_reto', 2, '12–15'), e('rosca_direta_w', 3, '8–12'), e('rosca_scott', 3, '10–12'),
      ] },
      { nome: 'C — Pernas', foco: 'Quadríceps, posteriores, glúteos, panturrilha', exercicios: [
        e('agachamento_livre', 4, '6–10'), e('leg_press_45', 3, '10–12'), e('stiff_barra', 3, '8–10'),
        e('cadeira_extensora', 3, '12–15'), e('mesa_flexora', 3, '10–15'), e('panturrilha_em_pe', 4, '10–15'),
      ] },
      { nome: 'D — Ombros, trapézio e abdômen', foco: 'Deltoides', exercicios: [
        e('desenvolvimento_barra', 4, '6–10'), e('elevacao_lateral_halteres', 4, '12–20'), e('crucifixo_invertido_maquina', 3, '12–15'),
        e('encolhimento_halteres', 3, '10–15'), e('abdominal_polia', 3, '10–15'), e('prancha', 3, '30–60 s'),
      ] },
    ],
  },
  {
    id: 'ulppl',
    sigla: 'UL+PPL',
    nome: 'Upper / Lower + PPL',
    diasMin: 5, diasMax: 5,
    niveis: ['intermediario', 'avancado'],
    frequencia: 'Cada músculo 2× por semana',
    inspiracao: 'Jeff Nippard (programa Power Building/Fundamentals)',
    evidencia: 'alta',
    resumo: 'Upper e Lower no começo da semana, Push, Pull e Legs no fim. 5 dias com 2× por músculo.',
    porque: 'Resolve o problema de quem tem 5 dias: mantém frequência 2× e distribui o volume sem sessões longas.',
    semana: [0, 1, -1, 2, 3, 4, -1],
    dias: [
      { nome: 'Upper', foco: 'Superiores (força)', exercicios: [
        e('supino_reto_barra', 3, '5–8'), e('remada_curvada_barra', 3, '6–8'), e('desenvolvimento_halteres', 2, '8–10'),
        e('puxada_frente_aberta', 2, '8–12'), e('triceps_testa', 2, '8–12'), e('rosca_direta_barra', 2, '8–12'),
      ] },
      { nome: 'Lower', foco: 'Inferiores (força)', exercicios: [
        e('agachamento_livre', 3, '5–8'), e('stiff_barra', 3, '6–10'), e('leg_press_45', 2, '10–12'), e('mesa_flexora', 2, '10–12'), e('panturrilha_em_pe', 3, '8–12'),
      ] },
      { nome: 'Push', foco: 'Peito, ombros, tríceps (hipertrofia)', exercicios: [
        e('supino_inclinado_halteres', 3, '8–12'), e('supino_maquina', 2, '10–12'), e('elevacao_lateral_cabo', 3, '12–20'), e('crossover_polia_baixa', 2, '12–15'), e('triceps_overhead_cabo', 3, '10–15'),
      ] },
      { nome: 'Pull', foco: 'Costas, bíceps (hipertrofia)', exercicios: [
        e('barra_fixa_supinada', 3, '8–12'), e('remada_seal', 3, '10–12'), e('face_pull', 3, '12–20'), e('rosca_inclinada_halteres', 3, '10–15'), e('rosca_martelo', 2, '10–15'),
      ] },
      { nome: 'Legs', foco: 'Pernas (hipertrofia)', exercicios: [
        e('agachamento_hack', 3, '8–12'), e('elevacao_pelvica_barra', 3, '8–12'), e('agachamento_bulgaro', 2, '10–12'), e('cadeira_flexora', 3, '12–15'), e('cadeira_extensora', 2, '12–15'), e('panturrilha_sentado', 3, '12–20'),
      ] },
    ],
  },
  {
    id: 'phat',
    sigla: 'PHAT',
    nome: 'Powerbuilding PHAT',
    diasMin: 5, diasMax: 5,
    niveis: ['avancado', 'intermediario'],
    frequencia: 'Cada músculo 2× (1 dia de força + 1 de hipertrofia)',
    inspiracao: 'Layne Norton (natural, PhD)',
    evidencia: 'moderada',
    resumo: '2 dias de força (Upper/Lower pesados) + 3 dias de hipertrofia. Para quem quer força e tamanho.',
    porque: 'Periodização ondulatória: básicos a 1–5 reps para força e acessórios a 8–20 reps para hipertrofia, coerente com as meta-análises.',
    semana: [0, 1, -1, 2, 3, 4, -1],
    dias: [
      { nome: 'Força superiores', foco: 'Supino e remada pesados', exercicios: [
        e('remada_pendlay', 3, '3–5'), e('supino_reto_barra', 3, '3–5'), e('barra_fixa_pronada', 2, '6–10'), e('desenvolvimento_barra', 2, '6–10'), e('rosca_direta_barra', 2, '6–10'), e('triceps_testa', 2, '6–10'),
      ] },
      { nome: 'Força inferiores', foco: 'Agachamento e terra pesados', exercicios: [
        e('agachamento_livre', 3, '3–5'), e('levantamento_terra', 2, '3–5'), e('leg_press_45', 2, '6–10'), e('mesa_flexora', 2, '6–10'), e('panturrilha_em_pe', 3, '6–10'),
      ] },
      { nome: 'Hipertrofia costas e ombros', foco: 'Volume', exercicios: [
        e('remada_curvada_barra', 3, '8–12'), e('puxada_frente_triangulo', 3, '8–12'), e('remada_baixa_triangulo', 3, '12–15'), e('elevacao_lateral_halteres', 3, '12–20'), e('desenvolvimento_halteres', 3, '8–12'), e('encolhimento_halteres', 2, '12–15'),
      ] },
      { nome: 'Hipertrofia pernas', foco: 'Volume', exercicios: [
        e('agachamento_frontal', 3, '8–12'), e('agachamento_hack', 3, '10–15'), e('cadeira_extensora', 3, '12–20'), e('stiff_barra', 3, '8–12'), e('cadeira_flexora', 3, '12–20'), e('panturrilha_sentado', 3, '12–20'),
      ] },
      { nome: 'Hipertrofia peito e braços', foco: 'Volume', exercicios: [
        e('supino_inclinado_halteres', 3, '8–12'), e('supino_maquina', 3, '10–15'), e('crossover_polia_alta', 3, '12–20'), e('rosca_scott', 3, '8–12'), e('rosca_inclinada_halteres', 2, '12–15'), e('triceps_corda', 3, '10–15'), e('triceps_overhead_cabo', 2, '12–15'),
      ] },
    ],
  },
  {
    id: 'arnold',
    sigla: 'Arnold',
    nome: 'Arnold Split',
    diasMin: 6, diasMax: 6,
    niveis: ['avancado'],
    frequencia: 'Cada músculo 2× por semana',
    inspiracao: 'Arnold Schwarzenegger (era de ouro), adaptado a volume natural',
    evidencia: 'moderada',
    resumo: 'Peito + costas, ombros + braços, pernas. Repete 2× na semana.',
    porque: 'Superséries antagonistas (peito/costas) economizam tempo. Volume adaptado: o original usava 20+ séries por sessão, inviável para naturais.',
    semana: [0, 1, 2, 0, 1, 2, -1],
    dias: [
      { nome: 'Peito e costas', foco: 'Antagonistas', exercicios: [
        e('supino_reto_barra', 3, '6–10'), e('barra_fixa_pronada', 3, '6–10'), e('supino_inclinado_halteres', 3, '8–12'), e('remada_curvada_barra', 3, '8–12'), e('pullover_halter', 2, '10–15'),
      ] },
      { nome: 'Ombros e braços', foco: 'Deltoides, bíceps, tríceps', exercicios: [
        e('desenvolvimento_arnold', 3, '8–12'), e('elevacao_lateral_halteres', 3, '12–20'), e('rosca_direta_barra', 3, '8–12'), e('triceps_testa', 3, '8–12'), e('rosca_concentrada', 2, '10–15'), e('triceps_corda', 2, '10–15'),
      ] },
      { nome: 'Pernas', foco: 'Quadríceps, posteriores, panturrilha', exercicios: [
        e('agachamento_livre', 4, '6–10'), e('stiff_barra', 3, '8–10'), e('cadeira_extensora', 3, '12–15'), e('mesa_flexora', 3, '10–15'), e('panturrilha_em_pe', 4, '10–15'),
      ] },
    ],
  },
  {
    id: 'bro_split',
    sigla: 'ABCDE',
    nome: 'ABCDE (bro split)',
    diasMin: 5, diasMax: 5,
    niveis: ['avancado'],
    frequencia: 'Cada músculo 1× por semana',
    inspiracao: 'Fisiculturistas profissionais (Ronnie Coleman, Jay Cutler)',
    evidencia: 'baixa',
    resumo: 'Um grupo por dia: peito, costas, ombros, pernas, braços.',
    porque: 'Funciona se o volume semanal for o mesmo, mas a frequência 1× tende a render menos que 2× para naturais. Bom para variar ou por preferência.',
    semana: [0, 1, 2, 3, 4, -1, -1],
    dias: [
      { nome: 'A — Peito', foco: 'Peito', exercicios: [e('supino_reto_barra', 4, '6–10'), e('supino_inclinado_halteres', 4, '8–12'), e('crucifixo_maquina', 3, '12–15'), e('crossover_polia_baixa', 3, '12–15')] },
      { nome: 'B — Costas', foco: 'Costas', exercicios: [e('levantamento_terra', 3, '4–6'), e('barra_fixa_pronada', 4, '6–10'), e('remada_cavalinho', 3, '8–12'), e('puxada_frente_triangulo', 3, '10–12')] },
      { nome: 'C — Ombros', foco: 'Ombros e trapézio', exercicios: [e('desenvolvimento_halteres', 4, '8–12'), e('elevacao_lateral_halteres', 4, '12–20'), e('crucifixo_invertido_halteres', 3, '12–15'), e('encolhimento_barra', 3, '10–12')] },
      { nome: 'D — Pernas', foco: 'Pernas', exercicios: [e('agachamento_livre', 4, '6–10'), e('leg_press_45', 3, '10–12'), e('stiff_barra', 3, '8–10'), e('cadeira_extensora', 3, '12–15'), e('mesa_flexora', 3, '10–15'), e('panturrilha_em_pe', 4, '10–15')] },
      { nome: 'E — Braços', foco: 'Bíceps e tríceps', exercicios: [e('rosca_direta_barra', 3, '8–12'), e('supino_fechado', 3, '6–10'), e('rosca_martelo', 3, '10–12'), e('triceps_corda', 3, '10–15'), e('rosca_scott', 3, '10–12'), e('triceps_frances', 3, '10–12')] },
    ],
  },
  {
    id: 'hit_yates',
    sigla: 'HIT',
    nome: 'HIT (baixo volume)',
    diasMin: 3, diasMax: 4,
    niveis: ['intermediario', 'avancado'],
    frequencia: 'Cada músculo 1× por semana',
    inspiracao: 'Dorian Yates (Blood & Guts), Mike Mentzer',
    evidencia: 'baixa',
    resumo: '1–2 séries de trabalho até a falha por exercício, 4 dias. Treinos curtos e muito intensos.',
    porque: 'Útil para quem tem pouco tempo ou está em semana de fadiga alta. Fica abaixo do volume ideal das meta-análises para naturais.',
    semana: [0, 1, -1, 2, 3, -1, -1],
    dias: [
      { nome: 'Ombros, trapézio e tríceps', foco: 'Empurrar vertical', exercicios: [e('desenvolvimento_maquina', 2, '6–10', 'até a falha'), e('elevacao_lateral_halteres', 1, '8–12', 'até a falha'), e('encolhimento_halteres', 1, '8–12'), e('triceps_pulley_barra', 2, '6–10')] },
      { nome: 'Costas e posteriores', foco: 'Puxar', exercicios: [e('puxada_supinada', 1, '6–10', 'até a falha'), e('remada_curvada_supinada', 1, '6–10'), e('remada_unilateral_halter', 1, '6–10'), e('rack_pull', 1, '6–8'), e('mesa_flexora', 2, '8–12')] },
      { nome: 'Peito e bíceps', foco: 'Empurrar horizontal', exercicios: [e('supino_inclinado_smith', 2, '6–10', 'até a falha'), e('supino_maquina', 1, '6–10'), e('crucifixo_maquina', 1, '8–12'), e('rosca_scott', 1, '6–10'), e('rosca_martelo', 1, '8–12')] },
      { nome: 'Pernas', foco: 'Pernas', exercicios: [e('leg_press_45', 2, '8–12', 'até a falha'), e('agachamento_hack', 1, '8–12'), e('cadeira_extensora', 1, '10–15'), e('stiff_barra', 1, '8–10'), e('panturrilha_em_pe', 2, '10–15')] },
    ],
  },
]

export const SPLIT_MAP = new Map(SPLITS.map((s) => [s.id, s]))

const MUSCULOS_INFERIORES = new Set(['quadriceps', 'posteriores', 'gluteos', 'panturrilhas'])

export function recomendarSplits(dias: number, exp: Experiencia, sexo?: Sexo) {
  return SPLITS.map((s) => {
    let score = 0
    if (dias >= s.diasMin && dias <= s.diasMax) score += 3
    else score -= Math.min(Math.abs(dias - s.diasMin), Math.abs(dias - s.diasMax))
    if (s.niveis.includes(exp)) score += 2
    score += s.evidencia === 'alta' ? 1.5 : s.evidencia === 'moderada' ? 0.5 : 0
    // Para quem marcou perfil feminino, dá um leve desempate a rotinas com mais trabalho de inferiores.
    if (sexo === 'F') {
      const ids = s.dias.flatMap((d) => d.exercicios.map((x) => x.id))
      const focoInferior = ids.filter((id) => EX_MAP.get(id)?.primarios.some((m) => MUSCULOS_INFERIORES.has(m))).length / Math.max(1, ids.length)
      score += focoInferior * 1.5
    }
    return { split: s, score }
  }).sort((a, b) => b.score - a.score)
}

/** Próximo dia da divisão, baseado nos treinos já registrados com essa divisão */
export function proximoDia(split: Split, ultimosDias: string[]) {
  const ultimo = ultimosDias[0]
  const idx = split.dias.findIndex((d) => d.nome === ultimo)
  return idx < 0 ? 0 : (idx + 1) % split.dias.length
}
