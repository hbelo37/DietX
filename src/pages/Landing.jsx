import { Link, useNavigate } from 'react-router-dom'
import Art from '../components/Art'
import Ask from '../components/Ask'
import CoachTalk from '../components/CoachTalk'
import Demo from '../components/Demo'
import DishPlay from '../components/DishPlay'
import GoalDays from '../components/GoalDays'
import Scene from '../components/Scene'
import Statement from '../components/Statement'
import WeekTour from '../components/WeekTour'
import { Icon, Logo } from '../components/ui'
import { quickChange } from '../lib/changes'
import { readDraft, writeDraft } from '../lib/draft'
import { example } from '../lib/example'
import { dayTotals } from '../lib/nutrition'
import { readSentence } from '../lib/sentence'
import { whyThisMeal } from '../lib/why'

const today = example.days[1]
const todayTotals = dayTotals(today)
const friday = quickChange('I’m eating out Friday', example.days)

const chores = [
  ['Work out your calories and macros', 'Set from your body and goal, or type your own'],
  ['Search for recipes that fit', 'Every meal is chosen to add up to your day'],
  ['Write the shopping list', 'One list for the week, sorted by aisle'],
  ['Start over when plans change', 'Say “I’m eating out Friday” and it adjusts'],
]

const sections = [['#week', 'Your week'], ['#coach', 'Coach'], ['#example', 'Example'], ['#questions', 'Questions']]

const questions = [
  ['Do I need an account?', 'Not to answer the questions. You create one at the end, so your plan can be made and kept.'],
  ['I already know my macros. Can I just enter them?', 'Yes. Enter your protein, carbs and fat and skip the questions about your body. If you only know calories and protein, we fill in the rest.'],
  ['What can the coach do?', 'Answer questions about food, cooking, training and habits, and change your plan when you ask. It is AI, so it can be wrong, and it does not replace a doctor or dietitian.'],
  ['Do I have to log what I eat?', 'No. DietX plans ahead, so there is no diary to keep. You open it to see what to cook and what to buy.'],
  ['How long can a plan be?', 'Three days, one, two or four weeks. Longer plans are written a week at a time, and you can add a week whenever you like.'],
  ['What if I don’t like a meal?', 'Tap Swap for three other dishes, or open the meal and say what to change, like “use tofu” or “make it quicker”. Your grocery list follows.'],
  ['Do I get recipes?', 'Yes, when you want one. Each meal shows what goes in it and what you can use instead. Ask for the recipe and it is written for you.'],
  ['How are my calories worked out?', 'From your age, height, weight, activity and goal, using the Mifflin-St Jeor equation. It is an estimate for healthy adults.'],
  ['Does it handle allergies?', 'Your allergies go into every plan, swap and recipe, and meals that look risky are replaced before you see them. AI can still make mistakes, so always check ingredients and labels yourself.'],
  ['I take medicines or supplements. Does that matter?', 'It can. A few medicines don’t mix with foods like grapefruit, so tell us and we plan around the well-known ones. It is not a full check, so ask your pharmacist about everything you take.'],
  ['Is this medical advice?', 'No. DietX gives meal ideas. If you have a health condition, talk to a doctor or dietitian first.'],
]

