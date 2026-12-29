import { Routes, Route, Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './context/DietXAuthContext'
import { Login, SignUp } from './components/auth/DietXAuthComponents'
import Onboarding from './pages/Onboarding'
import SavedMealPlans from './pages/SavedMealPlans'
import Dashboard from './pages/DietXDashboard'
import { afterSignIn } from './lib/draft'
import Landing from './pages/Landing'
import MealLog from './pages/MealLog'
import CoachProvider from './components/Coach'

function NotFound() {
  return (
    <main className="empty">
      <h1>We can&apos;t find that page</h1>
      <p className="muted">The link may be old or mistyped.</p>
      <Link to="/" className="btn">Go to DietX</Link>
    </main>
  )
}

function Loading() {
  return <p className="empty-note" role="status">Loading…</p>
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

// Anyone can answer the questions. An account is only needed to get the plan.
function OpenOnboarding() {
  const { user, loading } = useAuth()
  if (loading) return <Loading />
  return <Onboarding key={user?.id ?? 'guest'} />
}

function Home() {
  const { user, loading, authError } = useAuth()
  const location = useLocation()

  if (loading) return <Loading />
  if (user) return <Navigate to={afterSignIn()} replace />
  // Google sign-in returns here. If it failed, /login shows why, so keep the query and hash.
  if (authError || /error/.test(location.search + location.hash)) {
    return <Navigate to={{ pathname: '/login', search: location.search, hash: location.hash }} replace />
  }
  return <Landing />
}

export default function DietXApp() {
  return (
    <CoachProvider>
    <Routes>
      {/* Auth Routes */}
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<SignUp />} />

      {/* Protected Routes */}
      <Route
        path="/onboarding"
        element={
          <OpenOnboarding />
        }
      />

      {/* Three views of one plan, so moving between them keeps it loaded */}
      <Route
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" />
        <Route path="/week" />
        <Route path="/groceries" />
      </Route>

      <Route
        path="/saved-plans"
        element={
          <ProtectedRoute>
            <SavedMealPlans />
          </ProtectedRoute>
        }
      />

      <Route path="/log" element={<ProtectedRoute><MealLog /></ProtectedRoute>} />

      {/* Default */}
      <Route path="/" element={<Home />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
    </CoachProvider>
  )
}
