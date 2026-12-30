import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/DietXAuthContext'
import { usePlans } from '../lib/usePlans'
import SavedPlanCard from '../components/SavedPlanCard'
import { AppShell, Icon, Notice } from '../components/ui'
import MealPlan from './MealPlan'

const VIEWS = { '/week': 'week', '/groceries': 'groceries' }

const steps = [
  ['Tell us what you need', 'Your goal, or your own macros. Then your diet, allergies and how many days.'],
  ['Get your meals', 'Written for you in a few seconds. Swap anything you don’t fancy.'],
  ['Shop and cook', 'One grocery list for the week, and a recipe whenever you want one.'],
]

// Home: today, the week and its groceries, all from the active plan
export default function DietXDashboard() {
  const { storeMealPlan } = useAuth()
  const { plans, setPlans, error } = usePlans()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const view = VIEWS[pathname] ?? 'today'
  const [latest, ...others] = plans ?? []

  if (latest) {
    return (
      <MealPlan
        key={latest.id}
        view={view}
        isFirst={others.length === 0}
        title="Your week"
        plan={latest.plan_data}
        planId={latest.id}
        onStore={async (plan) => {
          const id = await storeMealPlan(latest.id, latest.plan_name, plan)
          setPlans(prev => prev.map(p => p.id === latest.id ? { ...p, id, plan_data: plan } : p))
        }}
      >
        {view === 'today' && others.length > 0 && (
          <section className="more">
            <h2>Other plans</h2>
            {others.slice(0, 2).map(plan => <SavedPlanCard key={plan.id} plan={plan} onOpen={() => navigate('/saved-plans', { state: { planId: plan.id } })} />)}
          </section>
        )}
      </MealPlan>
    )
  }

  return (
    <AppShell>
      <main className="page">
        <Notice>{error}</Notice>
        {!plans && !error && <p className="empty-note" role="status">Loading your plan…</p>}
        {plans && (
          <section className="welcome">
            <h1>{view === 'groceries' ? 'Your grocery list comes with your plan' : 'Welcome to DietX'}</h1>
            <p className="muted">Three steps to a week you don’t have to think about.</p>
            <ol>{steps.map(([name, text], i) => <li key={name}><i>{i + 1}</i><div><h2>{name}</h2><p className="muted">{text}</p></div></li>)}</ol>
            <Link to="/onboarding" className="btn">Make my first plan<Icon name="next" /></Link>
            <p className="muted">It takes about a minute.</p>
          </section>
        )}
      </main>
    </AppShell>
  )
}
