import { postJson } from './api.js'

export function regenerateMeal(meal, reason) {
  return postJson('/api/regenerate-meal', { meal: { name: meal.name, type: meal.type }, reason })
}
