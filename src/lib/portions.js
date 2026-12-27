const num = (value) => Number.parseFloat(value) || 0

export function resize(amount, by) {
  const match = /^\s*(\d+(?:\.\d+)?)\s*(g|ml)?\s*$/i.exec(amount ?? '')
  if (!match) return amount
  const value = Number(match[1]) * by
  if (!match[2]) return String(Math.max(Math.round(value), 1))
  return `${value < 20 ? Math.max(Math.round(value), 1) : Math.round(value / 5) * 5}${match[2]}`
}

// Calories come from the nutrients when there are any, because AI models often get the sum wrong.
export const energy = (meal) => num(meal.protein) * 4 + num(meal.carbs) * 4 + num(meal.fat) * 9 || num(meal.calories)

export function scaleMeal(meal, by) {
  return {
    ...meal,
    calories: Math.round(energy(meal) * by),
    ...Object.fromEntries(['protein', 'carbs', 'fat', 'fiber'].map((key) => [key, Math.round(num(meal[key]) * by)])),
    ingredients: (Array.isArray(meal.ingredients) ? meal.ingredients : []).filter(Boolean).map((ing) => (by !== 1 && ing.amount ? { ...ing, amount: resize(ing.amount, by) } : ing)),
    // A recipe names the old amounts, so it has to be written again.
    ...(by !== 1 && meal.steps && { steps: undefined, tip: undefined }),
  }
}
