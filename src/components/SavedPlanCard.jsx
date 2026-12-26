import { averageTotals } from '../lib/nutrition'
import { Macros } from './ui'

export default function SavedPlanCard({ plan, action }) {
  const average = averageTotals(plan.plan_data)
  return (
    <article className="card plan-card">
      <div>
        <p className="small">Saved {new Date(plan.created_at).toLocaleDateString()}</p>
        <h3>{plan.plan_name}</h3>
      </div>
      {average && <Macros {...average} label="Average per day" />}
      {action}
    </article>
  )
}
