// Composição corporal: estimativa de % de gordura, estado corporal e recomendação de objetivo.
import { ffmi, imc, ritmoSemanalPct } from './science'
import type { Experiencia, Objetivo, Profile, Sexo } from './types'

export type EstadoId = 'magro' | 'seco' | 'definido' | 'atletico' | 'forte' | 'normal' | 'acima' | 'gordo'

export const ESTADOS: Record<EstadoId, { nome: string; desc: string; bf: { M: number; F: number }; musc: number }> = {
  magro: { nome: 'Magro', desc: 'Pouca gordura e pouca massa muscular', bf: { M: 12, F: 21 }, musc: 0.1 },
  seco: { nome: 'Seco', desc: 'Gordura muito baixa, músculos e veias bem marcados', bf: { M: 8, F: 16 }, musc: 0.65 },
  definido: { nome: 'Definido', desc: 'Abdômen visível, contorno muscular claro', bf: { M: 11, F: 19 }, musc: 0.55 },
  atletico: { nome: 'Atlético', desc: 'Musculoso e com pouca gordura, abdômen aparece contraído', bf: { M: 14, F: 23 }, musc: 0.5 },
  forte: { nome: 'Forte', desc: 'Muita massa muscular, com um pouco mais de gordura', bf: { M: 18, F: 27 }, musc: 0.85 },
  normal: { nome: 'Normal', desc: 'Gordura e massa muscular na média', bf: { M: 19, F: 28 }, musc: 0.3 },
  acima: { nome: 'Acima do peso', desc: 'Gordura acima do ideal, principalmente na barriga', bf: { M: 25, F: 34 }, musc: 0.3 },
  gordo: { nome: 'Gordo', desc: 'Gordura alta, com impacto na saúde', bf: { M: 32, F: 41 }, musc: 0.3 },
}

/** Estados que o usuário pode escolher como meta */
export const ESTADOS_META: EstadoId[] = ['seco', 'definido', 'atletico', 'forte', 'normal']

// ---------- Questionário visual ----------
export interface Pergunta { id: string; texto: string; opcoes: { label: string; M: number; F: number }[] }

export const PERGUNTAS: Pergunta[] = [
  {
    id: 'abdomen', texto: 'Você vê os gomos do abdômen?',
    opcoes: [
      { label: 'Sim, nítidos mesmo relaxado', M: 9, F: 17 },
      { label: 'Só contraindo ou com boa luz', M: 13, F: 21 },
      { label: 'Só o contorno de cima', M: 17, F: 25 },
      { label: 'Não aparecem', M: 23, F: 31 },
      { label: 'Tenho barriga saliente', M: 29, F: 38 },
    ],
  },
  {
    id: 'veias', texto: 'Veias nos braços e antebraços?',
    opcoes: [
      { label: 'Muito visíveis, até no ombro', M: 9, F: 17 },
      { label: 'Visíveis no antebraço', M: 14, F: 22 },
      { label: 'Só depois do treino', M: 18, F: 27 },
      { label: 'Quase nunca', M: 24, F: 33 },
    ],
  },
  {
    id: 'dobra', texto: 'Aperte a pele da barriga, ao lado do umbigo. A dobra tem…',
    opcoes: [
      { label: 'Menos de 1 cm', M: 9, F: 17 },
      { label: '1 a 2 cm', M: 14, F: 22 },
      { label: '2 a 4 cm', M: 20, F: 29 },
      { label: 'Mais de 4 cm', M: 28, F: 37 },
    ],
  },
  {
    id: 'cintura', texto: 'Como está a cintura?',
    opcoes: [
      { label: 'Fina, bem menor que o peito', M: 11, F: 20 },
      { label: 'Reta, sem sobra nas laterais', M: 16, F: 25 },
      { label: 'Pneuzinho nas laterais', M: 21, F: 30 },
      { label: 'Maior que o peito ou o quadril', M: 29, F: 38 },
    ],
  },
]

/** Fórmula da Marinha dos EUA (Hodgdon & Beckett, 1984), medidas em cm */
export function bfMarinha(sexo: Sexo, alturaCm: number, cintura: number, pescoco: number, quadril?: number) {
  if (sexo === 'M') {
    if (cintura <= pescoco) return undefined
    return 495 / (1.0324 - 0.19077 * Math.log10(cintura - pescoco) + 0.15456 * Math.log10(alturaCm)) - 450
  }
  if (!quadril || cintura + quadril <= pescoco) return undefined
  return 495 / (1.29579 - 0.35004 * Math.log10(cintura + quadril - pescoco) + 0.221 * Math.log10(alturaCm)) - 450
}

export function bfQuestionario(sexo: Sexo, respostas: Record<string, number>) {
  const vals = PERGUNTAS.filter((p) => respostas[p.id] !== undefined).map((p) => p.opcoes[respostas[p.id]][sexo])
  if (!vals.length) return undefined
  return vals.reduce((a, b) => a + b, 0) / vals.length
}

/** Estimativa por IMC (Deurenberg et al., 1991) quando não há outra informação */
export function bfDeurenberg(p: Pick<Profile, 'sexo' | 'idade' | 'alturaCm'>, peso: number) {
  return 1.2 * imc(peso, p.alturaCm) + 0.23 * p.idade - 10.8 * (p.sexo === 'M' ? 1 : 0) - 5.4
}

export function bfEstimado(p: Profile, peso: number) {
  return p.gorduraPct ?? bfDeurenberg(p, peso)
}

