import { postJson } from './api.js'
import { withCare } from './care.js'
import { cleanPlan } from './nutrition.js'
import { pantryDayNames, firstDay, dayNames, weekOf, withDays } from './plan.js'
import { dailyTarget } from './target.js'

async function askForDays(profile, days, avoid = []) {
  const answer = await postJson('/api/generate-plan', { profile, days, avoid: avoid.slice(-28) })
  return { ...answer, days: cleanPlan(answer).days }
}

export async function createPlan(answers, length) {
  const { profile, care } = withCare(answers)
  const startsOn = firstDay()
  const { summary, prep, days, replaced } = await askForDays(profile, dayNames(startsOn, 0, Math.min(length, 7)))
  const { allergies, conditions, dietType = '', dislikedFoods = [], macros: _macros, ...asks } = profile
  return {
    summary, preps: [prep ?? []], replaced: [replaced ?? 0], days, length, startsOn, listFromMeals: true, target: dailyTarget(profile), care,
    // Kept with the plan, so that every later change respects them.
    dietary: { allergies, dietType, dislikedFoods, conditions, cuisineRegion: profile.cuisineRegion },
    // Everything else a later week needs. Someone's own macros are in `target`.
    asks,
  }
}

// Writes one week of an existing plan: a new one, or different meals for one that is there.
export async function writeWeek(plan, week) {
  const count = Math.min(7, Math.max(plan.length ?? 0, plan.days.length) - week * 7)
  const names = plan.startsOn ? dayNames(plan.startsOn, week * 7, count) : weekOf(plan, week).map((day) => day.day)
  const { calories, protein, carbs, fat } = plan.target ?? {}
  const profile = { ...plan.asks, ...plan.dietary, ...(calories && { macros: { protein, carbs, fat } }) }
  const had = plan.days.flatMap((day) => day.meals).map((meal) => meal.name)
  const answer = await askForDays(profile, names, had)
  const put = (list = []) => (value) => { const next = [...list]; next[week] = value; return Array.from(next, (x) => x ?? null) }
  return { ...withDays(plan, week * 7, answer.days), preps: put(plan.preps)(answer.prep ?? []), replaced: put(plan.replaced)(answer.replaced ?? 0) }
}

// A pantry request does not scale portions or alter an active plan. It returns one question, a reviewable diet draft, standalone meal ideas, or an unavailability result.
export async function requestPantryPlan({ profile, care = [], ingredients, approved, allowGaps, length, source, from = 0, adultConfirmed }) {
  const startsOn = source?.startsOn ?? firstDay()
  const names = pantryDayNames(source, startsOn, from, length)
  const answer = await postJson('/api/pantry-plan', { profile, days: names, ingredients, approved, allowGaps, adultConfirmed })
  if (answer.status === 'partial') return { ...answer, reviewDays: cleanPlan({ days: answer.ideas }).days }
  if (answer.status !== 'ready') return answer
  const days = cleanPlan(answer).days
  const { allergies, conditions, dietType = '', dislikedFoods = [], macros: _macros, ...asks } = profile
  const plan = { summary: 'Meals planned using your available and approved ingredients. Nutrition values are estimates.', days, length, startsOn, listFromMeals: true, target: dailyTarget(profile), care, dietary: { allergies, conditions, dietType, dislikedFoods, cuisineRegion: profile.cuisineRegion }, asks, ...(adultConfirmed === true && { pantryAdultConfirmed: true }) }
  if (source) {
    const next = withDays(source, from, days)
    const preps = [...(source.preps ?? [])], replaced = [...(source.replaced ?? [])]
    for (let i = Math.floor(from / 7); i <= Math.floor((from + days.length - 1) / 7); i++) { preps[i] = []; replaced[i] = 0 }
    return { ...answer, plan: { ...next, length: Math.max(source.length ?? 0, next.days.length), preps, replaced, listFromMeals: true, dietary: plan.dietary, asks: plan.asks, care, ...(adultConfirmed === true && { pantryAdultConfirmed: true }), target: source.target?.calories ? source.target : plan.target }, reviewDays: days }
  }
  return { ...answer, plan, reviewDays: days }
}
