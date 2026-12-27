import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/DietXAuthContext'
import { postJson } from '../lib/api.js'
import { readDraft, writeDraft } from '../lib/draft.js'
import { dailyTarget } from '../lib/target.js'
import { addUp } from '../lib/groceries.js'
import { cleanPlan } from '../lib/nutrition'
import { Count, Macros, TickDial } from '../components/Dial'
import FoodInput from '../components/FoodInput'
import { Icon, Notice, Pill } from '../components/ui'
import MealPlan from './MealPlan'

const indianFoods = ['Paneer', 'Dal', 'Roti', 'Biryani', 'Rajma', 'Chole', 'Idli', 'Dosa', 'Sambar', 'Poha', 'Upma', 'Khichdi', 'Palak Paneer', 'Butter Chicken', 'Tandoori Chicken', 'Methi', 'Bhindi', 'Moong Dal', 'Chana', 'Paratha']
const westernFoods = ['Chicken', 'Salmon', 'Eggs', 'Oats', 'Broccoli', 'Avocado', 'Rice', 'Pasta', 'Greek Yogurt', 'Quinoa']
const same = (names) => names.map(name => [name, name])

// Only what a safe, useful plan can't do without gets its own screen. `one` moves on as soon as you choose.
const questions = [
  { key: 'goals', type: 'many', short: 'Goals', title: 'What do you want from your food?', hint: 'Choose as many as you like.', need: 'Choose at least one goal', options: [['lose', 'Lose weight'], ['muscle', 'Gain muscle'], ['maintain', 'Maintain weight'], ['healthy', 'Eat healthier'], ['energy', 'More energy']] },
  { key: 'body', type: 'body', short: 'You', title: 'A little about you', hint: 'We use this to work out how much you need.' },
  { key: 'activity', type: 'one', short: 'Activity', title: 'How active are you?', options: [['sedentary', 'Sedentary', 'Desk job, little exercise'], ['lightly', 'Lightly active', 'Light walks, 1-2 times a week'], ['moderately', 'Moderately active', 'Exercise 3-4 times a week'], ['very', 'Very active', 'Intense exercise 5-6 times a week']] },
  { key: 'dietType', type: 'one', short: 'Diet', title: 'Do you follow a diet?', options: [['none', 'No restrictions', 'I eat everything'], ['vegetarian', 'Vegetarian', 'No meat or fish'], ['vegan', 'Vegan', 'No animal products'], ['keto', 'Keto', 'Low carb, high fat'], ['paleo', 'Paleo', 'Whole foods only'], ['mediterranean', 'Mediterranean', 'Vegetables, grains, olive oil']] },
  { key: 'allergies', type: 'many', short: 'Careful with', other: 'Another allergy', title: 'Anything to be careful about?', hint: 'Choose every allergy, or "No allergies".', need: 'Choose your allergies, or "No allergies"', options: [['None', 'No allergies'], ...same(['Gluten', 'Dairy', 'Nuts', 'Soy', 'Eggs', 'Shellfish', 'Fish', 'Sesame', 'Corn', 'Wheat'])] },
  { key: 'review', type: 'review', title: 'That’s all we need' },
]
const REVIEW = questions.length

// Already filled in with a common answer, and changed on the last screen only by people who want to.
const extras = [
  { key: 'mealsPerDay', short: 'Meals a day', start: '3', options: same(['2', '3', '4', '5']) },
  { key: 'cookingTime', short: 'Time to cook a meal', start: '30', options: [['15', '15 min'], ['30', '30 min'], ['60', '1 hour'], ['60+', 'Longer']] },
  { key: 'budget', short: 'Grocery budget', start: 'moderate', options: [['budget', 'Low'], ['moderate', 'Medium'], ['nolimit', 'No limit']] },
]
const conditions = ['Diabetes', 'High blood pressure', 'High cholesterol', 'PCOS', 'IBS', 'Thyroid issues', 'Heart disease', 'Kidney disease', 'Pregnant', 'Breastfeeding']

