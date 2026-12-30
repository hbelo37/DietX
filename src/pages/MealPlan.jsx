import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Ask from '../components/Ask'
import Board, { BoardShape } from '../components/Board'
import DayView from '../components/DayView'
import GettingStarted from '../components/GettingStarted'
import Groceries from '../components/Groceries'
import Insights, { GoalCard } from '../components/Insights'
import MealSheet from '../components/MealSheet'
import WeekNotes from '../components/WeekNotes'
import { AppShell, Icon, Sheet } from '../components/ui'
import { useCoach } from '../context/CoachContext'
import { quickChange, quickMealChange } from '../lib/changes'
import { writeWeek } from '../lib/makePlan'
import { hasPantry, pantryWarnings } from '../lib/pantry'
import { averageTotals, cleanPlan, cookingSteps, nextMeal } from '../lib/nutrition'
import { dateOf, groceriesOf, prepOf, tradeDays, weekCount, weekOf, whereIsToday, withDays, withMeal } from '../lib/plan'
import { peopleFor, useTicks } from '../lib/ticks'
import { askForChange, askForMeal, findOthers, writeRecipe } from '../lib/regenerateMeal'
import { whyThisMeal } from '../lib/why'

const shortDate = (date) => date?.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const hello = (hour = new Date().getHours()) => (hour < 5 || hour >= 18 ? 'Good evening' : hour < 12 ? 'Good morning' : 'Good afternoon')
const DIETS = { vegetarian: 'vegetarian', vegan: 'vegan', keto: 'keto', paleo: 'paleo', mediterranean: 'Mediterranean' }

