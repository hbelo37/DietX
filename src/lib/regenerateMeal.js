import { postJson } from './api.js'
import { cleanPlan } from './nutrition.js'

const short = ({ name, type, calories, protein }) => ({ name, type, calories, protein })

// Three dishes that could take this meal's place
export async function findOthers(meal, dietary, avoid) {
  const { meals } = await postJson('/api/regenerate-meal', { meal: short(meal), dietary, avoid, count: 3 })
  return cleanPlan({ days: [{ meals }] }).days[0].meals
}

// One meal, changed the way they asked. `meal` is null when nothing changed, and `say` tells why.
export async function askForMeal(request, { name, type, calories, protein, carbs, fat, prepTime, ingredients }, dietary) {
  const answer = await postJson('/api/change-meal', { request, meal: { name, type, calories, protein, carbs, fat, prepTime, ingredients }, dietary })
  return { ...answer, meal: answer.meal && cleanPlan({ days: [{ meals: [answer.meal] }] }).days[0].meals[0] }
}

export function writeRecipe(meal, dietary, pantry = false) {
  return postJson('/api/recipe', { meal: { name: meal.name, prepTime: meal.prepTime, ingredients: meal.ingredients }, dietary, pantry })
}

export async function askForChange(request, days, dietary) {
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long' })
  const answer = await postJson('/api/change-week', { request, days, dietary, today })
  return { ...answer, days: cleanPlan(answer).days }
}
