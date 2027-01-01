import { dailyTarget } from '../../src/lib/target.js'
import { dayTotals } from '../../src/lib/nutrition.js'
import { amountLabel, mergePantry, normalizePantry, pantryAmount, pantryKey } from '../../src/lib/pantry.js'
import { findAllergens } from './allergens.js'

const MEAT = /\b(chicken|turkey|duck|beef|pork|lamb|mutton|goat|bacon|ham|meat|gelatin|gelatine|lard|fish|salmon|tuna|prawns?|shrimp|shellfish|anchov(?:y|ies)|cod|tilapia|crab|oyster|sardines?|mackerel|sausage)\b/i
export function restricted(name, profile) {
  const dietary = [...(profile.allergies ?? []), ...(profile.dislikedFoods ?? [])].filter(Boolean)
  if (findAllergens({ name }, dietary).length) return true
  if (['vegetarian', 'vegan'].includes(profile.dietType) && (MEAT.test(name) || findAllergens({ name }, ['Eggs', 'Fish', 'Shellfish']).length)) return true
  return profile.dietType === 'vegan' && findAllergens({ name }, ['Dairy']).length > 0 || profile.dietType === 'vegan' && /\bhoney\b/i.test(name)
}

// A pantry plan isn't a medical diet. Do not treat a user's acknowledgement as permission to generate unsafe food intake.
export function assertPantryProfile(profile) {
  if (!profile?.budget || !Array.isArray(profile.allergies) || !profile.dietType) throw new Error('Complete your dietary and allergy details first.')
  if (profile.age > 0 && profile.age < 18 || (profile.conditions ?? []).length > 0) throw new Error('Pantry-based planning is not available for children or people with health or medication-related food requirements. Ask your care professional for a suitable plan.')
  const target = dailyTarget(profile)
  if (target?.calories && (target.calories < 1500 || target.calories > 7000 || ['protein', 'carbs', 'fat'].some(k => !Number.isFinite(target[k]) || target[k] < 0))) throw new Error('We cannot safely use these nutrition targets for pantry planning. Review your targets with a qualified professional.')
  return target
}

export function prepareInventory(base, approved, profile) {
  const original = normalizePantry(base)
  const inventory = mergePantry(original, approved)
  const excluded = inventory.filter(i => restricted(i.name, profile))
  return { original: original.filter(i => !restricted(i.name, profile)), inventory: inventory.filter(i => !restricted(i.name, profile)), excluded }
}

// Suggestions are individual purchasable ingredients, never a category or an OR-choice.
const broadFood = /^(?:vegetables?|veggies|fruits?|grains?|whole grains?|beans and lentils|protein(?: sources?)?|carbs?|fats?|dairy|seasonings?|spices?|herbs?|(?:cooking )?oil|oil\/fats?|cooking ingredients?)$/i
const choiceName = /(?:\bor\b|\band\b|\band\/or\b|[/,&;()]|e\.g\.)/i
const concreteSuggestion = name => Boolean(name && /\p{L}/u.test(name) && !choiceName.test(name) && !broadFood.test(name))

// When the model still returns alternatives, expose only the explicit individual names.
// Never allocate a shared quantity to each alternative; estimate that amount in the plan.
function individualSuggestions(suggestion) {
  const name = String(suggestion?.name ?? '').trim()
  if (concreteSuggestion(name)) return [suggestion]
  const examples = /^.+\(e\.g\.,?\s*(.+)\)$/i.exec(name)
  const options = examples ? examples[1].split(/\s*(?:,|\bor\b|\band\b)\s*/i) : name.split(/\s+(?:or)\s+|\s*[/]\s*/i)
  if (options.length < 2) return []
  return options.map(option => option.trim()).filter(concreteSuggestion).map(option => ({ ...suggestion, name: option.charAt(0).toUpperCase() + option.slice(1), amount: '' }))
}

export function filterSuggestions(suggestions, inventory, profile) {
  const result = []
  const candidates = (Array.isArray(suggestions) ? suggestions.slice(0, 12) : []).flatMap(individualSuggestions)
  for (const s of candidates) {
    if (result.length >= 12) break
    try {
      const [item] = normalizePantry([s])
      if (!concreteSuggestion(item.name) || restricted(item.name, profile)) continue
      const current = inventory.find(x => pantryKey(x.name) === pantryKey(item.name))
      if (current && (!current.amount || !item.amount || pantryAmount(current.amount).unit !== pantryAmount(item.amount).unit)) continue
      const option = { ...item, reason: String(s.reason ?? '').trim().split(/[.!?](?:\s|$)/)[0].split(/\s+/).slice(0, 12).join(' ') }
      const duplicate = result.findIndex(x => pantryKey(x.name) === pantryKey(item.name))
      if (duplicate < 0) result.push(option)
      else if (!result[duplicate].amount && item.amount) result[duplicate] = option
    } catch { /* do not show malformed proposals */ }
  }
  return result
}

