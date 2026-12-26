const num = (value) => Number.parseFloat(value) || 0
const array = (value) => (Array.isArray(value) ? value : [])

// Plans come from the AI, and older saved ones vary, so give every screen the same safe shape.
export function cleanPlan(plan) {
  return {
    ...plan,
    groceryList: array(plan?.groceryList).filter(Boolean).map((item) => (typeof item === 'object' ? item : { item })),
    days: array(plan?.days).filter(Boolean).map((day) => ({
      ...day,
      meals: array(day.meals).filter(Boolean).map((meal) => ({
        ...meal,
        ingredients: array(meal.ingredients).filter(Boolean).map((ing) => (typeof ing === 'object' ? ing : { name: ing })),
      })),
    })),
  }
}

// Totals come from the meals themselves, so they stay right after a meal is swapped.
export function dayTotals(day) {
  const add = (key) => Math.round(array(day.meals).reduce((sum, meal) => sum + num(meal?.[key]), 0))
  return { calories: add('calories'), protein: add('protein'), carbs: add('carbs'), fat: add('fat') }
}

export function averageTotals(plan) {
  const days = cleanPlan(plan).days.map(dayTotals)
  if (days.length === 0) return null
  const avg = (key) => Math.round(days.reduce((sum, day) => sum + day[key], 0) / days.length)
  return { calories: avg('calories'), protein: avg('protein'), carbs: avg('carbs'), fat: avg('fat') }
}
