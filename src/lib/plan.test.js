import test from 'node:test'
import assert from 'node:assert/strict'
import { firstDay, groceriesOf, tradeDays, upNext, weekCount, whereIsToday, withMeal } from './plan.js'
import { sampleWeek } from './sampleWeek.js'
import { whyThisMeal } from './why.js'

const plan = { days: sampleWeek, listFromMeals: true, length: 14, startsOn: '2026-12-28', groceryList: [] }

test('plans start today, or tomorrow after mid-afternoon', () => {
  assert.equal(firstDay(new Date(2026, 11, 31, 9)), '2026-12-31')
  assert.equal(firstDay(new Date(2026, 11, 31, 18)), '2027-01-01')
})

test('today is found from the dates', () => {
  assert.deepEqual(whereIsToday(plan, new Date(2026, 11, 30, 8)), { when: 'during', index: 2 })
  assert.equal(whereIsToday(plan, new Date(2026, 11, 27)).when, 'before')
  assert.equal(whereIsToday(plan, new Date(2027, 0, 4)).when, 'after')
  assert.equal(weekCount(plan), 2)
  assert.ok(upNext({ ...plan, startsOn: undefined }))
})

test('meals can trade days, and eating out empties the list', () => {
  const next = tradeDays(plan, 0, 1, 3)
  assert.equal(next.days[0].meals[3], sampleWeek[1].meals[3])
  assert.equal(next.days[1].meals[3], sampleWeek[0].meals[3])
  const amount = (p) => Number.parseInt(groceriesOf(p, 0).find((x) => x.item === 'Bhindi').amount)
  assert.equal(amount(plan) - amount(withMeal(plan, 0, 3, { ...sampleWeek[0].meals[3], out: true })), 140)
})

test('an older plan’s own list follows a change', () => {
  const old = { days: sampleWeek, groceryList: [{ item: 'Bhindi', amount: '260g' }] }
  assert.equal(withMeal(old, 0, 3, { ...sampleWeek[0].meals[3], out: true }).groceryList[0].amount, '120g')
})

test('reasons come from the plan', () => {
  const why = whyThisMeal({ ...plan, asks: { lovedFoods: ['Chicken'] } }, 0, 3).join('|')
  assert.match(why, /44g of protein/)
  assert.match(why, /chicken, one of the foods you love/)
})
