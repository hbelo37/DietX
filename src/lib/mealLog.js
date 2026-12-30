import { dateOf, whereIsToday, withMeal } from './plan.js'
import { describeFoods, plannedNutrition, validateFoodItems } from './foodLog.js'

export const mealKey = type => String(type ?? '').trim().toUpperCase()
export const localDate = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
export const logEntries = (plan, date) => (Array.isArray(plan.mealLog) ? plan.mealLog : []).filter(entry => entry.date === date)
export const logFor = (plan, date, type) => logEntries(plan, date).find(entry => mealKey(entry.type) === mealKey(type))

const eventKey = entry => entry.date + ':' + mealKey(entry.type)
const eventTime = entry => Date.parse(entry?.loggedAt) || 0
const removals = plan => Array.isArray(plan.mealLogRemoved) ? plan.mealLogRemoved : []
const matches = (entry, date, type) => entry.date === date && mealKey(entry.type) === mealKey(type)
const nextStamp = (plan, date, type, now) => new Date(Math.max(now.getTime(), ...[...logEntries(plan, date), ...removals(plan)].filter(entry => matches(entry, date, type)).map(entry => eventTime(entry) + 1))).toISOString()


const SLOT_ORDER = ['BREAKFAST', 'MORNING SNACK', 'LUNCH', 'SNACK', 'EVENING SNACK', 'DINNER']
const STANDARD_SLOTS = ['BREAKFAST', 'LUNCH', 'SNACK', 'DINNER']
const rank = type => SLOT_ORDER.indexOf(mealKey(type))
const dateFromKey = key => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null
  const [y, m, d] = key.split('-').map(Number)
  const parsed = new Date(y, m - 1, d)
  return localDate(parsed) === key ? parsed : null
}

// A log is available today even when the plan starts later, has ended, or is
// missing meals. Keep previously logged dates without inventing plan dates.
export function logDays(plan, now = new Date()) {
  const today = localDate(now), days = new Map()
  const put = (date, index = null) => {
    const parsed = dateFromKey(date)
    if (!parsed || date > today || days.has(date)) return
    days.set(date, { index, date, label: date === today ? 'Today' : parsed.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) })
  }
  if (!plan.startsOn) {
    const at = whereIsToday(plan, now)
    if (at.when === 'during') put(today, at.index)
  } else {
    plan.days.forEach((_, index) => put(localDate(dateOf(plan, index)), index))
  }
  put(today)
  for (const entry of Array.isArray(plan.mealLog) ? plan.mealLog : []) put(entry.date)
  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date))
}

// Unplanned meals can be logged alongside planned ones, including an extra
// snack or a day with no plan. They never become actual plan meals.
export function logSlots(plan, date, now = new Date()) {
  const selected = logDays(plan, now).find(day => day.date === date)
  if (!selected) return []
  const meals = plan.days[selected.index]?.meals ?? []
  const slots = new Map()
  for (const meal of meals) {
    const type = mealKey(meal.type)
    if (type && !slots.has(type)) slots.set(type, { ...meal, type, unplanned: Boolean(meal.out || !meal.name) })
  }
  for (const type of STANDARD_SLOTS) {
    if (type === 'SNACK' && (slots.has('MORNING SNACK') || slots.has('EVENING SNACK'))) continue
    if (!slots.has(type)) slots.set(type, { type, unplanned: true })
  }
  for (const entry of logEntries(plan, date)) {
    const type = mealKey(entry.type)
    if (type && !slots.has(type)) slots.set(type, { type, unplanned: true })
  }
  return [...slots.values()].sort((a, b) => (rank(a.type) < 0 ? 99 : rank(a.type)) - (rank(b.type) < 0 ? 99 : rank(b.type)))
}

export function writeLog(plan, date, meal, status, description, now = new Date()) {
  const slot = logSlots(plan, date, now).find(m => mealKey(m.type) === mealKey(meal.type))
  if (!slot) throw new Error('Choose a meal from today or an earlier day.')
  if (!['planned', 'modified', 'different'].includes(status)) throw new Error('Choose what you ate.')
  if (slot.unplanned) status = 'different'
  const text = String(description ?? '').trim().slice(0, 600)
  if (status !== 'planned' && !text) throw new Error('Describe what you ate.')
  const entry = { date, type: slot.type, status, name: status === 'planned' ? slot.name : text, ...(slot.name && !slot.unplanned && { plannedName: slot.name }), loggedAt: nextStamp(plan, date, slot.type, now), ...(status === 'planned' && { nutrition: plannedNutrition(slot), ingredients: (slot.ingredients ?? []).map(({ name, amount }) => ({ name, amount })) }) }
  return { ...plan, mealLog: [...(Array.isArray(plan.mealLog) ? plan.mealLog : []).filter(x => !(x.date === date && mealKey(x.type) === entry.type)), entry] }
}

