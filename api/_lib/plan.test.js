import test from 'node:test'
import assert from 'node:assert/strict'
import { SYSTEM_PROMPT, checkPlan, describeProfile, fitToTarget, markAllergens, replaceRisky } from '../generate-plan.js'
import { checkRecipe } from '../recipe.js'
import { readChange } from '../change-meal.js'
import { checkChanges } from '../change-week.js'
import { pickSafe } from '../regenerate-meal.js'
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

test('known macros go straight to the AI', () => {
  assert.match(describeProfile({ macros: { protein: 180, carbs: 230, fat: 62 }, mealsPerDay: '3' }), /Daily target: 2198 kcal, 180g protein, 230g carbs, 62g fat/)
})

test('days are named as asked, and missing days are caught', () => {
  const meals = [{ name: 'Dal' }]
  assert.deepEqual(checkPlan({ days: [{ meals }, { day: 'x', meals }, { meals }] }, ['Friday', 'Saturday']).days.map((d) => d.day), ['Friday', 'Saturday'])
  assert.throws(() => checkPlan({ days: [{ meals }] }), BadAnswerError)
})

test('a risky meal becomes a safe one of the same kind', () => {
  const dish = (name, type = 'LUNCH') => ({ name, type, calories: 400, protein: 20, carbs: 50, fat: 13, ingredients: [{ name, amount: '100g' }] })
  const plan = markAllergens({ days: [{ day: 'Monday', meals: [dish('Paneer tikka')] }, { day: 'Tuesday', meals: [dish('Rajma')] }] }, ['Dairy'])
  const { days, replaced } = replaceRisky(plan)
  assert.equal(replaced, 1)
  assert.equal(days[0].meals[0].name, 'Rajma')
  assert.deepEqual(replaceRisky(markAllergens({ days: [{ day: 'Monday', meals: [dish('Paneer tikka')] }] }, ['Dairy'])).days[0].meals[0].allergens, ['Dairy'])
})

test('swaps are safe and sized to the old meal', () => {
  const meals = [{ name: 'Egg curry', protein: 20, carbs: 20, fat: 10, ingredients: [{ name: 'Eggs', amount: '2' }] }, { name: 'Dal', protein: 20, carbs: 50, fat: 10, ingredients: [{ name: 'Toor dal', amount: '60g' }] }, null]
  const safe = pickSafe(meals, ['Eggs'], 555)
  assert.deepEqual(safe.map((m) => [m.name, m.calories, m.ingredients[0].amount]), [['Dal', 555, '90g']])
})

test('only known and safe changes are applied', () => {
  const answer = { changes: [{ day: 'Monday', do: 'explode' }, { day: 'Friday', meal: 'DINNER', do: 'skip' }, { day: 'Monday', meal: 'LUNCH', do: 'replace', new: { name: 'Egg rice', ingredients: [] } }], leaveOut: ['onion'] }
  const { changes, leaveOut, refused } = checkChanges(answer, ['Eggs'])
  assert.deepEqual([changes.length, leaveOut, refused], [1, ['onion'], 1])
})

test('a changed meal is safe, or not used', () => {
  const dish = { name: 'Tofu bhurji', calories: 1, protein: 30, carbs: 40, fat: 10, ingredients: [{ name: 'Tofu', amount: '150g' }] }
  const { meal, say } = readChange({ meal: dish }, 'LUNCH', ['Eggs'])
  assert.deepEqual([meal.type, meal.calories, say], ['LUNCH', 370, 'It is now Tofu bhurji.'])
  assert.throws(() => readChange({ meal: dish }, 'LUNCH', ['Soy']), BadAnswerError)
  assert.deepEqual(readChange({ meal: null, note: 'That is not about food.' }, 'LUNCH', []), { meal: null, say: 'That is not about food.' })
})
