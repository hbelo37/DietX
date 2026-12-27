import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Art from '../components/Art'
import Ask from '../components/Ask'
import Board, { BoardShape } from '../components/Board'
import Groceries from '../components/Groceries'
import MealSheet from '../components/MealSheet'
import WeekNotes from '../components/WeekNotes'
import { AppShell, Icon, Sheet } from '../components/ui'
import { quickChange } from '../lib/changes'
import { writeWeek } from '../lib/makePlan'
import { averageTotals, cleanPlan } from '../lib/nutrition'
import { dateOf, groceriesOf, tradeDays, upNext, weekCount, weekOf, whereIsToday, withDays, withMeal } from '../lib/plan'
import { askForChange, findOthers, writeRecipe } from '../lib/regenerateMeal'
import { whyThisMeal } from '../lib/why'

const shortDate = (date) => date?.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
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

function UpNext({ plan, onOpen }) {
  const next = upNext(plan)
  if (whereIsToday(plan).when === 'after') return <p className="ended">This plan has ended. <Link to="/onboarding">Plan the next one</Link></p>
  if (!next) return null
  const meal = plan.days[next.day].meals[next.meal]
  const minutes = Number.parseInt(meal.prepTime, 10)
  return (
    <button type="button" className="next-up" onClick={() => onOpen(next.day, next.meal)}>
      <Art meal={meal} />
      <span>
        <small>{next.label}, {String(meal.type).toLowerCase()}</small>
        <b>{meal.name}</b>
        <small>{[minutes > 0 && `${minutes} min`, meal.ingredients.slice(0, 3).map(x => x.name).join(', ')].filter(Boolean).join(' · ')}</small>
      </span>
      <Icon name="next" />
    </button>
  )
}

