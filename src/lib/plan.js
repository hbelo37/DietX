import { addUp, swapGroceries } from './groceries.js'

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const key = (date) => date.toLocaleDateString('en-CA')
const dateFrom = (start, days) => { const [y, m, d] = start.split('-').map(Number); return new Date(y, m - 1, d + days) }

// After mid-afternoon there is no point planning today.
export function firstDay(now = new Date()) {
  return key(new Date(now.getFullYear(), now.getMonth(), now.getDate() + (now.getHours() < 15 ? 0 : 1)))
}
export const dayNames = (start, from, count) => Array.from({ length: count }, (_, i) => DAYS[dateFrom(start, from + i).getDay()])

// Pantry updates also work on older undated plans without assigning invented dates.
export function pantryDayNames(source, startsOn, from, count) {
  if (!source || source.startsOn) return dayNames(startsOn, from, count)
  const existing = source.days.slice(from, from + count).map(day => DAYS.find(name => name.toLowerCase() === String(day.day).toLowerCase()))
  if (!existing.length || existing.some(name => !name) || new Set(existing).size !== existing.length) throw new Error('This older plan has invalid day labels. Create a new pantry plan instead.')
  const last = DAYS.indexOf(existing.at(-1))
  const names = [...existing, ...Array.from({ length: count - existing.length }, (_, i) => DAYS[(last + i + 1) % 7])]
  if (new Set(names).size !== names.length) throw new Error('This older plan has irregular day labels. Create a new pantry plan instead.')
  return names
}

// Older plans have no dates, only weekdays.
export const dateOf = (plan, index) => (plan.startsOn ? dateFrom(plan.startsOn, index) : null)

// Where today is in the plan: 'before', 'during' (with an index) or 'after'
export function whereIsToday(plan, now = new Date()) {
  if (!plan.startsOn) {
    const index = plan.days.findIndex((day) => day.day === DAYS[now.getDay()])
    return index < 0 ? { when: 'before', index: 0 } : { when: 'during', index }
  }
  const index = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - dateFrom(plan.startsOn, 0)) / 86400000)
  if (index < 0) return { when: 'before', index: 0 }
  return index < plan.days.length ? { when: 'during', index } : { when: 'after', index: 0 }
}

export const weekCount = (plan) => Math.max(Math.ceil(Math.max(plan.length ?? 0, plan.days.length) / 7), 1)
export const weekOf = (plan, week) => plan.days.slice(week * 7, week * 7 + 7)
export const prepOf = (plan, week) => (plan.preps?.[week] ?? (week === 0 && Array.isArray(plan.prep) ? plan.prep : [])).map(String).filter(Boolean)
// Older plans came with a list written by the AI, and one week only.
export const groceriesOf = (plan, week) => (plan.listFromMeals ? addUp(weekOf(plan, week).map(day => day.pantry ? { meals: [{ ingredients: day.pantry.shopping ?? [] }] } : day)) : plan.groceryList)

const eaten = (meal) => (meal.out ? { ...meal, ingredients: [] } : meal)

// Puts new days into the plan, starting at `from`, and keeps an older plan's grocery list right.
export function withDays(plan, from, days) {
  const next = [...plan.days]
  let { groceryList } = plan
  days.forEach((day, i) => {
    const before = next[from + i]
    next[from + i] = day
    if (plan.listFromMeals || !before) return
    day.meals.forEach((meal, m) => {
      if (before.meals[m] && meal !== before.meals[m]) groceryList = swapGroceries(groceryList, eaten(before.meals[m]), eaten(meal))
    })
  })
  return { ...plan, days: next, groceryList }
}

export function withMeal(plan, day, meal, next) {
  return withDays(plan, day, [{ ...plan.days[day], meals: plan.days[day].meals.map((old, i) => (i === meal ? next : old)) }])
}

export function tradeDays(plan, a, b, meal) {
  const next = [...plan.days]
  const put = (to, from) => { next[to] = { ...plan.days[to], meals: plan.days[to].meals.map((old, i) => (i === meal ? plan.days[from].meals[meal] : old)) } }
  put(a, b)
  put(b, a)
  return { ...plan, days: next }
}
