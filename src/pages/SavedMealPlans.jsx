import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/DietXAuthContext'
import { usePlans } from '../lib/usePlans'
import { AppShell, Notice } from '../components/ui'
import SavedPlanCard from '../components/SavedPlanCard'
import MealPlan from './MealPlan'

export default function SavedMealPlans() {
  const { storeMealPlan, deleteMealPlan } = useAuth()
  const { plans, setPlans, error } = usePlans()
  const location = useLocation()
  // The home screen can link straight to one plan
  const [viewingId, setViewingId] = useState(location.state?.planId ?? null)

  const view = (id) => {
    setViewingId(id)
    window.scrollTo(0, 0)
  }

  const viewing = plans?.find(plan => plan.id === viewingId)
  if (viewing) {
    return (
      <MealPlan
        plan={viewing.plan_data}
        planId={viewing.id}
        title={viewing.plan_name}
        onBack={() => view(null)}
        onStore={async (plan) => {
          const id = await storeMealPlan(viewing.id, viewing.plan_name, plan)
          setPlans(prev => prev.map(p => p.id === viewing.id ? { ...p, id, plan_data: plan } : p))
          setViewingId(id)
        }}
        onDelete={async () => {
          await deleteMealPlan(viewing.id)
          setPlans(prev => prev.filter(p => p.id !== viewing.id))
          view(null)
        }}
      />
    )
  }

  return (
    <AppShell>
      <main className="page">
        <div className="plan-head"><h1>Plans</h1></div>
        <Notice>{error}</Notice>
        {!plans && !error && <p className="empty-note" role="status">Loading…</p>}
        {plans?.length === 0 && (
          <section className="empty">
            <h2>No saved plans yet</h2>
            <p className="muted">Every plan you make is kept here.</p>
            <Link to="/onboarding" className="btn">Plan my meals</Link>
          </section>
        )}
        {plans?.length > 0 && <div>{plans.map(plan => <SavedPlanCard key={plan.id} plan={plan} onOpen={() => view(plan.id)} />)}</div>}
      </main>
    </AppShell>
  )
}
