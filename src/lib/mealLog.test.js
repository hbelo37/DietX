import test from 'node:test'
import assert from 'node:assert/strict'
import { applyMealSuggestions, logDays, logFor, removeLog, samePlan, upcomingMeals, writeLog } from './mealLog.js'

const now = new Date(2026, 11, 29, 10)
const date = '2026-12-29'
const meal = type => ({ type, name: type + ' bowl', calories: 600, ingredients: [{ name: 'Rice', amount: '100g' }] })
const day = name => ({ day: name, meals: ['BREAKFAST', 'LUNCH', 'DINNER'].map(meal) })
const make = () => ({ startsOn: '2026-12-28', days: [day('Monday'), day('Tuesday'), day('Wednesday')], listFromMeals: true, groceryList: [] })
const logged = () => { const p = make(); return writeLog(p, date, p.days[1].meals[0], 'different', 'Oats and milk', now) }

test('only today and past plan days can be recorded, newest first', () => {
  const p = make()
  assert.deepEqual(logDays(p, now).map(x => x.date), [date, '2026-12-28'])
  assert.throws(() => writeLog(p, '2026-12-30', p.days[2].meals[0], 'planned', '', now), /earlier day/)
  assert.deepEqual(logDays({ ...p, startsOn: '2026-12-30' }, now), [])
  assert.deepEqual(logDays({ ...p, startsOn: undefined }, now).map(x => x.date), [date])
})
test('logs preserve planned meals and support edit and removal', () => {
  const p = make()
  const m = p.days[1].meals[0]
  const next = writeLog(p, date, m, 'planned', '', now)
  assert.equal(next.days, p.days)
  assert.equal(logFor(next, date, 'breakfast').name, m.name)
  assert.throws(() => writeLog(next, date, m, 'modified', ' ', now), /Describe/)
  const edited = writeLog(next, date, m, 'modified', 'Oats', now)
  assert.equal(edited.mealLog.length, 1)
  assert.equal(logFor(edited, date, m.type).name, 'Oats')
  assert.equal(removeLog(edited, date, m.type).mealLog.length, 0)
})
test('future suggestions exclude past slots, eating-out slots, logged slots and pantry days', () => {
  const p = logged()
  assert.deepEqual(upcomingMeals(p, 1, date, now).map(x => x.index), [1, 2])
  assert.deepEqual(upcomingMeals(p, 1, date, new Date(2026, 11, 29, 16)).map(x => x.index), [2])
  assert.deepEqual(upcomingMeals(p, 0, '2026-12-28', now), [])
  const later = writeLog(p, date, p.days[1].meals[2], 'planned', '', now)
  assert.deepEqual(upcomingMeals(later, 1, date, now), [])
  p.days[1].meals[1].out = true
  assert.deepEqual(upcomingMeals(p, 1, date, now).map(x => x.index), [2])
  p.days[1].pantry = {}
  assert.deepEqual(upcomingMeals(p, 1, date, now), [])
})
test('acceptance updates only eligible meal slots and retains the meal log', () => {
  const p = logged()
  const suggestion = { index: 1, previousName: p.days[1].meals[1].name, meal: { ...meal('LUNCH'), name: 'Lentil bowl' }, reason: 'More variety' }
  const next = applyMealSuggestions(p, 1, date, [suggestion], now)
  assert.equal(next.days[1].meals[1].name, 'Lentil bowl')
  assert.equal(next.days[1].meals[1].logReason, 'More variety')
  assert.equal(next.days[1].meals[0], p.days[1].meals[0])
  assert.equal(next.days[1].meals[2], p.days[1].meals[2])
  assert.equal(next.days[0], p.days[0])
  assert.equal(next.days[2], p.days[2])
  assert.equal(next.mealLog, p.mealLog)
  assert.throws(() => applyMealSuggestions(next, 1, date, [suggestion], now), /changed/)
  assert.throws(() => applyMealSuggestions(p, 1, date, [suggestion, suggestion], now), /changed/)
  assert.throws(() => applyMealSuggestions(p, 1, date, [suggestion], new Date(2026, 11, 29, 16)), /changed/)
})

test('round-trip JSON key ordering does not produce a false stale-plan conflict', () => {
  assert.equal(samePlan({ a: [{ b: 1, a: 2 }], z: true }, { z: true, a: [{ a: 2, b: 1 }] }), true)
  assert.equal(samePlan({ a: [{ b: 2 }] }, { a: [{ b: 1 }] }), false)
})
