import test from 'node:test'
import assert from 'node:assert/strict'
import { goalOf, highlightsOf, insightsOf, lovedIn, quickGoals, worthTrying } from './insights.js'
import { sampleWeek } from './sampleWeek.js'

const plan = (dietary = {}, asks = {}) => ({ days: sampleWeek, listFromMeals: true, target: { calories: 1250, protein: 100, carbs: 120, fat: 40 }, dietary: { allergies: [], conditions: [], ...dietary }, asks })

test('the goal says how the plan helps', () => {
  const body = { age: 30, gender: 'Male', height: 175, weight: 80, activity: 'sedentary' }
  const { name, text } = goalOf(plan({}, { ...body, goals: ['lose', 'energy'] }))
  assert.equal(name, 'Lose weight')
  assert.match(text, /kcal under what we estimate you use/)
  assert.equal(goalOf(plan()).name, 'Hit your daily numbers')
})

test('loved foods are counted from the meals', () => {
  assert.deepEqual(lovedIn(plan({}, { lovedFoods: ['Paneer', 'Eggs', 'Mango'] }), 0), { loved: ['Paneer', 'Eggs', 'Mango'], found: ['Paneer', 'Eggs'], missing: ['Mango'] })
  assert.deepEqual(insightsOf(plan({}, { lovedFoods: ['Paneer', 'Mango'] }), 0)[0], ['1 of 2', 'foods you love is in this week: paneer'])
  assert.deepEqual(insightsOf({ days: [] }, 0), [])
})

test('a disliked food is only suggested when it is safe', () => {
  assert.equal(worthTrying(plan({ dislikedFoods: ['Cake', 'Beetroot'] }), 0).food, 'beetroot')
  assert.equal(worthTrying(plan({ dislikedFoods: ['Tuna'], allergies: ['Fish'] }), 0), null)
  assert.equal(worthTrying(plan({ dislikedFoods: ['Tuna'], dietType: 'vegetarian' }), 0), null)
  assert.equal(worthTrying(plan({ dislikedFoods: ['Beetroot'], conditions: ['Kidney disease'] }), 0), null)
})

test('exercise is not suggested to someone with a health condition', () => {
  assert.ok(quickGoals(plan({}, { goals: ['lose'] }), 0).some((x) => /walk/.test(x)))
  assert.ok(!quickGoals(plan({ conditions: ['Pregnant'] }, { goals: ['lose', 'muscle'] }), 0).some((x) => /walk|strength/.test(x)))
})

test('highlights point at the right meals', () => {
  const meal = (prepTime, protein, name, out) => ({ prepTime, protein, ingredients: [{ name }, { name: 'Onion' }], out })
  const days = [{ meals: [meal('10 min', 35, 'Paneer'), meal('30 min', 12, 'paneer')] }, { meals: [meal('15 min', 8, 'Paneer'), meal('5 min', 40, 'Rice', true), meal('40 min', 9, 'Rice')] }]
  assert.deepEqual(highlightsOf(days), [
    { label: 'ready in 15 min', at: ['0-0', '1-0'] },
    { label: 'with 30g+ protein', at: ['0-0'] },
    { label: 'with paneer', at: ['0-0', '0-1', '1-0'] },
  ])
  assert.deepEqual(highlightsOf([]), [])
})