// Collect stock issues together, so users can resolve them in one approval step.
export function auditInventory(days, inventory, profile) {
  const approved = new Map(inventory.map(item => [pantryKey(item.name), item]))
  const consumption = new Map(), issues = new Set(), suggestions = []
  for (const day of Array.isArray(days) ? days : []) {
    for (const meal of Array.isArray(day?.meals) ? day.meals : []) {
      for (const ingredient of Array.isArray(meal?.ingredients) ? meal.ingredients : []) {
        const name = String(ingredient?.name ?? '').trim().slice(0, 80)
        const key = pantryKey(name), amount = pantryAmount(ingredient?.amount)
        if (!key || !amount || restricted(name, profile) || key === 'water') continue
        const total = consumption.get(key)
        if (total && total.unit !== amount.unit) { issues.add(`The estimated quantities for ${name} use inconsistent units.`); continue }
        consumption.set(key, { name, unit: amount.unit, value: (total?.value ?? 0) + amount.value })
      }
    }
  }
  for (const [key, total] of consumption) {
    const item = approved.get(key), limit = item && pantryAmount(item.amount)
    if (!item) {
      issues.add(`The proposed meals need ${total.name}, which is not in your pantry.`)
      suggestions.push({ name: total.name, amount: amountLabel(total), reason: 'Needed for the proposed meals' })
    } else if (limit && limit.unit !== total.unit) {
      issues.add(`Check the quantity unit for ${item.name}.`)
    } else if (limit && total.value > limit.value + 0.00001) {
      const amount = amountLabel({ value: total.value - limit.value, unit: total.unit })
      issues.add(`The proposed meals need ${amount} more ${item.name}.`)
      suggestions.push({ name: item.name, amount, reason: 'Additional quantity needed for the selected period' })
    }
  }
  return { gaps: [...issues], suggestions }
}

// The model writes compact meal arrays to keep a full week below the response limit.
export function unpackPantryAnswer(answer) {
  if (!Array.isArray(answer.days)) return answer
  return { ...answer, days: answer.days.map(day => ({
    ...day,
    meals: Array.isArray(day?.meals) ? day.meals.map(meal => {
      if (!Array.isArray(meal)) return meal
      const [type, name, pairs, calories, protein, carbs, fat, fiber, prepTime] = meal
      return { type, name, ingredients: Array.isArray(pairs) ? pairs.map(pair => Array.isArray(pair) ? { name: pair[0], amount: pair[1] } : pair) : pairs, calories, protein, carbs, fat, fiber, prepTime }
    }) : day?.meals,
  })) }
}

// The model may ignore instructions and complain about omitted quantities. Such quantities
// are an explicit estimate mode, not a shortage. Use short fixed messages for nutrition gaps.
const GAP_TEXT = {
  protein: 'Protein may fall short of your goal.',
  carbs: 'Carbohydrates may fall short of your goal.',
  fats: 'Fats may not match your goal.',
  fiber: 'More fiber-rich foods could help.',
  variety: 'More variety could help.',
  goals: 'Your nutrition targets may not all be met.',
  balance: 'More suitable foods may be needed for balanced meals.',
  stock: 'The specified stock may not last for the selected period.',
}
const unknownStock = /(?:unspecified|unknown|missing|not (?:given|specified|provided)|without (?:specified|known)|unconfirmed|unquantified|blank|no (?:specified|known|exact)).{0,50}(?:quantit|amount|stock|weight)|(?:quantit|amount|stock|weight).{0,50}(?:unspecified|unknown|missing|not (?:given|specified|provided)|unconfirmed|unquantified|blank|not known)|(?:quantit|amount)s? (?:are|is) (?:needed|required)|(?:quantif|specif|provid|enter|confirm|know).{0,36}(?:quantit|amount)/i
export function pantryGapMessages(gaps, hasStockLimits = true) {
  const messages = new Set()
  let quantityComplaint = false
  for (const value of Array.isArray(gaps) ? gaps.slice(0, 12) : []) {
    if (typeof value !== 'string') continue
    const gap = value.trim().toLowerCase()
    if (!gap) continue
    if (unknownStock.test(gap)) { quantityComplaint = true; continue }
    if (gap === 'stock' && !hasStockLimits) { quantityComplaint = true; continue }
    if (Object.hasOwn(GAP_TEXT, gap)) { messages.add(GAP_TEXT[gap]); continue }
    // Compatibility with older/free-text model responses. Do not display cut-off prose.
    const matches = [['protein', /protein/], ['carbs', /carbohydrate|\bcarbs?\b/], ['fats', /\bfats?\b|\boil\b/], ['fiber', /fib[er]{2}|micronutrient|vegetable|vitamin/], ['variety', /variety|diversity/], ['stock', /insufficient stock|shortage|not enough stock|available quantity/], ['goals', /goal|target|calorie/]].filter(([, pattern]) => pattern.test(gap))
    if (matches.length) matches.forEach(([key]) => { if (key === 'stock' && !hasStockLimits) quantityComplaint = true; else messages.add(GAP_TEXT[key]) })
    else if (!/seasoning|spices?|salt|garnish/.test(gap)) messages.add(GAP_TEXT.balance)
  }
  return { gaps: [...messages], quantityComplaint }
}

