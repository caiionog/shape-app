// Rascunho do treino em andamento. Fica no aparelho (localStorage) até salvar ou descartar,
// para não perder as séries se o app fechar, a tela recarregar ou a janela for fechada sem querer.
import type { Workout } from './types'

const CHAVE = 'habitus:rascunho-treino'

export function lerRascunho(): Workout | undefined {
  try {
    const v = localStorage.getItem(CHAVE)
    const w = v ? (JSON.parse(v) as Workout) : undefined
    return w && Array.isArray(w.exercises) && typeof w.date === 'string' ? w : undefined
  } catch {
    return undefined
  }
}

export function salvarRascunho(w: Workout) {
  try { localStorage.setItem(CHAVE, JSON.stringify(w)) } catch { /* sem espaço: segue sem rascunho */ }
}

export function apagarRascunho() {
  try { localStorage.removeItem(CHAVE) } catch { /* nada */ }
}
