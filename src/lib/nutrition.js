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
        calories: Math.round(num(meal.calories)),
        protein: Math.round(num(meal.protein)),
        carbs: Math.round(num(meal.carbs)),
        fat: Math.round(num(meal.fat)),
        fiber: Math.round(num(meal.fiber)),
        ingredients: array(meal.ingredients).filter(Boolean).map((ing) => (typeof ing === 'object' ? ing : { name: ing })),
      })),
    })),
  }
}

// Totals come from the meals themselves, so they stay right after a meal is swapped.
export function dayTotals(day) {
  const add = (key) => Math.round(array(day?.meals).reduce((sum, meal) => sum + num(meal?.[key]), 0))
  return { calories: add('calories'), protein: add('protein'), carbs: add('carbs'), fat: add('fat') }
}

export function averageTotals(plan) {
  const days = cleanPlan(plan).days.map(dayTotals)
  if (days.length === 0) return null
  const avg = (key) => Math.round(days.reduce((sum, day) => sum + day[key], 0) / days.length)
  return { calories: avg('calories'), protein: avg('protein'), carbs: avg('carbs'), fat: avg('fat') }
}

// Where the calories come from: 4 per gram of protein and carbs, 9 per gram of fat
export function energySplit({ protein, carbs, fat }) {
  const parts = [num(protein) * 4, num(carbs) * 4, num(fat) * 9]
  const total = parts[0] + parts[1] + parts[2]
  return parts.map((part) => (total ? part / total : 0))
}

// Recipes are written when asked for. Older plans have theirs in the description.
export const cookingSteps = ({ steps, description }) => array(steps).length > 0 ? steps.map(String) : String(description ?? '').split(/(?<=[.!?])\s+(?=[A-Z])/).map((s) => s.trim()).filter(Boolean)

export const todayName = () => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()]

// The first meal not eaten yet that is usually still ahead at this hour
export function nextMeal(meals, eaten = []) {
  const until = { breakfast: 11, 'morning snack': 12, lunch: 15, 'evening snack': 18, snack: 18, dinner: 23 }
  const hour = new Date().getHours()
  return meals.findIndex((meal, i) => !eaten.includes(i) && hour < (until[String(meal.type).toLowerCase()] ?? 0))
}
