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

export function filterSuggestions(suggestions, inventory, profile) {
  const result = []
  for (const s of Array.isArray(suggestions) ? suggestions.slice(0, 12) : []) {
    try {
      const [item] = normalizePantry([s])
      if (restricted(item.name, profile) || result.some(x => pantryKey(x.name) === pantryKey(item.name))) continue
      const current = inventory.find(x => pantryKey(x.name) === pantryKey(item.name))
      if (current && (!current.amount || !item.amount || pantryAmount(current.amount).unit !== pantryAmount(item.amount).unit)) continue
      result.push({ ...item, reason: String(s.reason ?? '').slice(0, 140) })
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

// The model must give the exact approved ingredient names and compatible units. Reject, rather than scale up, any invalid plan.
export function validatePantryPlan(answer, names, profile, inventory, original, target) {
  if (!Array.isArray(answer.days) || answer.days.length !== names.length) throw new Error('The pantry plan was incomplete.')
  const allowed = new Map(inventory.map(i => [pantryKey(i.name), i]))
  const base = new Map(original.map(i => [pantryKey(i.name), i]))
  const used = new Map(), usedOriginal = new Map()
  const types = { 2: ['LUNCH', 'DINNER'], 3: ['BREAKFAST', 'LUNCH', 'DINNER'], 4: ['BREAKFAST', 'LUNCH', 'SNACK', 'DINNER'], 5: ['BREAKFAST', 'MORNING SNACK', 'LUNCH', 'EVENING SNACK', 'DINNER'] }[profile.mealsPerDay] ?? ['BREAKFAST', 'LUNCH', 'DINNER']
  const days = answer.days.map((day, index) => {
    if (!Array.isArray(day?.meals) || day.meals.length !== types.length) throw new Error('The pantry plan did not include every meal.')
    const shopping = []
    const meals = day.meals.map((meal, m) => {
      if (String(meal?.type).toUpperCase() !== types[m] || !meal.name || !Array.isArray(meal.ingredients) || meal.ingredients.length < 1 || meal.ingredients.length > 20 || restricted(meal.name, profile)) throw new Error('A pantry meal was incomplete or contained a restricted food.')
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
      // Do not carry model-generated substitutes, recipes or free-form instructions into a constrained plan.
      return { name: String(meal.name).slice(0, 120), type: types[m], ingredients, calories: meal.calories, protein: meal.protein, carbs: meal.carbs, fat: meal.fat, fiber: meal.fiber, prepTime: Math.max(0, Math.min(240, Number(meal.prepTime) || 0)) }
    })
    const totals = dayTotals({ meals })
    const warnings = []
    // Conservative guardrail: significantly under-fueling or extreme macro imbalance cannot be accepted with a warning.
    if (new Set(meals.flatMap(meal => meal.ingredients).filter(ing => pantryKey(ing.name) !== 'water').map(ing => pantryKey(ing.name))).size < 3 || totals.calories < Math.max(1500, (target?.calories ?? 0) * 0.9) || totals.calories > (target?.calories ? target.calories * 1.2 : 3500) || totals.protein * 4 > totals.calories * 0.4 || totals.protein * 4 < totals.calories * 0.1 || totals.fat * 9 < totals.calories * 0.2 || totals.fat * 9 > totals.calories * (profile.dietType === 'keto' ? 0.8 : 0.45)) throw new Error('The available ingredients could not produce a sufficiently balanced day of meals. Add more suitable ingredients; we cannot make this plan as-is.')
    if (target?.calories) {
      for (const key of ['calories', 'protein', 'carbs', 'fat']) if (target[key] > 0 && Math.abs(totals[key] - target[key]) / target[key] > 0.1) warnings.push(`${names[index]}: estimated ${key} differs from your target.`)
    } else warnings.push(`${names[index]}: no personalized nutrition target is available.`)
    if (inventory.some(i => !i.amount)) warnings.push('Quantities were not given for some ingredients; check that you have enough.')
    return { day: names[index], meals, pantry: { warnings, shopping } }
  })
  return { days, gaps: days.flatMap(d => d.pantry.warnings).filter(x => /differs/.test(x)) }
}
