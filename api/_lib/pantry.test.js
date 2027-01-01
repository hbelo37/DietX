import assert from 'node:assert/strict'
import { test } from 'node:test'
import { assertPantryProfile, auditInventory, filterSuggestions, prepareInventory, validatePantryIdeas, validatePantryPlan } from './pantry.js'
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
  assert.equal(ask.data.suggestions[0].amount, '')
  const candidate = day(); candidate.meals[0].ingredients.push({ name: 'Apple', amount: '1 pc' })
  aiResult = { days: [candidate], gaps: [], suggestions: [] }
  const unapproved = await post({})
  assert.equal(unapproved.data.status, 'needs_ingredients')
  const accept = await post({ approved: ask.data.suggestions, allowGaps: true })
  assert.equal(accept.data.status, 'ready')
  assert.match(sent.messages[1].content, /Apple/)
  assert.deepEqual(accept.data.days[0].pantry.shopping, [{ name: 'Apple', amount: '1 pcs' }])
  const declined = await post({ allowGaps: true })
  assert.equal(declined.data.status, 'partial')
  assert.equal(declined.data.days, undefined)
  assert.equal(declined.data.ideas[0].meals.length, 2)
  assert.ok(declined.data.ideas[0].meals.every(m => m.ingredients.every(i => i.name !== 'Apple')))
})

test('grouped alternatives become specific options without duplicating a shared quantity', () => {
  const suggestions = ['Vegetables (e.g., broccoli, carrots, spinach)', 'Whole grain bread or oats', 'Milk or yogurt', 'Vegetables', 'Broccoli', 'Carrots', 'Olive oil'].map(name => ({ name, amount: '100g' }))
  const result = filterSuggestions(suggestions, [], profile)
  assert.deepEqual(result.map(x => x.name), ['Broccoli', 'Carrots', 'Spinach', 'Whole grain bread', 'Oats', 'Milk', 'Yogurt', 'Olive oil'])
  assert.equal(result.find(x => x.name === 'Oats').amount, '')
  assert.equal(result.find(x => x.name === 'Olive oil').amount, '100g')
  assert.ok(filterSuggestions(suggestions, [], { ...profile, allergies: ['Dairy'] }).every(x => !['Milk', 'Yogurt'].includes(x.name)))
})

const compactDay = label => ({
  day: label,
  meals: day().meals.map(m => [m.type, m.name, m.ingredients.map(i => [i.name, i.amount]), m.calories, m.protein, m.carbs, m.fat, m.fiber, m.prepTime]),
})
const week = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const estimatedStock = base.map(i => ({ ...i, amount: '' }))
const responseOf = result => Response.json({ choices: [{ message: { content: typeof result === 'string' ? result : JSON.stringify(result) } }] })

function mockPantry(t, responses) {
  process.env.GROQ_API_KEY = 'test'
  process.env.VITE_SUPABASE_URL = 'https://test.supabase.co'
  process.env.VITE_SUPABASE_ANON_KEY = 'test'
  const sent = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('/auth/v1/user')) return Response.json({ id: 'test-user' })
    sent.push(JSON.parse(options.body))
    const result = responses[Math.min(sent.length - 1, responses.length - 1)]
    return result instanceof Response ? result : responseOf(result)
  })
  const post = async body => {
    const res = { status(code) { this.code = code; return this }, json(data) { return { code: this.code, data } } }
    return pantryHandler({ method: 'POST', headers: { authorization: 'Bearer token' }, body: { profile, days: week, ingredients: estimatedStock, ...body } }, res)
  }
  return { sent, post }
}

test('blank quantities are estimate mode, not a shortage, across a seven-day plan', async t => {
  const { sent, post } = mockPantry(t, [
    { days: [], gaps: ['Many required ingredients have unspecified quantities, making it impossible to ensure enough calories.'], suggestions: [] },
    { days: week.map(compactDay), gaps: [], suggestions: [] },
  ])
  const result = await post({ allowGaps: true })
  assert.equal(result.code, 200)
  assert.equal(result.data.status, 'ready')
  assert.equal(result.data.days.length, 7)
  assert.equal(result.data.days[6].day, 'Sunday')
  assert.equal(result.data.days[0].meals[0].ingredients[0].name, 'Rice')
  assert.ok(result.data.days[0].pantry.warnings.some(w => w.includes('Quantities were not given')))
  assert.equal(sent.length, 2)
  assert.match(sent[0].messages[1].content, /"amount":null/)
  assert.match(sent[1].messages[1].content, /Blank stock quantities are explicitly allowed/)
})

test('a stock gap code without a stated stock limit cannot block a valid plan', async t => {
  const { sent, post } = mockPantry(t, [{ days: [compactDay('Monday')], gaps: ['stock'], suggestions: [] }])
  const result = await post({ days: ['Monday'] })
  assert.equal(result.data.status, 'ready')
  assert.equal(sent.length, 1)
})

