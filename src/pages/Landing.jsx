import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import DayView, { SwapSheet, WeekStrip } from '../components/DayView'
import { Macros, WeekBars } from '../components/Dial'
import Groceries from '../components/Groceries'
import { Icon, Logo } from '../components/ui'
import { readDraft, writeDraft } from '../lib/draft'
import { averageTotals, dayTotals } from '../lib/nutrition'
import { sampleWeek } from '../lib/sampleWeek'

// The example week's own ingredients, added up
const groceries = Object.entries(sampleWeek.flatMap(d => d.meals).flatMap(m => m.ingredients).reduce((sum, { name, amount }) => (
  { ...sum, [name]: (sum[name] ?? 0) + Number.parseInt(amount, 10) }
), {})).sort((a, b) => b[1] - a[1]).map(([item, grams]) => ({ item, amount: `${grams}g` }))

const answers = [['Goal', 'Gain muscle'], ['Activity', 'Moderately active'], ['Cooking time', '15 to 30 min'], ['Loves', 'Paneer, dal, eggs'], ['Avoids', 'Nuts, sesame']]

const goals = [['lose', 'Lose weight'], ['muscle', 'Gain muscle'], ['healthy', 'Eat healthier'], ['energy', 'More energy']]

const questions = [
  ['Do I need an account?', 'Not to answer the questions. You create one at the end, so your week can be made and kept.'],
  ['Can I change a meal I don’t like?', 'Yes. Tap Swap on any meal and say why. You get a different dish, and the day’s numbers and grocery list update. You can undo it too.'],
  ['Do I get recipes?', 'Yes, when you want one. Each meal shows what goes in it and what you can use instead. Tap Get the recipe and it is written for you.'],
  ['How are my calories worked out?', 'From your age, height, weight, activity and goal, using the Mifflin-St Jeor equation. It is an estimate for healthy adults.'],
  ['Does it handle allergies?', 'Your allergies go into every plan, swap and recipe. AI can make mistakes, so always check ingredients and labels yourself.'],
  ['Which diets can I choose?', 'No restrictions, vegetarian, vegan, keto, paleo and Mediterranean. You can also list foods you never want to see.'],
  ['Can I use the plan offline?', 'Export the whole week as a PDF to print or keep on your phone.'],
  ['Is this medical advice?', 'No. DietX gives meal ideas. If you have a health condition, talk to a doctor or dietitian first.'],
]

function Phone({ title, side, children }) {
  return (
    <div className={`phone ${side ? `phone-side phone-${side}` : ''}`} inert={Boolean(side)} aria-hidden={side ? true : undefined}>
      <div className="phone-screen"><p className="phone-title">{title}</p>{children}</div>
    </div>
  )
}

// The real app screens, running on an example week
function Demo() {
  // As in the app, a recipe shows only when you ask for it
  const [week, setWeek] = useState(() => sampleWeek.map(d => ({ ...d, meals: d.meals.map(({ description, ...meal }) => ({ ...meal, recipe: description })) })))
  const [index, setIndex] = useState(0)
  const [swap, setSwap] = useState(null)
  const [eaten, setEaten] = useState({ 0: [0] })
  const day = week[index]

  const doSwap = () => {
    const used = new Set(day.meals.map(m => m.name))
    const choices = week.flatMap(d => d.meals).filter(m => m.type === swap.type && !used.has(m.name))
    const replacement = choices[(index + 1) % choices.length]
    setWeek(week.map((d, i) => i === index ? { ...d, meals: d.meals.map(m => m.name === swap.name ? replacement : m) } : d))
    setSwap(null)
  }

  return (
    <div className="phones" id="app">
      <Phone side="left" title="Your answers"><ul className="rows card">{answers.map(([k, v]) => <li key={k}><span>{k}</span><span>{v}</span></li>)}</ul><Macros macros={dayTotals(sampleWeek[2])} /></Phone>
      <Phone title={day.day}>
        <WeekStrip days={week} index={index} onPick={setIndex} />
        <DayView
          key={index} day={day} onSwap={setSwap} onRecipe={(meal) => setWeek(week.map(d => ({ ...d, meals: d.meals.map(m => m.name === meal.name ? { ...m, description: m.recipe } : m) })))} eaten={eaten[index] ?? []}
          onEat={(i) => setEaten(prev => {
            const list = prev[index] ?? []
            return { ...prev, [index]: list.includes(i) ? list.filter(x => x !== i) : [...list, i] }
          })}
        />
      </Phone>
      <Phone side="right" title="Groceries"><Groceries items={groceries} preview /></Phone>
      {swap && <SwapSheet meal={swap} onClose={() => setSwap(null)} onSubmit={doSwap} />}
    </div>
  )
}

