import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Art from '../components/Art'
import CustomFoodLog, { LoggedNutrition } from '../components/CustomFoodLog'
import { compactFoods, existingFoodItems } from '../lib/foodLog'
import { AppShell, Icon, Notice, Pill, Sheet } from '../components/ui'
import { useAuth } from '../context/DietXAuthContext'
import { usePlans } from '../lib/usePlans'
import { postJson } from '../lib/api'
import { cleanPlan, dayTotals } from '../lib/nutrition'
import { savedPantryProfile } from '../lib/pantryProfile'
import { accountMealLog, applyMealSuggestions, localDate, logDays, logEntries, logFor, logSlots, logsForPlanDay, mealKey, readDraftLogs, removeLog, samePlan, saveDraftLogs, upcomingMeals, writeFoodLog, writeLog } from '../lib/mealLog'

const statusText = { planned: 'As planned', modified: 'Modified meal', different: 'Different meal' }

function LogEditor({ meal, entry, onClose, onSave, onDelete, onCustom, busy, error }) {
  const differentPlan = entry?.status === 'planned' && entry.name !== meal.name
  const [status, setStatus] = useState(meal.unplanned || differentPlan ? 'different' : entry?.status ?? 'planned')
  const [description, setDescription] = useState(meal.unplanned || differentPlan || entry?.status !== 'planned' ? entry?.name ?? '' : '')
  return <Sheet title={entry ? 'Edit meal log' : 'Log your meal'} onClose={busy ? () => {} : onClose}>
    <p className="muted cap">{String(meal.type).toLowerCase()}</p>
    {!meal.unplanned && <p className="muted">Planned: {meal.name}</p>}
    <form onSubmit={e => { e.preventDefault(); onSave(status, description) }}>
      {!meal.unplanned && <div className="pills extra" role="group" aria-label="What did you eat?">
        {Object.entries(statusText).map(([key, label]) => <Pill key={key} selected={status === key} onClick={() => setStatus(key)}>{label}</Pill>)}
      </div>}
      {status !== 'planned' && <div className="extra"><label className="label" htmlFor="actual-meal">What did you eat?</label><textarea id="actual-meal" className="field" rows={3} value={description} maxLength={600} required onChange={e => setDescription(e.target.value)} placeholder="e.g. Dal rice and a bowl of curd; portions if you know them" /></div>}
      <Notice>{error}</Notice>
      <div className="sheet-actions">
        <button type="button" className="btn btn-quiet" disabled={busy} onClick={onClose}>Cancel</button>
        <button type="submit" className="btn" disabled={busy || (status !== 'planned' && !description.trim())}>{busy ? 'Saving…' : 'Save log'}</button>
      </div>
      <button type="button" className="text-btn extra" disabled={busy} onClick={onCustom}>Log individual foods instead</button>
      {entry && <button type="button" className="text-btn extra" disabled={busy} onClick={onDelete}>Remove log</button>}
    </form>
  </Sheet>
}