// What is sent to the AI and saved: every question answered, with "None" left out of lists.
function fullProfile(answers) {
  const real = (list) => (list ?? []).filter(x => x !== 'None')
  return {
    ...Object.fromEntries(extras.map(({ key, start }) => [key, start])),
    ...Object.fromEntries(Object.entries(answers).filter(([, value]) => value)),
    allergies: real(answers.allergies),
    conditions: real(answers.conditions),
  }
}

const bodyFields = [['age', 'Age', 'years', 13, 100], ['height', 'Height', 'cm', 100, 230], ['weight', 'Weight', 'kg', 30, 250]]

// What is still missing from a question, or '' when it is answered
function missing(question, answers) {
  if (question.type === 'body') {
    if (!answers.gender) return 'Choose your gender'
    const wrong = bodyFields.find(([key, , , min, max]) => !(Number(answers[key]) >= min && Number(answers[key]) <= max))
    return wrong ? `Enter your ${wrong[0]}, between ${wrong[3]} and ${wrong[4]} ${wrong[2]}` : ''
  }
  if (question.type === 'review') return ''
  const answer = answers[question.key]
  return answer?.length ? '' : question.need ?? 'Choose one to continue'
}

function describe(question, answers) {
  if (question.type === 'body') return `${answers.gender}, ${answers.age} years, ${answers.height} cm, ${answers.weight} kg`
  if (question.key === 'allergies' && fullProfile(answers).conditions.length > 0) return [describe(question, { ...answers, conditions: [] }), ...fullProfile(answers).conditions].join(', ')
  const answer = answers[question.key]
  const label = (id) => question.options?.find(([value]) => value === id)?.[1] ?? id
  if (Array.isArray(answer)) return answer.map(label).join(', ') || 'None'
  return answer ? label(answer) : 'None'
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

function Body({ answers, update, onEnter }) {
  const field = ([key, label, unit]) => (
    <div>
      <label className="label" htmlFor={key}>{label} ({unit})</label>
      <input id={key} className="field" type="number" inputMode="decimal" value={answers[key] ?? ''} onChange={e => update({ [key]: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') onEnter() }} />
    </div>
  )
  return (
    <div className="body-fields">
      <div className="tabs" role="group" aria-label="Gender">{['Male', 'Female', 'Other'].map(g => <button type="button" key={g} aria-pressed={answers.gender === g} onClick={() => update({ gender: g })}>{g}</button>)}</div>
      {field(bodyFields[0])}
      {field(bodyFields[2])}
      <Height value={answers.height} onChange={(height) => update({ height })} onEnter={onEnter} />
    </div>
  )
}

function Target({ answers }) {
  const target = dailyTarget(fullProfile(answers))
  if (!target) return null
  return (
    <section className="target" aria-label="Your daily target">
      {target.calories && (
        <>
          <TickDial><span>Your day</span><strong><Count value={target.calories} /></strong><span>kcal</span></TickDial>
          <Macros macros={target} />
        </>
      )}
      <p className="muted">{target.why} {target.calories && 'Estimated from your body, activity and goal. It is not medical advice.'}</p>
    </section>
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
    <details className="more-box card">
      <summary><span>{title}</span><b>{value.join(', ')}</b><Icon name="down" /></summary>
      <div>{children}</div>
    </details>
  )
}

function Writing({ answers }) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setSeconds(s => s + 1), 1000)
    return () => clearInterval(timer)
  }, [])
  const target = dailyTarget(fullProfile(answers))
  const shown = [
    ...(target?.calories ? [['Aiming for', `${target.calories.toLocaleString('en-US')} kcal a day`]] : []),
    ...questions.filter(q => ['goals', 'dietType'].includes(q.key)).map(q => [q.short, describe(q, answers)]),
    ...(fullProfile(answers).allergies.length > 0 ? [['Keeping out', fullProfile(answers).allergies.join(', ')]] : []),
    ...(answers.lovedFoods?.length > 0 ? [['Working in', answers.lovedFoods.join(', ')]] : []),
  ]
  return (
    <main className="writing">
      <TickDial waiting><strong>{seconds}s</strong></TickDial>
      <h1 role="status">Writing your 7 days</h1>
      <p className="muted">{seconds < 20 ? 'This usually takes 10 to 15 seconds.' : 'Taking a little longer than usual. Please keep this page open.'}</p>
      <ul className="rows card">{shown.map(([name, value], i) => <li key={name} style={{ animationDelay: `${i * 0.9}s` }}><span>{name}</span><span>{value}</span></li>)}</ul>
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
        const allergies = saved.allergies.length > 0 ? saved.allergies : ['None']
        setDraft(prev => ({ ...prev, answers: { ...saved, allergies, ...prev.answers } }))
      })
      .catch(err => console.error('Failed to load preferences:', err))
      .finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [loading, getPreferences])

  // Nobody can land on a question past the first unanswered one.
  const requested = params.get('step')
  const firstOpen = questions.findIndex(q => missing(q, answers)) + 1 || REVIEW
  // Without a step in the address, start at the first unanswered question.
  const step = Math.min(Math.max(Number(requested) || REVIEW, 1), firstOpen)
  const question = questions[step - 1]
  const editing = params.has('edit')
  const showPlan = requested === 'plan' && draft.plan

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [step, showPlan])

  // Put the question in the address, so that answering it doesn't move the page on by itself.
  useEffect(() => {
    if (!loading && !showPlan && requested !== String(step)) setParams({ step }, { replace: true })
  }, [loading, showPlan, requested, step, setParams])

  const goTo = (next, extra) => {
    setError('')
    setParams({ step: next, ...extra }, { replace: requested === String(next) })
  }
  const forward = () => goTo(editing ? REVIEW : step + 1)
  const back = () => (editing ? goTo(REVIEW) : goTo(step - 1))
  const next = () => {
    const problem = missing(question, answers)
    if (problem) setError(problem)
    else forward()
  }

  const toggle = (id, key = question.key) => {
    const chosen = answers[key] ?? []
    if (id === 'None') return update({ [key]: chosen.includes('None') ? [] : ['None'] })
    update({ [key]: chosen.includes(id) ? chosen.filter(x => x !== id) : [...chosen.filter(x => x !== 'None'), id] })
  }

  const generatePlan = async () => {
    const profile = fullProfile(answers)
    // A failed save must not stop the user from getting their plan.
    savePreferences(profile).catch(err => console.error('Failed to save preferences:', err))

    const plan = await postJson('/api/generate-plan', { profile })
    // Kept with the plan, including when it is saved, so that meal swaps respect it.
    const { allergies, conditions: health, dietType = '', dislikedFoods = [] } = profile
    const { days } = cleanPlan(plan)
    return { ...plan, days, groceryList: addUp(days), listFromMeals: true, target: dailyTarget(profile), dietary: { allergies, dietType, dislikedFoods, conditions: health } }
  }

  const planName = () => `Week of ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`

  const generate = async () => {
    if (!user) return navigate('/signup')
    setError('')
    setWriting(true)
    try {
      const plan = await generatePlan()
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
        backLabel="Edit my answers"
        onBack={() => goTo(REVIEW)}
        onRegeneratePlan={generatePlan}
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

  return (
    <div className="ask">
      <header className="ask-bar">
        {step > 1 ? <button type="button" className="round" aria-label="Back" onClick={back}><Icon name="back" /></button> : <Link to={user ? '/dashboard' : '/'} className="round" aria-label="Close"><Icon name="back" /></Link>}
        <div className="ask-progress" role="progressbar" aria-label="Progress" aria-valuemin={1} aria-valuemax={REVIEW} aria-valuenow={step}>{questions.map((q, i) => <i key={q.key} className={i < step ? 'is-done' : ''} />)}</div>
      </header>
      <main key={step} className={`ask-main is-${question.type}`}>
        <h1>{remembered && question.type === 'review' ? 'Same as last time?' : question.title}</h1>
        {question.hint && <p className="muted">{question.hint}</p>}

        {question.type === 'one' && (
          <div className="options">
            {question.options.map(([id, label, desc]) => (
              <button type="button" key={id} className="option" aria-pressed={answers[question.key] === id} onClick={() => { update({ [question.key]: id }); forward() }}>
                <span><b>{label}</b>{desc && <small>{desc}</small>}</span><Icon name={answers[question.key] === id ? 'check' : 'next'} />
              </button>
            ))}
          </div>
        )}
        {question.type === 'many' && <div className="pills">{question.options.map(([id, label]) => <Pill key={id} selected={(answers[question.key] ?? []).includes(id)} onClick={() => toggle(id)}>{label}</Pill>)}</div>}
        {question.other && (
          <FoodInput
            key={question.key} id="other" label={question.other} placeholder="Type it, press Enter"
            tags={(answers[question.key] ?? []).filter(x => !question.options.some(([id]) => id === x))}
            setTags={(typed) => update({ [question.key]: [...(answers[question.key] ?? []).filter(x => x !== 'None' && question.options.some(([id]) => id === x)), ...typed] })}
          />
        )}
        {question.key === 'allergies' && (
          <section className="health" aria-labelledby="health">
            <h2 id="health">Any of these too?</h2>
            <p className="muted">Only if they apply. They change what we plan.</p>
            <div className="pills">{conditions.map(id => <Pill key={id} selected={(answers.conditions ?? []).includes(id)} onClick={() => toggle(id, 'conditions')}>{id}</Pill>)}</div>
            <FoodInput
              id="condition" label="Another condition" placeholder="Type it, press Enter" suggest={false}
              tags={fullProfile(answers).conditions.filter(x => !conditions.includes(x))}
              setTags={(typed) => update({ conditions: [...(answers.conditions ?? []).filter(x => conditions.includes(x)), ...typed] })}
            />
          </section>
        )}
        {question.type === 'body' && <Body answers={answers} update={update} onEnter={next} />}
        {question.type === 'review' && (
          <>
            <Target answers={answers} />
            <ul className="review card">
              {questions.slice(0, -1).map((q, i) => <li key={q.key}><button type="button" onClick={() => goTo(i + 1, { edit: 1 })}><span>{q.short}</span><b>{describe(q, answers)}</b></button></li>)}
            </ul>
            <h2>Make it yours</h2>
            <p className="muted">Optional. These are set to what suits most people.</p>
            {extras.map(({ key, short, start, options }) => (
              <div key={key} className="extra">
                <p id={key}>{short}</p>
                <div className="tabs" role="group" aria-labelledby={key}>{options.map(([id, label]) => <button type="button" key={id} aria-pressed={(answers[key] || start) === id} onClick={() => update({ [key]: id })}>{label}</button>)}</div>
              </div>
            ))}
            <More title="Foods you love" value={answers.lovedFoods}><LovedFoods answers={answers} update={update} /></More>
            <More title="Foods to leave out" value={answers.dislikedFoods}><FoodInput id="disliked" label="Foods you don’t like" tags={answers.dislikedFoods ?? []} setTags={(dislikedFoods) => update({ dislikedFoods })} /></More>
            <label className="label" htmlFor="notes">Anything else? (optional)</label>
            <textarea id="notes" className="field" rows={3} placeholder="I'm training for a marathon, I meal prep on Sundays" value={answers.notes ?? ''} onChange={e => update({ notes: e.target.value })} />
            <button type="button" className="text-btn" onClick={() => { setRemembered(false); change(() => ({ answers: {} })); goTo(1) }}>Start again from scratch</button>
          </>
        )}

        <Notice>{error}</Notice>
      </main>
      {(question.type !== 'one' || answers[question.key]) && (
        <footer className="ask-foot">
          {question.type === 'review'
            ? <button type="button" className="btn" onClick={generate}>{user ? 'Generate my plan' : 'Get my plan'}</button>
            : <button type="button" className="btn" onClick={next}>Continue</button>}
        </footer>
      )}
    </div>
  )
}
