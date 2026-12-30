import { averageTotals, cleanPlan } from '../lib/nutrition'
import { dateOf } from '../lib/plan'
import Art from './Art'
import { Icon } from './ui'

const NAMES = { 7: '1 week', 14: '2 weeks', 21: '3 weeks', 28: '4 weeks', 35: '5 weeks' }

export default function SavedPlanCard({ plan, onOpen, active = false, onActivate, activating = false, disabled = false }) {
  const cleaned = cleanPlan(plan.plan_data)
  const { days, length } = cleaned
  const average = averageTotals({ days })
  const count = Math.max(length ?? 0, days.length)
  const fmt = date => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
  const first = dateOf(cleaned, 0), last = dateOf(cleaned, Math.max(0, days.length - 1))
  const dates = first && days.length && !Number.isNaN(first.getTime()) && !Number.isNaN(last.getTime()) ? (days.length === 1 ? fmt(first) : fmt(first) + ' – ' + fmt(last)) : ''
  return (
    <article className="plan-row saved-plan-row">
      <button type="button" className="plan-row-open" onClick={onOpen} disabled={disabled} aria-label={`Open ${plan.plan_name}`}>
        <span className="plan-text">
          <b>{plan.plan_name}</b>
          {active && <span className="plan-active"><Icon name="check" />Active plan</span>}
          <span>{average ? `${NAMES[count] ?? `${count} ${count === 1 ? 'day' : 'days'}`}, about ${average.calories.toLocaleString('en-US')} kcal a day` : 'No meals in this plan'}</span>
          {dates && <span className="plan-date">{dates}</span>}
        </span>
        <span className="plan-art">{days.slice(0, 5).map((day, i) => day.meals.length > 0 && <Art key={i} meal={day.meals[Math.min(1, day.meals.length - 1)]} />)}</span>
        <Icon name="next" />
      </button>
      {!active && onActivate && <button className="btn btn-quiet btn-small plan-activate" type="button" disabled={disabled} onClick={onActivate}>{activating ? 'Activating…' : 'Make active'}</button>}
    </article>
  )
}
