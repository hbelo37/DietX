import test from 'node:test'
import assert from 'node:assert/strict'
import { savedPantryProfile } from './pantryProfile.js'
import { pantryDayNames } from './plan.js'
import { dailyTarget } from './target.js'

const account = { age: 29, gender: 'Male', height: 175, weight: 75, activity: 'moderately', goals: ['maintain'], dietType: 'vegetarian', allergies: [], conditions: [], mealsPerDay: '4' }

test('older saved plan reuses account answers even without budget, asks or dates', () => {
  const details = savedPantryProfile({ days: [{ day: 'Monday' }] }, account)
  assert.equal(details.profile.age, 29)
  assert.equal(details.profile.dietType, 'vegetarian')
  assert.equal(details.profile.mealsPerDay, '4')
  assert.equal(details.profile.budget, 'moderate')
  assert.deepEqual(details.profile.allergies, [])
  assert.ok(dailyTarget(details.profile).calories)
  assert.equal(details.missingDiet || details.missingAllergies || details.missingHealth, false)
})

test('macro target from selected plan takes precedence and restrictions are not discarded', () => {
  const source = { target: { calories: 2020, protein: 100, carbs: 270, fat: 60 }, asks: { age: 28 }, dietary: { dietType: 'vegetarian', allergies: ['Soy'], conditions: ['Diabetes'] }, care: ['Existing note'] }
  const details = savedPantryProfile(source, { ...account, allergies: ['Nuts'], macros: { protein: 80, carbs: 200, fat: 55 }, medicines: ['Metformin'] })
  assert.deepEqual(details.profile.macros, { protein: 100, carbs: 270, fat: 60 })
  assert.deepEqual(details.profile.allergies, ['Nuts', 'Soy'])
  assert.ok(details.profile.conditions.includes('Diabetes'))
  assert.ok(details.profile.conditions.includes('Takes regular medicine'))
  assert.ok(details.care.includes('Existing note'))
})

test('missing safety information is requested only if unavailable', () => {
  const source = { dietary: { dietType: 'vegan' } }
  const details = savedPantryProfile(source, null)
  assert.equal(details.missingDiet, false)
  assert.equal(details.missingAllergies, true)
  assert.equal(details.missingHealth, true)
  const answered = savedPantryProfile(source, null, { pantryAllergies: ['None'], pantryHealthy: true })
  assert.equal(answered.missingAllergies || answered.missingHealth, false)
  assert.deepEqual(answered.profile.allergies, [])
})

test('current plan works without account data when its profile is known', () => {
  const details = savedPantryProfile({ asks: account, dietary: { dietType: 'vegetarian', allergies: [], conditions: [] } }, null)
  assert.equal(details.missingDiet || details.missingHealth || details.missingAllergies, false)
  assert.equal(details.profile.age, 29)
})

test('undated plans retain existing weekday labels and extend from their selected day', () => {
  const source = { days: ['Monday', 'Tuesday', 'Wednesday'].map(day => ({ day })) }
  assert.deepEqual(pantryDayNames(source, '2026-12-28', 1, 1), ['Tuesday'])
  assert.deepEqual(pantryDayNames(source, '2026-12-28', 1, 7), ['Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday', 'Monday'])
  assert.deepEqual(pantryDayNames({ ...source, startsOn: '2026-12-31' }, '2026-12-31', 1, 1), ['Friday'])
})
