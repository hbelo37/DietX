import { useEffect, useRef, useState } from 'react'
import { regenerateMeal } from '../lib/regenerateMeal'
import { cleanPlan, todayName } from '../lib/nutrition'
import DayView, { SwapSheet, WeekStrip } from '../components/DayView'
import { AppShell, Icon, Sheet } from '../components/ui'

function AllergySheet({ onSubmit, onClose }) {
  const [answer, setAnswer] = useState('')
  const submit = (e) => {
    e.preventDefault()
    if (answer.trim()) onSubmit(answer.trim())
  }
  return (
    <Sheet title="Any allergies?" onClose={onClose}>
      <form onSubmit={submit}>
        <p className="muted">This plan was saved without your allergies. We need them before we suggest a new meal.</p>
        <label className="label" htmlFor="allergies">List them separated by commas, or type &quot;none&quot;</label>
        <input id="allergies" className="field" value={answer} onChange={e => setAnswer(e.target.value)} />
        <div className="sheet-actions">
          <button type="button" className="btn btn-quiet" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn" disabled={!answer.trim()}>Continue</button>
        </div>
      </form>
    </Sheet>
  )
}

function Groceries({ items }) {
  const [ticked, setTicked] = useState([])
  const toggle = (i) => setTicked(prev => prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i])
  return (
    <section className="groceries" aria-label="Weekly grocery list">
      <p className="grocery-count"><strong>{items.length - ticked.length}</strong> left to buy</p>
      <ul>
        {items.map((item, i) => (
          <li key={i}>
            <label>
              <input type="checkbox" checked={ticked.includes(i)} onChange={() => toggle(i)} />
              <span>{item.item}</span>
              {item.amount && <span className="amount">{item.amount}</span>}
            </label>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function MealPlan({ plan: initialPlan, title = 'Your week', onBack, backLabel = 'All plans', onSave, onChange, onRegeneratePlan }) {
  const [plan, setPlan] = useState(() => cleanPlan(initialPlan))
  const [dayIndex, setDayIndex] = useState(() => Math.max(plan.days.findIndex(d => d.day === todayName()), 0))
  const [tab, setTab] = useState('meals')
  const [version, setVersion] = useState(0)
  const [swap, setSwap] = useState(null)
  const [swappingMeal, setSwappingMeal] = useState(null)
  const [saving, setSaving] = useState(false)
  const [regeneratingPlan, setRegeneratingPlan] = useState(false)
  const [toast, setToast] = useState(null)
  const toastTimer = useRef()

  useEffect(() => () => clearTimeout(toastTimer.current), [])

  const showToast = (msg, type = 'success') => {
    clearTimeout(toastTimer.current)
    setToast({ msg, type })
    toastTimer.current = setTimeout(() => setToast(null), type === 'error' ? 6000 : 3000)
  }

  // Plans saved before dietary details were stored have none, so ask once instead of guessing.
  const handleAllergies = (answer) => {
    const allergies = /^(none|no|nil|n\/a)$/i.test(answer) ? [] : answer.split(/,|&|\band\b/i).map(a => a.trim()).filter(Boolean)
    const dietary = { allergies }
    setPlan(prev => ({ ...prev, dietary }))
    handleSwap(swap.day, swap.meal, swap.reason, dietary)
  }

  const handleSwap = async (dayName, meal, reason, dietary = plan.dietary) => {
    if (!dietary) {
      setSwap({ day: dayName, meal, reason, needsAllergies: true })
      return
    }

    setSwap(null)
    setSwappingMeal({ day: dayName, name: meal.name })
    try {
      const newMeal = await regenerateMeal(meal, reason, dietary)
      const nextPlan = cleanPlan({
        ...plan,
        dietary,
        days: plan.days.map(day =>
          day.day === dayName
            ? { ...day, meals: day.meals.map(m => m.name === meal.name ? newMeal : m) }
            : day
        )
      })
      setPlan(nextPlan)
      onChange?.(nextPlan)
      showToast(`Swapped to ${newMeal.name}`)
    } catch (err) {
      console.error('Regeneration error:', err)
      showToast(err.message || 'Failed to regenerate meal. Try again.', 'error')
    } finally {
      setSwappingMeal(null)
    }
  }

  const handleRegeneratePlan = async () => {
    setRegeneratingPlan(true)
    try {
      setPlan(cleanPlan(await onRegeneratePlan()))
      setVersion(v => v + 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      console.error('Plan regeneration error:', err)
      showToast(err.message || 'Failed to regenerate plan. Try again.', 'error')
    } finally {
      setRegeneratingPlan(false)
    }
  }

  const handleSave = async () => {
    if (saving) return
    setSaving(true)
    try {
      await onSave(plan)
    } catch (err) {
      console.error('Save error:', err)
      showToast(err.message || 'Failed to save meal plan. Try again.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleExport = async () => {
    try {
      const { exportPdf } = await import('../lib/exportPdf')
      await exportPdf(plan)
    } catch (err) {
      console.error('Export error:', err)
      showToast(`Export failed. ${err.message}`, 'error')
    }
  }

  const busy = regeneratingPlan || saving || swappingMeal !== null
  const day = plan.days[dayIndex]

  return (
    <AppShell>
      <main className="page">
        <button type="button" className="back" onClick={onBack}><Icon name="back" />{backLabel}</button>
        <div className="plan-head">
          <div>
            <h1>{title.replace(' - ', ' ')}</h1>
            {plan.summary && <p className="muted">{plan.summary}</p>}
          </div>
          <div className="plan-actions">
            <button type="button" className="btn" onClick={handleSave} disabled={busy}><Icon name="save" />{saving ? 'Saving…' : 'Save plan'}</button>
            <button type="button" className="btn btn-quiet" onClick={handleExport} disabled={busy}><Icon name="download" />Export PDF</button>
            {/* Saved plans don't store the full answers, so only a new plan can be regenerated. */}
            {onRegeneratePlan && <button type="button" className="btn btn-quiet" onClick={handleRegeneratePlan} disabled={busy}><Icon name="refresh" />{regeneratingPlan ? 'Regenerating…' : 'Regenerate plan'}</button>}
          </div>
        </div>

        {day ? (
          <>
            <div className="tabs" role="group" aria-label="Show">
              <button type="button" aria-pressed={tab === 'meals'} onClick={() => setTab('meals')}>Meals</button>
              <button type="button" aria-pressed={tab === 'groceries'} onClick={() => setTab('groceries')}>Groceries</button>
            </div>
            <div hidden={tab !== 'meals'}>
              <WeekStrip days={plan.days} index={dayIndex} onPick={setDayIndex} />
              <h2 className="day-name">{day.day}</h2>
              <DayView key={`${version}-${dayIndex}`} day={day} onSwap={(meal) => setSwap({ day: day.day, meal })} swapping={swappingMeal?.day === day.day ? swappingMeal.name : null} disabled={busy} />
            </div>
            <div hidden={tab !== 'groceries'}>
              {plan.groceryList.length > 0 ? <Groceries key={version} items={plan.groceryList} /> : <p className="empty-note">This plan has no grocery list.</p>}
            </div>
          </>
        ) : <p className="empty-note">This plan has no meals in it.</p>}
      </main>

      {swap && !swap.needsAllergies && <SwapSheet meal={swap.meal} onClose={() => setSwap(null)} onSubmit={(reason) => handleSwap(swap.day, swap.meal, reason)} />}
      {swap?.needsAllergies && <AllergySheet onClose={() => setSwap(null)} onSubmit={handleAllergies} />}
      <div className={`toast ${toast ? 'is-visible' : ''}`} role={toast?.type === 'error' ? 'alert' : 'status'}>{toast?.msg}</div>
    </AppShell>
  )
}
