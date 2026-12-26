import { useState, useEffect, useCallback } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/DietXAuthContext'
import { AppShell, Notice } from '../components/ui'
import SavedPlanCard from '../components/SavedPlanCard'
import MealPlan from './MealPlan'
import hands from '../assets/photos/hands.webp'

export default function SavedMealPlans() {
  const { getSavedMealPlans, saveMealPlan } = useAuth()
  const location = useLocation()
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // The dashboard can link straight to one plan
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
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const viewingPlan = plans.find(plan => plan.id === viewingId)
  if (viewingPlan) {
    return (
      <MealPlan
        plan={viewingPlan.plan_data}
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
      <main className="wrap section">
        <h1 className="title">Your saved plans</h1>
        <div style={{ marginTop: 36 }}>
          {loading ? (
            <p className="loading" role="status">Loading…</p>
          ) : error ? (
            <Notice>{error}</Notice>
          ) : plans.length === 0 ? (
            <section className="empty">
              <div>
                <h2 className="heading">No saved plans yet</h2>
                <p className="lead">Make your first one. It takes five short steps.</p>
                <Link to="/onboarding" className="btn-primary">Plan my week</Link>
              </div>
              <img src={hands} alt="Two hands holding a bowl of lentils and rice" />
            </section>
          ) : (
            <div className="plan-grid">
              {plans.map(plan => (
                <SavedPlanCard key={plan.id} plan={plan} action={<button type="button" className="btn-swap" onClick={() => view(plan.id)}>View plan</button>} />
              ))}
            </div>
          )}
        </div>
      </main>
    </AppShell>
  )
}