export default function Landing() {
  const navigate = useNavigate()
  // The first question is answered right here
  const start = (goal) => {
    writeDraft(null, { answers: { ...readDraft().answers, goals: [goal] } })
    navigate('/onboarding?step=2')
  }
  const average = averageTotals({ days: sampleWeek })
  const before = sampleWeek[1].meals[3]
  const after = sampleWeek[4].meals[3]
  return (
    <div className="landing">
      <header className="bar">
        <Logo to="/" />
        <nav className="nav nav-site" aria-label="Primary"><a href="#app">App</a><a href="#how">How it works</a><a href="#questions">Questions</a></nav>
        <div className="bar-actions"><Link to="/login" className="text-link">Sign in</Link><Link to="/onboarding" className="btn btn-small">Get started</Link></div>
      </header>
      <main>
        <section className="hero">
          <h1>A week of meals that fits you</h1>
          <p>Five quick questions. DietX uses AI to plan seven days of food, with calories, macros and one grocery list.</p>
          <h2 id="goal">What do you want from your food?</h2>
          <div className="pills" role="group" aria-labelledby="goal">{goals.map(([id, label]) => <button type="button" key={id} className="pill" onClick={() => start(id)}>{label}<Icon name="next" /></button>)}</div>
        </section>
        <Demo />
        <p className="fine">Example week. Tick off a meal, or open one for its recipe.</p>

        <section className="block" id="how">
          <h2>From your answers to your kitchen</h2>
          <div className="features">
            <article className="card">
              <h3>Built from your answers</h3>
              <p>Your body, activity and goal set a daily target. Your week is planned around it.</p>
              <ul className="rows">{answers.slice(0, 4).map(([k, v]) => <li key={k}><span>{k}</span><span>{v}</span></li>)}</ul>
            </article>
            <article className="card">
              <h3>Swap what you don&apos;t fancy</h3>
              <p>Say why, and get a different dish for that meal.</p>
              <div className="swap-demo">
                <p className="is-old"><span>{before.name}</span><span>{before.calories}</span></p>
                <p className="swap-reason"><Icon name="swap" />Too heavy</p>
                <p><span>{after.name}</span><span>{after.calories}</span></p>
              </div>
            </article>
            <article className="card">
              <h3>Shop once</h3>
              <p>Every ingredient in the week in one list, sorted by aisle.</p>
              <ul className="rows">{groceries.slice(0, 4).map(({ item, amount }) => <li key={item}><span>{item}</span><span>{amount}</span></li>)}</ul>
            </article>
          </div>
          <article className="card week-card">
            <div>
              <h3>See the whole week at once</h3>
              <p>Every day is split into protein, carbs and fat, so an uneven week is easy to spot.</p>
              <Macros macros={average} />
            </div>
            <div className="week-chart">
              <WeekBars days={sampleWeek.map(d => ({ totals: dayTotals(d) }))} />
              <ol>{sampleWeek.map(d => <li key={d.day}><span>{d.day.slice(0, 3)}</span><b>{dayTotals(d).calories.toLocaleString('en-US')}</b></li>)}</ol>
            </div>
          </article>
        </section>

        <section className="block questions" id="questions">
          <h2>Questions</h2>
          <div className="card">{questions.map(([q, a]) => <details key={q}><summary>{q}<Icon name="down" /></summary><p>{a}</p></details>)}</div>
        </section>

        <section className="closing">
          <h2>Plan next week now</h2>
          <Link to="/onboarding" className="btn">Build my week</Link>
        </section>
      </main>
      <footer className="site-foot">
        <Logo to="/" />
        <p>© {new Date().getFullYear()} DietX. Meal ideas, not medical advice.</p>
      </footer>
    </div>
  )
}
