import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assertPantryProfile, auditInventory, filterSuggestions, prepareInventory, validatePantryPlan } from './pantry.js'
import { mergePantry, normalizePantry, pantryAmount } from '../../src/lib/pantry.js'
import { groceriesOf, withDays } from '../../src/lib/plan.js'
import { fullProfile } from '../../src/lib/answers.js'
import pantryHandler from '../pantry-plan.js'

const profile = { age: 32, budget: 'moderate', dietType: 'vegetarian', allergies: [], conditions: [], mealsPerDay: '3', macros: { protein: 90, carbs: 240, fat: 60 } }
const target = assertPantryProfile(profile)
const base = [{ name: 'Rice', amount: '1kg' }, { name: 'Lentils', amount: '1kg' }, { name: 'Olive oil', amount: '500g' }, { name: 'Spinach', amount: '' }]
const meal = type => ({ type, name: 'Rice and lentils', ingredients: [{ name: 'Rice', amount: '100g' }, { name: 'Lentils', amount: '80g' }, { name: 'Olive oil', amount: '15g' }, { name: 'Spinach', amount: '50g' }], calories: 620, protein: 30, carbs: 80, fat: 20, fiber: 12, prepTime: 20 })
const day = () => ({ meals: ['BREAKFAST', 'LUNCH', 'DINNER'].map(meal) })

test('normalizes pantry units and rejects duplicates and invalid amounts', () => {
  assert.deepEqual(pantryAmount('1.5kg'), { value: 1500, unit: 'g' })
  assert.deepEqual(pantryAmount('1 l'), { value: 1000, unit: 'ml' })
  assert.deepEqual(pantryAmount('3 pieces'), { value: 3, unit: 'pc' })
  assert.equal(pantryAmount('a bowl'), null)
  assert.throws(() => normalizePantry([{ name: 'Rice', amount: '0g' }]), /positive quantity/)
  assert.throws(() => normalizePantry([{ name: 'Rice' }, { name: ' rice ' }]), /unique/)
  assert.deepEqual(mergePantry(base, [{ name: 'rice', amount: '250g' }])[0], { name: 'Rice', amount: '1250g' })
  assert.throws(() => mergePantry(base, [{ name: 'Rice', amount: '1l' }]), /same unit/)
})

test('filters unavailable or restricted suggestions and excludes restricted inventory', () => {
  const vegan = { ...profile, dietType: 'vegan', allergies: ['Soy'] }
  const { inventory, excluded } = prepareInventory([...base, { name: 'Paneer' }, { name: 'Tofu' }, { name: 'Chicken' }], [], vegan)
  assert.equal(excluded.length, 3)
  assert.equal(inventory.length, 4)
  assert.deepEqual(filterSuggestions([{ name: 'Paneer' }, { name: 'Tofu' }, { name: 'Chickpeas', amount: '300g' }, { name: 'Rice', amount: '1l' }], inventory, vegan).map(x => x.name), ['Chickpeas'])
})

