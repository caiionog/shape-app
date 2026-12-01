// Periodização: mesociclos com progressão de esforço (RIR) e volume, e deload.
// Base: Helms et al. (pirâmide de treino), Israetel/RP (marcos de volume), DUP (Rhea 2002; Zourdos 2016).
import { addDays, daysBetween, parseISO, toISO, today } from './date'
import type { Experiencia, ModeloPeriodizacao, Profile } from './types'

export interface SemanaPlano {
  fase: string
  rir: number
  multSeries: number
  reps?: string
  nota: string
  deload?: boolean
}

export const MODELOS: Record<ModeloPeriodizacao, { nome: string; para: string; desc: string; semanasPadrao: number; evidencia: string }> = {
  linear: {
    nome: 'Linear', para: 'Iniciantes', semanasPadrao: 6,
    desc: 'Mesmas faixas de repetição, carga sobe toda semana. O esforço aumenta (RIR 3 → 1) e a última semana é de deload.',
    evidencia: 'Muito eficaz nos primeiros 3–6 meses de treino.',
  },
  ondulatoria: {
    nome: 'Ondulatória diária (DUP)', para: 'Intermediários', semanasPadrao: 5,
    desc: 'Cada treino da semana alterna entre pesado (4–6 reps), moderado (8–12) e leve (12–20). Volume sobe a cada semana até o deload.',
    evidencia: 'Igual ou levemente melhor que blocos para força, igual para hipertrofia. Base do powerbuilding.',
  },
  blocos: {
    nome: 'Em blocos', para: 'Avançados', semanasPadrao: 7,
    desc: 'Acumulação (volume alto, 8–15 reps) → Intensificação (carga alta, 4–8 reps) → Realização (2–5 reps) → Deload.',
    evidencia: 'Bom para quem quer pico de força ou compete.',
  },
  autorregulada: {
    nome: 'Autorregulada', para: 'Todos', semanasPadrao: 6,
    desc: 'Volume e carga se ajustam pela sua prontidão do dia. O deload acontece quando a fadiga acumula, não numa data fixa.',
    evidencia: 'Igual ou melhor que percentuais fixos, desde que o RIR seja registrado com honestidade.',
  },
}

export function modeloPadrao(exp: Experiencia): ModeloPeriodizacao {
  return exp === 'iniciante' ? 'linear' : exp === 'intermediario' ? 'ondulatoria' : 'blocos'
}

/** Segunda-feira da semana de uma data */
export function inicioSemana(d = today()) {
  const dt = parseISO(d)
  const dow = (dt.getDay() + 6) % 7
  dt.setDate(dt.getDate() - dow)
  return toISO(dt)
}

export function planoSemanas(modelo: ModeloPeriodizacao, semanas: number): SemanaPlano[] {
  const n = Math.max(3, semanas)
  const trabalho = n - 1
  const deload: SemanaPlano = { fase: 'Deload', rir: 4, multSeries: 0.5, nota: 'Metade das séries, mesma carga. Recupera articulações e prepara o próximo ciclo.', deload: true }
  const rampaRir = (i: number) => Math.max(0, Math.round(3 - (3 * i) / Math.max(1, trabalho - 1)))
  const rampaVol = (i: number) => +(0.9 + (0.3 * i) / Math.max(1, trabalho - 1)).toFixed(2)
  const out: SemanaPlano[] = []
  for (let i = 0; i < trabalho; i++) {
    if (modelo === 'linear') {
      out.push({ fase: i === 0 ? 'Adaptação' : 'Progressão', rir: Math.max(1, rampaRir(i)), multSeries: 1, nota: 'Ao bater o topo da faixa em todas as séries, suba 2,5 kg (superiores) ou 5 kg (inferiores).' })
    } else if (modelo === 'ondulatoria') {
      out.push({ fase: i < trabalho / 2 ? 'Acumulação' : 'Sobrecarga', rir: rampaRir(i), multSeries: rampaVol(i), nota: 'Alterne pesado, moderado e leve entre os treinos da semana. Volume sobe aos poucos.' })
    } else if (modelo === 'blocos') {
      const acum = Math.max(1, Math.round(trabalho * 0.5))
      const inten = Math.max(1, Math.round(trabalho * 0.33))
      if (i < acum) out.push({ fase: 'Acumulação', rir: i === 0 ? 3 : 2, multSeries: +(1 + 0.1 * i).toFixed(2), reps: '8–15', nota: 'Volume alto, cargas moderadas. Foco em hipertrofia.' })
      else if (i < acum + inten) out.push({ fase: 'Intensificação', rir: 2 - Math.min(1, i - acum), multSeries: 0.85, reps: '4–8', nota: 'Menos séries, cargas mais pesadas nos básicos.' })
      else out.push({ fase: 'Realização', rir: 1, multSeries: 0.7, reps: '2–5', nota: 'Pico de força: poucas séries muito pesadas nos básicos. Acessórios leves.' })
    } else {
      out.push({ fase: 'Autorregulada', rir: 2, multSeries: 1, nota: 'Séries e carga ajustadas pela prontidão do check-in.' })
    }
  }
  out.push(deload)
  return out
}

export function periodizacaoDe(p: Profile) {
  return p.periodizacao ?? { modelo: modeloPadrao(p.experiencia), inicio: inicioSemana(p.criadoEm), semanas: MODELOS[modeloPadrao(p.experiencia)].semanasPadrao }
}

export function semanaAtual(p: Profile, data = today()) {
  const per = periodizacaoDe(p)
  const plano = planoSemanas(per.modelo, per.semanas)
  const dias = Math.max(0, daysBetween(per.inicio, data))
  const idxTotal = Math.floor(dias / 7)
  const ciclo = Math.floor(idxTotal / plano.length) + 1
  const idx = idxTotal % plano.length
  return { ...per, plano, idx, ciclo, semana: plano[idx], numero: idx + 1 }
}

/** Reinicia o ciclo para que a semana atual seja o deload */
export function deloadAgora(p: Profile) {
  const per = periodizacaoDe(p)
  const plano = planoSemanas(per.modelo, per.semanas)
  return { ...per, inicio: addDays(inicioSemana(), -7 * (plano.length - 1)) }
}

const DUP = [
  { nome: 'Pesado', reps: '4–6', rirExtra: 1 },
  { nome: 'Moderado', reps: '8–12', rirExtra: 0 },
  { nome: 'Leve', reps: '12–20', rirExtra: 0 },
]
/** Tipo de sessão no modelo ondulatório, pela ordem do treino na semana */
export function sessaoDup(treinosNaSemana: number) {
  return DUP[treinosNaSemana % 3]
}

/** Ajuste final das séries de um exercício, combinando periodização e prontidão do dia */
export function seriesAjustadas(base: number, mult: number, prontidao?: number, autorregulada = false) {
  let m = mult
  if (prontidao !== undefined) {
    if (prontidao < 35) m *= 0.5
    else if (prontidao < 55) m *= 0.75
    else if (autorregulada && prontidao >= 80) m *= 1.15
  }
  return Math.max(1, Math.round(base * m))
}
