import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useSyncExternalStore } from 'react'
import { db } from './db'
import { today } from './date'
import { cardioExtraDoDia, metas, pesoAtual } from './science'
import { avaliar, itensGanhos } from './conquistas'
import { visualValido } from './itens'
import { assinarNuvem, estadoNuvem } from './nuvem'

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

export function useConta() {
  return useLiveQuery(() => db.conta.get('me'), [], null)
}
export function useAmigos() {
  return useLiveQuery(() => db.amigos.toArray(), [], [])
}

/**
 * Conquistas calculadas dos registros, somadas às já salvas no perfil (uma conquista
 * obtida não se perde se o treino for apagado ou o peso mudar).
 */
export function useConquistas() {
  const profile = useProfile()
  const workouts = useWorkouts()
  const weights = useWeights()
  const meals = useMeals()
  const cardio = useCardio()
  return useMemo(() => {
    if (!profile) return undefined
    const salvas = profile.conquistas ?? {}
    const estados = avaliar({ profile, workouts, weights, meals, cardio }).map((e) => {
      const d = salvas[e.conquista.id]
      return !e.obtida && d ? { ...e, obtida: true, progresso: 1, data: d } : e
    })
    const ganhos = itensGanhos(estados)
    const visual = visualValido(profile.visual, ganhos)
    const novas = estados.filter((e) => e.obtida && !salvas[e.conquista.id])
    return { estados, ganhos, visual, novas }
  }, [profile, workouts, weights, meals, cardio])
}

/** Estado da nuvem: sessão, sincronização e pedidos de amizade */
export function useNuvem() {
  return useSyncExternalStore(assinarNuvem, estadoNuvem)
}
