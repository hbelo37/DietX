import { cuisineLabel } from '../src/lib/cuisine.js'
import { BadAnswerError, HttpError, callGroq, handlePost, parseJsonObject, withRetry } from './_lib/ai.js'
import { markAllergens } from './generate-plan.js'
import { energy, scaleMeal } from '../src/lib/portions.js'

export const config = { maxDuration: 60 }

const text = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const list = (value) => (Array.isArray(value) ? value : []).slice(0, 30).map((v) => text(v, 60)).filter(Boolean)

// Keeps the dishes that are safe, sized to the meal they would replace.
export function pickSafe(meals, allergies, calories) {
  const named = (Array.isArray(meals) ? meals : []).filter((meal) => meal?.name)
  const safe = markAllergens({ days: [{ meals: named }] }, allergies).days[0].meals.filter((meal) => !meal.allergens)
  return safe.map((meal) => scaleMeal(meal, calories > 0 && energy(meal) > 0 ? Math.min(Math.max(calories / energy(meal), 0.6), 1.6) : 1))
}

// Offers dishes that could take a meal's place. Pages opened before `count` existed get one dish back.
export default handlePost(async ({ meal, reason, dietary, avoid, count }) => {
  if (!meal?.name || !meal?.type) throw new HttpError(400, 'Missing meal')
  // Never guess: a swap without this could suggest something the user is allergic to.
  if (!Array.isArray(dietary?.allergies)) throw new HttpError(400, 'Missing allergy details. Please reload the page and try again.')

  const allergies = list(dietary.allergies)
  const type = text(meal.type, 40)
  const calories = Math.round(Number(meal.calories)) || 0
  const prompt = `You are a chef and nutritionist. Suggest 3 different dishes that could replace this ${type.toLowerCase()}: "${text(meal.name, 150)}".
${reason ? `Why it is being replaced: "${text(reason, 300)}"\n` : ''}Make them clearly different from it and from each other in main ingredient and style. One of them should be quick to cook.

Dietary needs - these override everything else:
- Allergies: ${allergies.join(', ') || 'none'}. NEVER include these or anything made from them, including sauces and garnishes.
- Preferred cuisine: ${cuisineLabel(dietary.cuisineRegion)} (prefer familiar dishes and locally common ingredients when compatible with restrictions and the request).
- Diet type: ${text(dietary.dietType, 60) || 'none'}
- Health conditions: ${list(dietary.conditions).join(', ') || 'none'}
- Foods they dislike: ${list(dietary.dislikedFoods).join(', ') || 'none'}
${list(avoid).length > 0 ? `- Already on their plan, so not these: ${list(avoid).join('; ')}` : ''}
${calories > 0 ? `Keep each close to ${calories} kcal and ${Math.round(Number(meal.protein) || 0)}g protein. calories must equal protein x 4 + carbs x 4 + fat x 9.` : ''}
Ingredients are for one person, 4 to 6 of them, raw weight in grams ("120g") or a plain number for countable foods ("2").
Give the main 1 or 2 an "or": something else that works in the same dish and also fits their needs. Do not write recipes.

Return ONLY JSON: {"meals":[{"name":"Dish","type":"${type}","calories":400,"protein":30,"carbs":45,"fat":11,"fiber":7,"prepTime":15,"ingredients":[{"name":"Paneer","amount":"100g","or":"Tofu"}]}]}`

  const meals = await withRetry(async () => {
    const answer = parseJsonObject(await callGroq({ messages: [{ role: 'user', content: prompt }], temperature: 0.8, max_completion_tokens: 2200 }))
    const safe = pickSafe(answer.meals, allergies, calories)
    if (safe.length === 0) throw new BadAnswerError('Could not find a replacement that is safe for you. Please try again.')
    return safe
  })
  return count ? { meals: meals.slice(0, 3) } : meals[0]
})
