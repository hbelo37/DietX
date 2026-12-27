import test from 'node:test'
import assert from 'node:assert/strict'
import { findAllergens } from '../../api/_lib/allergens.js'
import { careFor, medicineOf, withCare } from './care.js'

test('a medicine becomes a food rule, and its name goes no further', () => {
  const { profile, care } = withCare({ allergies: ['Nuts'], conditions: [], medicines: ['Warfarin 5mg', 'Somethingol'], supplements: ['None'] })
  assert.deepEqual(profile.allergies, ['Nuts', 'Grapefruit', 'Cranberry'])
  assert.deepEqual(profile.conditions, ['Takes regular medicine', 'Keep leafy greens about the same every day'])
  assert.ok(!/warfarin|somethingol/i.test(JSON.stringify({ profile, care })))
  assert.match(care.at(-1), /no food advice for some/)
  assert.deepEqual(findAllergens({ name: 'Grapefruit salad' }, profile.allergies), ['Grapefruit'])
})

test('rules fit what the server accepts', () => {
  const { rules, avoid } = careFor({ medicines: ['warfarin', 'phenelzine', 'ramipril', 'insulin'] })
  assert.ok(rules.every((rule) => rule.length <= 60), rules.join())
  assert.ok(avoid.length < 15)
})

test('supplements are checked against medicines', () => {
  assert.match(careFor({ medicines: ['Thyronorm'], supplements: ['Iron'] }).notes.join(' '), /4 hours apart/)
  assert.match(careFor({ supplements: ["St John's wort"] }).notes[0], /pharmacist/)
  assert.deepEqual(careFor({ supplements: ['Whey protein'] }).notes, [])
  assert.match(careFor({ supplements: ['Creatine'], conditions: ['Kidney disease'] }).notes[0], /pharmacist/)
  assert.equal(medicineOf('metformin 500mg twice a day'), 'Metformin')
})
