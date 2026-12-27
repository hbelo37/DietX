import test from 'node:test'
import assert from 'node:assert/strict'
import { addUp, byAisle, forPeople, swapGroceries } from './groceries.js'

const meal = (...pairs) => ({ ingredients: pairs.map(([name, amount]) => ({ name, amount })) })

test('a swap updates the shopping list', () => {
  const list = [{ item: 'Paneer', amount: '300g' }, { item: 'Rice', amount: '65g' }, { item: 'Eggs', amount: '6' }, { item: 'Salt' }]
  const next = swapGroceries(list, meal(['paneer', '100g'], ['Rice', '65g'], ['Eggs', '2 eggs']), meal(['Paneer', '50g'], ['Spinach', '80g'], ['Salt', undefined]))
  assert.deepEqual(next, [{ item: 'Paneer', amount: '250g' }, { item: 'Eggs', amount: '4' }, { item: 'Salt' }, { item: 'Spinach', amount: '80g' }])
  assert.equal(list[0].amount, '300g')
})

test('an ingredient in both meals stays on the list', () => {
  assert.deepEqual(swapGroceries([{ item: 'Rice', amount: '65g' }], meal(['Rice', '65g']), meal(['Rice', '40g'])), [{ item: 'Rice', amount: '40g' }])
})

test('items are grouped by aisle', () => {
  const groups = Object.fromEntries(byAisle(['Toor dal', 'Green beans', 'Chicken breast', 'Olive oil', 'Curd', 'Garam masala', 'Red bell pepper', 'Dragon X'].map(item => ({ item }))).map(([a, g]) => [a, g.map(x => x.item).join()]))
  assert.deepEqual(groups, {
    'Vegetables and fruit': 'Green beans,Red bell pepper', 'Meat, fish and eggs': 'Chicken breast', Dairy: 'Curd',
    'Grains, pulses and nuts': 'Toor dal', 'Oils, spices and extras': 'Olive oil,Garam masala', Other: 'Dragon X',
  })
})

test('the list adds up every meal', () => {
  const days = [{ meals: [meal(['Paneer', '100g'], ['Egg', '2'], ['Water', '200ml']), meal(['paneer', '50.5 g'], ['Salt', 'a pinch'])] }, { meals: [meal(['Eggs', '3 eggs'], ['Curd', '100g'], ['Curd', '1 bowl'])] }]
  assert.deepEqual(addUp(days), [{ item: 'Paneer', amount: '150.5g' }, { item: 'Egg', amount: '5' }, { item: 'Salt' }, { item: 'Curd', amount: '100g + 1 bowl' }])
})

test('amounts grow with the number of people', () => {
  assert.equal(forPeople('150g', 3), '450g')
  assert.equal(forPeople('1340g', 1), '1.34kg')
  assert.equal(forPeople('1/2 cup', 1), '1/2 cup')
  assert.equal(forPeople('100g + 1 bowl', 2), '200g + 2 bowl')
  assert.equal(forPeople('1/2 cup', 2), '1/2 cup × 2')
  assert.equal(forPeople(undefined, 2), undefined)
})
