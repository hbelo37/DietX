import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/DietXAuthContext'
import { readDraft, writeDraft } from '../lib/draft.js'
import { createPlan, requestPantryPlan } from '../lib/makePlan.js'
import { mergePantry, normalizePantry, pantryKey, pantryNotice, pantryWarnings } from '../lib/pantry.js'
import { savedPantryProfile } from '../lib/pantryProfile.js'
import { cleanPlan } from '../lib/nutrition.js'
import { dateOf, groceriesOf } from '../lib/plan.js'
import { withCare } from '../lib/care.js'
import { fillMacros, LENGTHS, readSentence } from '../lib/sentence.js'
import { careFor, knownCare, rememberCare, supplementOptions } from '../lib/care.js'
import { dailyTarget } from '../lib/target.js'
import { activities, allergies, bodyFields, caloriesOf, conditions, diets, extras, fullProfile, goals, LAST, lengthName, lengths, missing, same } from '../lib/answers.js'
import Ask from '../components/Ask'
import Board, { BoardShape } from '../components/Board'
import DayView from '../components/DayView'
import MealSheet from '../components/MealSheet'
import FoodInput from '../components/FoodInput'
import PlanChat from '../components/PlanChat'
import CuisinePreference from '../components/CuisinePreference'
import { Icon, Notice, Pill } from '../components/ui'
import MealPlan from './MealPlan'

const indianFoods = ['Paneer', 'Dal', 'Roti', 'Biryani', 'Rajma', 'Chole', 'Idli', 'Dosa', 'Sambar', 'Poha', 'Upma', 'Khichdi', 'Palak Paneer', 'Butter Chicken', 'Tandoori Chicken', 'Methi', 'Bhindi', 'Moong Dal', 'Chana', 'Paratha']
const westernFoods = ['Chicken', 'Salmon', 'Eggs', 'Oats', 'Broccoli', 'Avocado', 'Rice', 'Pasta', 'Greek Yogurt', 'Quinoa']
// Numbers someone typed themselves. The account's answers have no place for them, so they are kept on this device.
const NUMBERS = 'dietx-macros'
const rememberNumbers = (userId, { way, macros }) => {
  try {
    if (way === 'macros') localStorage.setItem(NUMBERS, JSON.stringify({ userId, macros }))
    else localStorage.removeItem(NUMBERS)
  } catch { /* storage is blocked, so they are asked for next time */ }
}
const knownNumbers = (userId) => {
  try {
    const saved = JSON.parse(localStorage.getItem(NUMBERS))
    return saved?.userId === userId ? { way: 'macros', macros: saved.macros } : null
  } catch {
    return null
  }
}

function Height({ value, onChange, onEnter }) {
  const [feet, setFeet] = useState(false)
  const total = Math.round(Number(value) / 2.54)
  const [parts, setParts] = useState(['', ''])
  const useFeet = () => {
    setParts(total ? [String(Math.floor(total / 12)), String(total % 12)] : ['', ''])
    setFeet(true)
  }
  const change = (next) => {
    setParts(next)
    onChange(next[0] ? String(Math.round((Number(next[0]) * 12 + Number(next[1])) * 2.54)) : '')
  }
  const enter = e => { if (e.key === 'Enter') onEnter() }
  return (
    <div className="height">
      <div className="label"><label htmlFor="height">Height ({feet ? 'feet and inches' : 'cm'})</label><button type="button" onClick={feet ? () => setFeet(false) : useFeet}>{feet ? 'Use cm' : 'Use feet'}</button></div>
      {feet ? (
        <div className="feet">
          <input id="height" className="field" type="number" inputMode="numeric" placeholder="ft" value={parts[0]} onChange={e => change([e.target.value, parts[1]])} onKeyDown={enter} />
          <input aria-label="Inches" className="field" type="number" inputMode="numeric" placeholder="in" value={parts[1]} onChange={e => change([parts[0], e.target.value])} onKeyDown={enter} />
        </div>
      ) : <input id="height" className="field" type="number" inputMode="decimal" value={value ?? ''} onChange={e => onChange(e.target.value)} onKeyDown={enter} />}
    </div>
  )
}

