import { averageTotals, cleanPlan } from '../lib/nutrition'
import Art from './Art'
import { Icon } from './ui'

const NAMES = { 7: '1 week', 14: '2 weeks', 21: '3 weeks', 28: '4 weeks', 35: '5 weeks' }

export default function SavedPlanCard({ plan, onOpen }) {
  const { days, length } = cleanPlan(plan.plan_data)
  const average = averageTotals({ days })
  const count = Math.max(length ?? 0, days.length)
  return (
    <button type="button" className="plan-row" onClick={onOpen} aria-label={`Open ${plan.plan_name}`}>
      <span className="plan-text">
        <b>{plan.plan_name}</b>
        <span>{average ? `${NAMES[count] ?? `${count} ${count === 1 ? 'day' : 'days'}`}, about ${average.calories.toLocaleString('en-US')} kcal a day` : 'No meals in this plan'}</span>
      </span>
      <span className="plan-art">{days.slice(0, 5).map((day, i) => day.meals.length > 0 && <Art key={i} meal={day.meals[Math.min(1, day.meals.length - 1)]} />)}</span>
      <Icon name="next" />
    </button>
  )
}
