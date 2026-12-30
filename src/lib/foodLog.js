// A food journal records what was eaten, not what the user should eat.
// USDA nutrient snapshots are estimates; unknown portions and nutrients stay unknown.
export const NUTRIENTS = ['calories', 'protein', 'carbs', 'fat']
const clean = (value, max = 180) => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, max) : ''
const present = x => typeof x === 'number' && Number.isFinite(x) && x >= 0
const rounded = x => Math.round(x * 10) / 10

export function normalizeNutrition(value) {
  const result = Object.fromEntries(NUTRIENTS.map(k => [k, present(value?.[k]) ? rounded(value[k]) : null]))
  return NUTRIENTS.some(k => result[k] !== null) ? result : null
}
export function plannedNutrition(meal) {
  return meal?.calories > 0 ? normalizeNutrition(meal) : null
}

const COMMON = [
  'Chapati / roti', 'Rice, cooked', 'Dal', 'Poha', 'Upma', 'Idli', 'Dosa', 'Sambar', 'Khichdi', 'Paratha',
  'Paneer', 'Curd / dahi', 'Milk', 'Eggs', 'Oats', 'Soya chunks', 'Rajma', 'Chole', 'Tofu', 'Chicken breast',
  'Chicken curry', 'Fish curry', 'Biryani', 'Pav bhaji', 'Vada pav', 'Sabzi', 'Bhindi', 'Aloo sabzi', 'Dal tadka',
  'Bread', 'Banana', 'Apple', 'Orange', 'Mango', 'Papaya', 'Yogurt', 'Salad', 'Sandwich', 'Soup', 'Pasta',
  'Tea / chai', 'Coffee', 'Lassi', 'Buttermilk', 'Water', 'Peanuts', 'Almonds', 'Roasted chana', 'Makhana',
  'Potato', 'Tomato', 'Cucumber', 'Carrot', 'Spinach', 'Coconut chutney', 'Peanut butter', 'Whey protein',
]
export const customFood = name => ({ name: clean(name), source: 'custom', basis: null, per100: null, portions: [] })
export const commonFoods = (query = '', limit = 6) => COMMON.filter(name => name.toLowerCase().includes(query.trim().toLowerCase())).slice(0, limit).map(customFood)

const GENERIC_UNITS = [
  ['g', 'Grams (g)'], ['ml', 'Millilitres (ml)'], ['serving', 'Serving'], ['piece', 'Piece'],
  ['bowl', 'Bowl'], ['cup', 'Cup'], ['slice', 'Slice'], ['tbsp', 'Tablespoon'], ['tsp', 'Teaspoon'],
]
export function foodUnits(food) {
  const verified = (Array.isArray(food?.portions) ? food.portions : []).filter(p => p && typeof p.id === 'string' && p.label && present(p.amount) && p.amount > 0 && ['g', 'ml'].includes(p.basis)).map(p => ({ id: p.id, label: p.label, amount: p.amount, basis: p.basis }))
  const generic = GENERIC_UNITS.map(([id, label]) => ({ id, label, amount: id === 'g' || id === 'ml' ? 1 : null, basis: id === 'g' || id === 'ml' ? id : null }))
  return [...verified, ...generic]
}
export function defaultFoodUnit(food) {
  return foodUnits(food).find(u => u.id.startsWith('fdc:'))?.id ?? (food?.basis === 'g' || food?.basis === 'ml' ? food.basis : 'serving')
}
export function createFoodItem(food, quantity, unit) {
  const name = clean(food?.name)
  if (!name) throw new Error('Enter a food name.')
  if (quantity === '' || quantity == null || !Number.isFinite(Number(quantity)) || Number(quantity) <= 0 || Number(quantity) > 1000000) throw new Error('Enter a positive portion amount.')
  const chosen = foodUnits(food).find(u => u.id === unit)
  if (!chosen) throw new Error('Choose a portion unit.')
  const value = Number(quantity)
  const source = food.source === 'usda' ? 'usda' : 'custom'
  const snapshot = source === 'usda' ? {
    name, source, ...(Number.isSafeInteger(food.fdcId) && { fdcId: food.fdcId }), ...(food.brand && { brand: clean(food.brand, 100) }),
    basis: ['g', 'ml'].includes(food.basis) ? food.basis : null, per100: normalizeNutrition(food.per100),
    portions: foodUnits(food).filter(u => u.id.startsWith('fdc:')).slice(0, 8),
  } : customFood(name)
  const ratio = snapshot.per100 && chosen.basis && snapshot.basis === chosen.basis && chosen.amount != null ? value * chosen.amount / 100 : null
  const nutrition = ratio != null ? normalizeNutrition(Object.fromEntries(NUTRIENTS.map(k => [k, present(snapshot.per100[k]) ? snapshot.per100[k] * ratio : null]))) : null
  const amountLabel = ['g', 'ml'].includes(unit) ? `${value} ${unit}` : unit.startsWith('fdc:') ? `${value} × ${chosen.label}` : `${value} ${chosen.label.toLowerCase()}${value !== 1 && !['tbsp','tsp'].includes(unit) ? 's' : ''}`
  return { food: snapshot, quantity: value, unit, amountLabel, nutrition }
}

export function existingFoodItems(entry) {
  if (Array.isArray(entry?.foods) && entry.foods.length) return entry.foods
  if (!entry?.name) return []
  return [{ food: { name: entry.name, source: entry.status === 'planned' ? 'planned' : 'previous' }, legacy: true, quantity: null, amountLabel: 'Previously logged', nutrition: normalizeNutrition(entry.nutrition), ...(Array.isArray(entry.ingredients) && { ingredients: entry.ingredients }) }]
}

export function validateFoodItems(items) {
  if (!Array.isArray(items) || !items.length || items.length > 30) throw new Error('Add between 1 and 30 foods to the meal.')
  return items.map(item => {
    if (!item?.legacy) return createFoodItem(item?.food, item?.quantity, item?.unit)
    const name = clean(item.food?.name, 600)
    if (!name) throw new Error('A logged food has no name.')
    return { ...item, food: { name, source: item.food.source === 'planned' ? 'planned' : 'previous' }, nutrition: normalizeNutrition(item.nutrition) }
  })
}

export const describeFoods = items => items.map(item => item.food.name + (item.legacy ? '' : ' (' + item.amountLabel + ')')).join(', ')
export const compactFoods = items => items.slice(0, 2).map(item => item.food.name).join(', ') + (items.length > 2 ? ` +${items.length - 2} more` : '')

export function recentFoods(entries, limit = 8) {
  const recent = new Map()
  for (const entry of [...entries].sort((a, b) => (Date.parse(b.loggedAt) || 0) - (Date.parse(a.loggedAt) || 0))) {
    for (const item of entry.foods ?? []) {
      if (item.legacy || !item.food?.name) continue
      const key = item.food.fdcId ? 'fdc:' + item.food.fdcId : item.food.name.toLowerCase()
      if (!recent.has(key)) recent.set(key, item)
    }
  }
  return [...recent.values()].slice(0, limit)
}

export function summarizeFoodNutrition(items) {
  const total = Object.fromEntries(NUTRIENTS.map(key => {
    const known = items.map(item => item.nutrition?.[key]).filter(present)
    return [key, known.length ? rounded(known.reduce((a, b) => a + b, 0)) : null]
  }))
  return { total, any: NUTRIENTS.some(key => total[key] !== null), complete: items.length > 0 && items.every(item => NUTRIENTS.every(k => present(item.nutrition?.[k]))) }
}
