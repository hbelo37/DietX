import test from 'node:test'
import assert from 'node:assert/strict'
import { applyMealSuggestions, logDays, logFor, logSlots, mergeDraftLogs, readDraftLogs, removeLog, samePlan, saveDraftLogs, upcomingMeals, writeLog } from './mealLog.js'

const now = new Date(2026, 11, 29, 10)
const date = '2026-12-29'
const meal = type => ({ type, name: type + ' bowl', calories: 600, ingredients: [{ name: 'Rice', amount: '100g' }] })
const day = name => ({ day: name, meals: ['BREAKFAST', 'LUNCH', 'DINNER'].map(meal) })
const make = () => ({ startsOn: '2026-12-28', days: [day('Monday'), day('Tuesday'), day('Wednesday')], listFromMeals: true, groceryList: [] })
const logged = () => { const p = make(); return writeLog(p, date, p.days[1].meals[0], 'different', 'Oats and milk', now) }

test('today is always available, future days are excluded and past dates are newest first', () => {
  const p = make()
  assert.deepEqual(logDays(p, now).map(x => x.date), [date, '2026-12-28'])
  assert.throws(() => writeLog(p, '2026-12-30', p.days[2].meals[0], 'planned', '', now), /earlier day/)
  assert.deepEqual(logDays({ ...p, startsOn: '2026-12-30' }, now), [{ index: null, date, label: 'Today' }])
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


test('today remains loggable before a plan starts, after it ends or with no plan', () => {
  for (const p of [
    { ...make(), startsOn: '2026-12-30' },
    { ...make(), startsOn: '2026-12-01' },
    { ...make(), startsOn: undefined, days: [day('Friday')] },
    { days: [] },
    { ...make(), days: [day('Monday'), { day: 'Tuesday', meals: [] }] },
  ]) {
    const today = logDays(p, now)[0]
    assert.equal(today.date, date)
    const slots = logSlots(p, date, now)
    assert.deepEqual(slots.map(x => x.type), ['BREAKFAST', 'LUNCH', 'SNACK', 'DINNER'])
    assert.ok(slots.every(x => x.unplanned))
    assert.throws(() => writeLog(p, date, slots[0], 'planned', '', now), /Describe/)
    const next = writeLog(p, date, slots[0], 'different', 'Poha', now)
    assert.equal(next.days, p.days)
    assert.equal(logFor(next, date, 'BREAKFAST').name, 'Poha')
    assert.deepEqual(upcomingMeals(next, today.index, date, now), [])
    assert.equal(logDays(next, new Date(2026, 11, 30, 10)).some(x => x.date === date), true)
  }
})
test('extra snacks and other unplanned slots do not alter the plan or earlier meals', () => {
  const p = make()
  const slots = logSlots(p, date, now)
  assert.equal(slots.find(x => x.type === 'LUNCH').unplanned, false)
  const snack = slots.find(x => x.type === 'SNACK')
  assert.equal(snack.unplanned, true)
  const next = writeLog(p, date, snack, 'different', 'Fruit and yogurt', now)
  assert.equal(next.days, p.days)
  assert.deepEqual(upcomingMeals(next, 1, date, now).map(x => x.index), [2])
  assert.equal(logSlots(p, '2026-12-30', now).length, 0)
})
test('pre-plan device logs are isolated per account and merge without duplicates', t => {
  const data = new Map()
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  } })
  t.after(() => previous ? Object.defineProperty(globalThis, 'localStorage', previous) : delete globalThis.localStorage)
  const p = { days: [] }
  const breakfast = logSlots(p, date, now)[0]
  const next = writeLog(p, date, breakfast, 'different', 'Fruit', now)
  saveDraftLogs('account-1', next.mealLog)
  assert.deepEqual(readDraftLogs('account-1'), next.mealLog)
  assert.deepEqual(readDraftLogs('account-2'), [])
  const active = logged()
  const merged = mergeDraftLogs(active, readDraftLogs('account-1'))
  assert.equal(merged.mealLog.length, 1)
  assert.equal(logFor(merged, date, 'BREAKFAST').name, 'Oats and milk')
  const transferred = mergeDraftLogs(make(), readDraftLogs('account-1'))
  assert.equal(logFor(transferred, date, 'BREAKFAST').name, 'Fruit')
  saveDraftLogs('account-1', [])
  assert.deepEqual(readDraftLogs('account-1'), [])
})
