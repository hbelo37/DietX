import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useCoach } from '../context/CoachContext'
import { useAuth } from '../context/DietXAuthContext'
import { getInstallMode, requestInstall, subscribeInstall } from '../lib/pwa'

const icons = {
  close: <><line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" /></>,
  swap: <><path d="M4 9h14l-4-4" /><path d="M20 15H6l4 4" /></>,
  home: <path d="M4 11.5 12 4l8 7.5V20h-5.5v-5.5h-5V20H4z" />,
  say: <path d="M5 5h14v10h-8l-4 4v-4H5z" />,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" /><line x1="12" y1="18" x2="12" y2="21" /></>,
  up: <><line x1="12" y1="19" x2="12" y2="5" /><polyline points="6 11 12 5 18 11" /></>,
  sound: <><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" /><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></>,
  stop: <rect x="7" y="7" width="10" height="10" rx="1.5" />,
  minus: <line x1="5" y1="12" x2="19" y2="12" />,
  back: <polyline points="15 18 9 12 15 6" />,
  down: <polyline points="6 9 12 15 18 9" />,
  next: <polyline points="9 6 15 12 9 18" />,
  plus: <><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>,
  log: <><rect x="5" y="4" width="14" height="16" rx="2" /><path d="M8 9h8M8 13h8M8 17h4" /></>,
  plans: <><rect x="4" y="4" width="16" height="16" rx="3" /><line x1="4" y1="10" x2="20" y2="10" /><line x1="10" y1="10" x2="10" y2="20" /></>,
  basket: <><path d="M4 10h16l-1.5 9.5h-13z" /><path d="M8.5 10 12 4l3.5 6" /></>,
  share: <><path d="M5 12v8h14v-8" /><polyline points="8 7 12 3 16 7" /><line x1="12" y1="3" x2="12" y2="15" /></>,
  save: <path d="M6 3h12v18l-6-4.5L6 21z" />,
  download: <><path d="M4 16v4h16v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>,
  check: <polyline points="5 12.5 10 17.5 19 7" />,
}

export function Icon({ name }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icons[name]}
    </svg>
  )
}

export const Logo = ({ to }) => <Link to={to} className="logo" aria-label="DietX home">DietX</Link>

// A quiet install action, using the existing button and Sheet styles. Never
// prompt automatically or show an install button inside the installed app.
export function InstallApp({ className = 'text-btn' }) {
  const mode = useSyncExternalStore(subscribeInstall, getInstallMode, () => null)
  const [help, setHelp] = useState('')
  const [busy, setBusy] = useState(false)
  const install = async () => {
    if (mode !== 'prompt') { setHelp(mode); return }
    setBusy(true)
    try {
      if (await requestInstall() === 'manual') setHelp('manual')
    } finally { setBusy(false) }
  }
  if (mode === 'installed' || (!mode && !help)) return null
  return <>
    {mode && <button type="button" className={className} onClick={install} disabled={busy}><Icon name="download" />Install DietX</button>}
    {help && <Sheet title="Install DietX" onClose={() => setHelp('')}>
      {help === 'ios' ? <ol className="steps">
        <li>Open DietX in Safari.</li>
        <li>Tap the Share button (or Page Menu, then Share).</li>
        <li>Choose Add to Home Screen.</li>
        <li>Turn on Open as Web App if shown, then tap Add.</li>
      </ol> : <p className="muted">Open your browser menu and choose Install app or Add to Home Screen if available.</p>}
      <div className="extra"><button type="button" className="btn wide" onClick={() => setHelp('')}>Got it</button></div>
    </Sheet>}
  </>
}

export function AppShell({ children }) {
  const { user, signOut } = useAuth()
  const coach = useCoach()
  const email = user?.email ?? ''
  return (
    <div className="app">
      <header className="bar">
        <Logo to="/dashboard" />
        <nav className="nav" aria-label="Primary">
          <NavLink to="/dashboard"><Icon name="home" />Home</NavLink>
          <NavLink to="/week"><Icon name="plans" />Week</NavLink>
          <NavLink to="/log"><Icon name="log" />Log</NavLink>
          <NavLink to="/groceries"><Icon name="basket" />Groceries</NavLink>
          <NavLink to="/saved-plans"><Icon name="save" />Plans</NavLink>
        </nav>
        <Link to="/onboarding" className="btn btn-quiet btn-small new-plan"><Icon name="plus" />New plan</Link>
        <details className="account">
          <summary aria-label="Account">{email.charAt(0) || '·'}</summary>
          <div className="account-menu">
            <p>{email}</p>
            <InstallApp className="btn btn-quiet" />
            <button type="button" className="btn btn-quiet" onClick={() => signOut()}>Sign out</button>
          </div>
        </details>
      </header>
      {children}
      <button type="button" className={`chat-btn ${coach.isOpen ? 'is-open' : ''}`} aria-expanded={coach.isOpen} onClick={() => (coach.isOpen ? coach.close() : coach.open())}>
        <Icon name={coach.isOpen ? 'close' : 'say'} /><span>{coach.isOpen ? 'Close chat' : 'Ask coach'}</span>
      </button>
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
