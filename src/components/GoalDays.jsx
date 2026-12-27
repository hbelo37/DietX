import { useState } from 'react'
import { findAllergens } from '../../api/_lib/allergens.js'
import { example } from '../lib/example'
import { dayTotals } from '../lib/nutrition'
import { scaleMeal } from '../lib/portions'
import { readSentence } from '../lib/sentence'
import Art from './Art'
import { Icon } from './ui'

const meals = example.days.flatMap((day) => day.meals)
const day = (index, by) => example.days[index].meals.map((meal) => scaleMeal(meal, by))
// A day made only of dishes that pass the test
const only = (test) => ['BREAKFAST', 'LUNCH', 'SNACK', 'DINNER'].map((type) => meals.filter((meal) => meal.type === type && test(meal)).at(-1)).filter(Boolean)
const goals = [
  ['Lose weight', 'Smaller portions, with the protein kept high so you stay full.', day(5, 0.85), { way: 'body', goals: ['lose'] }],
  ['Build muscle', 'More food and more protein, spread across the day.', day(2, 1.3), { way: 'body', goals: ['muscle'] }],
  ['Vegetarian', 'Protein from paneer, dal and curd, with no eggs or meat.', only((meal) => findAllergens(meal, ['Eggs', 'Chicken', 'Fish']).length === 0), readSentence('vegetarian')],
  ['Dairy-free', 'No milk, curd, paneer or ghee in any meal.', only((meal) => findAllergens(meal, ['Dairy']).length === 0), readSentence('no dairy')],
]
const kcal = (value) => value.toLocaleString('en-US')

// What a day looks like for a few kinds of people, from the example week
export default function GoalDays({ onStart }) {
  const [picked, setPicked] = useState(0)
  const [name, text, dishes, answers] = goals[picked]
  const totals = dayTotals({ meals: dishes })
  return (
    <>
      <div className="views goal-tabs" role="group" aria-label="Goals">{goals.map(([goal], i) => <button type="button" key={goal} aria-pressed={picked === i} onClick={() => setPicked(i)}>{goal}</button>)}</div>
      <div className="week goal-day">
        <ol key={name}>{dishes.map((meal) => (
          <li key={meal.type}><small className="cap">{meal.type.toLowerCase()}</small><Art meal={meal} /><b>{meal.name}</b><small>{meal.calories} kcal, {meal.protein}g protein</small></li>
        ))}</ol>
        <footer>
          <p><b>{kcal(totals.calories)} kcal and {totals.protein}g protein</b><span>{text}</span></p>
          <button type="button" className="btn" onClick={() => onStart(answers)}>Plan mine like this<Icon name="next" /></button>
        </footer>
      </div>
    </>
  )
}
