import test from 'node:test'
import assert from 'node:assert/strict'
import { pantryNotice, pantryWarnings } from './pantry.js'

const regular = { day: 'Tuesday', meals: [] }
const pantryDay = { day: 'Monday', pantry: { warnings: [
  'Monday: no personalized nutrition target is available.',
  'Quantities were not given for some ingredients; check that you have enough.',
  'Monday: estimated protein differs from your target.',
] } }

test('only a selected pantry day has a notice, rather than the whole week', () => {
  assert.equal(pantryNotice([regular]), '')
  assert.equal(pantryNotice([pantryDay]), 'Pantry plan may not meet your nutrition goals. Check estimated quantities.')
})

test('multiple per-day warnings collapse into one concise notice without losing saved details', () => {
  const second = { day: 'Wednesday', pantry: { warnings: ['Wednesday: estimated carbs differs from your target.', 'Quantities were not given for some ingredients; check that you have enough.'] } }
  assert.equal(pantryNotice([pantryDay, second]), pantryNotice([pantryDay]))
  assert.equal(pantryWarnings([pantryDay, second]).length, 4)
})

test('stock estimates alone do not falsely claim a goal mismatch', () => {
  assert.equal(pantryNotice([{ pantry: { warnings: ['Quantities were not given for some ingredients; check that you have enough.'] } }]), 'Pantry-based meals. Check estimated quantities.')
  assert.equal(pantryNotice([{ pantry: { warnings: [] } }]), 'Pantry-based meals.')
})
