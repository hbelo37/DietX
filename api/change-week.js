import { cuisineLabel } from '../src/lib/cuisine.js'
import { HttpError, callGroq, handlePost, parseJsonObject, withRetry } from './_lib/ai.js'
import { pickSafe } from './regenerate-meal.js'
import { applyChanges } from '../src/lib/changes.js'

export const config = { maxDuration: 60 }

const text = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const list = (value) => (Array.isArray(value) ? value : []).slice(0, 20).map((v) => text(v, 60)).filter(Boolean)

// Turns the AI's answer into changes we trust: known actions only, and no dish that may hold an allergen.
export function checkChanges(answer, allergies) {
  let refused = 0
  const changes = (Array.isArray(answer.changes) ? answer.changes : []).slice(0, 30).flatMap((change) => {
    if (!change?.day) return []
    if (change.do !== 'replace') return ['skip', 'back', 'size'].includes(change.do) ? [change] : []
    const [safe] = pickSafe([change.new], allergies, 0)
    if (!safe || !change.meal) { refused += 1; return [] }
    return [{ ...change, new: safe }]
  })
  return { changes, leaveOut: list(answer.leaveOut).slice(0, 4), refused }
}

// Changes one week the way the person asked, in their own words.
export default handlePost(async ({ request, days, dietary, today }) => {
  const asked = text(request, 300)
  if (!asked || !Array.isArray(days) || days.length === 0 || days.length > 7) throw new HttpError(400, 'Tell us what to change.')
  if (!Array.isArray(dietary?.allergies)) throw new HttpError(400, 'Missing allergy details. Please reload the page and try again.')
  const week = days.map((day) => ({ ...day, meals: (Array.isArray(day?.meals) ? day.meals : []).slice(0, 6).filter((meal) => meal?.name).map((meal) => ({ ...meal, ingredients: Array.isArray(meal.ingredients) ? meal.ingredients.filter((x) => x?.name) : [] })) }))
  const allergies = list(dietary.allergies)

  const prompt = `You look after someone's meal plan. Change it the way they ask, and change as little as possible.
They say: "${asked}"
Today is ${text(today, 12) || 'unknown'}.

The plan:
${week.map((day) => `${text(day.day, 12)}: ${day.meals.map((meal) => `${text(meal.type, 20)} ${text(meal.name, 60)}${meal.out ? ' (eating out)' : ` (${Math.round(meal.calories) || 0} kcal, ${Math.round(meal.protein) || 0}g protein, ${text(meal.prepTime, 8)} min; ${meal.ingredients.slice(0, 3).map((x) => text(x.name, 24)).join(', ')})`}`).join(' | ')}`).join('\n')}

Their needs - these override the request:
- Allergies: ${allergies.join(', ') || 'none'}. NEVER include these or anything made from them.
- Preferred cuisine: ${cuisineLabel(dietary.cuisineRegion)} (prefer familiar dishes and locally common ingredients when compatible with restrictions and the request).
- Diet: ${text(dietary.dietType, 60) || 'none'}. Health: ${list(dietary.conditions).join(', ') || 'none'}. Dislikes: ${list(dietary.dislikedFoods).join(', ') || 'none'}

What you can do, for each change:
- {"day":"Friday","meal":"DINNER","do":"skip"} when they won't eat that meal, for example eating out
- {"day":"Friday","meal":"DINNER","do":"back"} to undo a skip
- {"day":"Thursday","do":"size","percent":85} to make a day or one meal smaller or bigger
- {"day":"Monday","meal":"LUNCH","do":"replace","new":{"name":"Dish","calories":430,"protein":30,"carbs":45,"fat":14,"fiber":7,"prepTime":15,"ingredients":[{"name":"Paneer","amount":"100g","or":"Tofu"}]}}
Rules for replacing: at most 7 meals. Real dishes, not already in the plan, 4 to 6 ingredients for one person in grams. Close to the old meal's calories and protein unless they ask otherwise. calories = protein x 4 + carbs x 4 + fat x 9. If they have food to use up, use it in the next few days.
If they no longer want a food, put it in "leaveOut" and replace the dishes built around it.
If you can't do what they ask, or it is not about their meals, return no changes and say why in "note", in one short friendly sentence.

Return ONLY JSON: {"changes":[],"leaveOut":[],"note":""}`

  const answer = await withRetry(async () => parseJsonObject(await callGroq({ messages: [{ role: 'user', content: prompt }], temperature: 0.5, max_completion_tokens: 3500 })))
  const { changes, leaveOut, refused } = checkChanges(answer, allergies)
  const result = applyChanges(week, { changes, leaveOut })
  if (result.changed.length > 0) return result
  if (refused > 0) throw new HttpError(502, 'We could not find a dish that is safe for your allergies. Please try again.')
  return { ...result, say: text(answer.note, 200) || 'Nothing needed to change for that.' }
})
