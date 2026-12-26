import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/DietXAuthContext'
import { cleanPlan, todayName } from '../lib/nutrition'
import DayView, { WeekStrip } from '../components/DayView'
import SavedPlanCard from '../components/SavedPlanCard'
import { TickDial } from '../components/Dial'
import { AppShell, Icon, Notice } from '../components/ui'

// The first meal of the day that is usually still ahead at this hour
function nextMeal(meals) {
  const until = { breakfast: 11, lunch: 15, snack: 18, dinner: 22 }
  const hour = new Date().getHours()
  return meals.findIndex(meal => hour < (until[String(meal.type).toLowerCase()] ?? 0))
}

export default function DietXDashboard() {
  const { getSavedMealPlans } = useAuth()
  const navigate = useNavigate()
  const [plans, setPlans] = useState(null)
  const [error, setError] = useState('')
  const [picked, setPicked] = useState(null)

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
  const today = days.findIndex(day => day.day === todayName())
  const index = picked ?? Math.max(today, 0)
  const day = days[index]

  return (
    <AppShell>
      <main className="page">
        <Notice>{error}</Notice>
        {!plans && !error && <p className="empty-note" role="status">Loading your week…</p>}

        {plans?.length === 0 && (
          <section className="empty">
            <TickDial lit={-1}><strong>0</strong><span>kcal planned</span></TickDial>
            <h1>Plan your first week</h1>
            <p className="muted">Answer a few questions to get seven days of meals and one grocery list.</p>
            <Link to="/onboarding" className="btn">Build my week</Link>
          </section>
        )}

        {latest && (
          <>
            <div className="page-head">
              <h1>{index === today ? 'Today' : day?.day ?? 'Your latest plan'}</h1>
              <button type="button" className="text-btn" onClick={() => open(latest)}>Open plan<Icon name="next" /></button>
            </div>
            {day ? (
              <>
                <WeekStrip days={days} index={index} onPick={setPicked} />
                <DayView key={index} day={day} next={index === today ? nextMeal(day.meals) : null} />
              </>
            ) : <p className="empty-note">This plan has no meals in it.</p>}
          </>
        )}

        {others.length > 0 && (
          <section className="more">
            <h2>Earlier plans</h2>
            <div className="card">{others.slice(0, 3).map(plan => <SavedPlanCard key={plan.id} plan={plan} onOpen={() => open(plan)} />)}</div>
          </section>
        )}
      </main>
    </AppShell>
  )
}
