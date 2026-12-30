import { cuisineLabel } from '../src/lib/cuisine.js'
import { BadAnswerError, HttpError, callGroq, handlePost, parseJsonObject, withRetry } from './_lib/ai.js'
import { pickSafe } from './regenerate-meal.js'

export const config = { maxDuration: 60 }

const text = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const list = (value) => (Array.isArray(value) ? value : []).slice(0, 30).map((v) => text(v, 60)).filter(Boolean)
const whole = (value) => Math.round(Number(value)) || 0

// The changed dish if there is one and it is safe, or the reason there isn't.
export function readChange(answer, type, allergies) {
  if (!answer.meal) return { meal: null, say: text(answer.note, 200) || 'Nothing needed to change for that.' }
  const [safe] = pickSafe([answer.meal], allergies, 0)
  if (!safe) throw new BadAnswerError('We could not make that change safely with your allergies. Please try another one.')
  return { meal: { ...safe, type }, say: text(answer.note, 200) || `It is now ${safe.name}.` }
}

// Changes one meal the way the person asked, and nothing else in their plan.
export default handlePost(async ({ request, meal, dietary }) => {
  const asked = text(request, 300)
  if (!asked) throw new HttpError(400, 'Tell us what to change.')
  if (!meal?.name || !meal?.type) throw new HttpError(400, 'Missing meal')
  // Never guess: a change without this could add something the user is allergic to.
  if (!Array.isArray(dietary?.allergies)) throw new HttpError(400, 'Missing allergy details. Please reload the page and try again.')
  const allergies = list(dietary.allergies)
  const type = text(meal.type, 40)
  const ingredients = (Array.isArray(meal.ingredients) ? meal.ingredients : []).slice(0, 15).filter((x) => x?.name).map((x) => `${text(x.name, 40)} ${text(x.amount, 20)}`.trim())

  const prompt = `You are a chef and nutritionist. Change one ${type.toLowerCase()} the way someone asks. Keep everything they did not ask about.
They say: "${asked}"

The meal: ${text(meal.name, 150)}, ${whole(meal.calories)} kcal, ${whole(meal.protein)}g protein, ${whole(meal.carbs)}g carbs, ${whole(meal.fat)}g fat, ${text(meal.prepTime, 10)} minutes.
Ingredients: ${ingredients.join(', ') || 'unknown'}

Their needs - these override the request:
- Allergies: ${allergies.join(', ') || 'none'}. NEVER include these or anything made from them, including sauces and garnishes.
- Preferred cuisine: ${cuisineLabel(dietary.cuisineRegion)} (prefer familiar dishes and locally common ingredients when compatible with restrictions and the request).
- Diet: ${text(dietary.dietType, 60) || 'none'}. Health: ${list(dietary.conditions).join(', ') || 'none'}. Dislikes: ${list(dietary.dislikedFoods).join(', ') || 'none'}

Rules:
- Change the same dish where you can. Use a different dish only if they ask for one, or the request can't work otherwise.
- The name must match what is now in it.
- Stay close to the old calories and protein unless they ask otherwise. calories = protein x 4 + carbs x 4 + fat x 9.
- 3 to 7 ingredients for one person, raw weight in grams ("120g") or a plain number for countable foods ("2"). Give the main 1 or 2 an "or": something else that works and fits their needs. Do not write a recipe.
- "note" is one short friendly sentence on what changed.
If you can't do it, it goes against their needs, or it is not about this meal, return "meal": null and say why in "note".

Return ONLY JSON: {"meal":{"name":"Dish","calories":400,"protein":30,"carbs":45,"fat":11,"fiber":7,"prepTime":15,"ingredients":[{"name":"Paneer","amount":"100g","or":"Tofu"}]},"note":""}`

  return withRetry(async () => readChange(parseJsonObject(await callGroq({ messages: [{ role: 'user', content: prompt }], temperature: 0.5, max_completion_tokens: 1800 })), type, allergies))
})
