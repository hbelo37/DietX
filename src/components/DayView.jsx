import { useState } from 'react'
import { cookingSteps, dayTotals } from '../lib/nutrition'
import { Count, Macros, TickDial } from './Dial'
import { Icon, Pill, Sheet } from './ui'

const reasons = ['Too spicy', "Don't have ingredients", 'Dislike this dish', 'Too heavy', 'Too time-consuming', 'Other']
const mealIcons = { breakfast: 'sunrise', lunch: 'sun', dinner: 'moon' }
const kcal = (value) => value.toLocaleString('en-US')

export function SwapSheet({ meal, onSubmit, onClose }) {
  const [reason, setReason] = useState('')
  return (
    <Sheet title="Swap this meal?" onClose={onClose}>
      <p className="muted">What isn&apos;t right about {meal.name}?</p>
      <div className="pills">{reasons.map(r => <Pill key={r} selected={reason === r} onClick={() => setReason(r)}>{r}</Pill>)}</div>
      <label className="label" htmlFor="reason">Or describe it in your own words</label>
      <textarea id="reason" className="field" rows={2} value={reasons.includes(reason) ? '' : reason} onChange={e => setReason(e.target.value)} />
      <div className="sheet-actions">
        <button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button>
        <button type="button" className="btn" disabled={!reason.trim()} onClick={() => onSubmit(reason)}>Swap meal</button>
      </div>
    </Sheet>
  )
}

export function WeekStrip({ days, index, onPick }) {
  return (
    <div className="week" role="group" aria-label="Days">
      {days.map((day, i) => (
        <button type="button" key={i} aria-pressed={i === index} aria-label={day.day} onClick={() => onPick(i)}>
          <span>{String(day.day ?? '').slice(0, 3)}</span>
          <b>{kcal(dayTotals(day).calories)}</b>
        </button>
      ))}
    </div>
  )
}

function Meal({ meal, open, next, eaten, onEat, onToggle, onSwap, onRecipe, onUse, working, disabled }) {
  const type = String(meal.type ?? '').toLowerCase()
  const steps = cookingSteps(meal)
  const minutes = meal.prepTime && `${Number.parseInt(meal.prepTime, 10) || meal.prepTime} min`
  return (
    <article className={`meal ${open ? 'is-open' : ''} ${eaten ? 'is-eaten' : ''}`} aria-busy={working === 'swap'}>
      {onEat && <button type="button" className="eat" aria-pressed={eaten} aria-label={`Ate ${meal.name}`} onClick={onEat}><Icon name="check" /></button>}
      <h3>
        <button type="button" aria-expanded={open} onClick={onToggle}>
          {!onEat && <span className="meal-icon"><Icon name={mealIcons[type] ?? 'snack'} /></span>}
          <span className="meal-text">
            <span className="meal-name">{meal.name}</span>
            <span className="meal-meta"><span className="cap">{type}</span>{minutes && <span>{minutes}</span>}{next && <span className="next">Up next</span>}{meal.allergens && <span className="warn">Check allergens</span>}</span>
          </span>
          <span className="meal-kcal">{kcal(meal.calories)}<small>kcal</small></span>
          <Icon name="down" />
        </button>
      </h3>
      {open && (
        <div className="meal-body">
          {meal.allergens && <p className="notice">This may contain {meal.allergens.join(' and ').toLowerCase()}. Swap it, or check every ingredient first.</p>}
          {meal.ingredients.length > 0 && (
            <section>
              <h4>What goes in</h4>
              <ul className="rows" aria-label="Ingredients">
                {meal.ingredients.map((ing, i) => (
                  <li key={i}>
                    <span>{ing.name}{ing.or && (onUse
                      ? <button type="button" className="or" disabled={disabled} onClick={() => onUse(i)} aria-label={`Use ${ing.or} instead of ${ing.name}`}><Icon name="swap" />or {ing.or}</button>
                      : <em> or {ing.or}</em>)}</span>
                    <span>{ing.amount}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {steps.length > 0 && (
            <section>
              <h4>Recipe</h4>
              <ol className="steps" aria-label="Cooking steps">{steps.map((step, i) => <li key={i}>{step}</li>)}</ol>
              {meal.tip && <p className="tip">Tip: {meal.tip}</p>}
            </section>
          )}
          <div className="meal-actions">
            {onRecipe && steps.length === 0 && meal.ingredients.length > 0 && <button type="button" className="btn" disabled={disabled} onClick={onRecipe} aria-label={`Get the recipe for ${meal.name}`}><Icon name="recipe" />{working === 'recipe' ? 'Writing the recipe…' : 'Get the recipe'}</button>}
            {onSwap && <button type="button" className="btn btn-quiet" disabled={disabled} onClick={onSwap} aria-label={`Swap ${meal.name}`}><Icon name="swap" />{working === 'swap' ? 'Finding another…' : 'Swap this meal'}</button>}
          </div>
        </div>
      )}
    </article>
  )
}

// Tapping part of the gauge opens its meal, and opening a meal lights up its part.
// With `eaten` and `onEat`, meals can be ticked off and the gauge fills up through the day.
export default function DayView({ day, next, eaten, onEat, onSwap, onRecipe, onUse, working, disabled }) {
  const [open, setOpen] = useState(null)
  const pick = (i) => setOpen(open === i ? null : i)
  const totals = dayTotals(day)
  const meal = day.meals[open]
  const shares = day.meals.map(m => (totals.calories ? m.calories / totals.calories : 1 / day.meals.length))
  const soFar = eaten && dayTotals({ meals: day.meals.filter((_, i) => eaten.includes(i)) })
  const done = eaten && day.meals.every((_, i) => eaten.includes(i))
  const shown = meal ?? soFar ?? totals
  return (
    <div className="day-box">
      <div className="day">
        <section className="day-summary" aria-label="Nutrition">
          <TickDial shares={shares} lit={meal ? [open] : eaten ?? null} onPick={pick}>
            <span className="cap">{meal ? meal.type?.toLowerCase() : done ? 'All done' : eaten ? 'Eaten' : 'Whole day'}</span>
            <strong><Count value={shown.calories} /></strong>
            <span>{eaten && !meal ? `of ${kcal(totals.calories)} kcal` : 'kcal'}</span>
          </TickDial>
          <Macros macros={shown} goal={eaten && !meal ? totals : undefined} />
        </section>
        <div>
          <section className="card" aria-label="Meals">
            {day.meals.map((m, i) => (
              <Meal
                key={i} meal={m} next={next === i} open={open === i} onToggle={() => pick(i)}
                eaten={Boolean(eaten?.includes(i))} onEat={onEat && (() => onEat(i))}
                onSwap={onSwap && (() => onSwap(m))} onRecipe={onRecipe && (() => onRecipe(m))} onUse={onUse && ((ingredient) => onUse(m, ingredient))}
                working={working?.name === m.name ? working.kind : undefined} disabled={disabled}
              />
            ))}
          </section>
          {day.whyThisWorks && <p className="why">{day.whyThisWorks}</p>}
        </div>
      </div>
    </div>
  )
}
