import test from 'node:test'
import assert from 'node:assert/strict'
import { findAllergens } from './allergens.js'

const meal = (name, ...ingredients) => ({ name, description: '', ingredients: ingredients.map((n) => ({ name: n, amount: '1g' })) })

test('finds allergens in the name or ingredients', () => {
  const cases = [
    [meal('Salad', 'Walnuts'), 'Nuts'], [meal('Thai satay'), 'Nuts'], [meal('Curry', 'Paneer'), 'Dairy'],
    [meal('Stir fry', 'Soy sauce'), 'Gluten'], [meal('Stir fry', 'Soy sauce'), 'Soy'], [meal('Veg omelette'), 'Eggs'],
    [meal('Bowl', 'Prawns'), 'Shellfish'], [meal('Bowl', 'Salmon'), 'Fish'], [meal('Dip', 'Tahini'), 'Sesame'],
    [meal('Bowl', 'Sweetcorn'), 'Corn'], [meal('Wrap', 'Whole wheat roti'), 'Wheat'], [meal('Bowl', 'Mustard seeds'), 'mustard'],
    [meal('Latte', 'Almond milk'), 'Nuts'], [meal('Bowl', 'Peanuts'), 'peanut'], [meal('Curry', 'Ghee'), 'milk'],
    [meal('Bowl', 'Prawns'), 'seafood'], [meal('Salad', 'Strawberries', 'Kiwis'), 'kiwi'],
  ]
  for (const [m, allergy] of cases) assert.deepEqual(findAllergens(m, [allergy]), [allergy], `${m.name} / ${allergy}`)
})

test('allows safe look-alikes', () => {
  const cases = [
    [meal('Curry', 'Coconut milk', 'Nutmeg', 'Butternut squash'), ['Nuts', 'Dairy']],
    [meal('Baked eggplant'), ['Eggs']], [meal('Pad thai', 'Rice noodles'), ['Gluten', 'Wheat']],
    [meal('Toastie', 'Gluten-free bread'), ['Gluten']], [meal('Snack', 'Peanut butter'), ['Dairy']],
    [meal('Nut-free granola'), ['Nuts']],
  ]
  for (const [m, allergies] of cases) assert.deepEqual(findAllergens(m, allergies), [], m.name)
})
