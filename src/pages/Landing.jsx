import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Art from '../components/Art'
import Ask from '../components/Ask'
import Board from '../components/Board'
import MealSheet from '../components/MealSheet'
import { Icon, Logo } from '../components/ui'
import { quickChange } from '../lib/changes'
import { readDraft, writeDraft } from '../lib/draft'
import { tradeDays, withMeal } from '../lib/plan'
import { sampleWeek } from '../lib/sampleWeek'
import { readSentence } from '../lib/sentence'
import { whyThisMeal } from '../lib/why'

const questions = [
  ['Do I need an account?', 'Not to answer the questions. You create one at the end, so your plan can be made and kept.'],
  ['I already know my macros. Can I just enter them?', 'Yes. Enter your protein, carbs and fat and skip the questions about your body. If you only know calories and protein, we fill in the rest.'],
  ['How long can a plan be?', 'Three days, one, two or four weeks. Longer plans are written a week at a time, and you can add a week whenever you like.'],
  ['Do I get recipes?', 'Yes, when you want one. Each meal shows what goes in it and what you can use instead. Ask for the recipe and it is written for you.'],
  ['How are my calories worked out?', 'From your age, height, weight, activity and goal, using the Mifflin-St Jeor equation. It is an estimate for healthy adults.'],
  ['Does it handle allergies?', 'Your allergies go into every plan, change and recipe, and meals that look risky are replaced before you see them. AI can still make mistakes, so always check ingredients and labels yourself.'],
  ['Which diets can I choose?', 'Everything, vegetarian, vegan, keto, paleo and Mediterranean. You can also list foods you never want to see.'],
  ['Is this medical advice?', 'No. DietX gives meal ideas. If you have a health condition, talk to a doctor or dietitian first.'],
]

// As in the app, a recipe shows only when you ask for it
const example = { days: sampleWeek.map(day => ({ ...day, meals: day.meals.map(({ description, ...meal }) => ({ ...meal, recipe: description })) })), listFromMeals: true, asks: { lovedFoods: ['Paneer'] } }
const requests = ['Make Thursday lighter', 'I’m eating out Friday', 'No onions']

// The real board, on an example week. Changes happen here in the browser.
function Demo() {
  const [plan, setPlan] = useState(example)
  const [open, setOpen] = useState(null)
  const [others, setOthers] = useState(false)
  const [hits, setHits] = useState([])
  const [said, setSaid] = useState('')
  const meal = open && plan.days[open.day].meals[open.meal]
  const change = (next, message, changed) => { setPlan(next); setSaid(message); setHits(changed) }
  const close = () => { setOpen(null); setOthers(false) }
  const put = (next) => withMeal(plan, open.day, open.meal, next)
  const ideas = meal && example.days.flatMap(day => day.meals).filter(x => x.type === meal.type && !plan.days[open.day].meals.some(y => y.name === x.name)).slice(open.day % 3).slice(0, 3)

  const ask = (request) => {
    const answer = quickChange(request, plan.days)
    if (answer) change({ ...plan, days: answer.days }, answer.say, answer.changed)
    else { setSaid('This example week understands the requests above. On your own plan you can ask in your own words.'); setHits([]) }
  }

  return (
    <section className="demo" id="example" aria-label="Example week">
      <div className="demo-head">
        <h2>Then change it by saying so</h2>
        <p className="muted">This is an example week. Try a request, or open a meal.</p>
      </div>
      <Ask id="demo" label="Tell us what to change" button="Change" examples={requests} onAsk={ask} />
      <div className="said" role="status">{said && <><p>{said}</p>{plan !== example && <button type="button" className="text-btn" onClick={() => change(example, '', [])}>Start over</button>}</>}</div>
      <Board days={plan.days} hits={hits} onOpen={(day, index) => setOpen({ day, meal: index })} onTrade={(a, b, m) => change(tradeDays(plan, a, b, m), `${plan.days[a].day} and ${plan.days[b].day} traded a meal.`, [`${a}-${m}`, `${b}-${m}`])} />
      {meal && (
        <MealSheet
          day={plan.days[open.day].day} meal={meal} why={whyThisMeal(plan, open.day, open.meal)} others={others ? ideas : undefined} onClose={close}
          onRecipe={() => setPlan(put({ ...meal, description: meal.recipe }))} onOthers={() => setOthers(true)}
          onPick={(i) => { change(put(ideas[i]), `${plan.days[open.day].day} is now ${ideas[i].name}.`, [`${open.day}-${open.meal}`]); close() }}
          onOut={() => { change(put({ ...meal, out: true }), 'That meal is off the plan.', [`${open.day}-${open.meal}`]); close() }}
          onBack={() => { change(put({ ...meal, out: undefined }), 'Back on the plan.', [`${open.day}-${open.meal}`]); close() }}
        />
      )}
    </section>
  )
}

