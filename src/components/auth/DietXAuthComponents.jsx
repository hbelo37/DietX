import { useState, useEffect } from 'react'
import { Link, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/DietXAuthContext'
import { afterSignIn, guestIsReady } from '../../lib/draft'
import { example } from '../../lib/example'
import { dayTotals } from '../../lib/nutrition'
import Art from '../Art'
import Scene from '../Scene'
import { Totals } from '../DayView'
import { Logo, Notice } from '../ui'

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6C43.71 39.71 46.98 33.54 46.98 24.55z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.02 0 24c0 3.98.92 7.53 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

function oauthErrorFromUrl(search, hash) {
  const qp = new URLSearchParams(search)
  const qsErr = qp.get('error_description') || qp.get('error_code') || qp.get('error')
  if (qsErr || qp.has('error')) {
    try {
      return decodeURIComponent((qp.get('error_description') || qsErr || 'Sign-in failed').replace(/\+/g, ' '))
    } catch {
      return qp.get('error_description') || qsErr || 'Sign-in failed'
    }
  }
  const normalized = hash.replace(/^#\??/, '')
  const hp = new URLSearchParams(normalized)
  const hDesc = hp.get('error_description') || hp.get('error_code') || hp.get('error')
  if (!hDesc && !normalized.includes('error')) return ''
  try {
    return decodeURIComponent((hp.get('error_description') || hDesc || 'Sign-in failed').replace(/\+/g, ' '))
  } catch {
    return hp.get('error_description') || hDesc || 'Sign-in failed'
  }
}

// Beside the form: a day from the example plan, as it looks inside
const day = example.days[1]

function Inside() {
  return (
    <aside className="inside" aria-label="An example day in DietX">
      <Scene name="kitchen-tall" />
      <h2>A week of meals, planned around you</h2>
      <div className="card">
        <Totals totals={dayTotals(day)} goal={example.target} />
        <ul className="day-list">{day.meals.map((meal) => <li key={meal.type}><Art meal={meal} /><span><small className="cap">{meal.type.toLowerCase()}</small><b>{meal.name}</b></span></li>)}</ul>
      </div>
      <ul className="why">
        <li>Meals that fit your goal, allergies and taste</li>
        <li>One grocery list that follows every change</li>
        <li>A coach to ask, whenever you need one</li>
      </ul>
    </aside>
  )
}

function AuthScreen({ title, intro, form, isNew }) {
  const { email, setEmail, password, setPassword, error, info, pending, googlePending, onSubmit, onGoogle } = form
  const [shown, setShown] = useState(false)
  return (
    <div className="auth">
      <main className="door">
        <Logo to="/" />
        <div className="door-in">
        <h1>{title}</h1>
        <p className="muted">{intro}</p>

        <button type="button" className="btn btn-quiet" disabled={googlePending || pending} onClick={onGoogle}>
          <GoogleLogo />
          {googlePending ? 'Redirecting to Google…' : 'Continue with Google'}
        </button>

        <p className="divider">or</p>

        <form onSubmit={onSubmit}>
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" className="field" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required />
          </div>
          <div className="secret">
            <label className="label" htmlFor="password">Password</label>
            <input id="password" className="field" type={shown ? 'text' : 'password'} autoComplete={form.passwordAutoComplete} minLength={form.passwordMinLength} value={password} onChange={e => setPassword(e.target.value)} required />
            <button type="button" className="text-btn" aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? 'Hide' : 'Show'}</button>
          </div>
          {form.passwordMinLength && <p className="muted small">At least {form.passwordMinLength} characters.</p>}
          <Notice>{error}</Notice>
          <Notice type="ok">{info}</Notice>
          <button type="submit" className="btn" disabled={pending}>
            {pending ? form.pendingLabel : form.submitLabel}
          </button>
        </form>
        <p className="muted door-foot">{isNew ? <>Already have an account? <Link to="/login">Sign in</Link></> : <>New to DietX? <Link to="/signup">Create an account</Link></>}</p>
        </div>
      </main>
      <Inside />
    </div>
  )
}

export function Login() {
  const navigate = useNavigate()
  const { user, loading, authError, signIn, signInWithGoogle } = useAuth()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [googlePending, setGooglePending] = useState(false)

  useEffect(() => {
    // The URL may hold a sign-in token. Don't clear it until Supabase has read it.
    if (loading) return
    const fromUrl = oauthErrorFromUrl(location.search, location.hash) || authError
    if (fromUrl) {
      const friendly = /exchange external code/i.test(fromUrl)
        ? `${fromUrl} Usually this means Google OAuth is misconfigured (Supabase Dashboard → Authentication → Providers → Google, and Google Cloud redirect URI must include your Supabase project callback).`
        : fromUrl
      setError((prev) => (prev ? prev : friendly))
    }
    if (location.search || location.hash) {
      navigate({ pathname: '/login', search: '', hash: '' }, { replace: true })
    }
  }, [loading, authError, location.search, location.hash, navigate])

  // Also runs right after signing in, and is the only place that decides where to go next.
  if (user) {
    return <Navigate to={afterSignIn()} replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setPending(true)
    try {
      const { error: err } = await signIn(email.trim(), password)
      if (err) throw err
    } catch (err) {
      setError(err.message || 'Sign in failed')
    } finally {
      setPending(false)
    }
  }

  const handleGoogle = async () => {
    setError('')
    setGooglePending(true)
    try {
      const { error: err } = await signInWithGoogle()
      if (err) throw err
    } catch (err) {
      setError(err.message || 'Google sign-in failed')
      setGooglePending(false)
    }
  }

  return (
    <AuthScreen
      title="Welcome back"
      intro={guestIsReady() ? 'Your answers are kept. Sign in to get your week.' : 'Sign in to see your week.'}
      form={{
        email, setEmail, password, setPassword, error, pending, googlePending,
        onSubmit: handleSubmit, onGoogle: handleGoogle,
        passwordAutoComplete: 'current-password', submitLabel: 'Sign in', pendingLabel: 'Signing in…',
      }}
    />
  )
}

export function SignUp() {
  const { user, signUp, signInWithGoogle } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [googlePending, setGooglePending] = useState(false)
  const [info, setInfo] = useState('')

  if (user) {
    return <Navigate to={afterSignIn()} replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setInfo('')
    setPending(true)
    try {
      const { data, error: err } = await signUp(email.trim(), password)
      if (err) throw err
      if (!data?.session) setInfo('Check your email to confirm your account, then sign in.')
    } catch (err) {
      setError(err.message || 'Sign up failed')
    } finally {
      setPending(false)
    }
  }

  const handleGoogle = async () => {
    setError('')
    setInfo('')
    setGooglePending(true)
    try {
      const { error: err } = await signInWithGoogle()
      if (err) throw err
    } catch (err) {
      setError(err.message || 'Google sign-in failed')
      setGooglePending(false)
    }
  }

  return (
    <AuthScreen
      isNew
      title="Create your account"
      intro={guestIsReady() ? 'Your answers are kept. One last step to get your week.' : 'Then answer a few questions to get your week.'}
      form={{
        email, setEmail, password, setPassword, error, info, pending, googlePending,
        onSubmit: handleSubmit, onGoogle: handleGoogle,
        passwordAutoComplete: 'new-password', passwordMinLength: 6, submitLabel: 'Create account', pendingLabel: 'Creating account…',
      }}
    />
  )
}
