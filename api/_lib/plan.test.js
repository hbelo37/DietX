import test from 'node:test'
import assert from 'node:assert/strict'
import { SYSTEM_PROMPT, describeProfile, fitToTarget, markAllergens } from '../generate-plan.js'
import { checkRecipe } from '../recipe.js'
import { BadAnswerError } from './ai.js'

test('the AI gets a calorie target split by meal', () => {
  const profile = { age: 30, gender: 'Male', height: 180, weight: 80, activity: 'moderately', goals: ['maintain'], mealsPerDay: '3' }
  assert.match(describeProfile(profile), /BREAKFAST 773 kcal, LUNCH 1049 kcal, DINNER 938 kcal\nDaily target: 2760 kcal/)
  assert.match(describeProfile({ ...profile, age: 15 }), /Do not restrict calories/)
})

test('the prompt fits the free limit', () => {
  const words = Array.from({ length: 20 }, () => 'Something long')
  const longest = describeProfile({ goals: words, lovedFoods: words, dislikedFoods: words, allergies: words, conditions: words, notes: 'x '.repeat(250) })
  assert.ok((SYSTEM_PROMPT.length + longest.length) / 3.5 < 1500, String((SYSTEM_PROMPT.length + longest.length) / 3.5))
})

test('risky meals are marked and risky alternatives removed', () => {
  const plan = { days: [{ day: 'Monday', meals: [{ name: 'Tofu rice', ingredients: [{ name: 'Tofu', or: 'Paneer' }, { name: 'Rice', or: 'Quinoa' }] }, { name: 'Paneer tikka', ingredients: [{ name: 'Paneer' }] }] }] }
  const [safe, risky] = markAllergens(plan, ['Dairy']).days[0].meals
  assert.equal(safe.allergens, undefined)
  assert.equal(safe.ingredients[0].or, undefined)
  assert.equal(safe.ingredients[1].or, 'Quinoa')
  assert.deepEqual(risky.allergens, ['Dairy'])
})

test('a recipe needs steps', () => {
  assert.deepEqual(checkRecipe({ steps: ['1. Heat oil.', 'Serve.'], tip: 'Rest it.' }), { steps: ['Heat oil.', 'Serve.'], tip: 'Rest it.' })
  assert.throws(() => checkRecipe({ steps: 'Cook' }), BadAnswerError)
})

test('portions are resized to reach the target', () => {
  const day = { day: 'Monday', meals: [{ name: 'A', calories: 999, protein: 50, carbs: 50, fat: 10, ingredients: [{ name: 'Rice', amount: '100g' }, { name: 'Eggs', amount: '2' }, { name: 'Salt', amount: 'a pinch' }, 'Mint'] }] }
  const [meal] = fitToTarget({ days: [day] }, { calories: 735 }).days[0].meals
  assert.equal(meal.calories, 735)
  assert.equal(meal.protein, 75)
  assert.deepEqual(meal.ingredients.map((i) => i.amount ?? i), ['150g', '3', 'a pinch', 'Mint'])
  assert.equal(fitToTarget({ days: [day] }, { calories: 500 }).days[0].meals[0].ingredients[0].amount, '100g')
  assert.equal(fitToTarget({ days: [day] }, { why: 'x' }).days[0], day)
})
