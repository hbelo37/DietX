import { findAllergens } from '../../api/_lib/allergens.js'
import { scaleMeal } from './portions.js'

// Changing a week by asking for it. Simple requests are understood right here, so they are instant;
// the rest go to /api/change-week, which uses the same functions to apply what the AI decides.
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const DAY = '(mon|tue|tues|wed|weds|thu|thur|thurs|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday)'
const lower = (value) => String(value ?? '').trim().toLowerCase()
const contains = (meal, food) => findAllergens(meal, [food]).length > 0
const total = (day) => day.meals.reduce((sum, meal) => sum + (meal.out ? 0 : Number(meal.calories) || 0), 0)
const kcal = (value) => value.toLocaleString('en-US')
const listed = (items) => items.join(', ').replace(/, ([^,]*)$/, ' and $1')

// Taking these out of a dish hardly changes its calories. Anything else needs a different dish.
const LIGHT = /onion|garlic|ginger|chill?i|coriander|cilantro|mint|basil|lemon|lime|tomato|capsicum|bell pepper|cucumber|mushroom|spinach|palak|methi|okra|bhindi|cabbage|lettuce|celery|zucchini|curry lea|parsley|dill|olive(?!\s*oil)|pickle/i
const canLeaveOut = (meal, food) => LIGHT.test(food) && !contains({ name: meal.name }, food)

// Gives every meal that `isBad` a dish of the same kind from elsewhere in the days, sized to match.
export function fillFrom(days, isBad) {
  const good = days.flatMap((day) => day.meals).filter((meal) => !meal.out && !isBad(meal))
  const used = new Map()
  const filled = []
  const next = days.map((day, d) => ({
    ...day,
    meals: day.meals.map((meal, m) => {
      if (meal.out || !isBad(meal)) return meal
      const today = day.meals.map((x) => x.name)
      const [pick] = good.filter((x) => lower(x.type) === lower(meal.type) && !today.includes(x.name))
        .sort((a, b) => (used.get(a.name) ?? 0) - (used.get(b.name) ?? 0) || Math.abs(a.calories - meal.calories) - Math.abs(b.calories - meal.calories))
      if (!pick) return meal
      used.set(pick.name, (used.get(pick.name) ?? 0) + 1)
      filled.push(`${d}-${m}`)
      return scaleMeal(pick, pick.calories > 0 && meal.calories > 0 ? Math.min(Math.max(meal.calories / pick.calories, 0.6), 1.6) : 1)
    }),
  }))
  return { days: next, filled }
}

// Applies changes to the days. Returns the new days, which meals changed ("day-meal"), and what happened in words.
export function applyChanges(days, { changes = [], leaveOut = [] }) {
  let next = days.map((day) => ({ ...day, meals: [...day.meals] }))
  const kinds = new Map()
  for (const change of changes) {
    const d = next.findIndex((day) => lower(day.day) === lower(change.day))
    if (d < 0) continue
    next[d].meals.forEach((meal, m) => {
      if (change.meal && lower(change.meal) !== lower(meal.type)) return
      const key = `${d}-${m}`
      if (change.do === 'skip' && !meal.out) next[d].meals[m] = { ...meal, out: true }
      else if (change.do === 'back' && meal.out) next[d].meals[m] = { ...meal, out: undefined }
      else if (change.do === 'size' && !meal.out && Number(change.percent) > 0) next[d].meals[m] = scaleMeal(meal, Math.min(Math.max(change.percent / 100, 0.5), 1.5))
      else if (change.do === 'replace' && change.new?.name) next[d].meals[m] = { ...change.new, type: meal.type }
      else return
      kinds.set(key, change.do)
    })
  }

  const without = []
  for (const food of leaveOut) {
    next = next.map((day, d) => ({
      ...day,
      meals: day.meals.map((meal, m) => {
        if (meal.out || !contains(meal, food) || !canLeaveOut(meal, food)) return meal
        if (!kinds.has(`${d}-${m}`)) kinds.set(`${d}-${m}`, 'without')
        const ingredients = meal.ingredients.filter((ing) => !contains({ name: ing.name }, food))
          .map((ing) => (ing.or && contains({ name: ing.or }, food) ? { ...ing, or: undefined } : ing))
        return { ...meal, ingredients, steps: undefined, tip: undefined, description: undefined }
      }),
    }))
    // A dish built around it can't just lose it.
    const { days: safe, filled } = fillFrom(next, (meal) => contains(meal, food))
    next = safe
    filled.forEach((key) => kinds.set(key, 'replace'))
    without.push(food)
  }

  const of = (kind) => [...kinds].filter(([, k]) => k === kind).map(([key]) => key.split('-').map(Number))
  const nameOf = ([d, m]) => `${next[d].day} ${lower(next[d].meals[m].type)}`
  const say = []
  const [skipped, back, replaced, plain] = ['skip', 'back', 'replace', 'without'].map(of)
  const sized = [...new Set(of('size').map(([d]) => d))]
  if (skipped.length) say.push(`${listed(skipped.map(nameOf))} ${skipped.length > 1 ? 'are' : 'is'} off the plan and the grocery list.`)
  if (back.length) say.push(`${listed(back.map(nameOf))} ${back.length > 1 ? 'are' : 'is'} back on the plan.`)
  if (sized.length) say.push(...sized.slice(0, 2).map((d) => `${next[d].day} went from ${kcal(total(days[d]))} to ${kcal(total(next[d]))} kcal.`))
  if (replaced.length === 1) say.push(`${nameOf(replaced[0])} is now ${next[replaced[0][0]].meals[replaced[0][1]].name}.`)
  if (replaced.length > 1) say.push(`${replaced.length} meals replaced.`)
  if (plain.length) say.push(`${listed(without)} left out of ${plain.length} ${plain.length > 1 ? 'meals' : 'meal'}.`)
  const text = say.join(' ')
  return { days: next, changed: [...kinds.keys()], leaveOut: without, say: text.charAt(0).toUpperCase() + text.slice(1) }
}

