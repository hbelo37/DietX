import { useState, useEffect, useCallback } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/DietXAuthContext'
import { AppShell, Notice } from '../components/ui'
import SavedPlanCard from '../components/SavedPlanCard'
import MealPlan from './MealPlan'
import grain from '../assets/bowls/grain.webp'

export default function SavedMealPlans() {
  const { getSavedMealPlans, saveMealPlan } = useAuth()
  const location = useLocation()
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // Today can link straight to one plan
  const [viewingId, setViewingId] = useState(location.state?.planId ?? null)

  const loadPlans = useCallback(async () => {
    try {
      setPlans(await getSavedMealPlans())
      setError('')
    } catch (err) {
      console.error('Error loading plans:', err)
      setError('We could not load your saved plans. Please refresh to try again.')
    } finally {
      setLoading(false)
    }
  }, [getSavedMealPlans])

  useEffect(() => {
    loadPlans()
  }, [loadPlans])

  const view = (id) => {
    setViewingId(id)
    window.scrollTo(0, 0)
  }

  const viewingPlan = plans.find(plan => plan.id === viewingId)
  if (viewingPlan) {
    return (
      <MealPlan
        plan={viewingPlan.plan_data}
        title={viewingPlan.plan_name}
        onBack={() => view(null)}
        onSave={async (currentPlan) => {
          const planName = `${viewingPlan.plan_name} (updated ${new Date().toLocaleDateString()})`
          await saveMealPlan(planName, currentPlan)
          await loadPlans()
          view(null)
        }}
      />
    )
  }

  return (
    <AppShell>
      <main className="page">
        <h1>Plans</h1>
        {loading ? (
          <p className="empty-note" role="status">Loading…</p>
        ) : error ? (
          <Notice>{error}</Notice>
        ) : plans.length === 0 ? (
          <section className="empty">
            <img src={grain} alt="" />
            <h2>No saved plans yet</h2>
            <p className="muted">Make a week you like, save it, and it stays here.</p>
            <Link to="/onboarding" className="btn">Build my week</Link>
          </section>
        ) : (
          <div className="plan-grid">{plans.map(plan => <SavedPlanCard key={plan.id} plan={plan} onOpen={() => view(plan.id)} />)}</div>
        )}
      </main>
    </AppShell>
  )
}
