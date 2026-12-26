import { useEffect, useRef } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../context/DietXAuthContext'

const icons = {
  back: <polyline points="15 18 9 12 15 6" />,
  down: <polyline points="6 9 12 15 18 9" />,
  save: <><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><polyline points="17 21 17 13 7 13 7 21" /><polyline points="7 3 7 8 15 8" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>,
  refresh: <><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></>,
}

export function Icon({ name, small }) {
  return (
    <svg className={small ? 'icon-sm' : 'icon'} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icons[name]}
    </svg>
  )
}

export function AppShell({ children, className = '' }) {
  const { user, signOut } = useAuth()
  const email = user?.email ?? ''
  return (
    <div className={`app ${className}`}>
      <header className="site-header app-header">
        <div className="header-left">
          <Link to="/dashboard" className="wordmark" aria-label="DietX home">DietX</Link>
          <nav className="header-nav" aria-label="Primary">
            <NavLink to="/dashboard" className="nav-link">Home</NavLink>
            <NavLink to="/saved-plans" className="nav-link">Saved plans</NavLink>
          </nav>
        </div>
        <div className="header-right">
          <Link to="/onboarding" className="btn-primary btn-primary--sm">New meal plan</Link>
          <details className="account">
            <summary aria-label="Account">{email.charAt(0) || '·'}</summary>
            <div className="account-menu">
              <p>{email}</p>
              <button type="button" className="btn-swap" onClick={() => signOut()}>Sign out</button>
            </div>
          </details>
        </div>
      </header>
      {children}
    </div>
  )
}

export function Notice({ type = 'error', children }) {
  if (!children) return null
  return <p className={`notice notice-${type}`} role={type === 'error' ? 'alert' : 'status'}>{children}</p>
}

export function Macros({ calories, protein, carbs, fat, large, label }) {
  return (
    <div className={`macros ${large ? 'macros-lg' : ''}`} role="group" aria-label={label ?? 'Nutrition'}>
      {[['Calories', calories], ['Protein', `${protein}g`], ['Carbs', `${carbs}g`], ['Fat', `${fat}g`]].map(([name, value]) => (
        <div key={name}>
          <span className="macro-item-label">{name}</span>
          <span className="macro-item-val">{value}</span>
        </div>
      ))}
    </div>
  )
}

export function StepIntro({ title, children }) {
  return <><h1 className="title">{title}</h1><p className="lead">{children}</p></>
}

export function Choice({ selected, onClick, label, desc }) {
  return (
    <button type="button" className="choice" aria-pressed={selected} onClick={onClick}>
      <b>{label}</b><span>{desc}</span>
    </button>
  )
}

export function Toggle({ selected, onClick, children }) {
  return <button type="button" className="pill" aria-pressed={selected} onClick={onClick}>{children}</button>
}

export function StepActions({ onBack, onNext, nextLabel = 'Continue', error }) {
  return (
    <div className="step-actions">
      <Notice>{error}</Notice>
      <div className="row">
        {onBack && <button type="button" className="btn-outline" onClick={onBack}>Back</button>}
        <button type="button" className="btn-primary" onClick={onNext}>{nextLabel}</button>
      </div>
    </div>
  )
}

export function Sheet({ title, onClose, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose() }}>
      <h2 className="heading">{title}</h2>
      {children}
    </dialog>
  )
}
