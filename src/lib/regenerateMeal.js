import { postJson } from './api.js'

export function regenerateMeal(meal, reason, dietary) {
  return postJson('/api/regenerate-meal', { meal: { name: meal.name, type: meal.type, calories: meal.calories, protein: meal.protein }, reason, dietary })
}

export function writeRecipe(meal, dietary) {
  return postJson('/api/recipe', { meal: { name: meal.name, prepTime: meal.prepTime, ingredients: meal.ingredients }, dietary })
}