test('a quantity complaint cannot block a complete valid plan', async t => {
  const { sent, post } = mockPantry(t, [{ days: [compactDay('Monday')], gaps: ['Quantities were not specified.'], suggestions: [] }])
  const result = await post({ days: ['Monday'] })
  assert.equal(result.data.status, 'ready')
  assert.equal(sent.length, 1)
})

test('malformed JSON and cut-off weekly responses are retried with compact output and checked before returning', async t => {
  const valid = { days: week.map(compactDay), gaps: [], suggestions: [] }
  const mock = mockPantry(t, ['not json', valid])
  const result = await mock.post({ allowGaps: true, approved: [{ name: 'Oats', amount: '1kg' }] })
  assert.equal(result.data.status, 'ready')
  assert.equal(mock.sent.length, 2)
  assert.ok(mock.sent[1].max_completion_tokens > mock.sent[0].max_completion_tokens)
  assert.match(mock.sent[1].messages[1].content, /Oats/)
  t.mock.restoreAll()
  const cutOff = mockPantry(t, [Response.json({ choices: [{ finish_reason: 'length', message: { content: '{' } }] }), valid])
  assert.equal((await cutOff.post({ allowGaps: true })).data.status, 'ready')
  assert.equal(cutOff.sent.length, 2)
})

test('real stock limits remain enforced after a user declines additions', async t => {
  const { post } = mockPantry(t, [{ days: week.map(compactDay), gaps: [], suggestions: [] }])
  const ingredients = estimatedStock.map(i => i.name === 'Rice' ? { ...i, amount: '100g' } : i)
  const ask = await post({ ingredients })
  assert.equal(ask.data.status, 'needs_ingredients')
  assert.equal(ask.data.suggestions.find(i => i.name === 'Rice').amount, '2000g')
  const result = await post({ allowGaps: true, ingredients })
  assert.equal(result.data.status, 'partial')
  assert.equal(result.data.days, undefined)
  assert.equal(result.data.ideas.flatMap(d => d.meals).length, 1)
  assert.equal(result.data.ideas[0].meals[0].ingredients.find(i => i.name === 'Rice').amount, '100g')
})

test('declining additions never bypasses balance validation, and an inadequate plan gives actionable feedback', async t => {
  const insufficient = { days: [{ ...day(), meals: day().meals.map(m => ({ ...m, calories: 100, protein: 5, carbs: 13, fat: 3 })) }], gaps: [], suggestions: [] }
  const { post, sent } = mockPantry(t, [insufficient])
  const result = await post({ days: ['Monday'], allowGaps: true })
  assert.equal(result.code, 200)
  assert.equal(result.data.status, 'unavailable')
  assert.equal(result.data.blocked, true)
  assert.deepEqual(result.data.suggestions, [])
  assert.match(result.data.gaps[0], /suitable meal idea/)
  assert.equal(sent.length, 2)
})

test('repeated malformed responses return a friendly retry error without claiming stock is inadequate', async t => {
  const { post, sent } = mockPantry(t, ['not json'])
  const result = await post({ allowGaps: true })
  assert.equal(result.code, 502)
  assert.match(result.data.error, /Try again or choose a shorter period/)
  assert.equal(sent.length, 2)
})


test('a partial approval is final: another model suggestion is retried internally, not shown to the user', async t => {
  const ask = { days: [], gaps: ['fiber', 'variety'], suggestions: [{ name: 'Broccoli' }, { name: 'Carrots' }] }
  const secondAsk = { days: [], gaps: ['variety'], suggestions: [{ name: 'Avocado' }] }
  const valid = { days: [compactDay('Monday')], gaps: ['variety'], suggestions: [] }
  const { post, sent } = mockPantry(t, [ask, secondAsk, valid])
  const first = await post({ days: ['Monday'] })
  assert.equal(first.data.status, 'needs_ingredients')
  const result = await post({ days: ['Monday'], approved: [first.data.suggestions[0]], allowGaps: true })
  assert.equal(result.data.status, 'ready')
  assert.equal(result.data.suggestions, undefined)
  assert.ok(result.data.days[0].pantry.warnings.some(w => w.includes('nutrition goals')))
  assert.match(sent[2].messages[1].content, /final ingredient decision/)
  assert.match(sent[2].messages[1].content, /Broccoli/)
  assert.doesNotMatch(sent[2].messages[1].content, /Avocado/)
})

test('declining all additions can return adequate meals with a goal caution', async t => {
  const { post } = mockPantry(t, [{ days: [compactDay('Monday')], gaps: ['variety'], suggestions: [{ name: 'Carrots' }] }])
  assert.equal((await post({ days: ['Monday'] })).data.status, 'needs_ingredients')
  const result = await post({ days: ['Monday'], allowGaps: true })
  assert.equal(result.data.status, 'ready')
  assert.equal(result.data.suggestions, undefined)
  assert.ok(result.data.days[0].pantry.warnings.some(w => w.includes('may not meet all your nutrition goals')))
  assert.equal(result.data.days[0].pantry.shopping.length, 0)
})