function NumberField({ id, label, unit, value, onChange, onEnter }) {
  return (
    <div className="number">
      <label htmlFor={id}>{label}</label>
      <span><input id={id} type="number" inputMode="numeric" value={value ?? ''} onChange={e => onChange(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') onEnter() }} />{unit}</span>
    </div>
  )
}

const percent = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0)

function Numbers({ macros = {}, setMacros, onEnter }) {
  const [filling, setFilling] = useState(false)
  const [calories, setCalories] = useState('')
  const total = caloriesOf(macros)
  const field = (key, label) => <NumberField id={key} label={label} unit="g" value={macros[key]} onChange={value => setMacros({ ...macros, [key]: value })} onEnter={onEnter} />
  const fill = (e) => {
    e.preventDefault()
    if (Number(calories) > 0) setMacros(fillMacros({ calories: Number(calories), protein: Number(macros.protein) || 0 }))
    setFilling(false)
  }
  return (
    <>
      <div className="numbers">{field('protein', 'Protein')}{field('carbs', 'Carbs')}{field('fat', 'Fat')}</div>
      <p className="total"><strong>{total.toLocaleString('en-US')}</strong> kcal a day</p>
      {total > 0 && <p className="muted">{percent(macros.protein * 4, total)}% from protein, {percent(macros.carbs * 4, total)}% from carbs, {percent(macros.fat * 9, total)}% from fat</p>}
      {total >= 1000 && total < 1200 && <p className="notice">That is very little food for a day. Please check with a doctor or dietitian first.</p>}
      {filling ? (
        <form className="fill" onSubmit={fill}>
          <div><label className="label" htmlFor="calories">Calories a day</label><input id="calories" className="field" type="number" inputMode="numeric" autoFocus value={calories} onChange={e => setCalories(e.target.value)} /></div>
          <button type="submit" className="btn btn-quiet">Fill in</button>
        </form>
      ) : <button type="button" className="text-btn" onClick={() => setFilling(true)}>Only know your calories and protein? We can fill in the rest</button>}
    </>
  )
}

function LovedFoods({ answers, update }) {
  const [cuisine, setCuisine] = useState('Indian')
  const loved = answers.lovedFoods ?? []
  const set = (lovedFoods) => update({ lovedFoods })
  return (
    <>
      <FoodInput id="loved" label="Add your own" tags={loved} setTags={set} />
      <div className="tabs" role="group" aria-label="Cuisine">{['Indian', 'Western'].map(c => <button type="button" key={c} aria-pressed={cuisine === c} onClick={() => setCuisine(c)}>{c}</button>)}</div>
      <div className="pills">
        {(cuisine === 'Indian' ? indianFoods : westernFoods).map(food => <Pill key={food} selected={loved.includes(food)} onClick={() => set(loved.includes(food) ? loved.filter(f => f !== food) : [...loved, food])}>{food}</Pill>)}
      </div>
    </>
  )
}

function More({ title, value = [], children }) {
  return (
    <details className="more-box">
      <summary><span>{title}</span><b>{value.join(', ')}</b><Icon name="down" /></summary>
      <div>{children}</div>
    </details>
  )
}

const Choice = ({ label, options, value, onChange }) => (
  <div className="pills" role="group" aria-label={label}>{options.map(([id, name]) => <Pill key={id} selected={value === id} onClick={() => onChange(id)}>{name}</Pill>)}</div>
)

function Care({ answers, update }) {
  const { notes, unknown } = careFor(answers)
  const { medicines, supplements } = fullProfile(answers)
  return (
    <More title="Medicines and supplements" value={[...medicines, ...supplements]}>
      <p className="muted">Some don’t mix with certain foods, and we plan around the well-known ones. The names of your medicines stay on this device. Only the food rules are used.</p>
      <FoodInput id="medicines" label="Medicines you take" placeholder="Type a name, press Enter" suggest={false} tags={medicines} setTags={list => update({ medicines: list })} />
      <p className="label supplements-label" id="supplements-label">Supplements you take</p>
      <div className="pills" role="group" aria-labelledby="supplements-label">{supplementOptions.map(name => <Pill key={name} selected={supplements.includes(name)} onClick={() => update({ supplements: supplements.includes(name) ? supplements.filter(x => x !== name) : [...supplements, name] })}>{name}</Pill>)}</div>
      <FoodInput id="supplement" label="Another supplement" placeholder="Type it, press Enter" suggest={false} tags={supplements.filter(x => !supplementOptions.includes(x))} setTags={typed => update({ supplements: [...supplements.filter(x => supplementOptions.includes(x)), ...typed] })} />
      <p className="label supplements-label">Should your coach suggest supplements?</p>
      <Choice label="Supplement ideas" options={[['yes', 'Yes, I’m open to them'], ['no', 'No, food only']]} value={answers.supplementsOk} onChange={supplementsOk => update({ supplementsOk })} />
      {(notes.length > 0 || unknown.length > 0) && (
        <div className="care" role="status">
          <ul className="why">
            {notes.map(note => <li key={note}>{note}</li>)}
            {unknown.length > 0 && <li>We have no food advice for {unknown.join(' or ')}. That doesn’t mean there is none, so ask your pharmacist.</li>}
          </ul>
        </div>
      )}
    </More>
  )
}

function Writing({ answers }) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setSeconds(s => s + 1), 1000)
    return () => clearInterval(timer)
  }, [])
  const profile = fullProfile(answers)
  const target = dailyTarget(profile)
  const facts = [target?.calories && `${target.calories.toLocaleString('en-US')} kcal a day`, profile.allergies.length > 0 && `no ${profile.allergies.join(' or ').toLowerCase()}`, profile.lovedFoods?.length > 0 && `with ${profile.lovedFoods.slice(0, 3).join(', ').toLowerCase()}`].filter(Boolean).join(', ')
  return (
    <main className="unwritten writing">
      <BoardShape writing days={Math.min(answers.length ?? 7, 7)} />
      <h1 role="status">Writing your meals</h1>
      {facts && <p>{facts.charAt(0).toUpperCase() + facts.slice(1)}</p>}
      <p className="muted">{seconds < 20 ? 'This usually takes 10 to 15 seconds.' : 'Taking a little longer than usual. Please keep this page open.'}</p>
    </main>
  )
}

