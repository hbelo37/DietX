import { cuisineLabel } from '../src/lib/cuisine.js'
import { dailyTarget } from '../src/lib/target.js'
import { fillFrom } from '../src/lib/changes.js'
import { energy, scaleMeal } from '../src/lib/portions.js'
import { findAllergens } from './_lib/allergens.js'
import { BadAnswerError, HttpError, callGroq, handlePost, parseJsonObject, withRetry } from './_lib/ai.js'

export const config = { maxDuration: 60 }

const goalLabels = {
  lose: 'Lose weight',
  muscle: 'Gain muscle',
  maintain: 'Maintain weight',
  healthy: 'Eat healthier',
  energy: 'More energy',
}

export const SYSTEM_PROMPT = `You are an expert nutritionist and chef. Plan the days of meals you are asked for.

MEALS
- Never repeat a dish. Prefer the chosen cuisine or food region: familiar dishes, staple foods and ingredients typically available there. Vary dishes, cooking style and proteins; include other compatible foods when useful. Do not infer nationality or claim current store availability.
- Name real dishes that can be cooked within the time given.
- NEVER use their allergens or disliked foods, or anything made from them, and always follow their diet type.
- Respect health conditions, for example low sugar and slow carbs for diabetes, low salt for high blood pressure.
- Keep to the budget. Reuse ingredients across the week so little is wasted.

NUMBERS
- Hit the calories given for each meal type, and the daily protein, carbs and fat, within 5%. Choose portion sizes that really add up to them.
- calories must equal protein x 4 + carbs x 4 + fat x 9.

INGREDIENTS
- 4 to 6 for each meal, for one person, raw weight in grams ("120g"). Only countable foods use a plain number ("2").
- Use the same name for the same food all week.
- Give the main 1 or 2 ingredients of each meal an "or": something else that works in the same dish, in the same amount, with similar nutrition. It must also fit their allergies and diet.

Do NOT write recipes or cooking steps.
Return ONLY JSON on a single line, in this format:
{"summary":"2 sentences on why this week suits this person","prep":["3 short things to prepare ahead, naming the days they are for"],"days":[{"day":"Monday","meals":[{"type":"BREAKFAST","name":"Dish","ingredients":[{"name":"Paneer","amount":"100g","or":"Tofu"},{"name":"Spinach","amount":"80g"}],"calories":400,"protein":30,"carbs":45,"fat":11,"fiber":7,"prepTime":15}]}]}`

const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

// How a day's calories are shared out
const MEALS = {
  2: { LUNCH: 0.5, DINNER: 0.5 },
  3: { BREAKFAST: 0.28, LUNCH: 0.38, DINNER: 0.34 },
  4: { BREAKFAST: 0.25, LUNCH: 0.33, SNACK: 0.12, DINNER: 0.3 },
  5: { BREAKFAST: 0.22, 'MORNING SNACK': 0.1, LUNCH: 0.3, 'EVENING SNACK': 0.1, DINNER: 0.28 },
}

function describeTarget(p) {
  const meals = MEALS[p.mealsPerDay] ?? MEALS[3]
  const target = dailyTarget(p)
  if (!target?.calories) return `Meals each day: ${Object.keys(meals).join(', ')}\nDaily target: enough food for their age and situation. Do not restrict calories.`
  return `Meals each day: ${Object.entries(meals).map(([type, share]) => `${type} ${Math.round(target.calories * share)} kcal`).join(', ')}
Daily target: ${target.calories} kcal, ${target.protein}g protein, ${target.carbs}g carbs, ${target.fat}g fat`
}

const text = (value, max = 60) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const list = (value) => (Array.isArray(value) ? value : []).slice(0, 20).map((v) => text(v)).filter(Boolean).join(', ')