function Head({ tag, title, children }) {
  return (
    <header className="head">
      <div>{tag && <p className="tag">{tag}</p>}<h2>{title}</h2></div>
      <p>{children}</p>
    </header>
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
  return (
    <div className="landing">
      <header className="site-bar">
        <nav aria-label="Primary">{sections.map(([href, name]) => <a key={href} href={href}>{name}</a>)}</nav>
        <Logo to="/" />
        <div><Link to="/login">Sign in</Link><Link to="/onboarding" className="btn btn-small">Get started</Link></div>
      </header>
      <main>
        <section className="hero">
          <Scene name="kitchen" first />
          <p className="tag">Meal plans with a coach built in</p>
          <h1>Stop wondering what to eat</h1>
          <p>DietX plans your meals around your goal, your allergies and the food you love, then stays with you through the week.</p>
          <div className="hero-go"><Link to="/onboarding" className="btn">Plan my week</Link><Link to="/onboarding?chat=1" className="btn btn-quiet">Talk it through</Link></div>
          <div className="hero-app">
            <h2>What do you want from this week?</h2>
            <Ask id="start" label="2,200 kcal, 180g protein, no nuts" button="Plan it" onAsk={start} examples={['Lose weight, no dairy', 'Vegan, 1 week', 'Build muscle, no eggs']} />
            <div className="hero-day">
              <p><b>An example {today.day}</b><span>{todayTotals.calories.toLocaleString('en-US')} kcal, {todayTotals.protein}g protein</span></p>
              <ul>{today.meals.map((meal) => <li key={meal.type}><Art meal={meal} /><small className="cap">{meal.type.toLowerCase()}</small><b>{meal.name}</b></li>)}</ul>
            </div>
          </div>
        </section>

        <section className="block"><Statement>Cooking was never the hard part. It’s the deciding, the counting and the shopping list, every single week. DietX does those, so all that’s left is dinner.</Statement></section>

        <section className="block" id="week">
          <Head tag="Your week" title="From a goal to dinner on the table.">Four things stand between you and eating well. Each one takes a sentence or a tap.</Head>
          <WeekTour />
        </section>

        <section className="block" id="coach">
          <Head tag="Your coach" title="The right answer, while the pan is still hot.">Ask by typing or out loud. Your coach knows your plan, and can change it for you.</Head>
          <div className="duo">
            <article><div className="pane"><Scene name="sill" /><CoachTalk /></div><h3>Ask anything</h3><p>Food, cooking, training or habits. No question is too small.</p></article>
            <article><div className="pane"><Scene name="light" /><DishPlay /></div><h3>Change one dish</h3><p>Say what’s wrong with it. Only that dish changes, and your list follows.</p></article>
          </div>
        </section>

        <section className="block">
          <Head title="Your week changes. Your plan keeps up.">It remembers what you can’t eat, tells you why it chose a meal, and moves when you do.</Head>
          <div className="trio">
            <article>
              <div className="pane"><Scene name="board" /><div className="glass"><p>Leaving out</p><ul className="rows"><li><span>Peanuts</span><span>Allergy</span></li><li><span>Grapefruit</span><span>Medicine</span></li><li><span>Beetroot</span><span>Not a fan</span></li></ul></div></div>
              <h3>Knows what to avoid</h3><p>Allergies, dislikes and the well-known clashes between food and medicine.</p>
            </article>
            <article>
              <div className="pane"><Scene name="meal" /><div className="glass"><p>Why this lunch?</p><ul className="why">{whyThisMeal(example, 1, 1).slice(0, 3).map((reason) => <li key={reason}>{reason}</li>)}</ul></div></div>
              <h3>Tells you why</h3><p>Every meal comes with its reasons, so the plan never feels random.</p>
            </article>
            <article>
              <div className="pane"><Scene name="plan" /><div className="tour-chat glass"><p>I’m eating out Friday</p><p>{friday.say}</p></div></div>
              <h3>Moves with you</h3><p>Say what came up. Your meals, totals and groceries adjust together.</p>
            </article>
          </div>
        </section>

        <section className="light"><div className="block split">
          <div><h2>Eating well is mostly admin. We do the admin.</h2><p className="muted">There’s no diary to keep and nothing to log. You open DietX to see what to cook and what to buy.</p></div>
          <ul className="chores">{chores.map(([before, after]) => <li key={before}><s>{before}</s><b>{after}</b></li>)}</ul>
        </div></section>

        <section className="show" id="example" aria-label="Example plan">
          <Scene name="kitchen" />
          <h2>Don’t take our word for it. Use it.</h2>
          <p className="muted">This is the real product on an example week. Swap a meal, ask for a change or open the groceries.</p>
          <Demo />
        </section>

        <section className="block" id="who">
          <Head title="See a day made for you.">Pick what matters most and look at a full day of food.</Head>
          <GoalDays onStart={(answers) => begin(answers, answers.way ? 2 : 1)} />
        </section>

        <section className="faq" id="questions">
          <Scene name="sill" />
          <div className="block split">
            <div><p className="tag">Questions</p><h2>Ask us first.</h2></div>
            <div className="questions">{questions.map(([q, a], i) => <details key={q} name="faq" open={i === 0}><summary>{q}</summary><p>{a}</p></details>)}</div>
          </div>
        </section>

        <section className="block closing">
          <h2>Next week, already decided.</h2>
          <div><p>Tell us your goal once. Your meals and your grocery list come together around it.</p><Link to="/onboarding" className="btn">Plan my week<Icon name="next" /></Link></div>
        </section>
      </main>
      <footer className="site-foot">
        <div><Logo to="/" /><p>Meal plans built around you.</p></div>
        <nav aria-label="Footer">
          <div><p>DietX</p>{sections.map(([href, name]) => <a key={href} href={href}>{name}</a>)}</div>
          <div><p>Start</p><Link to="/onboarding">Plan my week</Link><Link to="/onboarding?chat=1">Plan with the coach</Link></div>
          <div><p>Account</p><Link to="/login">Sign in</Link><Link to="/signup">Create an account</Link></div>
        </nav>
        <p className="wordmark" aria-hidden="true">DietX</p>
        <p>© {new Date().getFullYear()} DietX. Meal ideas, not medical advice.</p>
      </footer>
    </div>
  )
}
