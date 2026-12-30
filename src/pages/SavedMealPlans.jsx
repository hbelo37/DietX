import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/DietXAuthContext'
import { usePlans } from '../lib/usePlans'
import { AppShell, Notice } from '../components/ui'
import SavedPlanCard from '../components/SavedPlanCard'
import MealPlan from './MealPlan'

export default function SavedMealPlans() {
  const { storeMealPlan, deleteMealPlan, makeActivePlan, getSavedMealPlans } = useAuth()
  const { plans, setPlans, error } = usePlans()
  const location = useLocation()
  // The home screen can link straight to one plan
  const [viewingId, setViewingId] = useState(location.state?.planId ?? null)
  const [activating, setActivating] = useState(null)
  const [actionError, setActionError] = useState('')
  const [status, setStatus] = useState('')
  const activeId = plans?.[0]?.id

  const view = (id) => {
    setViewingId(id)
    window.scrollTo(0, 0)
  }

  const activate = async id => {
    setActivating(id); setActionError(''); setStatus('')
    try {
      await makeActivePlan(id)
      const refreshed = await getSavedMealPlans()
      setPlans(refreshed)
      if (refreshed[0]?.id !== id) throw new Error('A newer plan is active. Try again.')
      setStatus('Active plan updated.')
    } catch (err) {
      setActionError(err.message || 'Could not change your active plan.')
      throw err
    } finally { setActivating(null) }
  }

  const viewing = plans?.find(plan => plan.id === viewingId)
  if (viewing) {
    return (
      <MealPlan
        key={viewing.id}
        plan={viewing.plan_data}
        planId={viewing.id}
        title={viewing.plan_name}
        planActive={viewing.id === activeId}
        onActivate={viewing.id !== activeId ? () => activate(viewing.id) : undefined}
        onBack={() => view(null)}
        onStore={async (plan) => {
          const id = await storeMealPlan(viewing.id, viewing.plan_name, plan)
          setPlans(prev => prev.map(p => p.id === viewing.id ? { ...p, id, plan_data: plan } : p))
          setViewingId(id)
        }}
        onDelete={async () => {
          await deleteMealPlan(viewing.id)
          setPlans(await getSavedMealPlans())
          view(null)
        }}
      />
    )
  }

  return (
    <AppShell>
      <main className="page">
        <div className="plan-head"><h1>Plans</h1></div>
        <Notice>{error || actionError}</Notice>
        {status && <p className="muted" role="status">{status}</p>}
        {!plans && !error && <p className="empty-note" role="status">Loading…</p>}
        {plans?.length === 0 && (
          <section className="empty">
            <h2>No saved plans yet</h2>
            <p className="muted">Every plan you make is kept here.</p>
            <Link to="/onboarding" className="btn">Plan my meals</Link>
          </section>
        )}
        {plans?.length > 0 && <div>{plans.map(plan => <SavedPlanCard key={plan.id} plan={plan} active={plan.id === activeId} disabled={Boolean(activating)} activating={activating === plan.id} onActivate={() => activate(plan.id).catch(() => {})} onOpen={() => view(plan.id)} />)}</div>}
      </main>
    </AppShell>
  )
}
