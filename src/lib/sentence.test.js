import test from 'node:test'
import assert from 'node:assert/strict'
import { readSentence } from './sentence.js'

test('numbers, diet, allergies and days are read', () => {
  assert.deepEqual(readSentence('2,200 kcal, 180g protein, vegetarian, no eggs, 5 days'), {
    way: 'macros', macros: { protein: 180, carbs: 217, fat: 68 }, dietType: 'vegetarian', length: 5, allergies: ['Eggs'],
  })
  assert.deepEqual(readSentence('180 protein 230 carbs 62 fat for a month').macros, { protein: 180, carbs: 230, fat: 62 })
})

test('goals and dislikes are read', () => {
  assert.deepEqual(readSentence('lose weight, no mushrooms or nuts, two weeks'), { goals: ['lose'], way: 'body', length: 14, allergies: ['Nuts'], dislikedFoods: ['Mushrooms'] })
  assert.deepEqual(readSentence('hello there'), {})
})
