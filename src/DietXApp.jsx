import { useState } from 'react'
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from './context/DietXAuthContext'
import { postJson } from './lib/api.js'
import { TopBar } from './components/ui'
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

const steps = ['Stats', 'Lifestyle', 'Foods', 'Diet', 'Health']

function OnboardingWizard() {
  const navigate = useNavigate()
  const [currentStep, setCurrentStep] = useState(0)
  const [formData, setFormData] = useState({})
  const [mealPlan, setMealPlan] = useState(null)
  const { savePreferences, saveMealPlan } = useAuth()

  const updateFormData = (data) => setFormData(prev => ({ ...prev, ...data }))
  const goTo = (step) => {
    setCurrentStep(step)
    window.scrollTo(0, 0)
  }
  const next = () => goTo(currentStep + 1)
  const back = () => goTo(Math.max(currentStep - 1, 0))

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
    setMealPlan(fullPlan)
    return fullPlan
  }

  if (mealPlan) {
    return (
      <MealPlan
        plan={mealPlan}
        onBack={() => setMealPlan(null)}
        onRegeneratePlan={() => generatePlan(formData)}
        onSave={async (currentPlan) => {
          const planName = `Meal Plan - ${new Date().toLocaleDateString()}`
          await saveMealPlan(planName, currentPlan)
          navigate('/dashboard', { replace: true })
        }}
      />
    )
  }

  return (
    <div className="screen screen-form">
      <TopBar backTo={currentStep === 0 ? '/dashboard' : undefined} />
      <main className="content" key={currentStep}>
        <div className="progress" aria-hidden="true">
          {steps.map((step, i) => <i key={step} className={i <= currentStep ? 'is-done' : ''} />)}
        </div>
        <p className="step-meta">Step {currentStep + 1} of {steps.length} · {steps[currentStep]}</p>

        {currentStep === 0 && <StatsStep data={formData} onUpdate={updateFormData} onNext={next} />}
        {currentStep === 1 && <LifestyleStep data={formData} onUpdate={updateFormData} onNext={next} onBack={back} />}
        {currentStep === 2 && <FoodsStep data={formData} onUpdate={updateFormData} onNext={next} onBack={back} />}
        {currentStep === 3 && <DietStep data={formData} onUpdate={updateFormData} onNext={next} onBack={back} />}
        {currentStep === 4 && <HealthStep data={formData} onUpdate={updateFormData} onBack={back} onGenerate={generatePlan} />}
      </main>
    </div>
  )
}

function Loading() {
  return <div className="screen"><p className="loading" role="status">Loading…</p></div>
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
    </Routes>
  )
}
