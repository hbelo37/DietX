import test from 'node:test'
import assert from 'node:assert/strict'
import handler, { validateAdaptations } from '../adapt-meals.js'

const dietary = { dietType: 'vegetarian', allergies: ['Nuts'], conditions: [] }
const old = { type: 'LUNCH', name: 'Rice bowl', ingredients: [{ name: 'Rice', amount: '100g' }], calories: 500, protein: 25, carbs: 55, fat: 20, fiber: 6 }
const upcoming = [{ index: 1, meal: old }]
const m = { ...old, name: 'Lentil bowl', ingredients: [{ name: 'Lentils', amount: '150g' }, { name: 'Rice', amount: '100g' }], prepTime: 20 }
const logged = [{ type: 'BREAKFAST', status: 'different', name: 'Oats' }]
const changes = (meal = m, index = 1) => ({ changes: [{ index, meal }] })
test('valid changes preserve meal nutrition, type and provide a specific reason', () => {
  const out = validateAdaptations(changes(), upcoming, dietary, logged)
  assert.equal(out.length, 1)
  assert.equal(out[0].meal.type, 'LUNCH')
  assert.equal(out[0].previousName, 'Rice bowl')
  assert.match(out[0].reason, /Lentils.*breakfast log/)
  assert.equal(validateAdaptations({ changes: [...changes().changes, ...changes().changes] }, upcoming, dietary).length, 1)
})
test('reject compensatory, implausible, allergy-conflicting or non-substantive changes', () => {
  for (const invalid of [
    { ...m, calories: 200 }, { ...m, protein: 1 }, { ...m, fat: 80 }, { ...m, calories: 1000 },
    { ...m, ingredients: [{ name: 'Peanuts', amount: '20g' }] },
    { ...m, ingredients: [{ name: 'Chicken', amount: '100g' }] },
    { ...m, ingredients: [{ name: 'Lentils', amount: '0g' }] },
    { ...m, ingredients: [{ name: 'Lentils', amount: '100kg' }] },
    { ...m, ingredients: [{ name: 'Rice', amount: '150g' }, { name: 'Salt', amount: '2g' }] },
    { ...m, ingredients: [{ name: 'Oats', amount: '100g' }] },
    { ...m, name: 'Detox meal' },
  ]) assert.deepEqual(validateAdaptations(changes(invalid), upcoming, dietary, logged), [])
  assert.deepEqual(validateAdaptations(changes(m, 3), upcoming, dietary), [])
})
test('authenticated endpoint only calls AI for eligible plans; log changes remain non-compensatory', async t => {
  process.env.GROQ_API_KEY = 'test'
  process.env.VITE_SUPABASE_URL = 'https://test.supabase.co'
  process.env.VITE_SUPABASE_ANON_KEY = 'test'
  let requests = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/auth/v1/user')) return Response.json({ id: 'test-user' })
    requests.push(JSON.parse(options.body))
    return Response.json({ choices: [{ message: { content: JSON.stringify(changes()) } }] })
  })
  const post = body => handler({ method: 'POST', headers: { authorization: 'Bearer token' }, body: { age: 30, logged, upcoming, dietary, dailyCalories: 1900, ...body } }, {
    status(code) { this.code = code; return this }, json(data) { return { code: this.code, data } },
  })
  for (const body of [{ age: 16, adultConfirmed: true }, { age: undefined }, { pantry: true }, { dailyCalories: 1000 }, { dietary: { ...dietary, conditions: ['Diabetes'] } }, { logged: [{ status: 'planned' }] }]) {
    assert.deepEqual((await post(body)).data.changes, [])
  }
  assert.equal(requests.length, 0)
  const result = await post({})
  assert.equal(result.code, 200)
  assert.equal(result.data.changes.length, 1)
  assert.equal(requests.length, 1)
  assert.match(requests[0].messages[0].content, /Do not calculate remaining calories/)
})
