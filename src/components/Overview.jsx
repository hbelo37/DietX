import { averageTotals, dayTotals } from '../lib/nutrition'
import { Macros, WeekBars } from './Dial'
import { Icon } from './ui'

const kcal = (value) => value.toLocaleString('en-US')
const time = (minutes) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60 ? `${minutes % 60} min` : ''}`.trim())
const minutesOf = (meal) => Number.parseInt(meal.prepTime, 10) || 0

// The week at a glance, worked out from the meals themselves so it follows every swap.
export default function Overview({ plan, onOpen }) {
  const average = averageTotals(plan)
  const target = plan.target?.calories ? plan.target : null
  const meals = plan.days.flatMap((day, dayIndex) => day.meals.map(meal => ({ ...meal, dayIndex, day: day.day })))
  const timed = meals.filter(minutesOf)
  const best = (list, score) => list.reduce((top, meal) => (!top || score(meal) > score(top) ? meal : top), null)
  const protein = best(meals, m => m.protein)
  const quickest = best(timed, m => -minutesOf(m))
  const fiber = Math.round(meals.reduce((sum, m) => sum + (m.fiber ?? 0), 0) / plan.days.length)
  const cooking = Math.round(timed.reduce((sum, m) => sum + minutesOf(m), 0) / plan.days.length)
  const allergies = (plan.dietary?.allergies ?? []).join(', ')
  const prep = Array.isArray(plan.prep) ? plan.prep.map(String).filter(Boolean) : []

  return (
    <div className="overview">
      <section className="card week-card" aria-label="Average day">
        <div>
          <h2>An average day</h2>
          <p className="big"><strong>{kcal(average.calories)}</strong> kcal{target && <span>Your target is {kcal(target.calories)}</span>}</p>
          <Macros macros={average} goal={target ?? undefined} />
          {plan.target?.why && <p className="muted">{plan.target.why}</p>}
        </div>
        <div className="week-chart">
          <WeekBars days={plan.days.map(day => ({ totals: dayTotals(day) }))} />
          <ol>{plan.days.map((day, i) => <li key={i}><button type="button" aria-label={`Open ${day.day}`} onClick={() => onOpen(i)}><span>{String(day.day ?? '').slice(0, 3)}</span><b>{kcal(dayTotals(day).calories)}</b></button></li>)}</ol>
        </div>
      </section>

      <div className="overview-pair">
        <section className="card facts" aria-label="Good to know">
          <h2>Good to know</h2>
          <ul>
            {protein?.protein > 0 && <li><button type="button" onClick={() => onOpen(protein.dayIndex)}><span>Most protein</span><b>{protein.name}</b><i>{protein.protein}g</i><Icon name="next" /></button></li>}
            {quickest && <li><button type="button" onClick={() => onOpen(quickest.dayIndex)}><span>Quickest</span><b>{quickest.name}</b><i>{minutesOf(quickest)} min</i><Icon name="next" /></button></li>}
            {cooking > 0 && <li><span>Cooking a day</span><b>About {time(cooking)}</b></li>}
            {fiber > 0 && <li><span>Fibre a day</span><b>About {fiber}g</b></li>}
            {plan.groceryList.length > 0 && <li><span>To buy</span><b>{plan.groceryList.length} ingredients</b></li>}
            {allergies && <li><span>Leaves out</span><b>{allergies}</b></li>}
          </ul>
        </section>
        {prep.length > 0 && (
          <section className="card facts">
            <h2>Get ahead</h2>
            <ol className="steps">{prep.map((step, i) => <li key={i}>{step}</li>)}</ol>
          </section>
        )}
      </div>
      <p className="muted">Nutrition numbers are estimates. If you have allergies, always check the ingredients and labels yourself.</p>
    </div>
  )
}
