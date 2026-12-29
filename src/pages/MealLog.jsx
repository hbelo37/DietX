import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Art from '../components/Art'
import { AppShell, Icon, Notice, Pill, Sheet } from '../components/ui'
import { useAuth } from '../context/DietXAuthContext'
import { usePlans } from '../lib/usePlans'
import { postJson } from '../lib/api'
import { cleanPlan, dayTotals } from '../lib/nutrition'
import { savedPantryProfile } from '../lib/pantryProfile'
import { applyMealSuggestions, localDate, logDays, logEntries, logFor, mealKey, removeLog, samePlan, upcomingMeals, writeLog } from '../lib/mealLog'

const statusText = { planned: 'As planned', modified: 'Modified meal', different: 'Different meal' }

function LogEditor({ meal, entry, onClose, onSave, onDelete, busy, error }) {
  const [status, setStatus] = useState(entry?.status ?? 'planned')
  const [description, setDescription] = useState(entry?.status !== 'planned' ? entry?.name ?? '' : '')
  return <Sheet title={entry ? 'Edit meal log' : 'Log your meal'} onClose={busy ? () => {} : onClose}>
    <p className="muted"><span className="cap">{String(meal.type).toLowerCase()}</span> · {meal.out ? 'Eating out' : meal.name}</p>
    <form onSubmit={e => { e.preventDefault(); onSave(status, description) }}>
      <div className="pills" role="group" aria-label="What did you eat?">
        {Object.entries(statusText).map(([key, label]) => <Pill key={key} selected={status === key} onClick={() => setStatus(key)}>{label}</Pill>)}
      </div>
      {status !== 'planned' && <div className="extra"><label className="label" htmlFor="actual-meal">What did you eat?</label><textarea id="actual-meal" className="field" rows={3} value={description} maxLength={600} required onChange={e => setDescription(e.target.value)} placeholder="e.g. Dal rice and a bowl of curd; portions if you know them" /></div>}
      <Notice>{error}</Notice>
      <div className="sheet-actions">
        <button type="button" className="btn btn-quiet" disabled={busy} onClick={onClose}>Cancel</button>
        <button type="submit" className="btn" disabled={busy || (status !== 'planned' && !description.trim())}>{busy ? 'Saving…' : 'Save log'}</button>
      </div>
      {entry && <button type="button" className="text-btn extra" disabled={busy} onClick={onDelete}>Remove log</button>}
    </form>
  </Sheet>
}

