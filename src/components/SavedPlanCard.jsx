import { averageTotals, cleanPlan, dayTotals } from '../lib/nutrition'
import { WeekBars } from './Dial'
import { Icon } from './ui'

export default function SavedPlanCard({ plan, onOpen }) {
  const average = averageTotals(plan.plan_data)
  const days = cleanPlan(plan.plan_data).days.map(day => ({ totals: dayTotals(day) }))
  return (
    <button type="button" className="plan-row" onClick={onOpen} aria-label={`Open ${plan.plan_name}`}>
      <span className="plan-text">
        <b>{plan.plan_name}</b>
        <span>{average ? `${average.calories.toLocaleString('en-US')} kcal a day, ${average.protein}g protein` : 'No meals in this plan'}</span>
      </span>
      <WeekBars days={days} />
      <Icon name="next" />
    </button>
  )
}