// ---------- Estado corporal ----------
export function estadoCorporal(p: Profile, peso: number): EstadoId {
  const bf = bfEstimado(p, peso)
  const f = p.gorduraPct ? ffmi(peso, p.alturaCm, p.gorduraPct) : undefined
  const off = p.sexo === 'M' ? 0 : 8
  const fLow = p.sexo === 'M' ? 18.5 : 15
  const fHigh = p.sexo === 'M' ? 21.5 : 17.5
  if (bf >= 30 + off) return 'gordo'
  if (bf >= 23 + off) return 'acima'
  if (f !== undefined && f >= fHigh + 0.5 && bf >= 15 + off && bf < 21 + off) return 'forte'
  if (bf >= 17 + off) return 'normal'
  if (f !== undefined && f < fLow) return 'magro'
  if (f === undefined && imc(peso, p.alturaCm) < 20) return 'magro'
  if (bf < 10 + off) return 'seco'
  if (bf < 13 + off) return 'definido'
  return 'atletico'
}

/** Parâmetros do personagem (0–1): gordura e músculo */
export function parametrosPersonagem(sexo: Sexo, bf: number, ffmiVal?: number, imcVal?: number) {
  const off = sexo === 'M' ? 0 : 8
  const gordura = Math.min(1, Math.max(0, (bf - off - 6) / 28))
  let musculo: number
  if (ffmiVal !== undefined) musculo = Math.min(1, Math.max(0, (ffmiVal - (sexo === 'M' ? 17 : 14)) / 8))
  else musculo = Math.min(1, Math.max(0, ((imcVal ?? 22) - 19) / 9 - gordura * 0.5))
  return { gordura, musculo }
}

// ---------- Meta de peso ----------
/** Peso estimado para atingir um estado, mantendo (ou ganhando) massa magra */
export function pesoParaEstado(p: Profile, peso: number, estado: EstadoId) {
  const bf = bfEstimado(p, peso)
  const mlg = peso * (1 - bf / 100)
  const alvoBf = ESTADOS[estado].bf[p.sexo]
  const ganhoMusc = estado === 'forte' ? mlg * 0.06 : estado === 'atletico' ? mlg * 0.03 : 0
  return (mlg + ganhoMusc) / (1 - alvoBf / 100)
}

export function previsaoMeta(p: Profile, peso: number) {
  if (!p.meta) return undefined
  const diff = p.meta.pesoKg - peso
  const ritmo = (peso * ritmoSemanalPct(p.objetivo, p.experiencia)) / 100
  const semanas = Math.abs(diff) < 0.3 ? 0 : ritmo !== 0 && Math.sign(ritmo) === Math.sign(diff) ? Math.abs(diff / ritmo) : undefined
  return { diff, semanas }
}

// ---------- Recomendação de objetivo ----------
export function recomendarObjetivo(p: Pick<Profile, 'sexo' | 'idade' | 'alturaCm' | 'gorduraPct' | 'experiencia' | 'meta'>, peso: number): { objetivo: Objetivo; motivo: string } {
  const bf = p.gorduraPct ?? bfDeurenberg(p, peso)
  const off = p.sexo === 'M' ? 0 : 10
  const exp: Experiencia = p.experiencia
  const meta = p.meta
  if (p.idade < 18) return { objetivo: 'manutencao', motivo: 'Abaixo de 18 anos, o melhor é comer bem na manutenção e focar no treino, com acompanhamento.' }
  if (bf >= 25 + off) return { objetivo: 'cutting', motivo: `Com ~${Math.round(bf)}% de gordura, perder gordura primeiro melhora saúde, aparência e o ganho de músculo depois.` }
  if (bf >= 20 + off) {
    if (exp === 'iniciante') return { objetivo: 'recomp', motivo: `Iniciante com ~${Math.round(bf)}% de gordura consegue perder gordura e ganhar músculo ao mesmo tempo (Barakat et al., 2020).` }
    return { objetivo: 'cutting', motivo: `Acima de ${20 + off}% de gordura, treinadores como Helms e Aragon recomendam secar antes de um novo bulking.` }
  }
  if (meta && meta.pesoKg < peso - 1.5) return { objetivo: 'cutting', motivo: 'Sua meta de peso está abaixo do atual e sua gordura permite um cutting moderado.' }
  if (bf >= 15 + off) {
    if (meta && meta.pesoKg > peso + 1.5) return { objetivo: 'bulking_limpo', motivo: 'Você quer ganhar peso: um superávit pequeno limita o ganho de gordura, já que você está perto do teto recomendado para bulking.' }
    return { objetivo: 'recomp', motivo: `Com ~${Math.round(bf)}% de gordura, a recomposição deixa o corpo mais definido sem perder o que já ganhou.` }
  }
  return { objetivo: 'bulking_limpo', motivo: `Com ~${Math.round(bf)}% de gordura você está no ponto ideal para ganhar músculo com superávit pequeno (Iraki et al., 2019).` }
}

export function metaPadrao(p: Profile, peso: number) {
  const atual = estadoCorporal(p, peso)
  const estado: EstadoId = atual === 'gordo' || atual === 'acima' ? 'normal' : 'atletico'
  return { estado, pesoKg: Math.round(pesoParaEstado(p, peso, estado) * 2) / 2 }
}

/** Gordura e músculo (0 a 1) do personagem de uma pessoa com este peso */
export function personagemDe(p: Profile, peso: number) {
  const bf = bfEstimado(p, peso)
  return parametrosPersonagem(p.sexo, bf, p.gorduraPct ? ffmi(peso, p.alturaCm, p.gorduraPct) : undefined, imc(peso, p.alturaCm))
}
