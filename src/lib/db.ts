import Dexie, { type EntityTable } from 'dexie'
import type { Amigo, CardioEntry, CheckIn, Conta, DietPlan, Meal, Profile, WeightEntry, Workout } from './types'

export const db = new Dexie('shape-app') as Dexie & {
  profile: EntityTable<Profile, 'id'>
  weights: EntityTable<WeightEntry, 'id'>
  workouts: EntityTable<Workout, 'id'>
  meals: EntityTable<Meal, 'id'>
  cardio: EntityTable<CardioEntry, 'id'>
  checkins: EntityTable<CheckIn, 'date'>
  dietPlans: EntityTable<DietPlan, 'id'>
  conta: EntityTable<Conta, 'id'>
  amigos: EntityTable<Amigo, 'usuario'>
}

db.version(1).stores({
  profile: 'id',
  weights: '++id, &date',
  workouts: '++id, date',
  meals: '++id, date',
  cardio: '++id, date',
  checkins: 'date',
  dietPlans: 'id',
})
// v2: conta (cadastro) e amigos. Só tabelas novas: os dados antigos ficam como estão.
db.version(2).stores({
  conta: 'id',
  amigos: 'usuario',
})

export async function upsertWeight(date: string, kg: number) {
  const ex = await db.weights.where('date').equals(date).first()
  if (ex) await db.weights.update(ex.id!, { kg })
  else await db.weights.add({ date, kg })
}

export async function exportAll() {
  const [profile, weights, workouts, meals, cardio, checkins, dietPlans, conta, amigos] = await Promise.all([
    db.profile.toArray(), db.weights.toArray(), db.workouts.toArray(), db.meals.toArray(),
    db.cardio.toArray(), db.checkins.toArray(), db.dietPlans.toArray(), db.conta.toArray(), db.amigos.toArray(),
  ])
  return { app: 'habitus', versao: 2, exportadoEm: new Date().toISOString(), profile, weights, workouts, meals, cardio, checkins, dietPlans, conta, amigos }
}

type Backup = Awaited<ReturnType<typeof exportAll>>
/** Aceita backups da versão 1 (sem conta e amigos) */
export async function importAll(data: Omit<Backup, 'conta' | 'amigos'> & Partial<Pick<Backup, 'conta' | 'amigos'>>) {
  await db.transaction('rw', [db.profile, db.weights, db.workouts, db.meals, db.cardio, db.checkins, db.dietPlans, db.conta, db.amigos], async () => {
    await Promise.all([db.profile.clear(), db.weights.clear(), db.workouts.clear(), db.meals.clear(), db.cardio.clear(), db.checkins.clear(), db.dietPlans.clear(), db.conta.clear(), db.amigos.clear()])
    await db.conta.bulkPut(data.conta ?? [])
    await db.amigos.bulkPut(data.amigos ?? [])
    await db.profile.bulkPut(data.profile)
    await db.weights.bulkPut(data.weights)
    await db.workouts.bulkPut(data.workouts)
    await db.meals.bulkPut(data.meals)
    await db.cardio.bulkPut(data.cardio)
    await db.checkins.bulkPut(data.checkins)
    await db.dietPlans.bulkPut(data.dietPlans)
  })
}

/** Apaga todo o banco deste aparelho e volta para o começo do app */
export async function resetAll() {
  await db.delete()
  // Avisos já vistos (como o de instalar) também voltam ao começo
  try { localStorage.clear() } catch { /* sem acesso: segue */ }
  location.replace(location.pathname)
}
