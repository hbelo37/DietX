import { useEffect, useRef } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../context/DietXAuthContext'

const icons = {
  back: <polyline points="15 18 9 12 15 6" />,
  down: <polyline points="6 9 12 15 18 9" />,
  next: <polyline points="9 6 15 12 9 18" />,
  sunrise: <><path d="M7 17a5 5 0 0 1 10 0" /><line x1="3" y1="17" x2="21" y2="17" /><line x1="12" y1="5" x2="12" y2="8" /><line x1="5" y1="9" x2="6.8" y2="10.8" /><line x1="19" y1="9" x2="17.2" y2="10.8" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" /></>,
  moon: <path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z" />,
  snack: <><path d="M12 8c-2-2-7-1.5-7 4 0 4 3 8 5 8 1 0 1.3-.5 2-.5s1 .5 2 .5c2 0 5-4 5-8 0-5.5-5-6-7-4z" /><path d="M12 8c0-2 1-4 3-4.5" /></>,
  plus: <><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>,
  today: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" /></>,
  plans: <><rect x="4" y="4" width="16" height="16" rx="3" /><line x1="4" y1="10" x2="20" y2="10" /><line x1="10" y1="10" x2="10" y2="20" /></>,
  basket: <><path d="M4 10h16l-1.5 9.5h-13z" /><path d="M8.5 10 12 4l3.5 6" /></>,
  recipe: <><path d="M6 11a4 4 0 1 1 2.5-7 4 4 0 0 1 7 0A4 4 0 1 1 18 11v9H6z" /><line x1="6" y1="16" x2="18" y2="16" /></>,
  share: <><path d="M5 12v8h14v-8" /><polyline points="8 7 12 3 16 7" /><line x1="12" y1="3" x2="12" y2="15" /></>,
  save: <path d="M6 3h12v18l-6-4.5L6 21z" />,
  download: <><path d="M4 16v4h16v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>,
  refresh: <><polyline points="21 4 21 10 15 10" /><path d="M19.5 15a8 8 0 1 1-1.9-8.3L21 10" /></>,
  swap: <><polyline points="17 2 21 6 17 10" /><path d="M3 12V9a3 3 0 0 1 3-3h15" /><polyline points="7 22 3 18 7 14" /><path d="M21 12v3a3 3 0 0 1-3 3H3" /></>,
  check: <polyline points="5 12.5 10 17.5 19 7" />,
  clock: <><circle cx="12" cy="12" r="9" /><polyline points="12 7 12 12 15.5 14" /></>,
}

export function Icon({ name }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icons[name]}
    </svg>
  )
}

export const Logo = ({ to }) => <Link to={to} className="logo" aria-label="DietX home">DietX</Link>

export function AppShell({ children }) {
  const { user, signOut } = useAuth()
  const email = user?.email ?? ''
  return (
    <div className="app">
      <header className="bar">
        <Logo to="/dashboard" />
        <nav className="nav" aria-label="Primary">
          <NavLink to="/dashboard"><Icon name="today" />Today</NavLink>
          <NavLink to="/groceries"><Icon name="basket" />Groceries</NavLink>
          <NavLink to="/saved-plans"><Icon name="plans" />Plans</NavLink>
          <NavLink to="/onboarding"><Icon name="plus" />New plan</NavLink>
        </nav>
        <details className="account">
          <summary aria-label="Account">{email.charAt(0) || '·'}</summary>
          <div className="account-menu">
            <p>{email}</p>
            <button type="button" className="btn btn-quiet" onClick={() => signOut()}>Sign out</button>
          </div>
        </details>
      </header>
      {children}
    </div>
  )
}

export function Notice({ type = 'error', children }) {
  if (!children) return null
  return <p className={`notice notice-${type}`} role={type === 'error' ? 'alert' : 'status'}>{children}</p>
}

export function Pill({ selected, onClick, children }) {
  return <button type="button" className="pill" aria-pressed={selected} onClick={onClick}>{children}</button>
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
      <h2>{title}</h2>
      {children}
    </dialog>
  )
}
