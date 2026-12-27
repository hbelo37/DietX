import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/DietXAuthContext'
import { usePlans } from '../lib/usePlans'
import { BoardShape } from '../components/Board'
import SavedPlanCard from '../components/SavedPlanCard'
import { AppShell, Notice } from '../components/ui'
import MealPlan from './MealPlan'

export default function DietXDashboard() {
  const { storeMealPlan } = useAuth()
  const { plans, setPlans, error } = usePlans()
  const navigate = useNavigate()
  const [latest, ...others] = plans ?? []

  if (latest) {
    return (
      <MealPlan
        today
        title="This week"
        plan={latest.plan_data}
        planId={latest.id}
        onStore={async (plan) => {
          const id = await storeMealPlan(latest.id, latest.plan_name, plan)
          setPlans(prev => prev.map(p => p.id === latest.id ? { ...p, id, plan_data: plan } : p))
        }}
      >
        {others.length > 0 && (
          <section className="more">
            <h2>Earlier plans</h2>
            {others.slice(0, 3).map(plan => <SavedPlanCard key={plan.id} plan={plan} onOpen={() => navigate('/saved-plans', { state: { planId: plan.id } })} />)}
          </section>
        )}
      </MealPlan>
    )
  }

  return (
    <AppShell>
      <main className="page">
        <Notice>{error}</Notice>
        {!plans && !error && <p className="empty-note" role="status">Loading your week…</p>}
        {plans && (
          <section className="unwritten">
            <BoardShape />
            <h1>Your week goes here</h1>
            <p className="muted">Tell us what you like to eat, or just your macros, and get your meals and one grocery list.</p>
            <Link to="/onboarding" className="btn">Plan my meals</Link>
          </section>
        )}
      </main>
    </AppShell>
  )
}
