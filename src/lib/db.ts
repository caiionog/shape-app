import Dexie, { type EntityTable } from 'dexie'
import type { CardioEntry, CheckIn, DietPlan, Meal, Profile, WeightEntry, Workout } from './types'

export const db = new Dexie('shape-app') as Dexie & {
  profile: EntityTable<Profile, 'id'>
  weights: EntityTable<WeightEntry, 'id'>
  workouts: EntityTable<Workout, 'id'>
  meals: EntityTable<Meal, 'id'>
  cardio: EntityTable<CardioEntry, 'id'>
  checkins: EntityTable<CheckIn, 'date'>
  dietPlans: EntityTable<DietPlan, 'id'>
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

export async function upsertWeight(date: string, kg: number) {
  const ex = await db.weights.where('date').equals(date).first()
  if (ex) await db.weights.update(ex.id!, { kg })
  else await db.weights.add({ date, kg })
}

export async function exportAll() {
  const [profile, weights, workouts, meals, cardio, checkins, dietPlans] = await Promise.all([
    db.profile.toArray(), db.weights.toArray(), db.workouts.toArray(), db.meals.toArray(),
    db.cardio.toArray(), db.checkins.toArray(), db.dietPlans.toArray(),
  ])
  return { app: 'shape', versao: 1, exportadoEm: new Date().toISOString(), profile, weights, workouts, meals, cardio, checkins, dietPlans }
}

export async function importAll(data: Awaited<ReturnType<typeof exportAll>>) {
  await db.transaction('rw', [db.profile, db.weights, db.workouts, db.meals, db.cardio, db.checkins, db.dietPlans], async () => {
    await Promise.all([db.profile.clear(), db.weights.clear(), db.workouts.clear(), db.meals.clear(), db.cardio.clear(), db.checkins.clear(), db.dietPlans.clear()])
    await db.profile.bulkPut(data.profile)
    await db.weights.bulkPut(data.weights)
    await db.workouts.bulkPut(data.workouts)
    await db.meals.bulkPut(data.meals)
    await db.cardio.bulkPut(data.cardio)
    await db.checkins.bulkPut(data.checkins)
    await db.dietPlans.bulkPut(data.dietPlans)
  })
}

export async function resetAll() {
  await db.delete()
  location.reload()
}
