import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/DietXAuthContext'
import { readDraft, writeDraft } from '../lib/draft.js'
import { createPlan } from '../lib/makePlan.js'
import { fillMacros, LENGTHS, readSentence } from '../lib/sentence.js'
import { dailyTarget } from '../lib/target.js'
import Ask from '../components/Ask'
import { BoardShape } from '../components/Board'
import FoodInput from '../components/FoodInput'
import { Icon, Notice, Pill } from '../components/ui'
import MealPlan from './MealPlan'

const indianFoods = ['Paneer', 'Dal', 'Roti', 'Biryani', 'Rajma', 'Chole', 'Idli', 'Dosa', 'Sambar', 'Poha', 'Upma', 'Khichdi', 'Palak Paneer', 'Butter Chicken', 'Tandoori Chicken', 'Methi', 'Bhindi', 'Moong Dal', 'Chana', 'Paratha']
const westernFoods = ['Chicken', 'Salmon', 'Eggs', 'Oats', 'Broccoli', 'Avocado', 'Rice', 'Pasta', 'Greek Yogurt', 'Quinoa']
const same = (names) => names.map(name => [name, name])

const goals = [['lose', 'Lose weight'], ['muscle', 'Gain muscle'], ['maintain', 'Maintain weight'], ['healthy', 'Eat healthier'], ['energy', 'More energy']]
const activities = [['sedentary', 'Barely exercise'], ['lightly', 'Exercise 1 to 2 times'], ['moderately', 'Exercise 3 to 4 times'], ['very', 'Exercise 5 or more times']]
const diets = [['none', 'Everything'], ['vegetarian', 'Vegetarian'], ['vegan', 'Vegan'], ['keto', 'Keto'], ['paleo', 'Paleo'], ['mediterranean', 'Mediterranean']]
const allergies = [['None', 'No allergies'], ...same(['Gluten', 'Dairy', 'Nuts', 'Soy', 'Eggs', 'Shellfish', 'Fish', 'Sesame', 'Corn', 'Wheat'])]
const conditions = ['Diabetes', 'High blood pressure', 'High cholesterol', 'PCOS', 'IBS', 'Thyroid issues', 'Heart disease', 'Kidney disease', 'Pregnant', 'Breastfeeding']
const lengths = { 3: ['3 days', 'A quick start'], 7: ['1 week', 'One shop'], 14: ['2 weeks', 'Two shops'], 28: ['4 weeks', 'Four shops'] }
const lengthName = (days) => lengths[days]?.[0] ?? `${days} ${days === 1 ? 'day' : 'days'}`
const LAST = 4

// Already filled in with a common answer, and changed on the last screen only by people who want to.
const extras = [
  { key: 'mealsPerDay', short: 'Meals a day', start: '3', options: same(['2', '3', '4', '5']) },
  { key: 'cookingTime', short: 'Time to cook a meal', start: '30', options: [['15', '15 min'], ['30', '30 min'], ['60', '1 hour'], ['60+', 'Longer']] },
  { key: 'budget', short: 'Grocery budget', start: 'moderate', options: [['budget', 'Low'], ['moderate', 'Medium'], ['nolimit', 'No limit']] },
]

const caloriesOf = ({ protein, carbs, fat } = {}) => (Number(protein) || 0) * 4 + (Number(carbs) || 0) * 4 + (Number(fat) || 0) * 9

// What is sent to the AI and saved: every question answered, with "None" left out of lists.
function fullProfile({ way, macros, ...rest }) {
  const answers = { ...rest, length: undefined }
  const real = (list) => (list ?? []).filter(x => x !== 'None')
  return {
    ...Object.fromEntries(extras.map(({ key, start }) => [key, start])),
    ...Object.fromEntries(Object.entries(answers).filter(([, value]) => value)),
    allergies: real(answers.allergies),
    conditions: real(answers.conditions),
    ...(way === 'macros' && { macros }),
  }
}

const bodyFields = [['age', 'Age', 'years', 13, 100], ['height', 'Height', 'cm', 100, 230], ['weight', 'Weight', 'kg', 30, 250]]

// What is still missing on a screen, or '' when it is done
function missing(step, answers) {
  if (step === 1) return answers.way ? '' : 'Choose how to start'
  if (step === 2 && answers.way === 'macros') {
    const { protein, carbs, fat } = answers.macros ?? {}
    if (![protein, carbs, fat].every(x => Number(x) >= 0 && x !== '' && x != null)) return 'Enter your protein, carbs and fat'
    const calories = caloriesOf(answers.macros)
    if (calories < 1000) return 'That is under 1,000 kcal a day, which is too little for us to plan. Please check your numbers.'
    return calories > 7000 ? 'That is over 7,000 kcal a day. Please check your numbers.' : ''
  }
  if (step === 2) {
    if (!answers.goals?.length) return 'Choose at least one goal'
    if (!answers.gender) return 'Choose your gender'
    const wrong = bodyFields.find(([key, , , min, max]) => !(Number(answers[key]) >= min && Number(answers[key]) <= max))
    if (wrong) return `Enter your ${wrong[0]}, between ${wrong[3]} and ${wrong[4]} ${wrong[2]}`
    return answers.activity ? '' : 'Choose how much you exercise'
  }
  if (step === 3) {
    if (!answers.dietType) return 'Choose what you eat'
    return answers.allergies?.length ? '' : 'Choose your allergies, or "No allergies"'
  }
  return ''
}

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
        const known = { ...saved, allergies: saved.allergies.length > 0 ? saved.allergies : ['None'], ...(saved.age > 0 && { way: 'body' }), ...knownNumbers(user.id) }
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

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [step, showPlan])

  // Put the screen in the address, so that answering it doesn't move the page on by itself.
  useEffect(() => {
    if (!loading && !showPlan && requested !== String(step)) setParams({ step }, { replace: true })
  }, [loading, showPlan, requested, step, setParams])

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

  const profile = fullProfile(answers)
  const target = step === LAST ? dailyTarget(profile) : null
  const nameOf = (options, id) => options.find(([value]) => value === id)?.[1]
  const careful = [...profile.allergies, ...profile.conditions].join(', ') || 'No allergies'

  return (
    <div className="setup">
      <header className="setup-bar">
        {step > 1 ? <button type="button" className="round" aria-label="Back" onClick={back}><Icon name="back" /></button> : <Link to={user ? '/dashboard' : '/'} className="round" aria-label="Close"><Icon name="close" /></Link>}
        <div className="progress" role="progressbar" aria-label="Progress" aria-valuemin={1} aria-valuemax={LAST} aria-valuenow={step}>{Array.from({ length: LAST }, (_, i) => <i key={i} className={i < step ? 'is-done' : ''} />)}</div>
      </header>
      <main key={step} className="setup-main">
        {step === 1 && (
          <>
            <h1>How do you want to start?</h1>
            <Ask id="sentence" label="2,200 kcal, 180g protein, vegetarian" button="Go" clear={false} onAsk={handleSentence} />
            <Notice>{error}</Notice>
            <p className="or-line">or choose one</p>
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