export default function Onboarding() {
  const navigate = useNavigate()
  const { user, savePreferences, getPreferences, storeMealPlan, getSavedMealPlans } = useAuth()
  const location = useLocation()
  const source = location.state?.pantrySource
  const sourcePlan = source?.plan
  // Kept in the browser, so a refresh, the Back button or signing up loses nothing.
  const [draft, setDraft] = useState(() => sourcePlan ? { answers: { pantryFrom: source.from ?? 0 }, plan: null, planId: null } : readDraft(user?.id))
  const [loading, setLoading] = useState(() => Boolean(user) && (Boolean(sourcePlan) || location.search.includes('step=pantry') || !draft.answers.allergies?.length))
  const [savedProfile, setSavedProfile] = useState(null)
  const [remembered, setRemembered] = useState(false)
  const [params, setParams] = useSearchParams()
  const [error, setError] = useState('')
  const [writing, setWriting] = useState(false)
  const [pantryResult, setPantryResult] = useState(null)
  const [approved, setApproved] = useState([])
  const [choices, setChoices] = useState([])
  const [pantryBusy, setPantryBusy] = useState(false)
  const [pantryRetry, setPantryRetry] = useState(null)
  const [previewMeal, setPreviewMeal] = useState(null)
  const [ideasCopied, setIdeasCopied] = useState(false)

  const answers = draft.answers
  const length = answers.length ?? 7
  const change = (next) => setDraft(prev => {
    const value = { ...prev, ...next(prev) }
    if (!sourcePlan) writeDraft(user?.id, value)
    return value
  })
  const update = (data) => { setError(''); change(prev => ({ answers: { ...prev.answers, ...data } })) }

  // Someone who has done this before starts from last time's answers.
  useEffect(() => {
    if (!loading) return
    let current = true
    const local = { ...knownNumbers(user.id), ...knownCare(user.id) }
    setSavedProfile(local)
    getPreferences()
      .then(saved => {
        if (!current) return
        setSavedProfile(saved ? { ...saved, ...local } : local)
        if (!saved || sourcePlan) return
        setRemembered(true)
        // They have been asked before, so an empty list means they have none.
        const known = { ...saved, allergies: saved.allergies.length > 0 ? saved.allergies : ['None'], ...(saved.age > 0 && { way: 'body' }), ...local }
        setDraft(prev => ({ ...prev, answers: { ...known, ...prev.answers } }))
      })
      .catch(err => console.error('Failed to load preferences:', err))
      .finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [loading, getPreferences, user, sourcePlan])

  // Nobody can land on a screen past the first unanswered one.
  const requested = params.get('step')
  const firstOpen = (given) => [1, 2, 3].find(step => missing(step, given)) ?? LAST
  // Without a step in the address, start at the first unanswered screen.
  const step = Math.min(Math.max(Number(requested) || LAST, 1), firstOpen(answers))
  const editing = params.has('edit')
  const showPlan = requested === 'plan' && draft.plan
  const pantry = requested === 'pantry' && (sourcePlan || remembered || firstOpen(answers) === LAST)
  const chatting = params.has('chat') && !showPlan
  // With every question answered, or answers from last time, the lists have been seen before.
  const settled = remembered || (firstOpen(answers) === LAST && answers.notes != null)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [step, showPlan])

  // Put the screen in the address, so that answering it doesn't move the page on by itself.
  useEffect(() => {
    if (!loading && !showPlan && !pantry && !chatting && requested !== String(step)) setParams({ step }, { replace: true })
  }, [loading, showPlan, pantry, chatting, requested, step, setParams])

  const goTo = (next, extra) => {
    setError('')
    setParams({ step: next, ...extra }, { replace: requested === String(next), state: location.state })
  }
  const back = () => goTo(editing ? LAST : step - 1)
  const next = () => {
    const problem = missing(step, answers)
    if (problem) setError(problem)
    else goTo(editing ? LAST : step + 1)
  }
  const start = (way) => { update({ way }); goTo(2) }

  // One sentence can answer several questions. The rest are still asked.
  const handleSentence = (sentence) => {
    const found = readSentence(sentence)
    if (Object.keys(found).length === 0) return setError('Try something like "2,200 kcal, 180g protein, vegetarian, 5 days".')
    const next = { ...answers, ...found }
    update(found)
    goTo(Math.min(firstOpen(next), found.allergies || !next.allergies ? LAST : 3))
  }

  const toggle = (id, key) => {
    const chosen = answers[key] ?? []
    if (id === 'None') return update({ [key]: chosen.includes('None') ? [] : ['None'] })
    update({ [key]: chosen.includes(id) ? chosen.filter(x => x !== id) : [...chosen.filter(x => x !== 'None'), id] })
  }

  const planName = () => `${length < 7 ? 'From' : 'Week of'} ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`

  const generate = async () => {
    if (!user) return navigate('/signup')
    setError('')
    setWriting(true)
    try {
      const profile = fullProfile(answers)
      const { macros: _macros, ...preferences } = profile
      // A failed save must not stop the user from getting their plan.
      savePreferences(preferences).catch(err => console.error('Failed to save preferences:', err))
      rememberNumbers(user.id, answers)
      rememberCare(user.id, answers)
      const plan = await createPlan(profile, length)
      // If this fails the plan still opens, with a button to save it.
      const planId = await storeMealPlan(null, planName(), plan).catch(err => { console.error('Save error:', err); return null })
      change(() => ({ plan, planId }))
      goTo('plan')
    } catch (err) {
      console.error('Error generating plan:', err)
      setError(`We couldn't make your plan. ${err.message}`)
    } finally {
      setWriting(false)
    }
  }

  const pantryLength = answers.pantryDuration ?? 7
  const pantryFrom = Math.min(Math.max(0, answers.pantryFrom ?? 0), Math.max(0, (sourcePlan?.days.length ?? 1) - 1))
  const ingredients = answers.pantryIngredients ?? []
  const adultConfirmed = sourcePlan?.pantryAdultConfirmed === true || answers.pantryAdult === true
  const reuseSavedProfile = Boolean(sourcePlan || (remembered && firstOpen(answers) !== LAST))
  const pantryDetails = () => reuseSavedProfile
    ? savedPantryProfile(sourcePlan, savedProfile, answers)
    : withCare(fullProfile(answers))
  const pantryAllergies = answers.pantryAllergies ?? []
  const setPantryAllergy = (id) => editPantry({ pantryAllergies: id === 'None' ? (pantryAllergies.includes(id) ? [] : [id]) : pantryAllergies.includes(id) ? pantryAllergies.filter(x => x !== id) : [...pantryAllergies.filter(x => x !== 'None'), id] })
  const clearPantry = () => { setPantryResult(null); setApproved([]); setChoices([]); setPantryRetry(null); setError('') }
  const editPantry = data => { clearPantry(); update(data) }
  const leavePantry = () => {
    if (sourcePlan) navigate(source.returnTo, { state: source.returnTo === '/saved-plans' ? { planId: source.planId } : undefined })
    else { clearPantry(); update({ pantryResume: false }); if (reuseSavedProfile) navigate('/dashboard'); else goTo(LAST) }
  }
  const generatePantry = async (additions = approved, allowGaps = false) => {
    if (pantryBusy) return
    setError('')
    setIdeasCopied(false)
    try {
      const items = normalizePantry(ingredients)
      mergePantry(items, additions)
      if (!user) { update({ pantryResume: true }); return navigate('/signup') }
      setPantryBusy(true)
      const { profile, care, missingDiet, missingAllergies, missingHealth } = pantryDetails()
      if (missingDiet || missingAllergies || missingHealth) throw new Error('Complete the remaining dietary and safety details first.')
      // Keep the user's explicit approvals and continuation decision even if the model/network fails.
      setApproved(additions)
      setChoices([])
      setPantryResult(null)
      setPantryRetry(allowGaps)
      const result = await requestPantryPlan({ profile, care, ingredients: items, approved: additions, allowGaps, length: pantryLength, source: sourcePlan, from: sourcePlan ? pantryFrom : 0, adultConfirmed })
      // Guard against a stale backend or unexpected second approval request.
      setPantryResult(allowGaps && result.status === 'needs_ingredients' ? { status: 'unavailable' } : result)
      setPantryRetry(allowGaps ? true : null)
    } catch (err) { setError(err.message || 'Could not plan with your pantry. Please try again.') }
    finally { setPantryBusy(false) }
  }
  const copyPantryIdeas = async () => {
    const text = ['Pantry meal ideas — not a complete diet. Eat other suitable meals to meet your nutrition needs. Check ingredient labels and estimated amounts.', ...pantryResult.reviewDays.map(day => [day.day, ...day.meals.map(meal => `${meal.name} (${meal.type.toLowerCase()}): ${meal.ingredients.map(ing => `${ing.name} ${ing.amount}`).join(', ')}`)].join('\n'))].join('\n\n')
    try { await navigator.clipboard.writeText(text); setIdeasCopied(true); setError('') }
    catch { setError('Could not copy the meal ideas. You can still open each meal to view its ingredients.') }
  }
  const confirmPantry = async () => {
    if (pantryBusy || pantryResult?.status !== 'ready') return
    setPantryBusy(true)
    setError('')
    try {
      if (sourcePlan) {
        // Never overwrite a plan that has been changed or deleted while reviewing the draft.
        const current = (await getSavedMealPlans()).find(p => p.id === source.planId)
        if (!current || JSON.stringify(cleanPlan(current.plan_data)) !== JSON.stringify(cleanPlan(sourcePlan))) throw new Error('Your saved plan has changed. Return to your plan and try again.')
        await storeMealPlan(source.planId, current.plan_name, pantryResult.plan)
        navigate(source.returnTo, { state: source.returnTo === '/saved-plans' ? { planId: source.planId } : undefined })
      } else {
        // Reusing an older account profile must not erase answers absent from this draft.
        if (!reuseSavedProfile) {
          const { macros: _macros, ...preferences } = fullProfile(answers)
          await savePreferences(preferences)
          rememberNumbers(user.id, answers)
          rememberCare(user.id, answers)
        }
        const planId = await storeMealPlan(null, `Pantry · ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`, pantryResult.plan)
        change(prev => ({ plan: pantryResult.plan, planId, answers: { ...prev.answers, pantryResume: false } }))
        navigate('/dashboard')
      }
    } catch (err) { setError(err.message || 'Could not save the plan. Please try again.') }
    finally { setPantryBusy(false) }
  }

  if (pantry && !loading) {
    const { profile, missingDiet, missingAllergies, missingHealth } = pantryDetails()
    // Keep a missing-information control visible after the first answer so it can be corrected.
    const askDiet = missingDiet || Boolean(answers.pantryDietType)
    const askAllergies = missingAllergies || answers.pantryAllergies != null
    const askHealth = missingHealth || answers.pantryHealthy != null
    const ready = pantryResult?.status === 'ready'
    const partial = pantryResult?.status === 'partial'
    const reviewing = ready || partial
    const reviewDays = reviewing ? pantryResult.reviewDays : []
    const caution = pantryWarnings(reviewDays).length ? pantryNotice(reviewDays) : ''
    const need = pantryResult?.status === 'needs_ingredients'
    const unavailable = pantryResult?.status === 'unavailable'
    const shopping = reviewing ? groceriesOf({ listFromMeals: true, days: reviewDays }, 0) : []
    return (
      <div className="setup" style={reviewing ? { maxWidth: pantryLength === 1 ? 960 : 1280 } : undefined}>
        <header className="setup-bar">
          <button type="button" className="round" aria-label="Back" disabled={pantryBusy} onClick={leavePantry}><Icon name="back" /></button>
          <p className="progress">Pantry-based diet</p>
          <button type="button" className="text-btn" disabled={pantryBusy} onClick={leavePantry}>Cancel</button>
        </header>
        <main className="setup-main">
          {reviewing ? <>
            <h1>{partial ? 'Meal ideas from your pantry' : 'Review your pantry plan'}</h1>
            <p className="muted">{partial ? (sourcePlan ? 'Your existing plan stays unchanged.' : 'Use these ideas alongside other suitable meals.') : sourcePlan ? 'Your existing meals will only change when you confirm. Other days stay as they are.' : 'Review your meals before saving your first plan.'} Nutrition values are estimates.</p>
            {partial && <div style={{ margin: '16px 0' }}><Notice type="warning">These are meal ideas, not a complete diet. You’ll need other suitable meals to meet your nutrition needs. Check estimated quantities and ingredient labels.</Notice></div>}
            {!partial && caution && <div style={{ margin: '16px 0' }}><Notice type="warning">{caution}</Notice></div>}
            {reviewDays.length === 1 ? <DayView days={reviewDays} index={0} ideasOnly={partial} goal={pantryResult.plan?.target?.calories ? pantryResult.plan.target : null} onPick={() => {}} onOpen={(d, m) => setPreviewMeal({ d, m })} /> : <Board days={reviewDays} ideasOnly={partial} goal={pantryResult.plan?.target?.calories ? pantryResult.plan.target : null} today={-1} onOpen={(d, m) => setPreviewMeal({ d, m })} />}
            {shopping.length > 0 && <section className="extra"><h2>Approved ingredients to get</h2><ul className="rows">{shopping.map(item => <li key={item.item}><span>{item.item}</span><span>{item.amount}</span></li>)}</ul></section>}
            {partial && <button type="button" className="text-btn" onClick={copyPantryIdeas}><Icon name="share" />{ideasCopied ? 'Meal ideas copied' : 'Copy meal ideas'}</button>}
            <button type="button" className="text-btn" disabled={pantryBusy} onClick={() => { setPantryResult(null); setError('') }}>Edit ingredients and try again</button>
          </> : <>
            <h1>What do you have at home?</h1>
            <p className="muted">We’ll use your existing goals and preferences to plan meals for one person. Only water is assumed; add any oil, salt and spices you want us to use.</p>
            <fieldset disabled={pantryBusy} style={{ border: 0, padding: 0, minWidth: 0 }}>
              <h2 className="extra">How long shall we plan?</h2>
              <div className="lengths" role="group" aria-label="Pantry plan duration">{[1, 7].map(days => <button type="button" key={days} aria-pressed={pantryLength === days} onClick={() => editPantry({ pantryDuration: days })}><span className="dots" aria-hidden="true">{Array.from({ length: days }, (_, i) => <i key={i} />)}</span><b>{days === 1 ? '1 day' : '1 week'}</b><small>{days === 1 ? 'One day of meals' : 'Seven days of meals'}</small></button>)}</div>
              {sourcePlan && <><label className="label extra" htmlFor="pantry-from">Starting day</label><select className="field" id="pantry-from" value={pantryFrom} onChange={e => editPantry({ pantryFrom: Number(e.target.value) })}>{sourcePlan.days.map((day, i) => <option key={i} value={i}>{dateOf(sourcePlan, i)?.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' }) ?? day.day}</option>)}</select><p className="muted">Replaces {pantryLength === 1 ? 'the selected day' : 'seven days starting here'} after confirmation.{pantryFrom + pantryLength > sourcePlan.days.length && ' This will also extend your plan.'}</p></>}
              <CuisinePreference value={profile.cuisineRegion} onChange={cuisineRegion => editPantry({ cuisineRegion })} />
              <h2 className="extra">Available ingredients</h2>
              <FoodInput id="pantry-food" label="Add ingredients" placeholder="Type an ingredient, press Enter" tags={ingredients.map(i => i.name)} setTags={names => editPantry({ pantryIngredients: names.filter((name, i) => names.findIndex(n => pantryKey(n) === pantryKey(name)) === i).map(name => ingredients.find(i => pantryKey(i.name) === pantryKey(name)) ?? { name, amount: '' }) })} />
              {ingredients.length > 0 && <><p className="muted extra">Quantities are optional. Leave them blank for estimated portions, or enter your total stock for this period (e.g. 500g, 1kg, 250ml or 3 pcs).</p><div className="body-fields">{ingredients.map(item => <div key={item.name}><label className="label" htmlFor={`quantity-${pantryKey(item.name)}`}>{item.name}</label><input id={`quantity-${pantryKey(item.name)}`} className="field" value={item.amount} placeholder="Quantity (optional)" onChange={e => editPantry({ pantryIngredients: ingredients.map(i => i.name === item.name ? { ...i, amount: e.target.value } : i) })} /></div>)}</div></>}
              {(askDiet || askAllergies || askHealth) && <section className="extra">
                <h2>Complete missing dietary details</h2>
                {askDiet && <><p className="label">Diet</p><Choice label="Diet" options={diets} value={profile.dietType} onChange={pantryDietType => editPantry({ pantryDietType })} /></>}
                {askAllergies && <><p className="label extra">Allergies</p><div className="pills" role="group" aria-label="Allergies">{allergies.map(([id, label]) => <Pill key={id} selected={pantryAllergies.includes(id)} onClick={() => setPantryAllergy(id)}>{label}</Pill>)}</div><FoodInput id="pantry-allergy" label="Another allergy" tags={pantryAllergies.filter(x => !allergies.some(([id]) => id === x))} setTags={typed => editPantry({ pantryAllergies: [...pantryAllergies.filter(x => x !== 'None' && allergies.some(([id]) => id === x)), ...typed] })} /></>}
                {askHealth && <ul className="checks extra"><li><label><input type="checkbox" checked={answers.pantryHealthy === true} onChange={e => editPantry({ pantryHealthy: e.target.checked })} /><span>I have no health or medication-related dietary requirements.</span></label></li></ul>}
              </section>}
              {!(Number(profile.age) > 0) && !sourcePlan?.pantryAdultConfirmed && <ul className="checks extra"><li><label><input type="checkbox" checked={answers.pantryAdult === true} onChange={e => editPantry({ pantryAdult: e.target.checked })} /><span>I confirm I am 18 or older.</span></label></li></ul>}
              {approved.length > 0 && <><h2 className="extra">Approved additions</h2><div className="tags">{approved.map((item, i) => <button type="button" key={i} aria-label={`Remove approved ${item.name}`} onClick={() => { setApproved(prev => prev.filter((_, j) => j !== i)); setChoices([]); setPantryResult(null); setPantryRetry(null); setError('') }}>{item.name} · {item.amount || 'As needed'}<span aria-hidden="true">×</span></button>)}</div></>}
              {need && <section className="card brief extra">
                <h2>A few additions could help</h2>
                <Notice type="warning">Your nutrition goals may not be met, or only some meal ideas may be possible with the selected ingredients.</Notice>
                {pantryResult.suggestions?.length > 0 && <><p className="extra">Which ingredients can you add? We’ll estimate the quantities needed for {pantryLength === 1 ? 'one day' : 'the week'}.</p><div className="pills" role="group" aria-label="Suggested ingredients">{pantryResult.suggestions.map((item, i) => <Pill key={`${item.name}-${item.amount}`} selected={choices.includes(i)} onClick={() => setChoices(prev => prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i])}>{item.name}{item.amount ? ` · ${item.amount}` : ''}</Pill>)}</div></>}
                <div className="brief-actions">
                  {pantryResult.suggestions?.length > 0 && <button type="button" className="btn wide" disabled={!choices.length} onClick={() => generatePantry([...approved, ...choices.map(i => pantryResult.suggestions[i])], true)}>Continue with selected ingredients</button>}
                  <button type="button" className="btn btn-quiet wide" onClick={() => generatePantry(approved, true)}>Continue without adding</button>
                </div>
              </section>}
              {unavailable && <div className="extra"><Notice type="warning">We couldn’t find a suitable meal idea using these ingredients. Try again or update your pantry.</Notice></div>}
            </fieldset>
            {!need && !unavailable && <div className="extra"><Notice type="warning">Depending on your pantry, your nutrition goals may not be met, or we may only be able to suggest a few meals.</Notice></div>}
            <p className="muted extra">Amounts and nutrition are estimates. Check ingredient labels and your available stock before cooking.</p>
          </>}
          {pantryBusy && <p className="muted" role="status">{ready ? 'Saving your plan…' : 'Checking your ingredients and planning meals…'}</p>}
          <Notice>{error}</Notice>
        </main>
        <footer className="setup-foot">{ready ? <button type="button" className="btn" disabled={pantryBusy} onClick={confirmPantry}>{sourcePlan ? 'Confirm and update my plan' : 'Start my plan'}</button> : partial ? <button type="button" className="btn" onClick={leavePantry}>{sourcePlan ? 'Back to my plan' : 'Back to setup'}</button> : !need && <button type="button" className="btn" disabled={pantryBusy || !ingredients.length || missingDiet || missingAllergies || missingHealth || (!(Number(profile.age) > 0) && !adultConfirmed)} onClick={() => generatePantry(approved, pantryRetry === true)}>{pantryBusy ? 'Planning meals…' : unavailable || (pantryRetry !== null && error) ? 'Try again' : user ? 'Make my pantry plan' : 'Get my pantry plan'}</button>}</footer>
        {previewMeal && reviewing && <MealSheet day={reviewDays[previewMeal.d].day} meal={reviewDays[previewMeal.d].meals[previewMeal.m]} onClose={() => setPreviewMeal(null)} />}
      </div>
    )
  }

  if (showPlan) {
    return (
      <MealPlan
        plan={draft.plan}
        planId={draft.planId}
        title={`Your ${length === 7 ? 'week' : lengthName(length)} ${length === 7 ? 'is' : 'are'} ready`}
        intro="Look it over and swap anything you don’t fancy. Then start."
        onStart={() => navigate('/dashboard')}
        backLabel="Edit my answers"
        onBack={() => goTo(LAST)}
        onStore={async (plan) => {
          change(() => ({ plan }))
          const planId = await storeMealPlan(draft.planId, planName(), plan)
          change(() => ({ planId }))
        }}
      />
    )
  }

  if (loading) return <p className="empty-note" role="status">Loading your answers…</p>
  if (writing) return <Writing answers={answers} />

  if (chatting) {
    return (
      <div className="setup is-chat">
        <header className="setup-bar">
          <Link to={user ? '/dashboard' : '/'} className="round" aria-label="Close"><Icon name="close" /></Link>
          <p>New plan</p>
          <button type="button" className="text-btn" onClick={() => goTo(firstOpen(answers))}>Step by step</button>
        </header>
        <PlanChat answers={answers} update={update} confirmed={settled ? ['allergies', 'conditions', ...(!remembered || answers.medicines ? ['medicines', 'supplements'] : [])] : []} signedIn={Boolean(user)} remembered={remembered} error={error} onMake={generate} onPantry={() => goTo('pantry')} onDetails={() => goTo(LAST)} />
      </div>
    )
  }

  const profile = fullProfile(answers)
  const target = step === LAST ? dailyTarget(profile) : null
  const nameOf = (options, id) => options.find(([value]) => value === id)?.[1]
  const careful = [...profile.allergies, ...profile.conditions].join(', ') || 'No allergies'

  return (
    <div className="setup">
      <header className="setup-bar">
        {step > 1 ? <button type="button" className="round" aria-label="Back" onClick={back}><Icon name="back" /></button> : <Link to={user ? '/dashboard' : '/'} className="round" aria-label="Close"><Icon name="close" /></Link>}
        <div className="progress" role="progressbar" aria-label="Progress" aria-valuemin={1} aria-valuemax={LAST} aria-valuenow={step}>{Array.from({ length: LAST }, (_, i) => <i key={i} className={i < step ? 'is-done' : ''} />)}</div>
        {step > 1 && <button type="button" className="text-btn" onClick={() => setParams({ chat: 1 })}>Chat instead</button>}
      </header>
      <main key={step} className="setup-main">
        {step === 1 && (
          <>
            <h1>How do you want to start?</h1>
            <Ask id="sentence" label="2,200 kcal, 180g protein, vegetarian" button="Go" clear={false} onAsk={handleSentence} />
            <Notice>{error}</Notice>
            <p className="or-line">or choose one</p>
            <button type="button" className="way-chat" onClick={() => { setError(''); setParams({ chat: 1 }) }}><Icon name="say" /><span><b>Talk it through with the coach</b><small>Answer in your own words, a question at a time.</small></span><Icon name="next" /></button>
            <div className="ways">
              <button type="button" onClick={() => start('body')}><b>Work it out for me</b><span>A few details about you, and we set your daily target.</span></button>
              <button type="button" onClick={() => start('macros')}><b>I know my macros</b><span>Enter your protein, carbs and fat. We won’t ask about your body.</span></button>
            </div>
          </>
        )}

        {step === 2 && answers.way === 'macros' && (
          <>
            <h1>Your daily numbers</h1>
            <Numbers macros={answers.macros} setMacros={macros => update({ macros })} onEnter={next} />
          </>
        )}

        {step === 2 && answers.way !== 'macros' && (
          <>
            <h1>A little about you</h1>
            <h2>I want to</h2>
            <div className="pills" role="group" aria-label="Goals">{goals.map(([id, label]) => <Pill key={id} selected={(answers.goals ?? []).includes(id)} onClick={() => toggle(id, 'goals')}>{label}</Pill>)}</div>
            <h2>I am</h2>
            <Choice label="Gender" options={same(['Male', 'Female', 'Other'])} value={answers.gender} onChange={gender => update({ gender })} />
            <div className="body-fields">
              {[bodyFields[0], bodyFields[2]].map(([key, label, unit]) => (
                <div key={key}><label className="label" htmlFor={key}>{label} ({unit})</label><input id={key} className="field" type="number" inputMode="decimal" value={answers[key] || ''} onChange={e => update({ [key]: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') next() }} /></div>
              ))}
              <Height value={answers.height || ''} onChange={height => update({ height })} onEnter={next} />
            </div>
            <h2>Most weeks I</h2>
            <Choice label="Activity" options={activities} value={answers.activity} onChange={activity => update({ activity })} />
          </>
        )}

        {step === 3 && (
          <>
            <h1>What do you eat?</h1>
            <Choice label="Diet" options={diets} value={answers.dietType} onChange={dietType => update({ dietType })} />
            <h2>Allergies</h2>
            <p className="muted">We check every meal against these before you see it.</p>
            <div className="pills" role="group" aria-label="Allergies">{allergies.map(([id, label]) => <Pill key={id} selected={(answers.allergies ?? []).includes(id)} onClick={() => toggle(id, 'allergies')}>{label}</Pill>)}</div>
            <FoodInput
              id="other" label="Another allergy" placeholder="Type it, press Enter"
              tags={(answers.allergies ?? []).filter(x => !allergies.some(([id]) => id === x))}
              setTags={typed => update({ allergies: [...(answers.allergies ?? []).filter(x => x !== 'None' && allergies.some(([id]) => id === x)), ...typed] })}
            />
            <h2>Health</h2>
            <p className="muted">Only if something applies. It changes what we plan.</p>
            <div className="pills" role="group" aria-label="Health">{conditions.map(id => <Pill key={id} selected={(answers.conditions ?? []).includes(id)} onClick={() => toggle(id, 'conditions')}>{id}</Pill>)}</div>
            <FoodInput
              id="condition" label="Another condition" placeholder="Type it, press Enter" suggest={false}
              tags={profile.conditions.filter(x => !conditions.includes(x))}
              setTags={typed => update({ conditions: [...(answers.conditions ?? []).filter(x => conditions.includes(x)), ...typed] })}
            />
            <div className="care-box"><Care answers={answers} update={update} /></div>
          </>
        )}

        {step === LAST && (
          <>
            <h1>{remembered ? 'Welcome back. How long this time?' : 'How long shall we plan?'}</h1>
            <div className="lengths" role="group" aria-label="Plan length">
              {[...new Set([...LENGTHS, length])].sort((a, b) => a - b).map(days => (
                <button type="button" key={days} aria-pressed={length === days} onClick={() => update({ length: days })}>
                  <span className="dots" aria-hidden="true">{Array.from({ length: days }, (_, i) => <i key={i} />)}</span>
                  <b>{lengthName(days)}</b><small>{lengths[days]?.[1] ?? 'As you asked'}</small>
                </button>
              ))}
            </div>
            {length > 7 && <p className="muted">We write the first week now. You add each of the others with one tap, so they can follow what you changed.</p>}

            <section className="target" aria-label="Your daily target">
              {target?.calories && <p className="total"><strong>{target.calories.toLocaleString('en-US')}</strong> kcal a day</p>}
              {target?.calories && <p className="macros-line">{target.protein}g protein, {target.carbs}g carbs, {target.fat}g fat</p>}
              {answers.way !== 'macros' && <p className="muted">{target?.why} {target?.calories && 'Estimated from your body, activity and goal. It is not medical advice.'}</p>}
            </section>

            <ul className="review">
              {[
                answers.way === 'macros' ? ['Your numbers', 'Entered by you', 2] : ['You', `${goals.filter(([id]) => answers.goals?.includes(id)).map(([, label]) => label).join(', ')}. ${answers.gender}, ${answers.age} years, ${answers.height} cm, ${answers.weight} kg`, 2],
                ['Diet', nameOf(diets, answers.dietType), 3],
                ['Careful with', careful, 3],
              ].map(([name, value, at]) => <li key={name}><button type="button" onClick={() => goTo(at, { edit: 1 })}><span>{name}</span><b>{value}</b><em>Edit</em></button></li>)}
            </ul>

            <h2>Make it yours</h2>
            <p className="muted">Optional. These are set to what suits most people.</p>
            <CuisinePreference value={answers.cuisineRegion} onChange={cuisineRegion => update({ cuisineRegion })} />
            {extras.map(({ key, short, start: usual, options }) => (
              <div key={key} className="extra">
                <p id={key}>{short}</p>
                <div className="tabs" role="group" aria-labelledby={key}>{options.map(([id, label]) => <button type="button" key={id} aria-pressed={(answers[key] || usual) === id} onClick={() => update({ [key]: id })}>{label}</button>)}</div>
              </div>
            ))}
            <More title="Foods you love" value={answers.lovedFoods}><LovedFoods answers={answers} update={update} /></More>
            <More title="Foods to leave out" value={answers.dislikedFoods}><FoodInput id="disliked" label="Foods you don’t like" tags={answers.dislikedFoods ?? []} setTags={dislikedFoods => update({ dislikedFoods })} /></More>
            <label className="label notes-label" htmlFor="notes">Anything else?</label>
            <textarea id="notes" className="field" rows={3} placeholder="I'm training for a marathon, I meal prep on Sundays" value={answers.notes ?? ''} onChange={e => update({ notes: e.target.value })} />
            <button type="button" className="text-btn" onClick={() => { setRemembered(false); change(() => ({ answers: {} })); goTo(1) }}>Start again from scratch</button>
          </>
        )}

        {step > 1 && <Notice>{error}</Notice>}
      </main>
      {step > 1 && (
        <footer className="setup-foot">
          {step === LAST
            ? <div className="brief-actions"><button type="button" className="btn" onClick={generate}>{user ? 'Make my plan' : 'Get my plan'}</button><button type="button" className="btn btn-quiet" onClick={() => goTo('pantry')}><Icon name="basket" />Use my pantry</button></div>
            : <button type="button" className="btn" onClick={next}>Continue</button>}
        </footer>
      )}
    </div>
  )
}