export function describeProfile(p) {
  const goals = Array.isArray(p.goals) ? p.goals : p.goal ? [p.goal] : []
  return `
Age: ${text(p.age)}, Gender: ${text(p.gender)}, Height: ${text(p.height)}cm, Weight: ${text(p.weight)}kg
Goals: ${list(goals.map((g) => goalLabels[g] || g)) || 'General health'}, Activity: ${text(p.activity)}
${describeTarget(p)}
Preferred cuisine: ${cuisineLabel(p.cuisineRegion)}
Max cooking time: ${text(p.cookingTime)} mins
Foods they love: ${list(p.lovedFoods) || 'none'}
Foods they dislike: ${list(p.dislikedFoods) || 'none'}
Diet type: ${text(p.dietType)}, Allergies: ${list(p.allergies) || 'none'}
Health conditions: ${list(p.conditions) || 'none'}, Budget: ${text(p.budget)}
Supplements they already take: ${list(p.supplements) || 'none'}
Additional notes: ${text(p.notes, 500) || 'none'}`
}

// A repaired answer can be missing its end, so make sure every day is there.
export function checkPlan(plan, names = WEEK) {
  const days = Array.isArray(plan.days) ? plan.days.slice(0, names.length) : []
  const complete = days.length === names.length
    && days.every((day) => Array.isArray(day.meals) && day.meals.length > 0 && day.meals.every((meal) => meal?.name))
  if (!complete) throw new BadAnswerError('The AI returned an incomplete plan. Please try again.')
  return { ...plan, days: days.map((day, i) => ({ ...day, day: names[i] })) }
}

// AI models are poor at adding up a day. When one misses the target, every portion that day grows or shrinks to match.
export function fitToTarget(plan, target) {
  if (!target?.calories) return plan
  return {
    ...plan,
    days: plan.days.map((day) => {
      const total = day.meals.reduce((sum, meal) => sum + energy(meal), 0)
      const ratio = total > 0 ? target.calories / total : 1
      const by = Math.abs(ratio - 1) > 0.04 ? Math.min(Math.max(ratio, 0.6), 1.6) : 1
      return { ...day, meals: day.meals.map((meal) => scaleMeal(meal, by)) }
    }),
  }
}

// The AI is told to avoid allergens, but it can slip. Meals that look risky are marked, so the app can warn about them.
export function markAllergens(plan, allergies) {
  if (allergies.length === 0) return plan
  return {
    ...plan,
    days: plan.days.map((day) => ({
      ...day,
      meals: day.meals.map((meal) => {
        const allergens = findAllergens(meal, allergies)
        const ingredients = (Array.isArray(meal.ingredients) ? meal.ingredients : []).map((ing) => {
          if (!ing?.or || findAllergens({ name: ing.or }, allergies).length === 0) return ing
          return { ...ing, or: undefined }
        })
        return { ...meal, ingredients, ...(allergens.length > 0 && { allergens }) }
      }),
    })),
  }
}

// Nobody should have to deal with a risky meal. It becomes another dish from the same days, or stays marked if there is none.
export function replaceRisky(plan) {
  const { days, filled } = fillFrom(plan.days, (meal) => Boolean(meal.allergens))
  return { ...plan, days, replaced: filled.length }
}

export default handlePost(async ({ profile, days, avoid }) => {
  if (!profile || typeof profile !== 'object' || !profile.budget) throw new HttpError(400, 'Missing profile details')
  const allergies = (Array.isArray(profile.allergies) ? profile.allergies : []).slice(0, 20).map((a) => text(a)).filter(Boolean)
  const asked = (Array.isArray(days) ? days : []).filter((day) => WEEK.includes(day)).slice(0, 7)
  const names = asked.length > 0 ? asked : WEEK
  const had = (Array.isArray(avoid) ? avoid : []).slice(-28).map((name) => text(name, 45)).filter(Boolean)

  const plan = await withRetry(async () => checkPlan(parseJsonObject(await callGroq({
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `Plan ${names.length} days, in this order: ${names.join(', ')}.\nFor: ${describeProfile(profile)}${had.length > 0 ? `\nThey just had these, so plan other dishes: ${had.join('; ')}` : ''}` },
    ],
    temperature: 0.8,
    // Prompt + this must stay under 8,000: Groq's free-tier tokens-per-minute limit for this model
    max_completion_tokens: Math.min(had.length > 0 ? 6200 : 6500, 1500 + names.length * 900),
  }, 'The meal plan was too long and got cut off. Please try again, or choose fewer meals per day.')), names))
  return fitToTarget(replaceRisky(markAllergens(plan, allergies)), dailyTarget(profile))
})
