import { Link } from 'react-router-dom'
import Groceries from '../components/Groceries'
import { AppShell, Notice } from '../components/ui'
import { cleanPlan } from '../lib/nutrition'
import { usePlans } from '../lib/usePlans'

export default function GroceriesPage() {
  const { plans, error } = usePlans()
  const latest = plans?.[0]
  const items = latest ? cleanPlan(latest.plan_data).groceryList : []
  return (
    <AppShell>
      <main className="page">
        <h1>Groceries</h1>
        <Notice>{error}</Notice>
        {!plans && !error && <p className="empty-note" role="status">Loading…</p>}
        {items.length > 0 && <Groceries items={items} planId={latest.id} />}
        {plans && items.length === 0 && (
          <section className="empty">
            <h2>Nothing to buy yet</h2>
            <p className="muted">Your shopping list appears here when you have a plan.</p>
            <Link to="/onboarding" className="btn">Build my week</Link>
          </section>
        )}
      </main>
    </AppShell>
  )
}
