import { averageTotals, cleanPlan, dayTotals, energySplit } from '../lib/nutrition'

export default function SavedPlanCard({ plan, onOpen }) {
  const average = averageTotals(plan.plan_data)
  const days = cleanPlan(plan.plan_data).days.map(day => ({ name: day.day, kcal: dayTotals(day).calories, split: energySplit(dayTotals(day)) }))
  const most = Math.max(...days.map(d => d.kcal), 1)
  return (
    <button type="button" className="plan-card" onClick={onOpen} aria-label={`Open ${plan.plan_name}`}>
      <span className="plan-name">{plan.plan_name}</span>
      <span className="muted">Saved {new Date(plan.created_at).toLocaleDateString()}</span>
      <span className="bars" aria-hidden="true">{days.map((d, i) => <span key={i}><i style={{ height: `${(d.kcal / most) * 100}%`, gridTemplateRows: d.split.map(part => `${part}fr`).join(' ') }}>{['protein', 'carbs', 'fat'].map(name => <b key={name} style={{ background: `var(--${name})` }} />)}</i>{String(d.name ?? '').charAt(0)}</span>)}</span>
      {average
        ? <span className="plan-average"><b>{average.calories}</b> kcal a day, {average.protein}g protein</span>
        : <span className="plan-average">No meals in this plan</span>}
    </button>
  )
}