export default function Landing() {
  const navigate = useNavigate()
  const begin = (found, step) => {
    writeDraft(null, { answers: { ...readDraft().answers, ...found } })
    navigate(step ? `/onboarding?step=${step}` : '/onboarding')
  }
  // What they typed fills in the questions. Anything not mentioned is asked next.
  const start = (sentence) => {
    const found = readSentence(sentence)
    begin(found, Object.keys(found).length > 0 ? undefined : 1)
  }
  const lunch = sampleWeek[0].meals[3]
  return (
    <div className="landing">
      <header className="bar">
        <Logo to="/" />
        <div className="bar-actions"><Link to="/login" className="text-link">Sign in</Link><Link to="/onboarding" className="btn btn-quiet btn-small">Get started</Link></div>
      </header>
      <main>
        <section className="hero">
          <h1>Your meals, planned around you</h1>
          <p>Say what you want in a sentence. You get the meals, the numbers and one grocery list.</p>
          <Ask id="start" label="2,200 kcal, 180g protein" button="Plan it" onAsk={start} examples={['1,800 kcal, vegetarian, 1 week', 'Lose weight, no dairy', 'Vegan, no mushrooms, 3 days']} />
        </section>

        <Demo />

        <section className="block split">
          <div>
            <h2>Every meal has a reason</h2>
            <p className="muted">You see why a dish is there, what goes in it and what you can use instead. The recipe is written when you ask for it.</p>
          </div>
          <div className="sample">
            <header><Art meal={lunch} /><div><small>Monday dinner</small><b>{lunch.name}</b></div></header>
            <ul className="why">{whyThisMeal(example, 0, 3).map(reason => <li key={reason}>{reason}</li>)}</ul>
            <ul className="rows">{lunch.ingredients.slice(0, 3).map(({ name, amount }) => <li key={name}><span>{name}</span><span>{amount}</span></li>)}</ul>
          </div>
        </section>

        <section className="block split">
          <div>
            <h2>Two ways to start</h2>
            <p className="muted">Either way it takes about a minute. We ask about allergies and health before writing anything.</p>
          </div>
          <div className="ways">
            <button type="button" onClick={() => begin({ way: 'body' }, 2)}><b>Work it out for me</b><span>A few details about you, and we set your daily target.</span></button>
            <button type="button" onClick={() => begin({ way: 'macros' }, 2)}><b>I know my macros</b><span>Enter your protein, carbs and fat. We won’t ask about your body.</span></button>
          </div>
        </section>

        <section className="block split" id="questions">
          <h2>Questions</h2>
          <div className="questions">{questions.map(([q, a]) => <details key={q}><summary>{q}<Icon name="down" /></summary><p>{a}</p></details>)}</div>
        </section>

        <section className="closing">
          <h2>What are you eating this week?</h2>
          <Link to="/onboarding" className="btn">Plan my meals</Link>
        </section>
      </main>
      <footer className="site-foot">
        <Logo to="/" />
        <p>© {new Date().getFullYear()} DietX. Meal ideas, not medical advice.</p>
      </footer>
    </div>
  )
}
