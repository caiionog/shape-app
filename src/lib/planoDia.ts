// Plano do dia: o plano alimentar salvo vale todos os dias a partir da data em que foi salvo.
// Marcar um item no diário grava ele na refeição daquele dia (com plano: true); desmarcar apaga.
// Assim só conta como comido o que está nas refeições, e a nuvem e as conquistas não mudam.
import type { DietPlan, Meal } from './types'

/** Plano que vale para a data (o salvo, se a data for do dia em que foi salvo em diante) */
export function planoDaData(plano: DietPlan | undefined, date: string) {
  return plano && date >= plano.criadoEm ? plano : undefined
}

/** Quantos itens do plano foram marcados como comidos */
export function progressoDoPlano(plano: DietPlan | undefined, meals: Meal[]) {
  if (!plano) return undefined
  let total = 0
  let feitos = 0
  for (const pm of plano.meals) {
    const reg = meals.find((m) => m.nome === pm.nome)
    for (const it of pm.items) {
      total++
      if (reg?.items.some((x) => x.plano && x.foodId === it.foodId)) feitos++
    }
  }
  return { total, feitos }
}
