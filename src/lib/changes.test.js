import test from 'node:test'
import assert from 'node:assert/strict'
import { applyChanges, fillFrom, quickChange, quickMealChange, smallIngredient } from './changes.js'
import { sampleWeek } from './sampleWeek.js'

const names = (days) => days.flatMap((day) => day.meals).map((meal) => meal.name)

test('eating out takes one meal off the plan', () => {
  const { days, changed, say } = quickChange('I’m eating out Friday', sampleWeek)
  assert.deepEqual(changed, ['4-3'])
  assert.equal(days[4].meals[3].out, true)
  assert.match(say, /^Friday dinner is off the plan/)
  assert.equal(quickChange('eating out on thu for lunch', sampleWeek).changed[0], '3-1')
})

test('a lighter day gets smaller portions', () => {
  const { days, say } = quickChange('Make Thursday lighter.', sampleWeek)
  assert.match(say, /Thursday went from 1,\d+ to 1,\d+ kcal/)
  assert.equal(days[3].meals[1].ingredients[0].amount, '50g')
  assert.equal(days[2], days[2])
})

test('a small ingredient is left out, a main one needs the AI', () => {
  const { days, leaveOut } = quickChange('No onions', sampleWeek)
  assert.deepEqual(leaveOut, ['onions'])
  assert.ok(days.every((day) => day.meals.every((meal) => meal.ingredients.every((x) => x.name !== 'Onion'))))
  assert.deepEqual(names(days), names(sampleWeek))
  assert.equal(quickChange('no paneer', sampleWeek), null)
  assert.equal(quickChange('something with more protein please', sampleWeek), null)
})

test('leaving out a main ingredient never leaves a dish with it', () => {
  const { days, changed } = applyChanges(sampleWeek, { leaveOut: ['paneer'] })
  assert.ok(changed.length > 3)
  assert.ok(!JSON.stringify(days.map((d) => d.meals.map((m) => [m.name, m.ingredients]))).toLowerCase().includes('paneer'))
})

test('a bad meal is filled with the same kind of meal, sized to match', () => {
  const bad = sampleWeek[0].meals[1]
  const { days, filled } = fillFrom(sampleWeek, (meal) => meal === bad)
  assert.deepEqual(filled, ['0-1'])
  assert.equal(days[0].meals[1].type, 'LUNCH')
  assert.ok(Math.abs(days[0].meals[1].calories - bad.calories) < 10)
})

test('one meal can be changed on its own', () => {
  const meal = sampleWeek[1].meals[1]
  assert.ok(quickMealChange('Smaller portion', meal).meal.calories < meal.calories)
  assert.ok(quickMealChange('make it bigger', meal).meal.calories > meal.calories)
  const { meal: next, say } = quickMealChange('No capsicum', meal)
  assert.ok(!next.ingredients.some((x) => x.name === 'Capsicum'))
  assert.equal(next.name, meal.name)
  assert.equal(say, 'Made without capsicum.')
  assert.equal(quickMealChange('no paneer', meal), null)
  assert.equal(quickMealChange('make it spicy', meal), null)
  assert.equal(smallIngredient(meal), 'Tomato')
})
