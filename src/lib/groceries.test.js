import test from 'node:test'
import assert from 'node:assert/strict'
import { byAisle, swapGroceries } from './groceries.js'

const meal = (...pairs) => ({ ingredients: pairs.map(([name, amount]) => ({ name, amount })) })

test('a swap updates the shopping list', () => {
  const list = [{ item: 'Paneer', amount: '300g' }, { item: 'Rice', amount: '65g' }, { item: 'Eggs', amount: '6' }, { item: 'Salt' }]
  const next = swapGroceries(list, meal(['paneer', '100g'], ['Rice', '65g'], ['Eggs', '2 eggs']), meal(['Paneer', '50g'], ['Spinach', '80g'], ['Salt', undefined]))
  assert.deepEqual(next, [{ item: 'Paneer', amount: '250g' }, { item: 'Eggs', amount: '6' }, { item: 'Salt' }, { item: 'Spinach', amount: '80g' }])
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
