import { HttpError, callGroq, handlePost, parseJsonObject } from './_lib/ai.js'

export const config = { maxDuration: 60 }

const text = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

export default handlePost(async ({ meal, reason }) => {
  if (!meal?.name || !meal?.type || !reason) throw new HttpError(400, 'Missing meal or reason')

  const name = text(meal.name, 150)
  const type = text(meal.type, 40)
  const content = await callGroq({
    messages: [{
      role: 'user',
      content: `You are a diet planner. Replace this meal with a different one.
Meal to replace: "${name}" (type: ${type})
Reason for replacement: "${text(reason, 500)}"

Return ONLY a valid JSON object with exactly these fields:
{
  "name": "meal name",
  "type": "${type}",
  "description": "short description",
  "calories": number,
  "protein": number,
  "carbs": number,
  "fat": number,
  "prepTime": number,
  "ingredients": [{"name": "ingredient", "amount": "quantity"}]
}

Do not include any explanation, markdown, or extra text. Only return the JSON object.`,
    }],
    temperature: 0.7,
  })

  const newMeal = parseJsonObject(content)
  if (!newMeal.name) throw new HttpError(502, 'The AI returned an incomplete meal. Please try again.')
  return newMeal
})