test('if not even one meal idea is returned after approval, allow retry without further suggestions', async t => {
  const proposed = { days: [], gaps: ['balance'], suggestions: [{ name: 'Carrots' }, { name: 'Avocado' }] }
  const { post, sent } = mockPantry(t, [proposed])
  const initial = await post({ days: ['Monday'] })
  assert.equal(initial.data.status, 'needs_ingredients')
  assert.ok(initial.data.suggestions.length > 0)
  const result = await post({ days: ['Monday'], approved: [initial.data.suggestions[0]], allowGaps: true })
  assert.equal(result.data.status, 'unavailable')
  assert.deepEqual(result.data.suggestions, [])
  assert.equal(result.data.days, undefined)
  assert.equal(sent.length, 3)
})


test('a reasonable subset of meals is offered separately when a whole day fails balance checks', async t => {
  const insufficient = { days: [{ day: 'Monday', meals: day().meals.map(m => ({ ...m, calories: 450, protein: 25, carbs: 65, fat: 10 })) }], gaps: ['balance'], suggestions: [] }
  const { post, sent } = mockPantry(t, [insufficient])
  const result = await post({ days: ['Monday'], allowGaps: true })
  assert.equal(result.data.status, 'partial')
  assert.equal(result.data.days, undefined)
  assert.equal(result.data.plan, undefined)
  assert.equal(result.data.ideas[0].meals.length, 2)
  assert.match(result.data.caution[0], /not a complete diet/)
  assert.equal(sent.length, 2)
})

test('an empty final response gets a targeted retry for meal ideas, without another approval question', async t => {
  const empty = { days: [], gaps: ['balance'], suggestions: [{ name: 'Apple' }] }
  const ideas = { result: 'ideas', days: [{ day: 'Monday', meals: [meal('LUNCH')] }], gaps: ['balance'], suggestions: [] }
  const { post, sent } = mockPantry(t, [empty, ideas])
  const result = await post({ days: ['Monday'], allowGaps: true })
  assert.equal(result.data.status, 'partial')
  assert.equal(result.data.ideas[0].meals[0].type, 'LUNCH')
  assert.equal(result.data.suggestions, undefined)
  assert.match(sent[1].messages[1].content, /focus on generating individual suitable meal ideas/)
})

test('partial ideas enforce restrictions, valid meal types, real food, and cumulative stock', async t => {
  const ingredients = [...estimatedStock.map(x => x.name === 'Rice' ? { ...x, amount: '100g' } : x), { name: 'Paneer' }, { name: 'Honey' }]
  const allergyProfile = { ...profile, allergies: ['Dairy'] }
  const invalid = { ...meal('BREAKFAST'), ingredients: [{ name: 'Paneer', amount: '100g' }] }
  const unapproved = { ...meal('BREAKFAST'), ingredients: [{ name: 'Apple', amount: '100g' }] }
  const condiment = { ...meal('BREAKFAST'), ingredients: [{ name: 'Honey', amount: '100g' }] }
  const tiny = { ...meal('BREAKFAST'), calories: 60, protein: 0, carbs: 15, fat: 0 }
  const candidate = { result: 'ideas', days: [
    { day: 'Monday', meals: [invalid, unapproved, condiment, tiny, meal('LUNCH'), meal('DINNER')] },
    { day: 'Tuesday', meals: [meal('LUNCH')] },
  ], gaps: [], suggestions: [] }
  const { post } = mockPantry(t, [candidate])
  const result = await post({ profile: allergyProfile, ingredients, allowGaps: true })
  assert.equal(result.data.status, 'partial')
  assert.equal(result.data.ideas.length, 1)
  assert.equal(result.data.ideas[0].meals.length, 1)
  assert.equal(result.data.ideas[0].meals[0].type, 'LUNCH')
  assert.ok(result.data.ideas[0].pantry.warnings.some(w => w.includes('Excluded')))
})

test('meal ideas cannot bypass complete-plan validation, even with a two-meal preference', () => {
  const { original, inventory } = prepareInventory(base, [], profile)
  const two = { ...profile, mealsPerDay: '2' }
  const candidate = { days: [{ day: 'Monday', meals: [meal('LUNCH'), meal('DINNER')] }] }
  const ideas = validatePantryIdeas(candidate, ['Monday'], two, inventory, original, target)
  assert.equal(ideas[0].meals.length, 1)
  assert.throws(() => validatePantryPlan({ days: ideas }, ['Monday'], two, inventory, original, target), /every meal/)
})
