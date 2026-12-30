import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeFdcFood } from './foods.js'
import handler from '../food-search.js'

test('FDC search and detail normalize verified nutrient units and weights', () => {
  const result = normalizeFdcFood({ fdcId: 123, dataType: 'Survey (FNDDS)', description: 'Rice, cooked', foodNutrients: [
    { nutrientId: 1008, unitName: 'KCAL', value: 130 }, { nutrientId: 1003, unitName: 'G', value: 2.69 },
    { nutrientId: 1005, unitName: 'G', value: 28 }, { nutrientId: 1004, unitName: 'MG', value: 100 },
  ], foodPortions: [{ amount: 1, measureUnit: { name: 'cup' }, gramWeight: 150 }, { modifier: 'guess', gramWeight: 0 }] })
  assert.deepEqual(result.per100, { calories: 130, protein: 2.69, carbs: 28, fat: null })
  assert.equal(result.portions[0].amount, 150)
  assert.equal(result.portions.length, 1)
  const drink = normalizeFdcFood({ fdcId: 456, description: 'Milk', dataType: 'Branded', servingSize: 240, servingSizeUnit: 'ml', foodNutrients: [{ nutrient: { id: 1008, unitName: 'kcal' }, amount: 60 }] })
  assert.equal(drink.basis, 'ml')
  assert.equal(drink.per100.calories, 60)
  assert.equal(drink.portions[0].basis, 'ml')
  assert.equal(normalizeFdcFood({ ...drink, description: 'Milk', dataType: 'Branded', servingSizeUnit: 'cup' }).per100, null)
})
test('food API requires sign-in, sends only query to food database, and falls back on errors', async t => {
  const old = { ...process.env }
  process.env.VITE_SUPABASE_URL = 'https://example.test'
  process.env.VITE_SUPABASE_ANON_KEY = 'example'
  process.env.USDA_API_KEY = 'test-key'
  let downstream = 0, unavailable = false
  t.mock.method(globalThis, 'fetch', async url => {
    const parsed = new URL(url)
    if (parsed.hostname === 'example.test') return { ok: true }
    assert.equal(parsed.hostname, 'api.nal.usda.gov')
    downstream++
    assert.equal(parsed.searchParams.get('query'), 'poha')
    assert.equal(parsed.searchParams.get('profile'), null)
    if (unavailable) return { ok: false }
    return { ok: true, json: async () => ({ foods: [{ fdcId: 7, description: 'Poha', dataType: 'Survey (FNDDS)', foodNutrients: [] }] }) }
  })
  t.after(() => { for (const key of ['VITE_SUPABASE_URL','VITE_SUPABASE_ANON_KEY','USDA_API_KEY','VITE_USDA_API_KEY']) { if (old[key] === undefined) delete process.env[key]; else process.env[key] = old[key] } })
  async function call(headers, body) {
    let status, value
    const res = { status(n) { status = n; return this }, json(data) { value = data } }
    await handler({ method: 'POST', headers, body }, res)
    return { status, value }
  }
  assert.equal((await call({}, { query: 'poha' })).status, 401)
  assert.equal(downstream, 0)
  const headers = { authorization: 'Bearer example' }
  assert.equal((await call(headers, { query: 'poha', profile: { secret: 'private' } })).value.foods[0].name, 'Poha')
  assert.equal(downstream, 1)
  unavailable = true
  assert.equal((await call(headers, { query: 'poha' })).value.unavailable, true)
  delete process.env.USDA_API_KEY; delete process.env.VITE_USDA_API_KEY
  assert.deepEqual((await call(headers, { query: 'poha' })).value, { foods: [], unavailable: true })
  assert.equal(downstream, 2)
})
