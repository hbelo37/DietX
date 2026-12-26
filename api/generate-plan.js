import { BadAnswerError, HttpError, callGroq, handlePost, parseJsonObject, withRetry } from './_lib/ai.js'

export const config = { maxDuration: 60 }

const goalLabels = {
  lose: 'Lose weight',
  muscle: 'Gain muscle',
  maintain: 'Maintain weight',
  healthy: 'Eat healthier',
  energy: 'More energy',
}

const SYSTEM_PROMPT = `You are an expert nutritionist and professional chef. Generate a highly varied, creative and detailed 7-day meal plan.

VARIETY RULES - STRICTLY FOLLOW:
- Every single meal across all 7 days must be UNIQUE - never repeat the same dish twice
- Use loved foods in different preparations each day. Example: if they love chicken → Monday=Grilled Chicken Bowl, Tuesday=Chicken Curry, Wednesday=Chicken Stir Fry, Thursday=Lemon Herb Baked Chicken, Friday=Chicken Soup
- Vary cooking styles daily: grilling, baking, stir-frying, steaming, slow cooking, sauteing
- Vary cuisines across the week: Indian, Mediterranean, Asian, Mexican, Middle Eastern, Continental
- Breakfast must never repeat: rotate between egg dishes, porridges, smoothie bowls, parathas, toasts, idli, upma, omelettes, pancakes

GOAL-BASED NUTRITION RULES:
- If goals include "Lose weight": calorie deficit, high fiber, low refined carbs, lean proteins
- If goals include "Gain muscle": calorie surplus, high protein (2g per kg bodyweight), complex carbs around workouts
- If goals include "Maintain weight": balanced macros, maintenance calories
- If goals include "Eat healthier": whole foods, minimal processed ingredients, rich in micronutrients
- If goals include "More energy": complex carbs, iron-rich foods, B-vitamin sources, avoid sugar spikes
- If multiple goals selected, balance the nutrition approach to serve all goals simultaneously

RECIPE RULES - BE VERY SPECIFIC:
- Description must be a clear step-by-step mini recipe of 2-3 short sentences
- Always mention exact cooking technique, time and temperature
- Good example: "Heat 10g oil in pan over medium heat. Add 5g minced garlic, sauté 30 seconds. Add 150g chicken breast cubed, season with 3g cumin and 2g paprika, cook 8 minutes until golden. Serve over 120g cooked rice garnished with fresh coriander."
- Bad example (never do this): "Cook chicken with spices and serve with rice"

STRICT MEASUREMENT RULES:
- Use grams for all weighed ingredients: meats, vegetables, grains, dairy, oils, spices, liquids
- Use whole numbers for countable items: eggs ("2 eggs"), roti ("2 rotis"), banana ("1 banana")
- Never use cups, bowls, tablespoons, teaspoons or any volumetric measurement
- Grocery list must follow same rules

IMPORTANT FOR JSON VALIDITY:
- Keep descriptions to max 3 short sentences to avoid response cutoff
- Keep ingredient lists to max 6 items per meal
- Output compact JSON on a single line, with no indentation or line breaks
- Return ONLY valid JSON, no extra text before or after

Return ONLY valid JSON in this exact format:
{
  "summary": "2-3 sentence explanation of why this plan works for this person",
  "groceryList": [{"item": "Chicken breast", "amount": "500g"}],
  "days": [
    {
      "day": "Monday",
      "meals": [
        {
          "type": "BREAKFAST",
          "name": "Meal name",
          "description": "Step by step cooking instructions here, 2-3 short sentences",
          "ingredients": [{"name": "ingredient", "amount": "150g"}],
          "calories": 400,
          "protein": 30,
          "carbs": 45,
          "fat": 12,
          "prepTime": 10
        }
      ],
      "whyThisWorks": "One sentence explanation for this day"
    }
  ]
}
Include breakfast, lunch, dinner and snacks based on meals per day. Strictly avoid disliked foods and allergens. Incorporate loved foods creatively.`

const text = (value, max = 60) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const list = (value) => (Array.isArray(value) ? value : []).slice(0, 20).map((v) => text(v)).filter(Boolean).join(', ')

function describeProfile(p) {
  const goals = Array.isArray(p.goals) ? p.goals : p.goal ? [p.goal] : []
  return `
Age: ${text(p.age)}, Gender: ${text(p.gender)}, Height: ${text(p.height)}cm, Weight: ${text(p.weight)}kg
Goals: ${list(goals.map((g) => goalLabels[g] || g)) || 'General health'}, Activity: ${text(p.activity)}
Max cooking time: ${text(p.cookingTime)} mins, Meals per day: ${text(p.mealsPerDay)}
Foods they love: ${list(p.lovedFoods) || 'none'}
Foods they dislike: ${list(p.dislikedFoods) || 'none'}
Diet type: ${text(p.dietType)}, Allergies: ${list(p.allergies) || 'none'}
Health conditions: ${list(p.conditions) || 'none'}, Budget: ${text(p.budget)}
Additional notes: ${text(p.notes, 500) || 'none'}`
}

// A repaired answer can be missing its end, so make sure the whole week is there.
export function checkPlan(plan) {
  const complete = Array.isArray(plan.days) && plan.days.length >= 7
    && plan.days.every((day) => day?.day && Array.isArray(day.meals) && day.meals.length > 0 && day.meals.every((meal) => meal?.name))
  if (!complete) throw new BadAnswerError('The AI returned an incomplete plan. Please try again.')
  return plan
}

export default handlePost(async (body) => {
  const { profile } = body
  if (!profile || typeof profile !== 'object' || !profile.budget) throw new HttpError(400, 'Missing profile details')

  return withRetry(async () => checkPlan(parseJsonObject(await callGroq({
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `Generate a 7-day meal plan for: ${describeProfile(profile)}` },
    ],
    temperature: 0.8,
    // Prompt + this must stay under 8,000: Groq's free-tier tokens-per-minute limit for this model
    max_completion_tokens: 6500,
  }, 'The meal plan was too long and got cut off. Please try again, or choose fewer meals per day.'))))
})