function ActiveMealLog({ latest, onStored }) {
  const { getSavedMealPlans, storeMealPlan, getPreferences } = useAuth()
  const [plan, setPlan] = useState(() => cleanPlan(latest.plan_data))
  const days = logDays(plan)
  const [date, setDate] = useState(days[0]?.date ?? '')
  const [edit, setEdit] = useState(null)
  const [working, setWorking] = useState('')
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [suggestions, setSuggestions] = useState([])
  const [preferences, setPreferences] = useState(null)
  const [adult, setAdult] = useState(plan.pantryAdultConfirmed === true || plan.logAdultConfirmed === true)
  useEffect(() => {
    let active = true
    getPreferences().then(value => { if (active) setPreferences(value) }).catch(() => {})
    return () => { active = false }
  }, [getPreferences])
  const selected = days.find(x => x.date === date)
  const day = plan.days[selected?.index]
  const entries = logEntries(plan, date)
  const future = selected ? upcomingMeals(plan, selected.index, date) : []
  const profileFor = source => {
    const details = savedPantryProfile(source, preferences)
    const age = details.profile.age
    const knownMinor = [source.asks?.age, preferences?.age].some(x => Number(x) > 0 && Number(x) < 18)
    return { ...details, age, knownMinor }
  }
  const { age, knownMinor, profile, missingDiet, missingAllergies, missingHealth } = profileFor(plan)
  const needsAdult = !(Number(age) > 0) && !plan.pantryAdultConfirmed && !plan.logAdultConfirmed
  const canSuggest = Boolean(future.length && !knownMinor && (Number(age) >= 18 || adult) && !missingHealth && !profile.conditions.length && dayTotals(day).calories >= 1500 && !missingAllergies && !missingDiet)

  // Avoid overwriting another plan or a newer edit while the log is open.
  const persist = async (next, before) => {
    const current = (await getSavedMealPlans())[0]
    if (current?.id !== latest.id || !samePlan(cleanPlan(current.plan_data), before)) throw new Error('Your active plan changed. Refresh before saving.')
    const cleaned = cleanPlan(next)
    await storeMealPlan(latest.id, latest.plan_name, cleaned, current.updated_at)
    setPlan(cleaned)
    onStored(cleaned)
  }

  const suggest = async (next, { confirmed = adult } = {}) => {
    setSuggestions([])
    if (!selected || date !== localDate(new Date())) { setNote('Meal log saved.'); return }
    const d = next.days[selected.index]
    if (d.pantry) { setNote('Meal log saved. Your pantry meals stay unchanged; replan from your remaining ingredients if needed.'); return }
    const upcoming = upcomingMeals(next, selected.index, date)
    if (!upcoming.length) { setNote('Meal log saved. No upcoming meals need changes.'); return }
    const details = profileFor(next)
    if (details.missingAllergies || details.missingDiet || details.missingHealth || details.knownMinor || !(Number(details.age) >= 18 || confirmed) || details.profile.conditions.length || dayTotals(d).calories < 1500) { setNote('Meal log saved. Your original plan stays unchanged.'); return }
    const { dietType, allergies, conditions, dislikedFoods } = details.profile
    setWorking('suggest')
    try {
      const result = await postJson('/api/adapt-meals', { logged: logEntries(next, date), upcoming: upcoming.map(({ index, meal }) => ({ index, meal: { ...meal, type: mealKey(meal.type) } })), dietary: { dietType, allergies, conditions, dislikedFoods }, age: details.age, adultConfirmed: confirmed, dailyCalories: dayTotals(d).calories })
      setSuggestions(result.changes ?? [])
      setNote(result.changes?.length ? 'Meal log saved. Review these suggestions for your upcoming meals.' : result.note || 'Meal log saved. No changes are needed.')
    } catch { setNote('Your meal log is saved. Could not suggest updates right now; you can try again below.') }
  }

  const save = async (status, description, deleting = false) => {
    setError(''); setNote(''); setWorking('save'); setSuggestions([])
    try {
      const next = deleting ? removeLog(plan, date, edit.type) : writeLog(plan, date, edit, status, description)
      if (adult && needsAdult) next.logAdultConfirmed = true
      await persist(next, plan)
      setEdit(null)
      await suggest(next)
    } catch (err) { setError(err.message || 'Could not save your log.') }
    finally { setWorking('') }
  }

  const retrySuggestions = async () => {
    setError('')
    setWorking('suggest')
    try {
      let next = plan
      if (adult && needsAdult) { next = { ...plan, logAdultConfirmed: true }; await persist(next, plan) }
      await suggest(next)
    } catch (err) { setError(err.message) }
    finally { setWorking('') }
  }

  const accept = async () => {
    setError(''); setWorking('apply')
    try {
      const next = applyMealSuggestions(plan, selected.index, date, suggestions)
      await persist(next, plan)
      setSuggestions([])
      setNote('Your upcoming meals were updated. Your logged meals and other days stayed the same.')
    } catch (err) { setError(err.message || 'Could not update your plan.') }
    finally { setWorking('') }
  }

  return <main className="page log-page">
    <div className="plan-head"><div><h1>Meal log</h1><p className="muted">Record what you ate. Review updates to upcoming meals.</p></div></div>
    {days.length === 0 ? <section className="card"><h2>No plan days to log yet</h2><p className="muted">You can log meals when your current plan starts.</p><Link className="text-btn" to="/dashboard">View my plan</Link></section> : <>
      <div className="log-day-head"><label className="label" htmlFor="log-day">Date</label><select className="field" id="log-day" disabled={Boolean(working)} value={date} onChange={e => { setDate(e.target.value); setSuggestions([]); setNote(''); setError('') }}>{days.map(x => <option key={x.date} value={x.date}>{x.label}</option>)}</select><p className="muted">{entries.length} of {day?.meals.length ?? 0} meals logged</p></div>
      <section className="meals log-meals" aria-label="Meals to log">
        {day?.meals.map(meal => {
          const entry = logFor(plan, date, meal.type)
          return <article className="meal" key={meal.type}>
            <button className="meal-open" type="button" disabled={Boolean(working)} onClick={() => { setEdit(meal); setError('') }}>
              {!meal.out && <Art meal={meal} />}
              <span><small className="cap">{String(meal.type).toLowerCase()}</small><b>{entry?.name || (meal.out ? 'Eating out' : meal.name)}</b><small>{entry ? <span className="log-logged"><Icon name="check" /> {statusText[entry.status]}</span> : 'Not logged'}</small></span>
            </button>
            <button className="btn btn-quiet btn-small log-action" type="button" disabled={Boolean(working)} onClick={() => { setEdit(meal); setError('') }}>{entry ? 'Edit' : 'Log'}</button>
          </article>
        })}
      </section>
      {note && <p className="log-note muted" role="status">{note}</p>}
      <Notice>{!edit && error}</Notice>
      {working === 'suggest' && <p className="muted extra" role="status">Reviewing upcoming meals…</p>}
      {suggestions.length > 0 && <section className="card log-suggestions extra">
        <h2>Suggested updates</h2>
        <p className="muted">Review the changes. Your plan will only update when you accept.</p>
        {suggestions.map(item => <article key={item.index} className="log-suggestion"><div><small className="muted cap">{item.meal.type.toLowerCase()}</small><h3>{item.meal.name}</h3><p className="muted">Replaces {item.previousName}</p></div><p className="log-reason">{item.reason}</p></article>)}
        <div className="brief-actions"><button type="button" className="btn" disabled={Boolean(working)} onClick={accept}>{working === 'apply' ? 'Saving…' : 'Accept updates'}</button><button type="button" className="btn btn-quiet" disabled={Boolean(working)} onClick={() => { setSuggestions([]); setNote('Original meals kept.') }}>Keep my plan</button></div>
      </section>}
      {!suggestions.length && future.length > 0 && !working && <section className="extra">
        {needsAdult && <label className="log-confirm"><input type="checkbox" checked={adult} onChange={e => setAdult(e.target.checked)} /> I confirm I am 18 or older.</label>}
        {canSuggest && <button type="button" className="btn btn-quiet" onClick={retrySuggestions}>Suggest updates for upcoming meals</button>}
      </section>}
    </>}
    {edit && <LogEditor key={edit.type} meal={edit} entry={logFor(plan, date, edit.type)} busy={working === 'save'} error={error} onClose={() => setEdit(null)} onSave={save} onDelete={() => save(null, '', true)} />}
  </main>
}

export default function MealLog() {
  const { plans, setPlans, error } = usePlans()
  const latest = plans?.[0]
  return <AppShell>
    {latest ? <ActiveMealLog key={latest.id} latest={latest} onStored={next => setPlans(prev => prev.map(p => p.id === latest.id ? { ...p, plan_data: next } : p))} /> : <main className="page"><h1>Meal log</h1><Notice>{error}</Notice>{plans ? <section className="empty"><p className="muted">Create a diet plan to start logging meals.</p><Link to="/onboarding" className="btn">Make my first plan</Link></section> : !error && <p className="empty-note" role="status">Loading your plan…</p>}</main>}
  </AppShell>
}
