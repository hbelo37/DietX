import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/DietXAuthContext'
import { postJson } from '../lib/api.js'
import { readDraft, writeDraft } from '../lib/draft.js'
import { TickDial } from '../components/Dial'
import FoodInput from '../components/FoodInput'
import { Icon, Notice, Pill } from '../components/ui'
import MealPlan from './MealPlan'

const indianFoods = ['Paneer', 'Dal', 'Roti', 'Biryani', 'Rajma', 'Chole', 'Idli', 'Dosa', 'Sambar', 'Poha', 'Upma', 'Khichdi', 'Palak Paneer', 'Butter Chicken', 'Tandoori Chicken', 'Methi', 'Bhindi', 'Moong Dal', 'Chana', 'Paratha']
const westernFoods = ['Chicken', 'Salmon', 'Eggs', 'Oats', 'Broccoli', 'Avocado', 'Rice', 'Pasta', 'Greek Yogurt', 'Quinoa']
const same = (names) => names.map(name => [name, name])

// `one` moves on as soon as you choose; `many` waits for Continue. `short` is its name on the review.
const questions = [
  { key: 'goals', type: 'many', short: 'Goals', title: 'What do you want from your food?', hint: 'Choose as many as you like.', need: 'Choose at least one goal', options: [['lose', 'Lose weight'], ['muscle', 'Gain muscle'], ['maintain', 'Maintain weight'], ['healthy', 'Eat healthier'], ['energy', 'More energy']] },
  { key: 'body', type: 'body', short: 'You', title: 'A little about you', hint: 'This sets how much food is in your week.' },
  { key: 'activity', type: 'one', short: 'Activity', title: 'How active are you?', options: [['sedentary', 'Sedentary', 'Desk job, little exercise'], ['lightly', 'Lightly active', 'Light walks, 1-2 times a week'], ['moderately', 'Moderately active', 'Exercise 3-4 times a week'], ['very', 'Very active', 'Intense exercise 5-6 times a week']] },
  { key: 'cookingTime', type: 'one', short: 'Cooking time', title: 'How long can you spend cooking a meal?', options: [['15', 'Under 15 min'], ['30', '15 to 30 min'], ['60', '30 to 60 min'], ['60+', 'Over an hour']] },
  { key: 'mealsPerDay', type: 'one', short: 'Meals a day', title: 'How many meals a day?', options: [['2', '2 meals'], ['3', '3 meals'], ['4', '4 meals'], ['5', '5 meals']] },
  { key: 'lovedFoods', type: 'loved', short: 'Foods you love', title: 'What do you love eating?', hint: 'We build your week around these.', optional: true },
  { key: 'dislikedFoods', type: 'disliked', short: 'Leave out', title: 'Anything you never want to see?', hint: 'We keep these out of your plan.', optional: true },
  { key: 'dietType', type: 'one', short: 'Diet', title: 'Do you follow a diet?', options: [['none', 'No restrictions', 'I eat everything'], ['vegetarian', 'Vegetarian', 'No meat or fish'], ['vegan', 'Vegan', 'No animal products'], ['keto', 'Keto', 'Low carb, high fat'], ['paleo', 'Paleo', 'Whole foods only'], ['mediterranean', 'Mediterranean', 'Vegetables, grains, olive oil']] },
  { key: 'allergies', type: 'many', short: 'Allergies', other: 'Another allergy', title: 'Any allergies?', hint: 'Choose everything you must avoid.', optional: true, options: same(['Gluten', 'Dairy', 'Nuts', 'Soy', 'Eggs', 'Shellfish', 'Fish', 'Sesame', 'Corn', 'Wheat']) },
  { key: 'conditions', type: 'many', short: 'Health', other: 'Another condition', title: 'Any health conditions?', hint: 'We take these into account.', optional: true, options: same(['Diabetes', 'High blood pressure', 'High cholesterol', 'PCOS', 'IBS', 'Thyroid issues', 'Heart disease', 'None']) },
  { key: 'budget', type: 'one', short: 'Budget', title: 'What is your weekly grocery budget?', options: [['budget', 'Budget-friendly', 'Keep it affordable'], ['moderate', 'Moderate', 'Balance quality and cost'], ['nolimit', 'No limit', 'Best ingredients']] },
  { key: 'review', type: 'review', title: 'Ready when you are', hint: 'Tap anything you want to change.' },
]
const REVIEW = questions.length

const bodyFields = [['age', 'Age', 'years', 13, 100], ['height', 'Height', 'cm', 100, 230], ['weight', 'Weight', 'kg', 30, 250]]

// What is still missing from a question, or '' when it is answered
function missing(question, answers) {
  if (question.type === 'body') {
    if (!answers.gender) return 'Choose your gender'
    const wrong = bodyFields.find(([key, , , min, max]) => !(Number(answers[key]) >= min && Number(answers[key]) <= max))
    return wrong ? `Enter your ${wrong[0]}, between ${wrong[3]} and ${wrong[4]} ${wrong[2]}` : ''
  }
  if (question.optional || question.type === 'review') return ''
  const answer = answers[question.key]
  return answer?.length ? '' : question.need ?? 'Choose one to continue'
}

function describe(question, answers) {
  if (question.type === 'body') return `${answers.gender}, ${answers.age} years, ${answers.height} cm, ${answers.weight} kg`
  const answer = answers[question.key]
  const label = (id) => question.options?.find(([value]) => value === id)?.[1] ?? id
  if (Array.isArray(answer)) return answer.map(label).join(', ') || 'None'
  return answer ? label(answer) : 'None'
}

