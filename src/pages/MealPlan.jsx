import { useEffect, useRef, useState } from 'react'
import { regenerateMeal, writeRecipe } from '../lib/regenerateMeal'
import { cleanPlan, nextMeal, todayName } from '../lib/nutrition'
import { replaceMeal } from '../lib/groceries'
import { clearTicks, dateKey, useTicks } from '../lib/ticks'
import Overview from '../components/Overview'
import Groceries from '../components/Groceries'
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

// One week of meals. With `today`, it is the Today screen: meals can be ticked off, and plan actions are hidden.
// `onStore` saves the plan after every change, so nothing depends on remembering to save.
export default function MealPlan({ plan: initialPlan, planId, today, title = 'Your week', headerAction, onBack, backLabel = 'All plans', onStore, onRegeneratePlan, onDelete, children }) {
  const [plan, setPlan] = useState(() => cleanPlan(initialPlan))
  const todayIndex = plan.days.findIndex(d => d.day === todayName())
  const [dayIndex, setDayIndex] = useState(Math.max(todayIndex, 0))
  const [tab, setTab] = useState(onRegeneratePlan ? 'week' : 'meals')
  const [version, setVersion] = useState(0)
  const [swap, setSwap] = useState(null)
  const [working, setWorking] = useState(null)
  const [stored, setStored] = useState(planId ? 'yes' : 'no')
  const [regeneratingPlan, setRegeneratingPlan] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [toast, setToast] = useState(null)
  const [eaten, toggleEaten] = useTicks(planId, `eaten-${dateKey()}`)
  const toastTimer = useRef()

  useEffect(() => () => clearTimeout(toastTimer.current), [])

  const showToast = (msg, { type = 'success', undo } = {}) => {
    clearTimeout(toastTimer.current)
    setToast({ msg, type, undo })
    toastTimer.current = setTimeout(() => setToast(null), type === 'error' || undo ? 7000 : 3000)
  }

  const store = async (nextPlan) => {
    setStored('saving')
    try {
      await onStore(nextPlan)
      setStored('yes')
    } catch (err) {
      console.error('Save error:', err)
      setStored('no')
      showToast(`Your plan isn't saved. ${err.message}`, { type: 'error' })
    }
  }

  // Shows the new plan straight away, saves it, and offers the old one back.
  const replacePlan = (nextPlan, msg) => {
    const before = plan
    setPlan(nextPlan)
    showToast(msg, {
      undo: () => {
        setToast(null)
        setPlan(before)
        setVersion(v => v + 1)
        store(before)
      },
    })
    store(nextPlan)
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
    setWorking({ day: dayName, name: meal.name, kind: 'swap' })
    try {
      const answer = await regenerateMeal(meal, reason, dietary)
      const newMeal = cleanPlan({ days: [{ meals: [answer] }] }).days[0].meals[0]
      replacePlan(replaceMeal({ ...plan, dietary }, dayName, meal, newMeal), `Swapped to ${newMeal.name}`)
    } catch (err) {
      console.error('Regeneration error:', err)
      showToast(err.message || 'Failed to regenerate meal. Try again.', { type: 'error' })
    } finally {
      setWorking(null)
    }
  }

  // Asked for one meal at a time, and kept with the plan so it is only written once.
  const handleRecipe = async (dayName, meal) => {
    setToast(null)
    setWorking({ day: dayName, name: meal.name, kind: 'recipe' })
    try {
      const recipe = await writeRecipe(meal, plan.dietary)
      const nextPlan = replaceMeal(plan, dayName, meal, { ...meal, ...recipe })
      setPlan(nextPlan)
      store(nextPlan)
    } catch (err) {
      console.error('Recipe error:', err)
      showToast(err.message || 'Failed to write the recipe. Try again.', { type: 'error' })
    } finally {
      setWorking(null)
    }
  }

  // Trades an ingredient for its alternative. Any recipe was written for the old one, so it goes.
  const handleUse = (dayName, meal, index) => {
    const { name, or } = meal.ingredients[index]
    const ingredients = meal.ingredients.map((ing, i) => i === index ? { ...ing, name: or, or: name } : ing)
    replacePlan(replaceMeal(plan, dayName, meal, { ...meal, ingredients, steps: undefined, tip: undefined, description: undefined }), `Using ${or} instead of ${name}`)
  }

  const handleRegeneratePlan = async () => {
    setRegeneratingPlan(true)
    try {
      const nextPlan = cleanPlan(await onRegeneratePlan())
      clearTicks(planId)
      replacePlan(nextPlan, 'Here is a new week')
      setVersion(v => v + 1)
      setTab('week')
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      console.error('Plan regeneration error:', err)
      showToast(err.message || 'Failed to regenerate plan. Try again.', { type: 'error' })
    } finally {
      setRegeneratingPlan(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(false)
    try {
      await onDelete()
    } catch (err) {
      console.error('Delete error:', err)
      showToast(err.message, { type: 'error' })
    }
  }

  const handleExport = async () => {
    try {
      const { exportPdf } = await import('../lib/exportPdf')
      await exportPdf(plan)
    } catch (err) {
      console.error('Export error:', err)
      showToast(`Export failed. ${err.message}`, { type: 'error' })
    }
  }

  const busy = regeneratingPlan || stored === 'saving' || working !== null
  const day = plan.days[dayIndex]
  const ticking = today && dayIndex === todayIndex

  return (
    <AppShell>
      <main className="page">
        {today ? (
          <div className="page-head"><h1>{ticking ? 'Today' : day?.day ?? 'Your latest plan'}</h1>{headerAction}</div>
        ) : (
          <>
            <button type="button" className="back" onClick={onBack}><Icon name="back" />{backLabel}</button>
            <div className="plan-head">
              <div>
                <h1>{title.replace(' - ', ' ')}</h1>
                {plan.summary && <p className="muted">{plan.summary}</p>}
              </div>
              <div className="plan-actions">
                {stored === 'no'
                  ? <button type="button" className="btn" onClick={() => store(plan)} disabled={busy}><Icon name="save" />Save plan</button>
                  : <span className="saved" role="status">{stored === 'yes' ? <><Icon name="check" />Saved</> : 'Saving…'}</span>}
                <button type="button" className="btn btn-quiet" onClick={handleExport} disabled={busy}><Icon name="download" />Export PDF</button>
                {/* Saved plans don't store the full answers, so only a new plan can be regenerated. */}
                {onRegeneratePlan && <button type="button" className="btn btn-quiet" onClick={handleRegeneratePlan} disabled={busy}><Icon name="refresh" />{regeneratingPlan ? 'Regenerating…' : 'Regenerate plan'}</button>}
                {onDelete && <button type="button" className="btn btn-quiet" onClick={() => setDeleting(true)} disabled={busy}>Delete</button>}
              </div>
            </div>
          </>
        )}

        {day ? (
          <>
            {!today && (
              <div className="tabs" role="group" aria-label="Show">
                <button type="button" aria-pressed={tab === 'week'} onClick={() => setTab('week')}>Overview</button>
                <button type="button" aria-pressed={tab === 'meals'} onClick={() => setTab('meals')}>Meals</button>
                <button type="button" aria-pressed={tab === 'groceries'} onClick={() => setTab('groceries')}>Groceries</button>
              </div>
            )}
            {tab === 'week' && <Overview plan={plan} onOpen={(i) => { setDayIndex(i); setTab('meals'); window.scrollTo(0, 0) }} />}
            <div hidden={tab !== 'meals'}>
              <WeekStrip days={plan.days} index={dayIndex} onPick={setDayIndex} />
              <DayView
                key={`${version}-${dayIndex}`} day={day}
                next={ticking ? nextMeal(day.meals, eaten) : null} eaten={ticking ? eaten : undefined} onEat={ticking ? toggleEaten : undefined}
                onSwap={(meal) => setSwap({ day: day.day, meal })} onRecipe={(meal) => handleRecipe(day.day, meal)} onUse={(meal, i) => handleUse(day.day, meal, i)}
                working={working?.day === day.day ? working : null} disabled={busy}
              />
            </div>
            {!today && (
              <div hidden={tab !== 'groceries'}>
                {plan.groceryList.length > 0 ? <Groceries key={version} items={plan.groceryList} planId={planId} /> : <p className="empty-note">This plan has no grocery list.</p>}
              </div>
            )}
          </>
        ) : <p className="empty-note">This plan has no meals in it.</p>}
        {children}
      </main>

      {swap && !swap.needsAllergies && <SwapSheet meal={swap.meal} onClose={() => setSwap(null)} onSubmit={(reason) => handleSwap(swap.day, swap.meal, reason)} />}
      {swap?.needsAllergies && <AllergySheet onClose={() => setSwap(null)} onSubmit={handleAllergies} />}
      {deleting && (
        <Sheet title="Delete this plan?" onClose={() => setDeleting(false)}>
          <p className="muted">Its meals and grocery list will be gone for good.</p>
          <div className="sheet-actions">
            <button type="button" className="btn btn-quiet" onClick={() => setDeleting(false)}>Keep it</button>
            <button type="button" className="btn" onClick={handleDelete}>Delete plan</button>
          </div>
        </Sheet>
      )}
      <div className={`toast ${toast ? 'is-visible' : ''}`} role={toast?.type === 'error' ? 'alert' : 'status'}>
        <span>{toast?.msg}</span>
        {toast?.undo && !busy && <button type="button" onClick={toast.undo}>Undo</button>}
      </div>
    </AppShell>
  )
}
