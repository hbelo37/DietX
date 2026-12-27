import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/DietXAuthContext'
import { readDraft, writeDraft } from '../lib/draft.js'
import { createPlan } from '../lib/makePlan.js'
import { fillMacros, LENGTHS, readSentence } from '../lib/sentence.js'
import { careFor, knownCare, rememberCare, supplementOptions } from '../lib/care.js'
import { dailyTarget } from '../lib/target.js'
import { activities, allergies, bodyFields, caloriesOf, conditions, diets, extras, fullProfile, goals, LAST, lengthName, lengths, missing, same } from '../lib/answers.js'
import Ask from '../components/Ask'
import { BoardShape } from '../components/Board'
import FoodInput from '../components/FoodInput'
import PlanChat from '../components/PlanChat'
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
  const { user, savePreferences, getPreferences, storeMealPlan } = useAuth()
  // Kept in the browser, so a refresh, the Back button or signing up loses nothing.
  const [draft, setDraft] = useState(() => readDraft(user?.id))
  const [loading, setLoading] = useState(() => Boolean(user) && !draft.answers.allergies?.length)
  const [remembered, setRemembered] = useState(false)
  const [params, setParams] = useSearchParams()
  const [error, setError] = useState('')
  const [writing, setWriting] = useState(false)

  const answers = draft.answers
  const length = answers.length ?? 7
  const change = (next) => setDraft(prev => {
    const value = { ...prev, ...next(prev) }
    writeDraft(user?.id, value)
    return value
  })
  const update = (data) => { setError(''); change(prev => ({ answers: { ...prev.answers, ...data } })) }

  // Someone who has done this before starts from last time's answers.
  useEffect(() => {
    if (!loading) return
    let current = true
    getPreferences()
      .then(saved => {
        if (!current || !saved?.budget) return
        setRemembered(true)
        // They have been asked before, so an empty list means they have none.
        const known = { ...saved, allergies: saved.allergies.length > 0 ? saved.allergies : ['None'], ...(saved.age > 0 && { way: 'body' }), ...knownNumbers(user.id), ...knownCare(user.id) }
        setDraft(prev => ({ ...prev, answers: { ...known, ...prev.answers } }))
      })
      .catch(err => console.error('Failed to load preferences:', err))
      .finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [loading, getPreferences, user])

  // Nobody can land on a screen past the first unanswered one.
  const requested = params.get('step')
  const firstOpen = (given) => [1, 2, 3].find(step => missing(step, given)) ?? LAST
  // Without a step in the address, start at the first unanswered screen.
  const step = Math.min(Math.max(Number(requested) || LAST, 1), firstOpen(answers))
  const editing = params.has('edit')
  const showPlan = requested === 'plan' && draft.plan
  const chatting = params.has('chat') && !showPlan
  // With every question answered, or answers from last time, the lists have been seen before.
  const settled = remembered || (firstOpen(answers) === LAST && answers.notes != null)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [step, showPlan])

  // Put the screen in the address, so that answering it doesn't move the page on by itself.
  useEffect(() => {
    if (!loading && !showPlan && !chatting && requested !== String(step)) setParams({ step }, { replace: true })
  }, [loading, showPlan, chatting, requested, step, setParams])

  const goTo = (next, extra) => {
    setError('')
    setParams({ step: next, ...extra }, { replace: requested === String(next) })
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
        <PlanChat answers={answers} update={update} confirmed={settled ? ['allergies', 'conditions', ...(!remembered || answers.medicines ? ['medicines', 'supplements'] : [])] : []} signedIn={Boolean(user)} remembered={remembered} error={error} onMake={generate} onDetails={() => goTo(LAST)} />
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
            ? <button type="button" className="btn" onClick={generate}>{user ? 'Make my plan' : 'Get my plan'}</button>
            : <button type="button" className="btn" onClick={next}>Continue</button>}
        </footer>
      )}
    </div>
  )
}
