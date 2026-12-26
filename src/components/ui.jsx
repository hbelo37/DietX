import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'

const icons = {
  back: <polyline points="15 18 9 12 15 6" />,
  down: <polyline points="6 9 12 15 18 9" />,
  bag: <><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 0 1-8 0" /></>,
  save: <><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><polyline points="17 21 17 13 7 13 7 21" /><polyline points="7 3 7 8 15 8" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>,
  refresh: <><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></>,
  swap: <><polyline points="17 1 21 5 17 9" /><path d="M3 11V9a4 4 0 0 1 4-4h14" /><polyline points="7 23 3 19 7 15" /><path d="M21 13v2a4 4 0 0 1-4 4H3" /></>,
  chart: <><path d="M12 20V10" /><path d="M18 20V4" /><path d="M6 20v-4" /></>,
  plus: <><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></>,
}

export function Icon({ name, small, className = '' }) {
  return (
    <svg className={`${small ? 'icon-sm' : 'icon'} ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icons[name]}
    </svg>
  )
}

// `onBack` for a button, `backTo` for a link, or `left` for anything else.
export function TopBar({ onBack, backTo, left }) {
  const label = <><Icon name="back" /><span>Back</span></>
  return (
    <header className="topbar">
      {onBack ? <button type="button" className="back-btn" onClick={onBack}>{label}</button>
        : backTo ? <Link className="back-btn" to={backTo}>{label}</Link>
          : left ?? <span className="back-btn" />}
      <span className="wordmark">DietX</span>
    </header>
  )
}

export function PageHeader({ title, children }) {
  return (
    <section className="plan-header">
      <div className="title-wrap"><h1 className="plan-title">{title}</h1></div>
      {children && <p className="plan-summary">{children}</p>}
    </section>
  )
}

export function Notice({ type = 'error', children }) {
  if (!children) return null
  return <p className={`notice notice-${type}`} role={type === 'error' ? 'alert' : 'status'}>{children}</p>
}

export function MacroChips({ protein, carbs, fat, calories, label }) {
  return (
    <div className={label ? 'day-totals' : 'meal-macros'} aria-label={label}>
      <span className="chip chip-p">P {protein}g</span>
      <span className="chip chip-c">C {carbs}g</span>
      <span className="chip chip-f">F {fat}g</span>
      <span className="chip chip-cal">{calories} kcal</span>
    </div>
  )
}

export function Choice({ selected, onClick, label, desc }) {
  return (
    <button type="button" className="choice" aria-pressed={selected} onClick={onClick}>
      <b>{label}</b><span>{desc}</span>
    </button>
  )
}

export function Toggle({ selected, onClick, children }) {
  return <button type="button" className="toggle" aria-pressed={selected} onClick={onClick}>{children}</button>
}

export function StepActions({ onBack, onNext, nextLabel = 'Continue', disabled, error }) {
  return (
    <div className="stack">
      <Notice>{error}</Notice>
      <div className={onBack ? 'step-actions' : 'stack'}>
        {onBack && <button type="button" className="pill-btn pill-muted" onClick={onBack} disabled={disabled}>Back</button>}
        <button type="button" className="pill-btn pill-primary" onClick={onNext} disabled={disabled}>{nextLabel}</button>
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
      <h2>{title}</h2>
      {children}
    </dialog>
  )
}
