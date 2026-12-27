const nameOf = (name) => String(name ?? '').trim().toLowerCase()
const singular = (word) => word.replace(/e?s$/, '')

// "150g" and "2 eggs" can be added up; "a pinch" and "1/2 cup" can't. "2 eggs" of Eggs is just 2.
function amountOf(text, name) {
  const match = /^\s*(\d+(?:\.\d+)?)\s*([a-z ]*)$/i.exec(text ?? '')
  if (!match) return null
  const unit = match[2].trim().toLowerCase()
  return { value: Number(match[1]), unit: unit.length > 2 && singular(nameOf(name)).includes(singular(unit)) ? '' : unit }
}
const write = ({ value, unit }) => `${Math.round(value * 10) / 10}${unit.length > 2 ? ` ${unit}` : unit}`

// One list from every ingredient in the week
export function addUp(days) {
  const items = new Map()
  for (const { name, amount } of days.flatMap(day => day.meals).flatMap(meal => meal.ingredients)) {
    const key = singular(nameOf(name))
    if (!key || key === 'water') continue
    const item = items.get(key) ?? { item: String(name).trim(), units: new Map() }
    items.set(key, item)
    const parsed = amountOf(amount, name)
    if (parsed) item.units.set(parsed.unit, (item.units.get(parsed.unit) ?? 0) + parsed.value)
  }
  return [...items.values()].map(({ item, units }) => ({
    item,
    ...(units.size > 0 && { amount: [...units].map(([unit, value]) => write({ unit, value })).join(' + ') }),
  }))
}

// The amount to show for this many people, with large weights in kg
export const forPeople = (amount, people) => (!amount ? amount : String(amount).split(' + ').map(part => {
  const parsed = amountOf(part)
  if (!parsed) return people === 1 ? part : `${part} × ${people}`
  const value = parsed.value * people
  return parsed.unit === 'g' && value >= 1000 ? `${Math.round(value / 10) / 100}kg` : write({ ...parsed, value })
}).join(' + '))

// Puts a changed meal into the plan and brings the shopping list up to date.
export function replaceMeal(plan, dayName, oldMeal, newMeal) {
  const days = plan.days.map(day => day.day === dayName ? { ...day, meals: day.meals.map(m => m.name === oldMeal.name ? newMeal : m) } : day)
  // Older plans came with a list written by the AI, which can only be adjusted.
  return { ...plan, days, groceryList: plan.listFromMeals ? addUp(days) : swapGroceries(plan.groceryList, oldMeal, newMeal) }
}

// Keeps the shopping list right after a swap: takes off the old meal's ingredients and adds the new one's.
// When names or units don't match, nothing is taken off, so the list may hold too much but never too little.
export function swapGroceries(list, oldMeal, newMeal) {
  const result = list.map(item => ({ ...item }))
  const change = (ingredient, sign) => {
    const amount = amountOf(ingredient.amount, ingredient.name)
    const item = result.find(x => nameOf(x.item) === nameOf(ingredient.name))
    const current = item && amountOf(item.amount, item.item)
    if (current && amount && current.unit === amount.unit) {
      const value = current.value + sign * amount.value
      item.amount = write({ value: Math.max(value, 0), unit: current.unit })
      if (value <= 0) item.gone = true
    } else if (sign > 0 && ingredient.name && !(item && !ingredient.amount)) {
      result.push({ item: ingredient.name, amount: ingredient.amount })
    }
  }
  oldMeal.ingredients.forEach(x => change(x, -1))
  newMeal.ingredients.forEach(x => {
    const same = result.find(item => item.gone && nameOf(item.item) === nameOf(x.name))
    if (same) delete same.gone
    change(x, 1)
  })
  return result.filter(item => !item.gone)
}

const AISLES = [
  ['Oils, spices and extras', /\b(oil|ghee|salt|pepper(?:corns?)?|masala|turmeric|haldi|cumin|jeera|paprika|cinnamon|oregano|vinegar|sauce|honey|sugar|jaggery|hing|spices?|powder|stock|coconut milk|peanut butter)\b/],
  ['Dairy', /\b(milk|curd|dahi|yogh?urt|paneer|cheese|feta|mozzarella|butter|buttermilk|cream|whey)\b/],
  ['Meat, fish and eggs', /\b(chicken|mutton|lamb|beef|pork|turkey|fish|salmon|tuna|prawns?|shrimps?|eggs?|egg whites?)\b/],
  ['Grains, pulses and nuts', /\b(rice|atta|flour|bread|rotis?|oats?|quinoa|poha|pasta|noodles?|dal|daal|lentils?|rajma|chana|chole|chickpeas?|beans|moong|masoor|toor|urad|soya|tofu|besan|makhana|papad|almonds?|cashews?|walnuts?|peanuts?|nuts?|seeds?|millet|ragi|semolina|rava|wheat)\b/],
  ['Vegetables and fruit', /\b(onions?|tomato(?:es)?|potato(?:es)?|spinach|palak|methi|broccoli|carrots?|cucumbers?|capsicums?|bell peppers?|peppers|peas|matar|bhindi|okra|cauliflower|gobi|cabbage|beans?|mushrooms?|lettuce|kale|zucchini|garlic|ginger|chill?i(?:es|s)?|coriander|cilantro|mint|basil|lemons?|limes?|bananas?|apples?|berries|blueberries|strawberries|mango(?:es)?|oranges?|papaya|avocados?|pumpkin|beetroots?|sprouts?|greens|leaves|fruit)\b/],
]
const ORDER = ['Vegetables and fruit', 'Meat, fish and eggs', 'Dairy', 'Grains, pulses and nuts', 'Oils, spices and extras', 'Other']

function aisleOf(name) {
  const text = nameOf(name)
  if (/\b(green|french|runner) beans\b|\bbell pepper/.test(text)) return 'Vegetables and fruit'
  if (/\bbutter beans\b/.test(text)) return 'Grains, pulses and nuts'
  return AISLES.find(([, words]) => words.test(text))?.[0] ?? 'Other'
}

export function byAisle(items) {
  return ORDER.map(aisle => [aisle, items.filter(item => aisleOf(item.item) === aisle)]).filter(([, group]) => group.length > 0)
}
