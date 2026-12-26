import { averageTotals } from '../lib/nutrition'
import { MacroChips } from './ui'

export default function SavedPlanCard({ plan, action }) {
  const average = averageTotals(plan.plan_data)
  return (
    <article className="meal-card">
      <div className="meal-top">
        <div>
          <p className="saved-date">Created {new Date(plan.created_at).toLocaleDateString()}</p>
          <h3 className="meal-name">{plan.plan_name}</h3>
        </div>
        {action}
      </div>
      {average && (
        <>
          <p className="saved-date">Average per day</p>
          <MacroChips {...average} />
        </>
      )}
    </article>
  )
}
