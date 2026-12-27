const amountOf = (text) => {
  const match = /^\s*(\d+(?:\.\d+)?)\s*([a-z]*)/i.exec(text ?? '')
  return match && { value: Number(match[1]), unit: match[2].toLowerCase() }
}
const nameOf = (name) => String(name ?? '').trim().toLowerCase()

// Keeps the shopping list right after a swap: takes off the old meal's ingredients and adds the new one's.
// When names or units don't match, nothing is taken off, so the list may hold too much but never too little.
export function swapGroceries(list, oldMeal, newMeal) {
  const result = list.map(item => ({ ...item }))
  const change = (ingredient, sign) => {
    const amount = amountOf(ingredient.amount)
    const item = result.find(x => nameOf(x.item) === nameOf(ingredient.name))
    const current = item && amountOf(item.amount)
    if (current && amount && current.unit === amount.unit) {
      const value = Math.round((current.value + sign * amount.value) * 10) / 10
      item.amount = `${Math.max(value, 0)}${current.unit}`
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