function Body({ answers, update, onEnter }) {
  return (
    <div className="body-fields">
      <div className="tabs" role="group" aria-label="Gender">{['Male', 'Female', 'Other'].map(g => <button type="button" key={g} aria-pressed={answers.gender === g} onClick={() => update({ gender: g })}>{g}</button>)}</div>
      {bodyFields.map(([key, label, unit, min, max]) => (
        <div key={key}>
          <label className="label" htmlFor={key}>{label} ({unit})</label>
          <input id={key} className="field" type="number" inputMode="decimal" min={min} max={max} value={answers[key] ?? ''} onChange={e => update({ [key]: e.target.value })} onKeyDown={e => { if (e.key === 'Enter') onEnter() }} />
        </div>
      ))}
    </div>
  )
}

function LovedFoods({ answers, update }) {
  const [cuisine, setCuisine] = useState('Indian')
  const loved = answers.lovedFoods ?? []
  const set = (lovedFoods) => update({ lovedFoods })
  return (
    <>
      <FoodInput id="loved" label="Foods you love" tags={loved} setTags={set} />
      <div className="tabs" role="group" aria-label="Cuisine">{['Indian', 'Western'].map(c => <button type="button" key={c} aria-pressed={cuisine === c} onClick={() => setCuisine(c)}>{c}</button>)}</div>
      <div className="pills">
        {(cuisine === 'Indian' ? indianFoods : westernFoods).map(food => <Pill key={food} selected={loved.includes(food)} onClick={() => set(loved.includes(food) ? loved.filter(f => f !== food) : [...loved, food])}>{food}</Pill>)}
      </div>
    </>
  )
}

function Writing({ answers }) {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setSeconds(s => s + 1), 1000)
    return () => clearInterval(timer)
  }, [])
  const shown = questions.filter(q => ['goals', 'mealsPerDay', 'cookingTime', 'dietType', 'lovedFoods', 'allergies'].includes(q.key) && describe(q, answers) !== 'None')
  return (
    <main className="writing">
      <TickDial waiting><strong>{seconds}s</strong></TickDial>
      <h1 role="status">Writing your 7 days</h1>
      <p className="muted">{seconds < 20 ? 'This usually takes 10 to 15 seconds.' : 'Taking a little longer than usual. Please keep this page open.'}</p>
      <ul className="rows card">{shown.map((q, i) => <li key={q.key} style={{ animationDelay: `${i * 0.9}s` }}><span>{q.short}</span><span>{describe(q, answers)}</span></li>)}</ul>
    </main>
  )
}

export default function Onboarding() {
  const navigate = useNavigate()
  const { user, savePreferences, getPreferences, storeMealPlan } = useAuth()
  // Kept in the browser, so a refresh, the Back button or signing up loses nothing.
  const [draft, setDraft] = useState(() => readDraft(user?.id))
  const [loading, setLoading] = useState(() => Boolean(user) && !draft.answers.budget)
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
        setDraft(prev => ({ ...prev, answers: { ...saved, ...prev.answers } }))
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

  const toggle = (id) => {
    const chosen = answers[question.key] ?? []
    if (id === 'None') return update({ [question.key]: chosen.includes('None') ? [] : ['None'] })
    update({ [question.key]: chosen.includes(id) ? chosen.filter(x => x !== id) : [...chosen.filter(x => x !== 'None'), id] })
  }

  const generatePlan = async () => {
    const profile = answers
    // A failed save must not stop the user from getting their plan.
    savePreferences(profile).catch(err => console.error('Failed to save preferences:', err))

    const plan = await postJson('/api/generate-plan', { profile })
    // Kept with the plan, including when it is saved, so that meal swaps respect it.
    const dietary = {
      allergies: profile.allergies ?? [],
      dietType: profile.dietType ?? '',
      dislikedFoods: profile.dislikedFoods ?? [],
      conditions: profile.conditions ?? [],
    }
    const fullPlan = { ...plan, dietary }
    return fullPlan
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
            key={question.key} id="other" label={question.other} placeholder="Type it, press Enter" suggest={question.key === 'allergies'}
            tags={(answers[question.key] ?? []).filter(x => !question.options.some(([id]) => id === x))}
            setTags={(typed) => update({ [question.key]: [...(answers[question.key] ?? []).filter(x => x !== 'None' && question.options.some(([id]) => id === x)), ...typed] })}
          />
        )}
        {question.type === 'body' && <Body answers={answers} update={update} onEnter={next} />}
        {question.type === 'loved' && <LovedFoods answers={answers} update={update} />}
        {question.type === 'disliked' && <FoodInput id="disliked" label="Foods you dislike" tags={answers.dislikedFoods ?? []} setTags={(dislikedFoods) => update({ dislikedFoods })} />}
        {question.type === 'review' && (
          <>
            <ul className="review card">
              {questions.slice(0, -1).map((q, i) => <li key={q.key}><button type="button" onClick={() => goTo(i + 1, { edit: 1 })}><span>{q.short}</span><b>{describe(q, answers)}</b></button></li>)}
            </ul>
            <button type="button" className="text-btn" onClick={() => { setRemembered(false); change(() => ({ answers: {} })); goTo(1) }}>Start again from scratch</button>
            <label className="label" htmlFor="notes">Anything else? (optional)</label>
            <textarea id="notes" className="field" rows={3} placeholder="I'm training for a marathon, I meal prep on Sundays" value={answers.notes ?? ''} onChange={e => update({ notes: e.target.value })} />
          </>
        )}

        <Notice>{error}</Notice>
      </main>
      {(question.type !== 'one' || answers[question.key]) && (
        <footer className="ask-foot">
          {question.type === 'review'
            ? <button type="button" className="btn" onClick={generate}>{user ? 'Generate my plan' : 'Get my plan'}</button>
            : <button type="button" className="btn" onClick={next}>{question.optional && !answers[question.key]?.length ? 'Skip' : 'Continue'}</button>}
        </footer>
      )}
    </div>
  )
}
