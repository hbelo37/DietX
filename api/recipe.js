import { BadAnswerError, HttpError, callGroq, handlePost, parseJsonObject, withRetry } from './_lib/ai.js'
import { findAllergens } from './_lib/allergens.js'

export const config = { maxDuration: 60 }

const text = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const list = (value) => (Array.isArray(value) ? value : []).slice(0, 20)

export function checkRecipe(answer) {
  const steps = list(answer.steps).map((step) => text(step, 400).replace(/^\d+[.)]\s*/, '')).filter(Boolean)
  if (steps.length < 2) throw new BadAnswerError('The AI returned an incomplete recipe. Please try again.')
  return { steps, tip: text(answer.tip, 240) }
}

// Writes the recipe for one meal, using what the plan says goes in it.
export default handlePost(async ({ meal, dietary, pantry }) => {
  const ingredients = list(meal?.ingredients).map((ing) => text(`${ing?.name ?? ''} ${ing?.amount ?? ''}`, 80)).filter(Boolean)
  if (!meal?.name || ingredients.length === 0) throw new HttpError(400, 'This meal has no ingredients to cook with.')
  if (!Array.isArray(dietary?.allergies)) throw new HttpError(400, 'Missing allergy details. Please reload the page and try again.')

  const allergies = list(dietary.allergies).map((a) => text(a, 60)).filter(Boolean)
  const minutes = Number.parseInt(meal.prepTime, 10)
  const prompt = `You are a chef writing for a home cook. Write the recipe for "${text(meal.name, 150)}", for one person.
Ingredients: ${ingredients.join(', ')}
${pantry === true ? 'Use only the listed ingredients and water. Do not suggest or add oil, salt, spices, garnishes, substitutes or other foods unless explicitly listed.' : 'You may add only water, salt, and common dry spices. Nothing else.'}
${minutes > 0 ? `It should take about ${minutes} minutes.` : ''}
Diet type: ${text(dietary.dietType, 60) || 'none'}. Health conditions: ${list(dietary.conditions).map((c) => text(c, 60)).join(', ') || 'none'}.
Allergies: ${allergies.join(', ') || 'none'}. NEVER include these or anything made from them, including as a garnish or a suggestion.

Write 4 to 6 steps. Each is one or two short sentences with the heat, the time and what to look for. Use the amounts given.
Return ONLY JSON: {"steps":["step","step"],"tip":"one short tip on taste, texture or storing it"}`

  const recipe = await withRetry(async () => checkRecipe(parseJsonObject(await callGroq({ messages: [{ role: 'user', content: prompt }], temperature: 0.4, max_completion_tokens: 1500 }))))
  const found = findAllergens({ name: '', description: [...recipe.steps, recipe.tip].join(' ') }, allergies)
  return found.length > 0 ? { ...recipe, allergens: found } : recipe
})