function ActiveMealLog({ latest, allPlans, onStored }) {
  const { user, getSavedMealPlans, storeMealPlan, getPreferences } = useAuth()
  const [plan, setPlan] = useState(() => accountMealLog(cleanPlan(latest?.plan_data), allPlans, readDraftLogs(user?.id)))
  const days = logDays(plan)
  const [pickedDate, setDate] = useState(days[0].date)
  const [edit, setEdit] = useState(null)
  const [custom, setCustom] = useState(null)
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
  const selected = days.find(x => x.date === pickedDate) ?? days[0]
  const date = selected.date
  const day = plan.days[selected.index]
  const entries = logEntries(plan, date)
  const slots = logSlots(plan, date)
  const future = upcomingMeals(plan, selected.index, date)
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
    const cleaned = cleanPlan(next)
    if (!latest) {
      saveDraftLogs(user?.id, cleaned.mealLog ?? [])
      setPlan(cleaned)
      return
    }
    const freshPlans = await getSavedMealPlans()
    const current = freshPlans[0]
    const localLogs = readDraftLogs(user?.id)
    if (current?.id !== latest.id || !samePlan(accountMealLog(cleanPlan(current.plan_data), freshPlans, localLogs), before)) throw new Error('Your active plan changed. Refresh before saving.')
    await storeMealPlan(latest.id, latest.plan_name, cleaned, current.updated_at)
    if (localLogs.length) { try { saveDraftLogs(user?.id, []) } catch { /* merged entries are already saved */ } }
    setPlan(cleaned)
    onStored(cleaned)
  }

  const suggest = async (next, { confirmed = adult } = {}) => {
    setSuggestions([])
    if (!selected || date !== localDate(new Date())) { setNote('Meal log saved.'); return }
    const d = next.days[selected.index]
    if (!d) { setNote('Meal log saved. There is no planned meal to change for this date.'); return }
    if (d.pantry) { setNote('Meal log saved. Your pantry meals stay unchanged; replan from your remaining ingredients if needed.'); return }
    const upcoming = upcomingMeals(next, selected.index, date)
    if (!upcoming.length) { setNote('Meal log saved. No upcoming meals need changes.'); return }
    const details = profileFor(next)
    if (details.missingAllergies || details.missingDiet || details.missingHealth || details.knownMinor || !(Number(details.age) >= 18 || confirmed) || details.profile.conditions.length || dayTotals(d).calories < 1500) { setNote('Meal log saved. Your original plan stays unchanged.'); return }
    const { dietType, allergies, conditions, dislikedFoods, cuisineRegion } = details.profile
    setWorking('suggest')
    try {
      const result = await postJson('/api/adapt-meals', { logged: logsForPlanDay(next, selected.index, date), upcoming: upcoming.map(({ index, meal }) => ({ index, meal: { ...meal, type: mealKey(meal.type) } })), dietary: { dietType, allergies, conditions, dislikedFoods, cuisineRegion }, age: details.age, adultConfirmed: confirmed, dailyCalories: dayTotals(d).calories })
      setSuggestions(result.changes ?? [])
      setNote(result.changes?.length ? 'Meal log saved. Review these suggestions for your upcoming meals.' : result.note || 'Meal log saved. No changes are needed.')
    } catch { setNote('Your meal log is saved. Could not suggest updates right now; you can try again below.') }
  }

  const commitLog = async makeNext => {
    setError(''); setNote(''); setWorking('save'); setSuggestions([])
    try {
      const next = makeNext()
      if (adult && needsAdult) next.logAdultConfirmed = true
      await persist(next, plan)
      setEdit(null); setCustom(null)
      await suggest(next)
    } catch (err) { setError(err.message || 'Could not save your log.') }
    finally { setWorking('') }
  }
  const save = (status, description) => commitLog(() => writeLog(plan, date, edit, status, description))
  const saveFoods = (meal, foods) => commitLog(() => writeFoodLog(plan, date, meal, foods))
  const deleteLog = meal => commitLog(() => removeLog(plan, date, meal.type))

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

  const openCustom = (meal, chooseMeal = false) => { setEdit(null); setCustom({ meal, chooseMeal }); setError('') }
  const openLog = meal => {
    const entry = logFor(plan, date, meal.type)
    if (meal.unplanned || entry?.foods?.length) return openCustom(meal)
    setEdit(meal); setError('')
  }
  const quickLog = meal => {
    if (!meal.unplanned && !logFor(plan, date, meal.type)) return commitLog(() => writeLog(plan, date, meal, 'planned', ''))
    openLog(meal)
  }
  const firstUnlogged = slots.find(meal => !logFor(plan, date, meal.type)) ?? slots[0]
  const loggedFoods = entries.flatMap(existingFoodItems)
  return <main className="page log-page">
    <div className="plan-head"><div><h1>Meal log</h1><p className="muted">{latest ? `Active plan: ${latest.plan_name}` : 'Record what you ate, even before creating a plan.'}</p></div><button className="btn log-add" type="button" disabled={Boolean(working)} onClick={() => openCustom(firstUnlogged, true)}><Icon name="plus" />Log food</button></div>
    {!latest && <p className="muted log-note">Logs are saved on this device until you create a plan and save a log. <Link className="text-btn" to="/onboarding">Create a plan</Link></p>}
    <>
      <div className="log-day-head"><label className="label" htmlFor="log-day">Date</label><select className="field" id="log-day" disabled={Boolean(working)} value={date} onChange={e => { setDate(e.target.value); setSuggestions([]); setNote(''); setError('') }}>{days.map(x => <option key={x.date} value={x.date}>{x.label}</option>)}</select><p className="muted">{entries.length} {entries.length === 1 ? 'meal' : 'meals'} logged</p></div>
      <section className="meals log-meals" aria-label="Meals to log">
        {slots.map(meal => {
          const entry = logFor(plan, date, meal.type)
          return <article className="meal" key={meal.type}>
            <button className="meal-open" type="button" disabled={Boolean(working)} onClick={() => openLog(meal)}>
              <Art meal={entry ? { name: entry.name } : meal} />
              <span><small className="cap">{String(meal.type).toLowerCase()}</small><b>{entry?.foods?.length ? compactFoods(entry.foods) : entry?.name || (meal.unplanned ? 'Add what you ate' : meal.name)}</b><small>{entry ? <span className="log-logged"><Icon name="check" /> {entry.foods?.length ? `${entry.foods.length} ${entry.foods.length === 1 ? 'food' : 'foods'} logged` : entry.status === 'planned' && entry.name !== meal.name ? 'Logged' : statusText[entry.status]}</span> : 'Not logged'}</small></span>
            </button>
            <button className="btn btn-quiet btn-small log-action" type="button" disabled={Boolean(working)} aria-label={entry ? `Edit ${meal.type.toLowerCase()} log` : meal.unplanned ? `Log ${meal.type.toLowerCase()}` : `Log ${meal.type.toLowerCase()} as planned`} onClick={() => quickLog(meal)}>{entry ? 'Edit' : 'Log'}</button>
          </article>
        })}
      </section>
      <LoggedNutrition items={loggedFoods} />
      {note && <p className="log-note muted" role="status">{note}</p>}
      <Notice>{!edit && !custom && error}</Notice>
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
    </>
    {edit && <LogEditor key={edit.type} meal={edit} entry={logFor(plan, date, edit.type)} busy={working === 'save'} error={error} onClose={() => setEdit(null)} onSave={save} onCustom={() => openCustom(edit)} onDelete={() => deleteLog(edit)} />}
    {custom && <CustomFoodLog key={custom.meal.type + ':' + custom.chooseMeal} slots={slots} initialMeal={custom.meal} entries={entries} allEntries={plan.mealLog ?? []} dateLabel={selected.label} chooseMeal={custom.chooseMeal} busy={working === 'save'} error={error} onClose={() => setCustom(null)} onSave={saveFoods} onDelete={deleteLog} />}
  </main>
}

export default function MealLog() {
  const { user } = useAuth()
  const { plans, setPlans, error } = usePlans()
  const latest = plans?.[0]
  return <AppShell>
    {plans ? <ActiveMealLog key={user?.id + ':' + (latest?.id ?? 'no-plan')} latest={latest} allPlans={plans} onStored={next => setPlans(prev => prev.map(p => p.id === latest?.id ? { ...p, plan_data: next } : p))} /> : <main className="page"><h1>Meal log</h1><Notice>{error}</Notice>{!error && <p className="empty-note" role="status">Loading your plan…</p>}</main>}
  </AppShell>
}
