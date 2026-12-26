import { useEffect, useState } from 'react'
import { Routes, Route, Link, Navigate, useNavigate, useLocation, useSearchParams } from 'react-router-dom'
import { useAuth } from './context/DietXAuthContext'
import { postJson } from './lib/api.js'
import { readDraft, writeDraft } from './lib/draft.js'
import { AppShell } from './components/ui'
import { Login, SignUp } from './components/auth/DietXAuthComponents'
import StatsStep from './components/StatsStep'
import LifestyleStep from './components/LifestyleStep'
import FoodsStep from './components/FoodsStep'
import DietStep from './components/DietStep'
import HealthStep from './components/HealthStep'
import MealPlan from './pages/MealPlan'
import SavedMealPlans from './pages/SavedMealPlans'
import Dashboard from './pages/DietXDashboard'
import Landing from './pages/Landing'

const steps = [
  { name: 'About you', desc: 'Age, height, weight and goals' },
  { name: 'Your routine', desc: 'Activity, cooking time and meals per day' },
  { name: 'Your taste', desc: 'Foods you love and foods to leave out' },
  { name: 'Your diet', desc: 'Diet type and allergies' },
  { name: 'Health and budget', desc: 'Conditions, budget and anything else' },
]

function OnboardingWizard() {
  const navigate = useNavigate()
  const { user, savePreferences, saveMealPlan } = useAuth()
  // Kept for this browser tab, so a refresh or the browser's Back button loses nothing.
  const [draft, setDraft] = useState(() => readDraft(user.id))
  const [params, setParams] = useSearchParams()

  const formData = draft.answers
  const update = (change) => setDraft(prev => {
    const next = { ...prev, ...change(prev) }
    writeDraft(user.id, next)
    return next
  })

  // Step 1 is required, so a link to a later step with no answers starts at the beginning.
  const requested = params.get('step')
  const showPlan = requested === 'plan' && draft.plan
  const stepNumber = Math.min(Math.max(Number(requested) || (requested === 'plan' ? 5 : 1), 1), steps.length)
  const currentStep = formData.age ? stepNumber - 1 : 0

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [currentStep, showPlan])

  const updateFormData = (data) => update(prev => ({ answers: { ...prev.answers, ...data } }))
  const goTo = (step) => setParams({ step }, { replace: requested === String(step) })
  const next = () => goTo(currentStep + 2)
  const back = () => goTo(currentStep)

  const generatePlan = async (profile) => {
    // A failed save must not stop the user from getting their plan.
    savePreferences(profile).catch(err => console.error('Failed to save preferences:', err))

    const plan = await postJson('/api/generate-plan', { profile })
    // Kept with the plan, including when it is saved, so that meal swaps respect it.
    const dietary = {
      allergies: profile.allergies ?? [],
      dietType: profile.dietType ?? '',
      dislikedFoods: profile.dislikedFoods ?? [],
      conditions: profile.conditions ?? [],
    }
    const fullPlan = { ...plan, dietary }
    update(() => ({ plan: fullPlan }))
    goTo('plan')
    return fullPlan
  }

  if (showPlan) {
    return (
      <MealPlan
        plan={draft.plan}
        backLabel="Edit my answers"
        onBack={() => goTo(5)}
        onChange={(plan) => update(() => ({ plan }))}
        onRegeneratePlan={() => generatePlan(formData)}
        onSave={async (currentPlan) => {
          const planName = `Meal Plan - ${new Date().toLocaleDateString()}`
          await saveMealPlan(planName, currentPlan)
          update(() => ({ plan: null }))
          navigate('/dashboard', { replace: true })
        }}
      />
    )
  }

  return (
    <AppShell className="onboard">
      <main className="wrap onboard-grid">
        <aside className="onboard-side">
          <h2 className="chapter-heading">Let&apos;s plan<br />your week</h2>
          <ol className="steps-list">
            {steps.map((step, i) => (
              <li key={step.name} className={`step-item ${i === currentStep ? 'is-active' : i < currentStep ? 'is-done' : ''}`} aria-current={i === currentStep ? 'step' : undefined}>
                <span className="step-dot" aria-hidden="true" />
                <span className="step-num">{i + 1}</span>
                <div><div className="step-title">{step.name}</div><p className="step-desc">{step.desc}</p></div>
              </li>
            ))}
          </ol>
        </aside>

        <div className="onboard-bar">
          <p>Step {currentStep + 1} of {steps.length}: {steps[currentStep].name}</p>
          <div aria-hidden="true">{steps.map((step, i) => <i key={step.name} className={i <= currentStep ? 'is-done' : ''} />)}</div>
        </div>

        <div className="panel" key={currentStep}>
          {currentStep === 0 && <StatsStep data={formData} onUpdate={updateFormData} onNext={next} />}
          {currentStep === 1 && <LifestyleStep data={formData} onUpdate={updateFormData} onNext={next} onBack={back} />}
          {currentStep === 2 && <FoodsStep data={formData} onUpdate={updateFormData} onNext={next} onBack={back} />}
          {currentStep === 3 && <DietStep data={formData} onUpdate={updateFormData} onNext={next} onBack={back} />}
          {currentStep === 4 && <HealthStep data={formData} onUpdate={updateFormData} onBack={back} onGenerate={generatePlan} />}
        </div>
      </main>
    </AppShell>
  )
}

function NotFound() {
  return (
    <main className="message">
      <h1 className="title">We can&apos;t find that page</h1>
      <p className="lead">The link may be old or mistyped.</p>
      <Link to="/" className="btn-primary">Go to DietX</Link>
    </main>
  )
}

function Loading() {
  return <p className="loading" role="status">Loading…</p>
}

// Protected route component
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <Loading />

  if (!user) {
    return (
      <Navigate
        replace
        to={{
          pathname: '/login',
          search: location.search,
          hash: location.hash,
        }}
      />
    )
  }

  return children
}

function Home() {
  const { user, loading, authError } = useAuth()
  const location = useLocation()

  if (loading) return <Loading />
  if (user) return <Navigate to="/dashboard" replace />
  // Google sign-in returns here. If it failed, /login shows why, so keep the query and hash.
  if (authError || /error/.test(location.search + location.hash)) {
    return <Navigate to={{ pathname: '/login', search: location.search, hash: location.hash }} replace />
  }
  return <Landing />
}

export default function DietXApp() {
  return (
    <Routes>
      {/* Auth Routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<SignUp />} />

      {/* Protected Routes */}
      <Route
        path="/onboarding"
        element={
          <ProtectedRoute>
            <OnboardingWizard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/saved-plans"
        element={
          <ProtectedRoute>
            <SavedMealPlans />
          </ProtectedRoute>
        }
      />

      {/* Default */}
      <Route path="/" element={<Home />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
