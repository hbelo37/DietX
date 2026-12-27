import { scaleMeal } from './portions.js'
import { sampleWeek } from './sampleWeek.js'

// The example week, sized for an active adult. As in the app, a recipe shows only when asked for.
export const example = {
  days: sampleWeek.map((day) => ({ ...day, meals: day.meals.map(({ description, ...meal }) => ({ ...scaleMeal(meal, 1.5), recipe: description })) })),
  listFromMeals: true,
  target: { calories: 1850, protein: 155, carbs: 190, fat: 53 },
  asks: { goals: ['muscle'], lovedFoods: ['Paneer', 'Dal', 'Eggs', 'Mango'] },
  dietary: { allergies: [], conditions: [], dislikedFoods: ['Beetroot'] },
}
