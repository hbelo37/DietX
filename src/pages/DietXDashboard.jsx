import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/DietXAuthContext'
import { AppShell, Macros, Notice } from '../components/ui'
import SavedPlanCard from '../components/SavedPlanCard'
import { averageTotals } from '../lib/nutrition'
import kitchen from '../assets/photos/kitchen.webp'
import fork from '../assets/photos/fork.webp'
import hands from '../assets/photos/hands.webp'

const openPlan = (plan) => ({ to: '/saved-plans', state: { planId: plan.id } })

export default function DietXDashboard() {
  const { getSavedMealPlans } = useAuth()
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

  const [latest, ...others] = plans ?? []
  const average = latest && averageTotals(latest.plan_data)

  return (
    <AppShell>
      <main>
        <section className="welcome">
          <img className="kitchen-bg" src={kitchen} alt="" />
          <div className="kitchen-scrim" aria-hidden="true" />
          <div className="wrap">
            <h1 className="title">What are you cooking this week?</h1>
            <p className="lead">Answer five short steps and get seven days of meals, with a grocery list to match.</p>
            <Link to="/onboarding" className="btn-primary">Plan my week</Link>
          </div>
        </section>

        <div className="wrap section">
          <Notice>{error}</Notice>
          {!plans && !error && <p className="loading" role="status">Loading your plans…</p>}

          {plans?.length === 0 && (
            <section className="empty">
              <div>
                <h2 className="heading">Your plans will live here</h2>
                <p className="lead">Save a plan once it&apos;s ready and you can come back to it any time.</p>
              </div>
              <img src={hands} alt="Two hands holding a bowl of lentils and rice" />
            </section>
          )}

          {latest && (
            <section>
              <div className="section-head"><h2 className="heading">Your latest plan</h2></div>
              <article className="card latest">
                <div className="latest-body">
                  <div>
                    <p className="small">Saved {new Date(latest.created_at).toLocaleDateString()}</p>
                    <h3 className="heading">{latest.plan_name}</h3>
                  </div>
                  {latest.plan_data?.summary && <p className="small clamp">{latest.plan_data.summary}</p>}
                  {average && <Macros {...average} large label="Average per day" />}
                  <Link {...openPlan(latest)} className="btn-outline">Open plan</Link>
                </div>
                <img src={fork} alt="" />
              </article>
            </section>
          )}

          {others.length > 0 && (
            <section style={{ marginTop: 60 }}>
              <div className="section-head">
                <h2 className="heading">Earlier plans</h2>
                <Link to="/saved-plans" className="text-link">See all</Link>
              </div>
              <div className="plan-grid">
                {others.slice(0, 3).map(plan => (
                  <SavedPlanCard key={plan.id} plan={plan} action={<Link {...openPlan(plan)} className="btn-swap">View plan</Link>} />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    </AppShell>
  )
}
