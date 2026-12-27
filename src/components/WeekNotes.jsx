import { averageTotals } from '../lib/nutrition'
import { groceriesOf, prepOf, weekOf } from '../lib/plan'

const kcal = (value) => value.toLocaleString('en-US')
const time = (minutes) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`)

// What is worth knowing about a week, worked out from its meals so it follows every change
export default function WeekNotes({ plan, week }) {
  const days = weekOf(plan, week)
  const meals = days.flatMap((day) => day.meals).filter((meal) => !meal.out)
  const average = averageTotals({ days })
  const target = plan.target?.calories ? plan.target : null
  const perDay = (value) => Math.round(meals.reduce((sum, meal) => sum + (Number.parseInt(value(meal), 10) || 0), 0) / days.length)
  const [cooking, fiber] = [perDay((meal) => meal.prepTime), perDay((meal) => meal.fiber)]
  const { allergies = [] } = plan.dietary ?? {}
  const prep = prepOf(plan, week)
  const replaced = plan.replaced?.[week] ?? 0
  const buy = groceriesOf(plan, week).length

  return (
    <div className="notes">
      <section>
        <h2>An average day</h2>
        <ul className="rows">
          <li><span>Calories</span><span>{kcal(average.calories)}{target && ` of ${kcal(target.calories)}`}</span></li>
          {['protein', 'carbs', 'fat'].map((name) => <li key={name}><span className="cap">{name}</span><span>{average[name]}{target && ` of ${target[name]}`}g</span></li>)}
          {fiber > 0 && <li><span>Fibre</span><span>About {fiber}g</span></li>}
          {cooking > 0 && <li><span>Cooking</span><span>About {time(cooking)}</span></li>}
        </ul>
        {plan.target?.why && <p className="muted">{plan.target.why}</p>}
      </section>
      {prep.length > 0 && <section><h2>Get ahead</h2><ol className="steps">{prep.map((step) => <li key={step}>{step}</li>)}</ol></section>}
      <section>
        <h2>Good to know</h2>
        {plan.summary && <p>{plan.summary}</p>}
        {buy > 0 && <p>{buy} ingredients to buy{days.length > 3 ? ' for the week' : ''}.</p>}
        {allergies.length > 0 && <p>Planned without {allergies.join(', ').toLowerCase()}.{replaced > 0 && ` We replaced ${replaced} risky ${replaced > 1 ? 'meals' : 'meal'} before you saw ${replaced > 1 ? 'them' : 'it'}.`}</p>}
        <p className="muted">Nutrition numbers are estimates. If you have allergies, always check ingredients and labels yourself.</p>
      </section>
    </div>
  )
}