test('validates exact approved ingredients and positive compatible quantities over the full week', () => {
  const { original, inventory } = prepareInventory(base, [], profile)
  const valid = validatePantryPlan({ days: [day()] }, ['Monday'], profile, inventory, original, target)
  assert.equal(valid.days.length, 1)
  assert.equal(valid.days[0].meals[0].ingredients[0].name, 'Rice')
  assert.ok(valid.days[0].pantry.warnings.some(x => x.includes('Quantities')))
  assert.deepEqual(valid.days[0].pantry.shopping, [])
  const bad = day(); bad.meals[0].ingredients.push({ name: 'Butter', amount: '5g' })
  assert.throws(() => validatePantryPlan({ days: [bad] }, ['Monday'], profile, inventory, original, target), /unapproved/)
  assert.throws(() => validatePantryPlan({ days: Array.from({ length: 7 }, day) }, ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'], profile, inventory, original, target), /exceeded/)
  const units = day(); units.meals[0].ingredients[0].amount = '100ml'
  assert.throws(() => validatePantryPlan({ days: [units] }, ['Monday'], profile, inventory, original, target), /unit/)
})

test('approved top-ups are allocated to shopping only when stock runs out', () => {
  const originalBase = base.map(x => x.name === 'Rice' ? { ...x, amount: '200g' } : x)
  const { original, inventory } = prepareInventory(originalBase, [{ name: 'Rice', amount: '100g' }], profile)
  const { days } = validatePantryPlan({ days: [day()] }, ['Monday'], profile, inventory, original, target)
  assert.deepEqual(days[0].pantry.shopping, [{ name: 'Rice', amount: '100g' }])
  const old = { listFromMeals: true, days: [{ day: 'Monday', meals: [] }, { day: 'Tuesday', meals: [{ ingredients: [{ name: 'Apple', amount: '1' }] }] }] }
  const next = withDays(old, 0, days)
  assert.equal(next.days[1], old.days[1])
  assert.deepEqual(groceriesOf(next, 0), [{ item: 'Rice', amount: '100g' }, { item: 'Apple', amount: '1' }])
})

test('incomplete, severely inadequate or restricted diets cannot be accepted', () => {
  assert.throws(() => assertPantryProfile({ ...profile, age: 16 }), /not available/)
  assert.throws(() => assertPantryProfile({ ...profile, conditions: ['Kidney disease'] }), /not available/)
  const { original, inventory } = prepareInventory(base, [], profile)
  const bad = day(); bad.meals = bad.meals.map(m => ({ ...m, calories: 100, protein: 5, carbs: 13, fat: 3 }))
  assert.throws(() => validatePantryPlan({ days: [bad] }, ['Monday'], profile, inventory, original, target), /balanced/)
  assert.throws(() => validatePantryPlan({ days: [{ meals: [meal('LUNCH')] }] }, ['Monday'], profile, inventory, original, target), /every meal/)
})

test('pantry inputs are not sent as ordinary profile preferences', () => {
  const p = fullProfile({ dietType: 'vegan', pantryIngredients: base, pantryDuration: 1, pantryResume: true })
  assert.ok(!Object.keys(p).some(key => key.startsWith('pantry')))
  assert.equal(p.dietType, 'vegan')
})


test('collects stock shortfalls together and suggests only the missing quantity', () => {
  const candidate = day(); candidate.meals[0].ingredients.push({ name: 'Apple', amount: '2 pcs' })
  const audit = auditInventory([candidate], base.map(x => x.name === 'Rice' ? { ...x, amount: '200g' } : x), profile)
  assert.deepEqual(audit.suggestions.map(({ name, amount }) => [name, amount]), [['Rice', '100g'], ['Apple', '2 pcs']])
  assert.equal(audit.gaps.length, 2)
})

test('authenticated endpoint asks before using additions and rechecks an approved plan', async t => {
  process.env.GROQ_API_KEY = 'test'
  process.env.VITE_SUPABASE_URL = 'https://test.supabase.co'
  process.env.VITE_SUPABASE_ANON_KEY = 'test'
  let aiResult = { days: [], gaps: ['More variety is needed'], suggestions: [{ name: 'Apple', amount: '2 pcs', reason: 'Variety' }] }
  let sent
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/auth/v1/user')) return Response.json({ id: 'test-user' })
    sent = JSON.parse(options.body)
    return Response.json({ choices: [{ message: { content: JSON.stringify(aiResult) } }] })
  })
  const post = async body => {
    const res = { status(code) { this.code = code; return this }, json(data) { return { code: this.code, data } } }
    return pantryHandler({ method: 'POST', headers: { authorization: 'Bearer token' }, body: { profile, days: ['Monday'], ingredients: base, ...body } }, res)
  }
  const ask = await post({})
  assert.equal(ask.code, 200)
  assert.equal(ask.data.status, 'needs_ingredients')
  assert.equal(ask.data.plan, undefined)
  assert.equal(ask.data.suggestions[0].name, 'Apple')
  const candidate = day(); candidate.meals[0].ingredients.push({ name: 'Apple', amount: '1 pc' })
  aiResult = { days: [candidate], gaps: [], suggestions: [] }
  const unapproved = await post({})
  assert.equal(unapproved.data.status, 'needs_ingredients')
  const accept = await post({ approved: ask.data.suggestions })
  assert.equal(accept.data.status, 'ready')
  assert.match(sent.messages[1].content, /Apple/)
  assert.deepEqual(accept.data.days[0].pantry.shopping, [{ name: 'Apple', amount: '1 pcs' }])
  const declined = await post({ allowGaps: true })
  assert.equal(declined.data.status, 'needs_ingredients')
  assert.equal(declined.data.blocked, true)
})
