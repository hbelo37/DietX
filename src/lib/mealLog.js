import { dateOf, whereIsToday, withMeal } from './plan.js'

export const mealKey = type => String(type ?? '').trim().toUpperCase()
export const localDate = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
export const logEntries = (plan, date) => (Array.isArray(plan.mealLog) ? plan.mealLog : []).filter(entry => entry.date === date)
export const logFor = (plan, date, type) => logEntries(plan, date).find(entry => mealKey(entry.type) === mealKey(type))

// A past plan day may be logged; future days never are. Older undated plans
// can be logged for today only, without inventing dates for their other days.
export function logDays(plan, now = new Date()) {
  const today = localDate(now)
  if (!plan.startsOn) {
    const at = whereIsToday(plan, now)
    return at.when === 'during' ? [{ index: at.index, date: today, label: 'Today' }] : []
  }
  return plan.days.flatMap((_, index) => {
    const day = dateOf(plan, index)
    const date = localDate(day)
    return date <= today ? [{ index, date, label: date === today ? 'Today' : day.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) }] : []
  }).reverse()
}

export function writeLog(plan, date, meal, status, description, now = new Date()) {
  if (!['planned', 'modified', 'different'].includes(status)) throw new Error('Choose what you ate.')
  const text = String(description ?? '').trim().slice(0, 600)
  if (status !== 'planned' && !text) throw new Error('Describe what you ate.')
  if (!logDays(plan, now).some(entry => entry.date === date && plan.days[entry.index]?.meals.some(m => mealKey(m.type) === mealKey(meal.type)))) throw new Error('Choose a meal from today or an earlier day.')
  const entry = { date, type: mealKey(meal.type), status, name: status === 'planned' ? (meal.out ? 'Eating out' : meal.name) : text, plannedName: meal.name, loggedAt: now.toISOString(), ...(status === 'planned' && !meal.out && { ingredients: (meal.ingredients ?? []).map(({ name, amount }) => ({ name, amount })) }) }
  return { ...plan, mealLog: [...(plan.mealLog ?? []).filter(x => !(x.date === date && mealKey(x.type) === entry.type)), entry] }
}

export const removeLog = (plan, date, type) => ({ ...plan, mealLog: (plan.mealLog ?? []).filter(x => !(x.date === date && mealKey(x.type) === mealKey(type))) })

const END_HOUR = { BREAKFAST: 11, 'MORNING SNACK': 12, LUNCH: 15, SNACK: 18, 'EVENING SNACK': 18, DINNER: 23 }
// Never change logged, past, eaten-out, or previous meal slots. A late entry
// is still recorded but does not retroactively change the rest of that day.
export function upcomingMeals(plan, index, date, now = new Date()) {
  const day = plan.days[index]
  if (!day || date !== localDate(now) || day.pantry || !logDays(plan, now).some(x => x.index === index && x.date === date)) return []
  const entries = logEntries(plan, date)
  if (!entries.some(x => x.status !== 'planned')) return []
  const logged = new Set(entries.map(x => mealKey(x.type)))
  const last = Math.max(-1, ...day.meals.flatMap((m, i) => logged.has(mealKey(m.type)) ? [i] : []))
  return day.meals.flatMap((meal, i) => i > last && !meal.out && !logged.has(mealKey(meal.type)) && now.getHours() < (END_HOUR[mealKey(meal.type)] ?? 0) ? [{ index: i, meal }] : [])
}

export function applyMealSuggestions(plan, index, date, suggestions, now = new Date()) {
  const eligible = upcomingMeals(plan, index, date, now)
  let next = plan
  const used = new Set()
  for (const suggestion of suggestions) {
    const slot = eligible.find(x => x.index === suggestion.index && x.meal.name === suggestion.previousName)
    if (!slot || used.has(slot.index)) throw new Error('Your upcoming meals changed. Review fresh suggestions.')
    used.add(slot.index)
    // Keep the slot, all recorded meals, other days and grocery state intact.
    next = withMeal(next, index, slot.index, { ...suggestion.meal, type: slot.meal.type, logReason: suggestion.reason })
  }
  return next
}

// Supabase stores plan data in JSONB, so key order can change on a round-trip.
export function samePlan(a, b) {
  const canonical = value => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().filter(k => value[k] !== undefined).map(k => [k, canonical(value[k])])) : value
  return JSON.stringify(canonical(a)) === JSON.stringify(canonical(b))
}