function AllergySheet({ onSubmit, onClose }) {
  const [answer, setAnswer] = useState('')
  const submit = (e) => {
    e.preventDefault()
    if (answer.trim()) onSubmit(answer.trim())
  }
  return (
    <Sheet title="Any allergies?" onClose={onClose}>
      <form onSubmit={submit}>
        <p className="muted">This plan was saved without your allergies. We need them before we suggest anything new.</p>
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

// A plan and everything you can do with it. At home its parts are pages (`view`); anywhere else they are tabs.
// `onStore` saves the plan after every change, so nothing depends on remembering to save.
export default function MealPlan({ plan: initialPlan, planId, view, isFirst, title = 'Your plan', intro, onStart, onBack, backLabel = 'All plans', onStore, onDelete, planActive, onActivate, children }) {
  const [plan, setPlan] = useState(() => cleanPlan(initialPlan))
  const now = whereIsToday(plan)
  const [week, setWeek] = useState(Math.floor(now.index / 7))
  const [tab, setTab] = useState('meals')
  const [dayIndex, setDayIndex] = useState(now.index)
  const [asking, setAsking] = useState(false)
  const [tried, toggleTried] = useTicks(planId, 'tried')
  const navigate = useNavigate()
  const coach = useCoach()
  const [open, setOpen] = useState(null)
  const [others, setOthers] = useState({})
  const [hits, setHits] = useState([])
  const [working, setWorking] = useState('')
  const [sheetError, setSheetError] = useState('')
  const [note, setNote] = useState(null)
  const [askAllergies, setAskAllergies] = useState(null)
  const [stored, setStored] = useState(planId ? 'yes' : 'no')
  const [deleting, setDeleting] = useState(false)
  const [toast, setToast] = useState(null)
  const toastTimer = useRef()

  useEffect(() => () => clearTimeout(toastTimer.current), [])

  const showToast = (msg, { type = 'success', undo } = {}) => {
    clearTimeout(toastTimer.current)
    setToast({ msg, type, undo })
    toastTimer.current = setTimeout(() => setToast(null), type === 'error' || undo ? 9000 : 4000)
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
  const replacePlan = (nextPlan, msg, changed = []) => {
    const before = plan
    const undo = () => {
      // Something newer would be lost, so leave it alone.
      if (coach.page.current?.plan !== nextPlan) return false
      setToast(null)
      setHits([])
      setNote(null)
      setPlan(before)
      store(before)
      return true
    }
    setPlan(nextPlan)
    setHits(changed)
    showToast(msg, { undo })
    store(nextPlan)
    return undo
  }

  // Remembers what a new user has done once, for the getting started list
  const tryOut = (name) => { if (!tried.includes(name)) toggleTried(name) }

  const close = () => { setOpen(null); setSheetError(''); setNote(null) }
  const show = (day, meal) => { setSheetError(''); setNote(null); setOpen({ day, meal }) }
  const goTo = (path) => { navigate(path); window.scrollTo(0, 0) }
  const meal = open && plan.days[open.day]?.meals[open.meal]
  const isPantryDay = index => Boolean(plan.days[index]?.pantry)
  const pantryWeek = index => hasPantry(weekOf(plan, index))
  const pantryMessage = 'Use “Plan from my pantry” to change pantry meals without exceeding your available ingredients.'
  const pantryOpen = () => {
    if (!planId) return showToast('Save your plan before planning from your pantry.', { type: 'error' })
    navigate('/onboarding?step=pantry', { state: { pantrySource: { plan, planId, from: view === 'today' ? dayIndex : week * 7, returnTo: view === 'today' ? '/dashboard' : view === 'week' ? '/week' : view === 'groceries' ? '/groceries' : '/saved-plans' } } })
  }
  const weekdayOf = (index) => plan.days[index].day
  const placeOf = ({ day, meal: m }) => `${weekdayOf(day)} ${String(plan.days[day].meals[m].type).toLowerCase()}`

  // Plans saved before dietary details were stored have none, so ask once instead of guessing.
  const withDietary = (run) => {
    if (plan.dietary) return run(plan.dietary)
    close()
    setAskAllergies(() => run)
  }
  const handleAllergies = (answer) => {
    const allergies = /^(none|no|nil|n\/a)$/i.test(answer) ? [] : answer.split(/,|&|\band\b/i).map(a => a.trim()).filter(Boolean)
    const dietary = { allergies }
    setPlan(prev => ({ ...prev, dietary }))
    askAllergies(dietary)
    setAskAllergies(null)
  }

  const run = async (kind, task, onError = (message) => showToast(message, { type: 'error' })) => {
    setWorking(kind)
    try {
      await task()
    } catch (err) {
      console.error(`${kind} error:`, err)
      onError(err.message || 'Something went wrong. Please try again.')
    } finally {
      setWorking('')
    }
  }

  // Puts an answer about one week into the plan. Returns a way back, or nothing when it changed nothing.
  const applyAnswer = (answer, dietary, at) => {
    const known = dietary?.dislikedFoods ?? []
    const added = (answer.leaveOut ?? []).filter(food => !known.some(x => x.toLowerCase() === food.toLowerCase()))
    if (answer.changed.length === 0 && added.length === 0) return undefined
    const nextPlan = { ...withDays(plan, at * 7, answer.days), ...(dietary && { dietary: { ...dietary, dislikedFoods: [...known, ...added] } }) }
    setOthers({})
    setAsking(false)
    return replacePlan(nextPlan, answer.say, answer.changed.map(key => { const [d, m] = key.split('-').map(Number); return `${at * 7 + d}-${m}` }))
  }

  // `allow` is a food they normally leave out but asked to try once.
  const handleAsk = (request, { week: at = week, allow } = {}) => {
    if (pantryWeek(at)) return showToast(pantryMessage, { type: 'error' })
    const days = weekOf(plan, at)
    const apply = (answer, dietary) => { if (!applyAnswer(answer, dietary, at)) showToast(answer.say) }
    setToast(null)
    const quick = quickChange(request, days)
    if (quick) return apply(quick, plan.dietary)
    withDietary((dietary) => run('ask', async () => apply(await askForChange(request, days, allow ? { ...dietary, dislikedFoods: (dietary.dislikedFoods ?? []).filter(food => food.toLowerCase() !== allow) } : dietary), dietary)))
  }

  // What the coach can see and do while this plan is on screen
  const coachWeek = view === 'today' ? Math.floor(dayIndex / 7) : week
  useEffect(() => {
    const days = weekOf(plan, coachWeek)
    if (days.length === 0) return undefined
    coach.page.current = {
      plan,
      busy: stored === 'saving' || working !== '',
      about: { days: days.map(({ day, meals }) => ({ day, meals: meals.map(({ type, name, calories, protein, out }) => ({ type, name, calories, protein, out })) })), dietary: plan.dietary, target: plan.target },
      goals: plan.asks?.goals,
      supplements: plan.asks?.supplements,
      supplementsOk: plan.asks?.supplementsOk,
      tomorrow: days[now.index % 7 + 1]?.day,
      isSimple: (text) => Boolean(quickChange(text, days)),
      change: async (request) => {
        if (pantryWeek(coachWeek)) return { say: pantryMessage }
        const quick = quickChange(request, days)
        if (!quick && !plan.dietary) return { say: 'This plan was saved without your allergies, so I can’t change it safely yet. Tap Swap on any meal and tell us once, then ask me again.' }
        if (stored === 'saving' || working !== '') return { say: 'Your plan is still saving. Ask me again in a moment.' }
        const answer = quick ?? await askForChange(request, days, plan.dietary)
        // The page stays usable meanwhile, so never write over something done there.
        const page = coach.page.current
        if (page?.plan !== plan || page.busy) return { say: page ? 'Your plan changed while I was working, so I left it alone. Ask me again.' : 'You left your plan while I was working, so I didn’t change it. Open your week and ask me again.' }
        return { say: answer.say, undo: applyAnswer(answer, plan.dietary, coachWeek) }
      },
    }
    return () => { coach.page.current = null }
  })

  // Opens a meal with other dishes ready to choose. `more` asks for different ones.
  const handleSwap = (day, m, more) => {
    if (isPantryDay(day)) return showToast(pantryMessage, { type: 'error' })
    const at = { day, meal: m }
    const key = `${day}-${m}`
    const seen = others[key]
    setSheetError('')
    setNote(null)
    setOpen(at)
    if (seen && !more) return
    withDietary((dietary) => {
      setOpen(at)
      setOthers(prev => ({ ...prev, [key]: undefined }))
      run('others', async () => {
        const avoid = [...(seen ?? []), ...weekOf(plan, Math.floor(day / 7)).flatMap(x => x.meals)].map(x => x.name)
        const found = await findOthers(plan.days[day].meals[m], dietary, avoid)
        setOthers(prev => ({ ...prev, [key]: found }))
      }, (message) => { setOthers(prev => ({ ...prev, [key]: seen })); setSheetError(message) })
    })
  }

  const handlePick = (index) => {
    const key = `${open.day}-${open.meal}`
    const next = others[key][index]
    // The old dish joins the ideas, so changing your mind is one tap too.
    setOthers(prev => ({ ...prev, [key]: prev[key].map((x, i) => (i === index ? meal : x)) }))
    replacePlan(withMeal(plan, open.day, open.meal, { ...next, type: meal.type }), `${placeOf(open)} is now ${next.name}`, [key])
    tryOut('swap')
    close()
  }

  // Changes only the open meal, and leaves it open to look at.
  const handleMealAsk = (request) => {
    const apply = ({ meal: next, say }) => {
      if (!next) return setNote({ text: say })
      const key = `${open.day}-${open.meal}`
      setOthers(prev => ({ ...prev, [key]: undefined }))
      const undo = replacePlan(withMeal(plan, open.day, open.meal, { ...next, type: meal.type }), `${placeOf(open)}: ${say}`, [key])
      setNote({ text: say, undo })
      tryOut('swap')
    }
    setSheetError('')
    setNote(null)
    const quick = quickMealChange(request, meal)
    if (quick) return apply(quick)
    withDietary((dietary) => {
      setOpen(open)
      run('change', async () => apply(await askForMeal(request, meal, dietary)), setSheetError)
    })
  }

  // Asked for one meal at a time, and kept with the plan so it is only written once.
  const handleRecipe = () => {
    setSheetError('')
    withDietary((dietary) => run('recipe', async () => {
      const recipe = await writeRecipe(meal, dietary, isPantryDay(open.day))
      if (isPantryDay(open.day) && recipe.allergens?.length) throw new Error("The recipe may contain restricted ingredients. Please try again.")
      const nextPlan = { ...withMeal(plan, open.day, open.meal, { ...meal, ...recipe }), dietary }
      setPlan(nextPlan)
      setOpen(open)
      tryOut('recipe')
      store(nextPlan)
    }, setSheetError))
  }

  // Trades an ingredient for its alternative. Any recipe was written for the old one, so it goes.
  const handleUse = (index) => {
    const { name, or } = meal.ingredients[index]
    const ingredients = meal.ingredients.map((ing, i) => i === index ? { ...ing, name: or, or: name } : ing)
    replacePlan(withMeal(plan, open.day, open.meal, { ...meal, ingredients, steps: undefined, tip: undefined, description: undefined }), `Using ${or} instead of ${name}`)
  }

  const handleTrade = (from, to, m) => {
    if (busy) return
    if (isPantryDay(from) || isPantryDay(to)) return showToast(pantryMessage, { type: 'error' })
    const nextPlan = tradeDays(plan, from, to, m)
    setOthers({})
    replacePlan(nextPlan, `${weekdayOf(from)} and ${weekdayOf(to)} traded their ${String(plan.days[from].meals[m].type).toLowerCase()}`, [`${from}-${m}`, `${to}-${m}`])
    close()
  }

  const handleOut = (out) => {
    replacePlan(withMeal(plan, open.day, open.meal, { ...meal, out: out || undefined }), out ? `${placeOf(open)} is off the plan and the grocery list` : `${placeOf(open)} is back on the plan`, [`${open.day}-${open.meal}`])
    close()
  }

  const handleWeek = (index, source = plan) => {
    if (pantryWeek(index)) return showToast(pantryMessage, { type: 'error' })
    const isNew = weekOf(source, index).length === 0
    // A week being added shows up right away, so it can be tried again if writing it fails.
    if (source !== plan) setPlan(source)
    setWeek(index)
    setTab('meals')
    setToast(null)
    run('week', async () => {
      const nextPlan = await writeWeek(source, index)
      setOthers({})
      if (isNew) {
        setPlan(nextPlan)
        setHits([])
        store(nextPlan)
      } else replacePlan(nextPlan, 'Here are new meals')
    })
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

  const days = weekOf(plan, week)
  const hasPantryDays = pantryWeek(view === 'today' ? Math.floor(dayIndex / 7) : week)
  const cautions = pantryWarnings(days)
  const groceries = groceriesOf(plan, week)
  const weeks = weekCount(plan)

  const busy = stored === 'saving' || working !== ''
  const average = averageTotals(plan)
  const avoids = plan.dietary?.allergies ?? []
  const diet = [DIETS[plan.dietary?.dietType], avoids.length > 0 && `no ${avoids.join(' or ').toLowerCase()}`].filter(Boolean).join(', ')
  const facts = [average && `About ${average.calories.toLocaleString('en-US')} kcal a day`, diet].filter(Boolean).join(', ')
  const handleExport = () => run('pdf', async () => {
    const { exportPdf } = await import('../lib/exportPdf')
    const dates = plan.startsOn ? days.map((_, i) => dateOf(plan, week * 7 + i)) : null
    await exportPdf({ title: weeks === 1 ? title : title === 'Your week' ? `Week ${week + 1}` : `${title}, week ${week + 1}`, facts: [diet.charAt(0).toUpperCase() + diet.slice(1), hasPantry(days) && 'Pantry-based meals. Nutrition estimates; check ingredient stock and labels.', ...cautions].filter(Boolean).join(' '), days, dates, goal: plan.target, prep: prepOf(plan, week), groceries, people: hasPantryDays ? 1 : peopleFor(planId) })
    showToast('Your PDF is ready. Look in your downloads.')
  }, () => showToast('We couldn’t make your PDF. Check your connection and try again.', { type: 'error' }))

  const names = days.map(day => day.day)
  const [soon, later] = [names[Math.min(names.length - 1, now.index % 7 + 1)], names[Math.min(names.length - 1, now.index % 7 + 2)]]
  const goal = plan.target?.calories ? plan.target : null
  const todayIndex = now.when === 'during' ? now.index : -1
  const shown = view === 'groceries' ? 'groceries' : tab
  const unplanned = plan.days.length < (plan.length ?? 0)

  const weekPicker = weeks > 1 && (
    <div className="weeks" role="group" aria-label="Weeks">
      {Array.from({ length: weeks }, (_, i) => <button type="button" key={i} className="pill" aria-pressed={week === i} disabled={working === 'week'} onClick={() => { setWeek(i); setHits([]) }}>Week {i + 1}</button>)}
    </div>
  )

  const today = () => {
    const first = Math.floor(dayIndex / 7) * 7
    const dayDays = weekOf(plan, first / 7)
    const dates = plan.startsOn && dayDays.map((_, i) => dateOf(plan, first + i))
    const toBuy = groceriesOf(plan, first / 7).length
    const next = dayIndex === todayIndex ? nextMeal(plan.days[dayIndex].meals) : -1
    const steps = [
      { name: 'Make your plan', text: 'Done, and saved to your account', done: true },
      { name: 'Swap a meal', text: 'Choose another dish, or say what to change', done: tried.includes('swap'), go: () => goTo('/week') },
      { name: 'Check your groceries', text: 'Everything for the week in one list', done: tried.includes('groceries'), go: () => { tryOut('groceries'); goTo('/groceries') } },
      { name: 'Cook something', text: 'Open a meal and get its recipe', done: tried.includes('recipe'), go: () => show(dayIndex, Math.max(next, 0)) },
    ]
    return (
      <>
        {now.when === 'after' && (unplanned
          ? <p className="ended">Your next week isn’t planned yet. <button type="button" onClick={() => { setWeek(Math.floor(plan.days.length / 7)); goTo('/week') }}>Plan it now</button></p>
          : <p className="ended">This plan has ended. <Link to="/onboarding">Plan the next one</Link></p>)}
        {isFirst && !tried.includes('hidden') && steps.some(step => !step.done) && <GettingStarted steps={steps} onHide={() => tryOut('hidden')} />}
        <GoalCard plan={plan} />
        <h2 className="part">{dayIndex === todayIndex ? 'Today’s meals' : `${plan.days[dayIndex].day}’s meals`}</h2>
        <DayView showPantryNotice days={dayDays} first={first} index={dayIndex} today={todayIndex} next={next} dates={dates} goal={goal} hits={hits} disabled={busy} onPick={(i) => { setHits([]); setDayIndex(i) }} onOpen={show} onSwap={isPantryDay(dayIndex) ? undefined : handleSwap}>
          <nav className="side side-links" aria-label="Your plan">
            <button type="button" onClick={() => { setWeek(first / 7); goTo('/week') }}><Icon name="plans" /><span>See the whole week</span><Icon name="next" /></button>
            <button type="button" onClick={() => { setWeek(first / 7); tryOut('groceries'); goTo('/groceries') }}><Icon name="basket" /><span>{toBuy > 0 ? `${toBuy} groceries for the week` : 'Groceries'}</span><Icon name="next" /></button>
          </nav>
        </DayView>
        <h2 className="part">Insights and goals</h2>
        <Insights key={first} plan={plan} week={first / 7} planId={planId} busy={busy} working={working === 'ask'} onTry={hasPantryDays ? undefined : (request, allow) => handleAsk(request, { week: first / 7, allow })} />
      </>
    )
  }

  const todayDate = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  const heading = view === 'today' ? hello() : view === 'groceries' ? 'Groceries' : title.replace(' - ', ' ')
  const sub = view === 'today' ? todayDate : view === 'groceries' ? 'This list follows every change you make to your meals.' : intro ?? facts

  return (
    <AppShell>
      <main className="page">
        {onBack && <button type="button" className="back" onClick={onBack}><Icon name="back" />{backLabel}</button>}
        <div className="plan-head">
          <div>
            <h1>{heading}</h1>
            {sub && <p className="muted">{sub}</p>}
          </div>
          <div className="plan-actions">
            {stored === 'no'
              ? <button type="button" className="btn" onClick={() => store(plan)} disabled={busy}>Save plan</button>
              : <span className="saved" role="status">{stored === 'yes' ? 'Saved' : 'Saving…'}</span>}
            {(view === 'week' || !view) && days.length > 0 && <button type="button" className="btn btn-quiet" onClick={handleExport} disabled={busy}>{working === 'pdf' ? 'Making your PDF…' : 'Download PDF'}</button>}
            {/* Older plans don't hold what is needed to write them again. */}
            {(view === 'week' || !view) && !hasPantryDays && plan.asks && days.length > 0 && <button type="button" className="btn btn-quiet" onClick={() => handleWeek(week)} disabled={busy}>New meals</button>}
            {!onStart && <button type="button" className="btn btn-quiet" disabled={busy || stored !== 'yes'} onClick={pantryOpen}><Icon name="basket" />Plan from my pantry</button>}
            {planActive && <span className="plan-active"><Icon name="check" />Active plan</span>}
            {onActivate && <button type="button" className="btn btn-quiet" disabled={busy || stored !== 'yes'} onClick={async () => { setWorking('activate'); try { await onActivate(); showToast('Active plan updated.') } catch (err) { showToast(err.message || 'Could not change your active plan.', { type: 'error' }) } finally { setWorking('') } }}>{working === 'activate' ? 'Activating…' : 'Make active'}</button>}
            {onDelete && <button type="button" className="btn btn-quiet" onClick={() => setDeleting(true)} disabled={busy}>Delete</button>}
            {onStart && stored === 'yes' && <button type="button" className="btn" onClick={onStart} disabled={busy}>Start my plan<Icon name="next" /></button>}
          </div>
        </div>

        {plan.days.length === 0 ? <p className="empty-note">This plan has no meals in it.</p> : view === 'today' ? today() : (
          <>
            {view === 'groceries' ? weekPicker : (
              <div className="plan-bar">
                <div className="views" role="group" aria-label="Show">
                  {[['meals', 'Meals'], ['overview', 'Overview'], ...(view ? [] : [['groceries', 'Groceries']])].map(([id, name]) => <button type="button" key={id} aria-pressed={tab === id} onClick={() => { setTab(id); if (id === 'groceries') tryOut('groceries') }}>{name}</button>)}
                </div>
                <div className="plan-weeks">
                  {weekPicker}
                  {plan.asks && weeks < 5 && plan.days.length === weeks * 7 && <button type="button" className="text-btn" disabled={busy} onClick={() => handleWeek(weeks, { ...plan, length: (weeks + 1) * 7 })}><Icon name="plus" />Add a week</button>}
                </div>
                <div className="plan-tools">
                  {tab === 'meals' && !hasPantryDays && days.length > 0 && working !== 'week' && <button type="button" className="btn btn-quiet btn-small" aria-expanded={asking} onClick={() => setAsking(!asking)}><Icon name="say" />Ask for a change</button>}
                </div>
              </div>
            )}

            {working === 'week' ? (
              <section className="unwritten" role="status"><BoardShape writing /><h2>Writing your meals</h2><p className="muted">This usually takes 10 to 15 seconds.</p></section>
            ) : days.length === 0 ? (
              <section className="unwritten">
                <BoardShape />
                <h2>Week {week + 1} is ready to plan</h2>
                <p className="muted">It aims for the same target, with dishes you haven’t just had.</p>
                <button type="button" className="btn" disabled={busy || plan.days.length < week * 7} onClick={() => { if (view === 'groceries') goTo('/week'); handleWeek(week) }}>Plan week {week + 1}</button>
                {plan.days.length < week * 7 && <p className="muted">Plan the week before it first.</p>}
              </section>
            ) : shown === 'meals' ? (
              <>
                {asking && !hasPantryDays && <Ask id="change" focus label="Tell us what to change" button="Change" wait="Changing…" busy={busy} onAsk={(request) => handleAsk(request)} examples={[`Make ${soon} lighter`, `I’m eating out ${later}`, 'More protein', 'Quicker dinners']} />}
                <Board
                  days={days} first={week * 7} goal={goal} hits={hits} disabled={busy} today={todayIndex}
                  dates={plan.startsOn && days.map((_, i) => shortDate(dateOf(plan, week * 7 + i)))} onOpen={show} onSwap={handleSwap} onTrade={hasPantryDays ? undefined : handleTrade} canSwap={index => !isPantryDay(index)}
                />
              </>
            ) : shown === 'overview' ? <WeekNotes plan={plan} week={week} onOpen={show} />
              : groceries.length > 0 ? <Groceries key={week} items={groceries} planId={planId} week={week} fixedPeople={hasPantryDays} /> : <p className="empty-note">{hasPantryDays ? "No additional ingredients to buy for this period." : "This plan has no grocery list."}</p>}
          </>
        )}
        {children}
      </main>

      {meal && (
        <MealSheet
          key={`${open.day}-${open.meal}`} day={weekdayOf(open.day)} meal={meal} why={whyThisMeal(plan, open.day, open.meal)} others={others[`${open.day}-${open.meal}`]}
          working={working} disabled={busy} error={sheetError} note={note} onAsk={isPantryDay(open.day) ? undefined : handleMealAsk} onCoach={isPantryDay(open.day) ? undefined : () => coach.open({ meal: { ...meal, day: weekdayOf(open.day), steps: cookingSteps(meal) } })} onClose={close} onRecipe={handleRecipe} onUse={isPantryDay(open.day) ? undefined : handleUse} onSwap={isPantryDay(open.day) ? undefined : () => handleSwap(open.day, open.meal)} onMore={isPantryDay(open.day) ? undefined : () => handleSwap(open.day, open.meal, true)} onPick={handlePick}
          moves={isPantryDay(open.day) ? [] : weekOf(plan, Math.floor(open.day / 7)).flatMap((day, i) => { const go = Math.floor(open.day / 7) * 7 + i; return !isPantryDay(go) && day.meals[open.meal]?.type === meal.type ? [{ name: day.day, label: String(day.day).slice(0, 3), here: go === open.day, go }] : [] })}
          onMove={(to) => handleTrade(open.day, to, open.meal)} onOut={isPantryDay(open.day) ? undefined : () => handleOut(true)} onBack={isPantryDay(open.day) ? undefined : () => handleOut(false)}
        />
      )}
      {askAllergies && <AllergySheet onClose={() => setAskAllergies(null)} onSubmit={handleAllergies} />}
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