// A custom food entry replaces the representation of this meal in the diary,
// not the planned meal. The editor includes existing items when adding foods.
export function writeFoodLog(plan, date, meal, items, now = new Date()) {
  const foods = validateFoodItems(items)
  const previous = logFor(plan, date, meal.type)
  const status = previous?.status === 'planned' || previous?.status === 'modified' ? 'modified' : 'different'
  const next = writeLog(plan, date, meal, status, describeFoods(foods), now)
  return { ...next, mealLog: next.mealLog.map(entry => matches(entry, date, meal.type) ? { ...entry, foods } : entry) }
}

// Retain a small deletion event so an older plan's copy of this log cannot
// resurrect when the user switches plans.
export function removeLog(plan, date, type, now = new Date()) {
  if (!logFor(plan, date, type)) return plan
  return { ...plan,
    mealLog: plan.mealLog.filter(x => !matches(x, date, type)),
    mealLogRemoved: [...removals(plan).filter(x => !matches(x, date, type)), { date, type: mealKey(type), loggedAt: nextStamp(plan, date, type, now) }],
  }
}

// The meal diary belongs to the account, not just the plan being viewed.
// Older logs remain visible; edits/deletions take precedence across plans.
// Only the chosen plan is written during a normal log save.
export function accountMealLog(plan, savedPlans = [], drafts = []) {
  const entries = new Map(), deleted = new Map()
  const collect = (map, values) => {
    for (const entry of values) {
      if (!entry?.date || !mealKey(entry.type)) continue
      const key = eventKey(entry), previous = map.get(key)
      if (!previous || eventTime(entry) >= eventTime(previous)) map.set(key, entry)
    }
  }
  collect(entries, drafts)
  for (const source of [...savedPlans.map(p => p.plan_data ?? {}), plan]) {
    collect(entries, Array.isArray(source.mealLog) ? source.mealLog : [])
    collect(deleted, removals(source))
  }
  const sort = map => [...map].sort(([a], [b]) => a.localeCompare(b)).map(([, entry]) => entry)
  for (const [key, entry] of entries) {
    if (deleted.has(key) && eventTime(deleted.get(key)) >= eventTime(entry)) entries.delete(key)
  }
  return { ...plan, mealLog: sort(entries), mealLogRemoved: sort(deleted) }
}

// A meal logged as planned on a different plan is still actual food eaten,
// but is a deviation if the newly active plan has a different dish.
export function logsForPlanDay(plan, index, date) {
  const meals = plan.days[index]?.meals ?? []
  return logEntries(plan, date).map(entry => {
    const planned = meals.find(meal => mealKey(meal.type) === mealKey(entry.type))
    return entry.status === 'planned' && (!planned || planned.name !== entry.name) ? { ...entry, status: 'different' } : entry
  })
}


// Before a plan exists, keep logs on the user's device. Once a plan exists,
// merge them into that account's saved plan on the next successful log save.
const draftKey = userId => 'dietx-preplan-log:' + userId
export function readDraftLogs(userId) {
  if (!userId) return []
  try {
    const entries = JSON.parse(localStorage.getItem(draftKey(userId)) ?? '[]')
    return Array.isArray(entries) ? entries : []
  } catch { return [] }
}
export function saveDraftLogs(userId, entries) {
  if (!userId) throw new Error('Sign in to save your meal log.')
  try {
    if (entries.length) localStorage.setItem(draftKey(userId), JSON.stringify(entries))
    else localStorage.removeItem(draftKey(userId))
  } catch { throw new Error('Could not save your log on this device. Check your browser storage settings.') }
}
export function mergeDraftLogs(plan, entries) {
  if (!entries.length) return plan
  const logs = new Map(entries.map(entry => [entry.date + ':' + mealKey(entry.type), entry]))
  for (const entry of Array.isArray(plan.mealLog) ? plan.mealLog : []) logs.set(entry.date + ':' + mealKey(entry.type), entry)
  return { ...plan, mealLog: [...logs.values()] }
}

const END_HOUR = { BREAKFAST: 11, 'MORNING SNACK': 12, LUNCH: 15, SNACK: 18, 'EVENING SNACK': 18, DINNER: 23 }
// Never change logged, past, eaten-out, or previous meal slots. A late entry
// is still recorded but does not retroactively change the rest of that day.
export function upcomingMeals(plan, index, date, now = new Date()) {
  const day = plan.days[index]
  if (!Number.isInteger(index) || !day || date !== localDate(now) || day.pantry || !logDays(plan, now).some(x => x.index === index && x.date === date)) return []
  const entries = logsForPlanDay(plan, index, date)
  if (!entries.some(x => x.status !== 'planned')) return []
  const logged = new Set(entries.map(x => mealKey(x.type)))
  const last = Math.max(-1, ...day.meals.flatMap((m, i) => logged.has(mealKey(m.type)) ? [i] : []))
  const lastRank = Math.max(-1, ...entries.map(x => rank(x.type)))
  return day.meals.flatMap((meal, i) => i > last && rank(meal.type) > lastRank && !meal.out && !logged.has(mealKey(meal.type)) && now.getHours() < (END_HOUR[mealKey(meal.type)] ?? 0) ? [{ index: i, meal }] : [])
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
