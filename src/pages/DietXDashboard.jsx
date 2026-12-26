import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/DietXAuthContext'
import { cleanPlan, todayName } from '../lib/nutrition'
import DayView from '../components/DayView'
import SavedPlanCard from '../components/SavedPlanCard'
import { AppShell, Icon, Notice } from '../components/ui'
import curry from '../assets/bowls/curry.webp'

export default function DietXDashboard() {
  const { getSavedMealPlans } = useAuth()
  const navigate = useNavigate()
  const [plans, setPlans] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let current = true
    getSavedMealPlans()
      .then(data => { if (current) setPlans(data) })
      .catch(err => {
        console.error('Error loading plans:', err)
        if (current) setError('We could not load your saved plans. Please refresh to try again.')
      })
    return () => { current = false }
  }, [getSavedMealPlans])

  const open = (plan) => navigate('/saved-plans', { state: { planId: plan.id } })
  const [latest, ...others] = plans ?? []
  const days = latest ? cleanPlan(latest.plan_data).days : []
  const today = days.find(day => day.day === todayName()) ?? days[0]

  return (
    <AppShell>
      <main className="page">
        <Notice>{error}</Notice>
        {!plans && !error && <p className="empty-note" role="status">Loading your week…</p>}

        {plans?.length === 0 && (
          <section className="empty">
            <img src={curry} alt="" />
            <h1>Your first week starts here</h1>
            <p className="muted">Answer a few quick questions. You get seven days of meals and one grocery list.</p>
            <Link to="/onboarding" className="btn">Build my week</Link>
          </section>
        )}

        {latest && (
          <>
            <div className="plan-head">
              <div>
                <h1>{today?.day ?? 'Your latest plan'}</h1>
                <p className="muted">From {latest.plan_name}</p>
              </div>
              <div className="plan-actions"><button type="button" className="btn btn-quiet" onClick={() => open(latest)}>Open full week<Icon name="next" /></button></div>
            </div>
            {today?.meals.length > 0 ? <DayView day={today} firstOpen={null} /> : <p className="empty-note">This plan has no meals in it.</p>}
          </>
        )}

        {others.length > 0 && (
          <section className="more">
            <h2>Earlier plans</h2>
            <div className="plan-grid">{others.slice(0, 3).map(plan => <SavedPlanCard key={plan.id} plan={plan} onOpen={() => open(plan)} />)}</div>
          </section>
        )}
      </main>
    </AppShell>
  )
}
