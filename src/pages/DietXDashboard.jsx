import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/DietXAuthContext'
import { Icon, PageHeader, TopBar } from '../components/ui'
import SavedPlanCard from '../components/SavedPlanCard'

export default function DietXDashboard() {
  const { user, signOut, getSavedMealPlans } = useAuth()
  const [latest, setLatest] = useState(null)

  useEffect(() => {
    let current = true
    getSavedMealPlans()
      .then(plans => { if (current) setLatest(plans[0] ?? null) })
      .catch(err => console.error('Error loading latest plan:', err))
    return () => { current = false }
  }, [getSavedMealPlans])

  return (
    <div className="screen screen-wide">
      <TopBar left={<button type="button" className="back-btn" onClick={() => signOut()}>Sign out</button>} />
      <main className="content">
        <PageHeader title="Where to next?">{user?.email ? `Signed in as ${user.email}` : ''}</PageHeader>

        <nav className="stack group" aria-label="Main">
          <Link to="/onboarding" className="surface-row">
            <Icon name="plus" />
            <span>
              <span className="grocery-title" style={{ display: 'block' }}>New meal plan</span>
              <span className="grocery-meta" style={{ display: 'block' }}>Answer five short steps and get a 7-day plan</span>
            </span>
            <Icon name="down" />
          </Link>
          <Link to="/saved-plans" className="surface-row">
            <Icon name="save" />
            <span>
              <span className="grocery-title" style={{ display: 'block' }}>Saved plans</span>
              <span className="grocery-meta" style={{ display: 'block' }}>View plans you&apos;ve saved to your account</span>
            </span>
            <Icon name="down" />
          </Link>
        </nav>

        {latest && (
          <section>
            <h2 className="group-title">Your latest plan</h2>
            <div className="stack card-grid">
              <SavedPlanCard plan={latest} action={<Link to="/saved-plans" state={{ planId: latest.id }} className="swap-btn">View Plan</Link>} />
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
