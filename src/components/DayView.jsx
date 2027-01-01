import { dayTotals } from '../lib/nutrition'
import Art from './Art'
import { Icon, Notice } from './ui'
import { pantryNotice, pantryWarnings } from '../lib/pantry'

const kcal = (value) => value.toLocaleString('en-US')
const minutesOf = (meal) => Number.parseInt(meal.prepTime, 10) || 0

// How close a day (or an average day) is to its target
export function Totals({ totals, goal, label }) {
  return (
    <div className="totals">
      <p className="total"><strong>{kcal(totals.calories)}</strong> {goal ? `of ${kcal(goal.calories)} kcal` : 'kcal'} {label}</p>
      {['protein', 'carbs', 'fat'].map((name) => (
        <div key={name} className="macro">
          <span className="cap">{name}</span><span>{totals[name]}{goal && ` of ${goal[name]}`}g</span>
          {goal && <i aria-hidden="true"><b style={{ width: `${Math.min((totals[name] / (goal[name] || 1)) * 100, 100)}%` }} /></i>}
        </div>
      ))}
    </div>
  )
}

// One day, ready to cook from. `index` and `first` count from the start of the plan.
export default function DayView({ days, first = 0, index, today = -1, next = -1, dates, goal, hits = [], disabled, onPick, onOpen, onSwap, showPantryNotice = false, ideasOnly = false, children }) {
  const day = days[index - first]
  if (!day) return null
  return (
    <>
      <div className="strip" role="group" aria-label="Days">
        {days.map((other, i) => (
          <button type="button" key={i} aria-pressed={first + i === index} aria-label={other.day} className={first + i === today ? 'is-today' : ''} onClick={() => onPick(first + i)}>
            <span>{String(other.day).slice(0, 3)}</span><b>{ideasOnly ? `${other.meals.length} ${other.meals.length === 1 ? 'idea' : 'ideas'}` : dates?.[i]?.getDate() ?? kcal(dayTotals(other).calories)}</b>
          </button>
        ))}
      </div>
      <div className={ideasOnly ? undefined : "today"}>
        <section className="meals" aria-label={`${day.day}’s meals`}>
          {day.meals.map((meal, m) => (
            <article key={m} className={`meal ${next === m ? 'is-next' : ''} ${meal.out ? 'is-out' : ''} ${hits.includes(`${index}-${m}`) ? 'is-hit' : ''}`}>
              <button type="button" className="meal-open" onClick={() => onOpen(index, m)}>
                {!meal.out && <Art meal={meal} />}
                <span>
                  <small><span className="cap">{String(meal.type ?? '').toLowerCase()}</span>{next === m && <em>Up next</em>}</small>
                  <b>{meal.out ? 'Eating out' : meal.name}</b>
                  {!meal.out && <small>{kcal(meal.calories)} kcal{minutesOf(meal) > 0 && `, ${minutesOf(meal)} min`}<span className="more-detail">, {meal.protein}g protein</span></small>}
                  {meal.logReason && !meal.out && <small className="meal-log-reason">{meal.logReason}</small>}
                  {meal.allergens && !meal.out && <small className="warn">Check allergens</small>}
                </span>
              </button>
              {!meal.out && onSwap && <button type="button" className="swap" aria-label={`Swap ${meal.name}`} disabled={disabled} onClick={() => onSwap(index, m)}><Icon name="swap" /><span>Swap</span></button>}
            </article>
          ))}
        </section>
        {!ideasOnly && <aside>
          <section className="side"><h2>{index === today ? 'Today adds up to' : `${day.day} adds up to`}</h2><Totals totals={dayTotals(day)} goal={goal} />
            {showPantryNotice && day.pantry && <div style={{ marginTop: 12 }}>{pantryWarnings([day]).length ? <Notice type="warning">{pantryNotice([day])}</Notice> : <p className="muted">Pantry-based meals.</p>}</div>}
          </section>
          {children}
        </aside>}
      </div>
    </>
  )
}
