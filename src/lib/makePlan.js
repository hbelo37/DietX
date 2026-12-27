import { postJson } from './api.js'
import { withCare } from './care.js'
import { cleanPlan } from './nutrition.js'
import { dayNames, firstDay, weekOf, withDays } from './plan.js'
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
    dietary: { allergies, dietType, dislikedFoods, conditions },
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