const dayOf = (text) => DAYS.find((day) => day.toLowerCase().startsWith(text.slice(0, 3)))

// Understands the most common requests without the AI, or returns null.
export function quickChange(request, days) {
  const text = lower(request).replace(/[’‘]/g, "'").replace(/[.!]+$/, '')
  const has = (day) => days.some((x) => x.day === day)

  const out = new RegExp(`^(?:(?:i'm|i am|we're|we are) )?(?:eating|dining|going) out (?:on |this )*${DAY}(?: (?:for )?(breakfast|lunch|dinner))?$`).exec(text)
  if (out && has(dayOf(out[1]))) {
    const day = days.find((x) => x.day === dayOf(out[1]))
    const meal = out[2] ?? 'dinner'
    if (day.meals.some((x) => lower(x.type) === meal && !x.out)) return applyChanges(days, { changes: [{ day: day.day, meal, do: 'skip' }] })
  }

  const size = new RegExp(`^make ${DAY} (?:a (?:bit|little) )?(lighter|smaller|bigger)$`).exec(text)
  if (size && has(dayOf(size[1]))) return applyChanges(days, { changes: [{ day: dayOf(size[1]), do: 'size', percent: size[2] === 'bigger' ? 115 : 85 }] })

  const no = /^(?:no|without|leave out) ([a-z]{3,20}(?: [a-z]{3,20})?)(?: this week)?$/.exec(text)
  if (no && !/meal|breakfast|lunch|dinner|snack|cook|day/.test(no[1])) {
    const hit = days.flatMap((day) => day.meals).filter((meal) => !meal.out && contains(meal, no[1]))
    if (hit.length === 0) return { days, changed: [], leaveOut: [no[1]], say: `There is no ${no[1]} this week. We’ll keep it out of new meals too.` }
    if (hit.every((meal) => canLeaveOut(meal, no[1]))) return applyChanges(days, { leaveOut: [no[1]] })
  }
  return null
}

// The same for one meal: portions and small ingredients. Anything else is null, and goes to /api/change-meal.
export function quickMealChange(request, meal) {
  const text = lower(request).replace(/[.!]+$/, '')
  const size = /^(?:make it |a )?(?:a (?:bit|little) )?(smaller|bigger|larger)(?: portion)?$/.exec(text)
  if (size) {
    const next = scaleMeal(meal, size[1] === 'smaller' ? 0.8 : 1.2)
    return { meal: next, say: `From ${kcal(meal.calories)} to ${kcal(next.calories)} kcal.` }
  }
  const no = /^(?:no|without|leave out) ([a-z]{3,20}(?: [a-z]{3,20})?)$/.exec(text)
  if (no && contains(meal, no[1]) && canLeaveOut(meal, no[1])) {
    return { meal: applyChanges([{ day: '', meals: [meal] }], { leaveOut: [no[1]] }).days[0].meals[0], say: `Made without ${no[1]}.` }
  }
  return null
}
// Something small in a dish that could be left out, to offer as an example
export const smallIngredient = (meal) => meal.ingredients.find(({ name }) => canLeaveOut(meal, name) && !meal.name.toLowerCase().includes(lower(name)))?.name
