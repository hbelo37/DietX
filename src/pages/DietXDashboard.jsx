import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/DietXAuthContext'
import { usePlans } from '../lib/usePlans'
import SavedPlanCard from '../components/SavedPlanCard'
import { TickDial } from '../components/Dial'
import { AppShell, Icon, Notice } from '../components/ui'
import MealPlan from './MealPlan'

export default function DietXDashboard() {
  const { storeMealPlan } = useAuth()
  const { plans, setPlans, error } = usePlans()
  const navigate = useNavigate()
  const open = (plan) => navigate('/saved-plans', { state: { planId: plan.id } })
  const [latest, ...others] = plans ?? []

  if (latest) {
    return (
      <MealPlan
        today
        plan={latest.plan_data}
        planId={latest.id}
        headerAction={<button type="button" className="text-btn" onClick={() => open(latest)}>Open plan<Icon name="next" /></button>}
        onStore={async (plan) => {
          const id = await storeMealPlan(latest.id, latest.plan_name, plan)
          setPlans(prev => prev.map(p => p.id === latest.id ? { ...p, id, plan_data: plan } : p))
        }}
      >
        {others.length > 0 && (
          <section className="more">
            <h2>Earlier plans</h2>
            <div className="card">{others.slice(0, 3).map(plan => <SavedPlanCard key={plan.id} plan={plan} onOpen={() => open(plan)} />)}</div>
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
          <section className="empty">
            <TickDial lit={[]}><strong>0</strong><span>kcal planned</span></TickDial>
            <h1>Plan your first week</h1>
            <p className="muted">Answer a few questions to get seven days of meals and one grocery list.</p>
            <Link to="/onboarding" className="btn">Build my week</Link>
          </section>
        )}
      </main>
    </AppShell>
  )
}