// A plan as a board. With `today` it is the home screen, which also shows what to cook next.
// `onStore` saves the plan after every change, so nothing depends on remembering to save.
export default function MealPlan({ plan: initialPlan, planId, today, title = 'Your plan', onBack, backLabel = 'All plans', onStore, onDelete, children }) {
  const [plan, setPlan] = useState(() => cleanPlan(initialPlan))
  const now = whereIsToday(plan)
  const [week, setWeek] = useState(Math.floor(now.index / 7))
  const [tab, setTab] = useState('meals')
  const [open, setOpen] = useState(null)
  const [others, setOthers] = useState({})
  const [hits, setHits] = useState([])
  const [working, setWorking] = useState('')
  const [sheetError, setSheetError] = useState('')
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
    setPlan(nextPlan)
    setHits(changed)
    showToast(msg, {
      undo: () => {
        setToast(null)
        setHits([])
        setPlan(before)
        store(before)
      },
    })
    store(nextPlan)
  }

  const close = () => { setOpen(null); setSheetError('') }
  const show = (day, meal) => { setSheetError(''); setOpen({ day, meal }) }
  const meal = open && plan.days[open.day]?.meals[open.meal]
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

  const handleAsk = (request) => {
    const days = weekOf(plan, week)
    const apply = (answer, dietary) => {
      const known = dietary?.dislikedFoods ?? []
      const added = (answer.leaveOut ?? []).filter(food => !known.some(x => x.toLowerCase() === food.toLowerCase()))
      const nextPlan = { ...withDays(plan, week * 7, answer.days), ...(dietary && { dietary: { ...dietary, dislikedFoods: [...known, ...added] } }) }
      if (answer.changed.length === 0 && added.length === 0) return showToast(answer.say)
      setOthers({})
      replacePlan(nextPlan, answer.say, answer.changed.map(key => { const [d, m] = key.split('-').map(Number); return `${week * 7 + d}-${m}` }))
    }
    setToast(null)
    const quick = quickChange(request, days)
    if (quick) return apply(quick, plan.dietary)
    withDietary((dietary) => run('ask', async () => apply(await askForChange(request, days, dietary), dietary)))
  }

  const handleOthers = () => {
    const at = open
    withDietary((dietary) => {
      setOpen(at)
      setSheetError('')
      run('others', async () => {
        const found = await findOthers(plan.days[at.day].meals[at.meal], dietary, weekOf(plan, Math.floor(at.day / 7)).flatMap(day => day.meals).map(x => x.name))
        setOthers(prev => ({ ...prev, [`${at.day}-${at.meal}`]: found }))
      }, setSheetError)
    })
  }

  const handlePick = (index) => {
    const key = `${open.day}-${open.meal}`
    const next = others[key][index]
    // The old dish joins the ideas, so changing your mind is one tap too.
    setOthers(prev => ({ ...prev, [key]: prev[key].map((x, i) => (i === index ? meal : x)) }))
    replacePlan(withMeal(plan, open.day, open.meal, { ...next, type: meal.type }), `${placeOf(open)} is now ${next.name}`, [key])
    close()
  }

  // Asked for one meal at a time, and kept with the plan so it is only written once.
  const handleRecipe = () => {
    setSheetError('')
    withDietary((dietary) => run('recipe', async () => {
      const recipe = await writeRecipe(meal, dietary)
      const nextPlan = { ...withMeal(plan, open.day, open.meal, { ...meal, ...recipe }), dietary }
      setPlan(nextPlan)
      setOpen(open)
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
  const groceries = groceriesOf(plan, week)
  const weeks = weekCount(plan)

  const handleExport = async () => {
    try {
      const { exportPdf } = await import('../lib/exportPdf')
      await exportPdf({ title: weeks > 1 ? `${title}, week ${week + 1}` : title, summary: week === 0 ? plan.summary : '', days, groceryList: groceries })
    } catch (err) {
      console.error('Export error:', err)
      showToast(`Export failed. ${err.message}`, { type: 'error' })
    }
  }

  const busy = stored === 'saving' || working !== ''
  const average = averageTotals(plan)
  const avoids = plan.dietary?.allergies ?? []
  const facts = [average && `About ${average.calories.toLocaleString('en-US')} kcal a day`, DIETS[plan.dietary?.dietType], avoids.length > 0 && `no ${avoids.join(' or ').toLowerCase()}`].filter(Boolean).join(', ')
  const names = days.map(day => day.day)
  const [soon, later] = [names[Math.min(names.length - 1, now.index % 7 + 1)], names[Math.min(names.length - 1, now.index % 7 + 2)]]

  return (
    <AppShell>
      <main className="page">
        {!today && <button type="button" className="back" onClick={onBack}><Icon name="back" />{backLabel}</button>}
        <div className="plan-head">
          <div>
            <h1>{title.replace(' - ', ' ')}</h1>
            {facts && <p className="muted">{facts}</p>}
          </div>
          <div className="plan-actions">
            {stored === 'no'
              ? <button type="button" className="btn" onClick={() => store(plan)} disabled={busy}>Save plan</button>
              : <span className="saved" role="status">{stored === 'yes' ? 'Saved' : 'Saving…'}</span>}
            {days.length > 0 && <button type="button" className="btn btn-quiet" onClick={handleExport} disabled={busy}>Export PDF</button>}
            {/* Older plans don't hold what is needed to write them again. */}
            {plan.asks && days.length > 0 && <button type="button" className="btn btn-quiet" onClick={() => handleWeek(week)} disabled={busy}>New meals</button>}
            {onDelete && <button type="button" className="btn btn-quiet" onClick={() => setDeleting(true)} disabled={busy}>Delete</button>}
          </div>
        </div>

        {plan.days.length === 0 ? <p className="empty-note">This plan has no meals in it.</p> : (
          <>
            {today && <UpNext plan={plan} onOpen={show} />}
            <div className="plan-bar">
              <div className="tabs" role="group" aria-label="Show">
                <button type="button" aria-pressed={tab === 'meals'} onClick={() => setTab('meals')}>Meals</button>
                <button type="button" aria-pressed={tab === 'groceries'} onClick={() => setTab('groceries')}>Groceries</button>
              </div>
              {(weeks > 1 || plan.asks) && plan.days.length % 7 === 0 && (
                <div className="weeks" role="group" aria-label="Weeks">
                  {weeks > 1 && Array.from({ length: weeks }, (_, i) => <button type="button" key={i} className="pill" aria-pressed={week === i} disabled={working === 'week'} onClick={() => { setWeek(i); setHits([]) }}>Week {i + 1}</button>)}
                  {plan.asks && weeks < 5 && plan.days.length === weeks * 7 && <button type="button" className="text-btn" disabled={busy} onClick={() => handleWeek(weeks, { ...plan, length: (weeks + 1) * 7 })}><Icon name="plus" />Add a week</button>}
                </div>
              )}
            </div>

            {working === 'week' ? (
              <section className="unwritten" role="status"><BoardShape writing /><h2>Writing your meals</h2><p className="muted">This usually takes 10 to 15 seconds.</p></section>
            ) : days.length === 0 ? (
              <section className="unwritten">
                <BoardShape />
                <h2>Week {week + 1} is ready to plan</h2>
                <p className="muted">It aims for the same target, with dishes you haven’t just had.</p>
                <button type="button" className="btn" disabled={busy || plan.days.length < week * 7} onClick={() => handleWeek(week)}>Plan week {week + 1}</button>
                {plan.days.length < week * 7 && <p className="muted">Plan the week before it first.</p>}
              </section>
            ) : tab === 'meals' ? (
              <>
                <Ask id="change" label="Tell us what to change" button="Change" wait="Changing…" busy={busy} onAsk={handleAsk} examples={[`Make ${soon} lighter`, `I’m eating out ${later}`, 'More protein', 'Quicker dinners', 'I have spinach to use up']} />
                <Board
                  days={days} first={week * 7} goal={plan.target?.calories ? plan.target : null} hits={hits}
                  today={now.when === 'during' ? now.index : -1} dates={plan.startsOn && days.map((_, i) => shortDate(dateOf(plan, week * 7 + i)))}
                  onOpen={show} onTrade={handleTrade}
                />
                <WeekNotes plan={plan} week={week} />
              </>
            ) : groceries.length > 0 ? <Groceries key={week} items={groceries} planId={planId} week={week} /> : <p className="empty-note">This plan has no grocery list.</p>}
          </>
        )}
        {children}
      </main>

      {meal && (
        <MealSheet
          key={`${open.day}-${open.meal}`} day={weekdayOf(open.day)} meal={meal} why={whyThisMeal(plan, open.day, open.meal)} others={others[`${open.day}-${open.meal}`]}
          working={working} disabled={busy} error={sheetError} onClose={close} onRecipe={handleRecipe} onUse={handleUse} onOthers={handleOthers} onPick={handlePick}
          moves={weekOf(plan, Math.floor(open.day / 7)).flatMap((day, i) => { const go = Math.floor(open.day / 7) * 7 + i; return day.meals[open.meal]?.type === meal.type ? [{ name: day.day, label: String(day.day).slice(0, 3), here: go === open.day, go }] : [] })}
          onMove={(to) => handleTrade(open.day, to, open.meal)} onOut={() => handleOut(true)} onBack={() => handleOut(false)}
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
