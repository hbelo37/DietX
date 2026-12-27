import { HttpError, callGroq, handlePost, parseJsonObject, withRetry } from './_lib/ai.js'
import { markAllergens } from './generate-plan.js'
import { findAllergens } from './_lib/allergens.js'

export const config = { maxDuration: 60 }

const text = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

const list = (value) => (Array.isArray(value) ? value : []).slice(0, 20).map((v) => text(v, 60)).filter(Boolean)

export default handlePost(async ({ meal, reason, dietary }) => {
  if (!meal?.name || !meal?.type || !reason) throw new HttpError(400, 'Missing meal or reason')
  // Never guess: a swap without this could suggest something the user is allergic to.
  if (!Array.isArray(dietary?.allergies)) throw new HttpError(400, 'Missing allergy details. Please reload the page and try again.')

  const allergies = list(dietary.allergies)

  const name = text(meal.name, 150)
  const type = text(meal.type, 40)
  const prompt = `You are a diet planner. Replace this meal with a different one.
Meal to replace: "${name}" (type: ${type})
Reason for replacement: "${text(reason, 500)}"

Dietary needs - these override the reason above:
- Allergies: ${allergies.join(', ') || 'none'}. NEVER include these or anything made from them, including sauces and garnishes.
- Diet type: ${text(dietary.dietType, 60) || 'none'}
- Health conditions: ${list(dietary.conditions).join(', ') || 'none'}
- Foods they dislike: ${list(dietary.dislikedFoods).join(', ') || 'none'}
${Number(meal.calories) > 0 ? `
Keep it close to ${Math.round(meal.calories)} kcal and ${Math.round(Number(meal.protein) || 0)}g protein, unless the reason asks for something else.` : ''}
Ingredients are for one person, 4 to 6 of them, in grams ("120g") or a plain number for countable foods ("2").
Give the main 1 or 2 an "or": something else that works in the same dish and also fits their needs. Do not write a recipe.

Return ONLY a valid JSON object with exactly these fields:
{
  "name": "meal name",
  "type": "${type}",
  "calories": number,
  "protein": number,
  "carbs": number,
  "fat": number,
  "fiber": number,
  "prepTime": number,
  "ingredients": [{"name": "ingredient", "amount": "120g", "or": "alternative"}]
}

Do not include any explanation, markdown, or extra text. Only return the JSON object.`

  const startedAt = Date.now()
  let warning = ''
  for (let attempt = 0; attempt < 2; attempt++) {
    const newMeal = await withRetry(async () => parseJsonObject(await callGroq({ messages: [{ role: 'user', content: prompt + warning }], temperature: 0.7 })), startedAt)
    if (!newMeal.name) throw new HttpError(502, 'The AI returned an incomplete meal. Please try again.')

    const found = findAllergens(newMeal, allergies)
    if (found.length === 0) return markAllergens({ days: [{ meals: [newMeal] }] }, allergies).days[0].meals[0]
    console.warn('Rejected a swap containing an allergen')
    warning = `\n\nYour last suggestion, "${text(newMeal.name, 150)}", was rejected because it may contain: ${found.join(', ')}. Suggest something completely different.`
  }
  throw new HttpError(502, 'Could not find a replacement that is safe for your allergies. Please try again.')
})
