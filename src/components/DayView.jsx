import { useState } from 'react'
import { cookingSteps, dayTotals } from '../lib/nutrition'
import { DayDial, MacroBars, MacroRing } from './Dial'
import { Icon, Pill, Sheet } from './ui'

const reasons = ['Too spicy', "Don't have ingredients", 'Dislike this dish', 'Too heavy', 'Too time-consuming', 'Other']

export function SwapSheet({ meal, onSubmit, onClose }) {
  const [reason, setReason] = useState('')
  return (
    <Sheet title="Swap this meal?" onClose={onClose}>
      <p className="muted">Tell us why {meal.name} isn&apos;t right for you.</p>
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
      {days.map((day, i) => {
        const totals = dayTotals(day)
        return (
          <button type="button" key={i} aria-pressed={i === index} aria-label={day.day} onClick={() => onPick(i)}>
            <span>{String(day.day ?? '').slice(0, 3)}</span>
            <MacroRing macros={totals} width={14} />
            <small>{totals.calories}</small>
          </button>
        )
      })}
    </div>
  )
}

function Meal({ meal, open, onToggle, onSwap, swapping, disabled }) {
  const steps = cookingSteps(meal.description)
  return (
    <article className={`meal ${open ? 'is-open' : ''}`} aria-busy={swapping}>
      <h3>
        <button type="button" aria-expanded={open} onClick={onToggle}>
          <span className="meal-type">{meal.type?.toLowerCase()}</span>
          <span className="meal-name">{meal.name}</span>
          <span className="meal-kcal">{meal.calories}<small> kcal</small></span>
          <Icon name="down" />
        </button>
      </h3>
      {open && (
        <div className="meal-body">
          <p className="meal-facts">
            {meal.prepTime && <span><Icon name="clock" />{Number.parseInt(meal.prepTime, 10) || meal.prepTime} min</span>}
            <span className="dot protein">{meal.protein}g protein</span><span className="dot carbs">{meal.carbs}g carbs</span><span className="dot fat">{meal.fat}g fat</span>
          </p>
          <div className="meal-columns">
            {steps.length > 0 && <ol className="steps" aria-label="Cooking steps">{steps.map((step, i) => <li key={i}>{step}</li>)}</ol>}
            {meal.ingredients.length > 0 && <ul className="ingredients" aria-label="Ingredients">{meal.ingredients.map((ing, i) => <li key={i}><span>{ing.name}</span><span>{ing.amount}</span></li>)}</ul>}
          </div>
          {onSwap && <button type="button" className="btn btn-quiet" disabled={disabled} onClick={onSwap} aria-label={`Swap ${meal.name}`}><Icon name="swap" />{swapping ? 'Finding another…' : 'Swap this meal'}</button>}
        </div>
      )}
    </article>
  )
}

// Tapping a slice of the plate opens its meal, and opening a meal lights up its slice.
export default function DayView({ day, onSwap, swapping, disabled, firstOpen = 0 }) {
  const [open, setOpen] = useState(firstOpen)
  const pick = (i) => setOpen(open === i ? null : i)
  const totals = dayTotals(day)
  return (
    <div className="day">
      <div className="day-plate">
        <DayDial meals={day.meals} macros={totals} picked={open} onPick={pick} />
        <MacroBars macros={day.meals[open] ?? totals} />
      </div>
      <div className="day-meals">
        {day.meals.map((meal, i) => (
          <Meal key={i} meal={meal} open={open === i} onToggle={() => pick(i)} onSwap={onSwap && (() => onSwap(meal))} swapping={swapping === meal.name} disabled={disabled} />
        ))}
        {day.whyThisWorks && <p className="why"><b>Why this works for you</b>{day.whyThisWorks}</p>}
      </div>
    </div>
  )
}
