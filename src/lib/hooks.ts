import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { db } from './db'
import { today } from './date'
import { cardioExtraDoDia, metas, pesoAtual } from './science'

export function useProfile() {
  return useLiveQuery(() => db.profile.get('me'), [], null)
}

export function useWeights() {
  return useLiveQuery(() => db.weights.orderBy('date').toArray(), [], [])
}
export function useWorkouts() {
  return useLiveQuery(() => db.workouts.orderBy('date').reverse().toArray(), [], [])
}
export function useMeals(date?: string) {
  return useLiveQuery(() => (date ? db.meals.where('date').equals(date).toArray() : db.meals.toArray()), [date], [])
}
export function useCardio() {
  return useLiveQuery(() => db.cardio.orderBy('date').reverse().toArray(), [], [])
}
export function useCheckins() {
  return useLiveQuery(() => db.checkins.orderBy('date').toArray(), [], [])
}
export function useDietPlan() {
  return useLiveQuery(() => db.dietPlans.get('atual'), [], undefined)
}

/** Metas nutricionais do dia, considerando cardio feito no dia, se a opção estiver ligada */
export function useMetasDoDia(date = today()) {
  const profile = useProfile()
  const weights = useWeights()
  const cardio = useCardio()
  return useMemo(() => {
    if (!profile) return undefined
    const peso = pesoAtual(weights, profile.pesoInicial)
    const extra = profile.somarCardio ? cardioExtraDoDia(cardio, date) : 0
    return { peso, extraCardio: extra, ...metas(profile, peso, extra) }
  }, [profile, weights, cardio, date])
}
