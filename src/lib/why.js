import { dayTotals } from './nutrition.js'

const lower = (value) => String(value ?? '').toLowerCase()
export const EVERYDAY = /\b(oil|ghee|salt|pepper|onions?|garlic|ginger|lemons?|limes?|water|spices?|masala|chill?i\w*|coriander|butter|sugar|honey|cumin|turmeric)\b/i

// Why a meal is in the plan, worked out from the plan itself so every reason is true.
export function whyThisMeal(plan, dayIndex, mealIndex) {
  const day = plan.days[dayIndex]
  const meal = day.meals[mealIndex]
  const reasons = meal.logReason ? [meal.logReason] : []
  const share = meal.protein / (dayTotals(day).protein || 1)
  if (meal.protein >= 15 && share > 1.1 / day.meals.length) reasons.push(`Brings ${meal.protein}g of protein, ${Math.round(share * 100)}% of the day`)

  const loved = (plan.asks?.lovedFoods ?? []).find((food) => lower([meal.name, ...meal.ingredients.map((x) => x.name)].join(' ')).includes(lower(food)))
  if (loved) reasons.push(`Has ${lower(loved)}, one of the foods you love`)

  const conditions = (plan.dietary?.conditions ?? []).map(lower)
  if (conditions.includes('diabetes') && (meal.carbs * 4) / (meal.calories || 1) < 0.4) reasons.push('Lower in carbs, with diabetes in mind')

  const start = Math.floor(dayIndex / 7) * 7
  const others = plan.days.slice(start, start + 7).flatMap((other, i) => (start + i === dayIndex ? [] : other.meals.filter((x) => !x.out).map((x) => ({ day: other.day, meal: x }))))
  for (const { name } of meal.ingredients) {
    if (EVERYDAY.test(name)) continue
    const same = others.find((other) => other.meal.ingredients.some((x) => lower(x.name) === lower(name)))
    if (!same) continue
    reasons.push(`Shares its ${lower(name)} with ${same.day}’s ${lower(same.meal.type)}, so less goes to waste`)
    break
  }
  if (meal.fiber >= 8) reasons.push(`${meal.fiber}g of fibre, which keeps you full`)
  const minutes = Number.parseInt(meal.prepTime, 10)
  if (minutes > 0 && minutes <= 20) reasons.push(`On the table in ${minutes} minutes`)
  return reasons.slice(0, 4)
}
