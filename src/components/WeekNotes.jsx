import { hasPantry } from '../lib/pantry'
import { averageTotals, dayTotals } from '../lib/nutrition'
import { groceriesOf, prepOf, weekOf } from '../lib/plan'
import { Totals } from './DayView'

const kcal = (value) => value.toLocaleString('en-US')
const time = (minutes) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`)
const minutesOf = (meal) => Number.parseInt(meal.prepTime, 10) || 0

// What is worth knowing about a week, worked out from its meals so it follows every change
export default function WeekNotes({ plan, week, onOpen }) {
  const days = weekOf(plan, week)
  const meals = days.flatMap((day, d) => day.meals.map((meal, m) => ({ ...meal, at: [week * 7 + d, m] }))).filter((meal) => !meal.out)
  const target = plan.target?.calories ? plan.target : null
  const perDay = (value) => Math.round(meals.reduce((sum, meal) => sum + (Number.parseInt(value(meal), 10) || 0), 0) / days.length)
  const [cooking, fiber] = [perDay((meal) => meal.prepTime), perDay((meal) => meal.fiber)]
  const most = Math.max(...days.map((day) => dayTotals(day).calories), target?.calories ?? 0, 1)
  const protein = meals.reduce((top, meal) => (!top || meal.protein > top.protein ? meal : top), null)
  const quickest = meals.filter(minutesOf).reduce((top, meal) => (!top || minutesOf(meal) < minutesOf(top) ? meal : top), null)
  const { allergies = [] } = plan.dietary ?? {}
  const prep = prepOf(plan, week)
  const summary = hasPantry(days) ? "Includes meals using your available and approved pantry ingredients. Check estimated amounts against your actual stock." : plan.summary
  const replaced = plan.replaced?.[week] ?? 0
  const buy = groceriesOf(plan, week).length

  return (
    <div className="notes">
      <section>
        <h2>An average day</h2>
        <Totals totals={averageTotals({ days })} goal={target} />
        {plan.target?.why && <p className="muted">{plan.target.why}</p>}
      </section>
      <section>
        <h2>Day by day</h2>
        <ul className="bars">
          {days.map((day, i) => {
            const { calories } = dayTotals(day)
            return <li key={i}><span>{String(day.day).slice(0, 3)}</span><i aria-hidden="true"><b style={{ width: `${(calories / most) * 100}%` }} /></i><span>{kcal(calories)} kcal</span></li>
          })}
        </ul>
      </section>
      <section>
        <h2>Good to know</h2>
        <ul className="rows">
          {protein?.protein > 0 && <li><button type="button" onClick={() => onOpen(...protein.at)}><span>Most protein</span><b>{protein.name}</b></button></li>}
          {quickest && <li><button type="button" onClick={() => onOpen(...quickest.at)}><span>Quickest, {minutesOf(quickest)} min</span><b>{quickest.name}</b></button></li>}
          {cooking > 0 && <li><span>Cooking a day</span><span>About {time(cooking)}</span></li>}
          {fiber > 0 && <li><span>Fibre a day</span><span>About {fiber}g</span></li>}
          {buy > 0 && <li><span>To buy</span><span>{buy} ingredients</span></li>}
          {allergies.length > 0 && <li><span>Planned without</span><span>{allergies.join(', ')}</span></li>}
        </ul>
        {replaced > 0 && <p className="muted">We replaced {replaced} risky {replaced > 1 ? 'meals before you saw them' : 'meal before you saw it'}.</p>}
      </section>
      {(prep.length > 0 || summary) && (
        <section>
          <h2>{prep.length > 0 ? 'Get ahead' : 'About this plan'}</h2>
          {prep.length > 0 && <ol className="steps">{prep.map((step) => <li key={step}>{step}</li>)}</ol>}
          {summary && <p className="muted">{summary}</p>}
        </section>
      )}
      {plan.care?.length > 0 && (
        <section>
          <h2>Medicines and supplements</h2>
          <ul className="why">{plan.care.map((note) => <li key={note}>{note}</li>)}</ul>
          <p className="muted">These are common ones, not a full list. Your pharmacist can check everything you take. Never stop a medicine because of this.</p>
        </section>
      )}
      <p className="muted fine">Nutrition numbers are estimates. If you have allergies, always check ingredients and labels yourself.</p>
    </div>
  )
}
