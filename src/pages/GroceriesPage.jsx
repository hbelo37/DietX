import { useState } from 'react'
import { Link } from 'react-router-dom'
import Groceries from '../components/Groceries'
import { AppShell, Notice } from '../components/ui'
import { cleanPlan } from '../lib/nutrition'
import { groceriesOf, whereIsToday } from '../lib/plan'
import { usePlans } from '../lib/usePlans'

export default function GroceriesPage() {
  const { plans, error } = usePlans()
  const [chosen, setChosen] = useState(null)
  const latest = plans?.[0]
  const plan = latest && cleanPlan(latest.plan_data)
  const week = chosen ?? (plan ? Math.floor(whereIsToday(plan).index / 7) : 0)
  const weeks = plan ? Math.ceil(plan.days.length / 7) : 0
  const items = plan ? groceriesOf(plan, week) : []
  return (
    <AppShell>
      <main className="page">
        <div className="plan-head"><div><h1>Groceries</h1>{items.length > 0 && <p className="muted">It follows every change you make to your meals.</p>}</div></div>
        <Notice>{error}</Notice>
        {!plans && !error && <p className="empty-note" role="status">Loading…</p>}
        {weeks > 1 && <div className="weeks" role="group" aria-label="Weeks">{Array.from({ length: weeks }, (_, i) => <button type="button" key={i} className="pill" aria-pressed={week === i} onClick={() => setChosen(i)}>Week {i + 1}</button>)}</div>}
        {items.length > 0 && <Groceries key={week} items={items} planId={latest.id} week={week} />}
        {plans && items.length === 0 && (
          <section className="empty">
            <h2>Nothing to buy yet</h2>
            <p className="muted">Your grocery list appears here when you have a plan.</p>
            <Link to="/onboarding" className="btn">Plan my meals</Link>
          </section>
        )}
      </main>
    </AppShell>
  )
}
