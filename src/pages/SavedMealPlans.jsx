import { useState, useEffect, useCallback } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/DietXAuthContext'
import { Notice, PageHeader, TopBar } from '../components/ui'
import SavedPlanCard from '../components/SavedPlanCard'
import MealPlan from './MealPlan'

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
    window.scrollTo(0, 0)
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
    <div className="screen screen-wide">
      <TopBar backTo="/dashboard" />
      <main className="content">
        <PageHeader title="Your saved plans" />
        {loading ? (
          <p className="loading" role="status">Loading…</p>
        ) : error ? (
          <Notice>{error}</Notice>
        ) : plans.length === 0 ? (
          <div className="stack">
            <p className="group-note">No saved plans yet. Create your first one.</p>
            <Link to="/onboarding" className="pill-btn pill-primary">Create Meal Plan</Link>
          </div>
        ) : (
          <div className="meal-list card-grid">
            {plans.map(plan => (
              <SavedPlanCard key={plan.id} plan={plan} action={<button type="button" className="swap-btn" onClick={() => view(plan.id)}>View Plan</button>} />
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