export class PantryBalanceError extends Error {}

// The model must give the exact approved ingredient names and compatible units. Reject, rather than scale up, any invalid plan.
const mealTypes = profile => ({ 2: ['LUNCH', 'DINNER'], 3: ['BREAKFAST', 'LUNCH', 'DINNER'], 4: ['BREAKFAST', 'LUNCH', 'SNACK', 'DINNER'], 5: ['BREAKFAST', 'MORNING SNACK', 'LUNCH', 'EVENING SNACK', 'DINNER'] }[profile.mealsPerDay] ?? ['BREAKFAST', 'LUNCH', 'DINNER'])
const condiment = /^(?:water|(?:.* )?oil|butter|ghee|salt|sugar|honey|(?:.* )?syrup|pepper|spices?|seasonings?|(?:.* )?vinegar|(?:.* )?sauce)$/i

export function validatePantryPlan(answer, names, profile, inventory, original, target, { ideasOnly = false } = {}) {
  if (!Array.isArray(answer.days) || answer.days.length !== names.length) throw new Error('The pantry plan was incomplete.')
  const allowed = new Map(inventory.map(i => [pantryKey(i.name), i]))
  const base = new Map(original.map(i => [pantryKey(i.name), i]))
  const used = new Map(), usedOriginal = new Map()
  const types = mealTypes(profile)
  const days = answer.days.map((day, index) => {
    if (day?.day && day.day !== names[index]) throw new Error('The pantry plan had days in the wrong order.')
    if (!Array.isArray(day?.meals) || (ideasOnly ? !day.meals.length || day.meals.length >= types.length : day.meals.length !== types.length)) throw new Error('The pantry plan did not include every meal.')
    const shopping = [], seenTypes = new Set()
    const meals = day.meals.map((meal, m) => {
      const type = String(meal?.type).toUpperCase()
      if ((ideasOnly ? !types.includes(type) || seenTypes.has(type) : type !== types[m]) || !meal.name || !Array.isArray(meal.ingredients) || meal.ingredients.length < 1 || meal.ingredients.length > 20 || restricted(meal.name, profile)) throw new Error('A pantry meal was incomplete or contained a restricted food.')
      seenTypes.add(type)
      if (['calories', 'protein', 'carbs', 'fat', 'fiber'].some(k => typeof meal[k] !== 'number' || !Number.isFinite(meal[k]) || meal[k] < 0) || meal.calories <= 0 || Math.abs(meal.calories - (meal.protein * 4 + meal.carbs * 4 + meal.fat * 9)) > Math.max(20, meal.calories * 0.1)) throw new Error('The meal nutrition estimates were inconsistent.')
      const ingredients = meal.ingredients.map(ing => {
        const key = pantryKey(ing.name)
        const amount = pantryAmount(ing.amount)
        if (!amount || restricted(ing.name, profile)) throw new Error('A pantry ingredient was invalid or restricted.')
        if (key === 'water') return { name: 'Water', amount: amountLabel(amount) }
        const item = allowed.get(key)
        if (!item) throw new Error(`The meal used an unapproved ingredient: ${String(ing.name).slice(0, 80)}.`)
        const limit = pantryAmount(item.amount)
        const prior = used.get(key)
        if (prior && prior.unit !== amount.unit || limit && limit.unit !== amount.unit) throw new Error(`The quantity unit for ${item.name} did not match.`)
        const total = (prior?.value ?? 0) + amount.value
        if (limit && total > limit.value + 0.00001) throw new Error(`The plan exceeded the available quantity of ${item.name}.`)
        used.set(key, { value: total, unit: amount.unit })
        const stock = base.get(key)
        const available = stock ? pantryAmount(stock.amount) : { value: 0, unit: amount.unit }
        if (available) {
          const already = usedOriginal.get(key) ?? 0
          const fromStock = Math.min(amount.value, Math.max(0, available.value - already))
          const shortage = amount.value - fromStock
          usedOriginal.set(key, already + fromStock)
          if (shortage > 0.00001) shopping.push({ name: item.name, amount: amountLabel({ value: shortage, unit: amount.unit }) })
        }
        return { name: item.name, amount: amountLabel(amount) }
      })
      // Ideas must be actual food, not just condiments or a token portion posing as a meal.
      if (ideasOnly && (!ingredients.some(ing => !condiment.test(pantryKey(ing.name))) || meal.calories < (type.includes('SNACK') ? 80 : 150) || meal.calories > 1500)) throw new Error('The meal idea is not a reasonable standalone serving.')
      // Do not carry model-generated substitutes, recipes or free-form instructions into a constrained plan.
      return { name: String(meal.name).slice(0, 120), type, ingredients, calories: meal.calories, protein: meal.protein, carbs: meal.carbs, fat: meal.fat, fiber: meal.fiber, prepTime: Math.max(0, Math.min(240, Number(meal.prepTime) || 0)) }
    })
    const totals = dayTotals({ meals })
    const warnings = []
    // Conservative guardrail: significantly under-fueling or extreme macro imbalance cannot be accepted with a warning.
    if (!ideasOnly && (new Set(meals.flatMap(meal => meal.ingredients).filter(ing => pantryKey(ing.name) !== 'water').map(ing => pantryKey(ing.name))).size < 3 || totals.calories < Math.max(1500, (target?.calories ?? 0) * 0.9) || totals.calories > (target?.calories ? target.calories * 1.2 : 3500) || totals.protein * 4 > totals.calories * 0.4 || totals.protein * 4 < totals.calories * 0.1 || totals.fat * 9 < totals.calories * 0.2 || totals.fat * 9 > totals.calories * (profile.dietType === 'keto' ? 0.8 : 0.45))) throw new PantryBalanceError('The available ingredients could not produce a sufficiently balanced day of meals. Add more suitable ingredients; we cannot make this plan as-is.')
    if (!ideasOnly && target?.calories) {
      for (const key of ['calories', 'protein', 'carbs', 'fat']) if (target[key] > 0 && Math.abs(totals[key] - target[key]) / target[key] > 0.1) warnings.push(`${names[index]}: estimated ${key} differs from your target.`)
    } else if (!ideasOnly) warnings.push(`${names[index]}: no personalized nutrition target is available.`)
    if (inventory.some(i => !i.amount)) warnings.push('Quantities were not given for some ingredients; check that you have enough.')
    return { day: names[index], meals, pantry: { warnings, shopping } }
  })
  return { days, gaps: days.flatMap(d => d.pantry.warnings).filter(x => /differs/.test(x)) }
}

// Salvage individual meal ideas, never a low-intake daily diet. Validate the entire
// selected subset each time so an invalid idea cannot consume stock or poison a good one.
// Ideas are bounded to fewer than a day's meals, and are not returned as plan days.
export function validatePantryIdeas(answer, names, profile, inventory, original, target) {
  const days = []
  const limit = Math.min(2, mealTypes(profile).length - 1)
  let checked = []
  for (const name of names) {
    const index = names.indexOf(name)
    const raw = answer.days.find(day => day?.day === name) ?? (answer.days.length === names.length && !answer.days[index]?.day ? answer.days[index] : null)
    if (!Array.isArray(raw?.meals)) continue
    const selected = { day: name, meals: [] }
    for (const idea of raw.meals.slice(0, 10)) {
      if (selected.meals.length >= limit) break
      const candidate = [...days, { ...selected, meals: [...selected.meals, idea] }]
      try {
        checked = validatePantryPlan({ days: candidate }, candidate.map(day => day.day), profile, inventory, original, target, { ideasOnly: true }).days
        selected.meals.push(idea)
      } catch { /* skip only the invalid idea, preserving usable ones */ }
    }
    if (selected.meals.length) days.push(selected)
  }
  return checked
}
