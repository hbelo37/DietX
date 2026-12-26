// Totals come from the meals themselves, so they stay right after a meal is swapped.
const num = (value) => Number.parseFloat(value) || 0

export function dayTotals(day) {
  const add = (key) => Math.round((day.meals ?? []).reduce((sum, meal) => sum + num(meal[key]), 0))
  return { calories: add('calories'), protein: add('protein'), carbs: add('carbs'), fat: add('fat') }
}

export function averageTotals(plan) {
  const days = (plan?.days ?? []).map(dayTotals)
  if (days.length === 0) return null
  const avg = (key) => Math.round(days.reduce((sum, day) => sum + day[key], 0) / days.length)
  return { calories: avg('calories'), protein: avg('protein'), carbs: avg('carbs'), fat: avg('fat') }
}
