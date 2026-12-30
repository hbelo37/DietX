import test from 'node:test'
import assert from 'node:assert/strict'
import { commonFoods, createFoodItem, customFood, existingFoodItems, recentFoods, summarizeFoodNutrition, validateFoodItems } from './foodLog.js'
import { accountMealLog, logFor, removeLog, writeFoodLog, writeLog } from './mealLog.js'

const food = { source: 'usda', fdcId: 123, name: 'Cooked rice', basis: 'g', per100: { calories: 130, protein: 2.7, carbs: 28.2, fat: .3 }, portions: [{ id: 'fdc:1', label: '1 cup (150 g)', amount: 150, basis: 'g' }] }
test('measured food and verified portions scale estimates without guessing densities', () => {
  assert.deepEqual(createFoodItem(food, 150, 'g').nutrition, { calories: 195, protein: 4.1, carbs: 42.3, fat: .5 })
  assert.equal(createFoodItem(food, 2, 'fdc:1').nutrition.calories, 390)
  assert.equal(createFoodItem(food, 1, 'cup').nutrition, null)
  assert.equal(createFoodItem(food, 150, 'ml').nutrition, null)
})
test('Indian and manually entered foods remain loggable without fictional nutrition', () => {
  assert.equal(commonFoods('poha')[0].name, 'Poha')
  const item = createFoodItem(customFood('Homemade sabzi'), 1, 'bowl')
  assert.equal(item.nutrition, null)
  assert.equal(item.amountLabel, '1 bowl')
  assert.throws(() => createFoodItem(food, 0, 'g'), /positive/)
  assert.throws(() => createFoodItem(food, -1, 'g'), /positive/)
  assert.throws(() => createFoodItem(food, 1, 'invalid'), /unit/)
  assert.throws(() => validateFoodItems([]), /Add between/)
})
test('nutrition sums distinguish incomplete values from actual zeros', () => {
  const known = createFoodItem(food, 100, 'g')
  const unknown = createFoodItem(customFood('Dal'), 1, 'bowl')
  assert.deepEqual(summarizeFoodNutrition([known, unknown]), { total: known.nutrition, any: true, complete: false })
  assert.equal(summarizeFoodNutrition([unknown]).total.calories, null)
  assert.equal(summarizeFoodNutrition([known]).complete, true)
  const partial = createFoodItem({ ...food, per100: { calories: 0, protein: null } }, 100, 'g')
  assert.equal(partial.nutrition.calories, 0)
  assert.equal(partial.nutrition.protein, null)
})
test('custom additions preserve existing meal and diary across plan changes', () => {
  const now = new Date(2026, 11, 29, 10), date = '2026-12-29'
  const meal = { type: 'BREAKFAST', name: 'Idli', calories: 300, protein: 10, carbs: 50, fat: 6 }
  const plan = { startsOn: date, days: [{ day: 'Tuesday', meals: [meal] }] }
  const planned = writeLog(plan, date, meal, 'planned', '', now)
  const first = logFor(planned, date, meal.type)
  const rice = createFoodItem(food, 150, 'g')
  const next = writeFoodLog(planned, date, meal, [...existingFoodItems(first), rice], now)
  const entry = logFor(next, date, meal.type)
  assert.equal(entry.foods.length, 2)
  assert.equal(entry.foods[0].food.name, 'Idli')
  assert.equal(entry.foods[0].nutrition.calories, 300)
  assert.equal(entry.foods[1].nutrition.calories, 195)
  assert.equal(next.days, plan.days)
  assert.equal(entry.status, 'modified')
  assert.deepEqual(recentFoods([entry, entry]), [rice])
  const other = accountMealLog({ ...plan }, [{ plan_data: next }])
  assert.deepEqual(logFor(other, date, meal.type).foods, entry.foods)
  const removed = removeLog(other, date, meal.type, now)
  assert.equal(logFor(accountMealLog(removed, [{ plan_data: next }]), date, meal.type), undefined)
})
test('without a plan, custom food can still be logged on a standard meal slot', () => {
  const now = new Date(2026, 11, 29, 10), date = '2026-12-29'
  const plan = writeFoodLog({ days: [] }, date, { type: 'LUNCH' }, [createFoodItem(customFood('Rajma'), 1, 'bowl')], now)
  assert.equal(logFor(plan, date, 'LUNCH').foods[0].food.name, 'Rajma')
  assert.deepEqual(plan.days, [])
})
