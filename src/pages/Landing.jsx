import { Link, useNavigate } from 'react-router-dom'
import Art from '../components/Art'
import Ask from '../components/Ask'
import CoachTalk from '../components/CoachTalk'
import Demo from '../components/Demo'
import DishPlay from '../components/DishPlay'
import GoalDays from '../components/GoalDays'
import { Totals } from '../components/DayView'
import { Icon, Logo } from '../components/ui'
import { readDraft, writeDraft } from '../lib/draft'
import { example } from '../lib/example'
import { dayTotals } from '../lib/nutrition'
import { groceriesOf } from '../lib/plan'
import { readSentence } from '../lib/sentence'
import { whyThisMeal } from '../lib/why'

const TODAY = 1
const today = example.days[TODAY]
const todayTotals = dayTotals(today)

const chores = [
  ['Work out your calories and macros', 'Set from your body and goal, or type your own'],
  ['Search for recipes that fit', 'Every meal is chosen to add up to your day'],
  ['Write the shopping list', 'One list for the week, sorted by aisle'],
  ['Start over when plans change', 'Say “I’m eating out Friday” and it adjusts'],
]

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
  const [swapFrom, ...swapTo] = [example.days[1].meals[1], example.days[3].meals[1], example.days[5].meals[1]]
  return (
    <div className="landing">
      <header className="bar">
        <Logo to="/" />
        <nav className="nav nav-site" aria-label="Primary"><a href="#how">How it works</a><a href="#coach">Coach</a><a href="#example">Example</a><a href="#who">Who it’s for</a><a href="#questions">Questions</a></nav>
        <div className="bar-actions"><Link to="/login" className="text-link">Sign in</Link><Link to="/onboarding" className="btn btn-small">Get started</Link></div>
      </header>
      <main>
        <section className="hero">
          <div>
            <h1>Stop wondering what to eat</h1>
            <p>A coach that plans your meals around your goal, your allergies and the food you love, then stays with you through the week.</p>
            <Ask id="start" label="2,200 kcal, 180g protein" button="Plan it" onAsk={start} examples={['Lose weight, no dairy', 'Vegan, 1 week']} />
            <p className="hero-or">Not sure yet? <Link to="/onboarding?chat=1">Talk it through with the coach</Link></p>
          </div>
          <div className="hero-day" role="img" aria-label="An example: someone asks for a high protein vegetarian day, and the coach plans it.">
            <p className="me">Something with paneer, and plenty of protein</p>
            <div className="card">
              <p>Here’s your {today.day}. {todayTotals.calories.toLocaleString('en-US')} kcal, with {todayTotals.protein}g of protein.</p>
              <ul>{today.meals.map((meal) => <li key={meal.type}><Art meal={meal} /><span><small className="cap">{meal.type.toLowerCase()}</small><b>{meal.name}</b></span></li>)}</ul>
            </div>
          </div>
        </section>

        <section className="light"><div className="block split">
          <div><h2>Eating well is mostly admin. We do the admin.</h2><p className="muted">The hard part isn’t cooking. It’s deciding, calculating and listing, every single week.</p></div>
          <ul className="chores">{chores.map(([before, after]) => <li key={before}><s>{before}</s><b>{after}</b></li>)}</ul>
        </div></section>

        <section className="block" id="how">
          <h2>From goal to groceries in three steps</h2>
          <ol className="steps3">
            <li>
              <div className="shot"><Totals totals={example.target} /></div>
              <h3>Set your target</h3><p className="muted">Answer a few questions and we work it out, or enter the macros you already follow.</p>
            </li>
            <li>
              <div className="shot shot-swap">
                <p><Art meal={swapFrom} /><span>{swapFrom.name}</span></p>
                <div><Icon name="swap" />Swap it for</div>
                {swapTo.map((meal) => <p key={meal.name}><Art meal={meal} /><span>{meal.name}</span></p>)}
              </div>
              <h3>Make the week yours</h3><p className="muted">Don’t fancy something? Swap it in one tap, or say what to change in your own words.</p>
            </li>
            <li>
              <div className="shot"><ul className="rows">{groceriesOf(example, 0).slice(0, 5).map(({ item, amount }) => <li key={item}><span>{item}</span><span>{amount}</span></li>)}</ul></div>
              <h3>Shop once, then cook</h3><p className="muted">Every ingredient in one list, for one person or up to six. Recipes are there when you’re in the kitchen.</p>
            </li>
          </ol>
        </section>

        <section className="block split">
          <div>
            <h2>Change one dish by saying so</h2>
            <p className="muted">Love the meal but not the capsicum? Open it and ask. Only that dish changes, and your totals and grocery list follow.</p>
            <ul className="why">{whyThisMeal(example, 1, 1).slice(0, 2).map((reason) => <li key={reason}>{reason}</li>)}</ul>
            <p className="muted small">Every meal also tells you why it was picked, like this.</p>
          </div>
          <DishPlay />
        </section>

        <section className="block coach-block" id="coach">
          <div>
            <h2>A coach for everything in between</h2>
            <p className="muted">Hungry at four? Missing an ingredient with the pan already hot? Ask, by typing or out loud. Your coach knows your plan, and can change it for you.</p>
          </div>
          <CoachTalk />
        </section>

        <section className="show" id="example" aria-label="Example plan">
          <h2>Look around an example week</h2>
          <Demo />
          <p className="muted">This is the real product. Swap a meal, ask for a change or open the groceries.</p>
        </section>

        <section className="block goals-block" id="who">
          <h2>See a day made for you</h2>
          <p className="muted">Pick what matters and look at a full day of food.</p>
          <GoalDays onStart={(answers) => begin(answers, answers.way ? 2 : 1)} />
        </section>

        <section className="block split" id="questions">
          <div><h2>Questions people ask first</h2></div>
          <div className="questions">{questions.map(([q, a]) => <details key={q}><summary>{q}<Icon name="down" /></summary><p>{a}</p></details>)}</div>
        </section>

        <section className="block">
          <div className="closing">
            <h2>Next week, already decided</h2>
            <p>Tell us your goal once. Your meals and your grocery list come together around it.</p>
            <Link to="/onboarding" className="btn">Plan my week<Icon name="next" /></Link>
          </div>
        </section>
      </main>
      <footer className="site-foot">
        <div><Logo to="/" /><p>Meal plans built around you.</p></div>
        <nav aria-label="Footer">
          <a href="#how">How it works</a><a href="#coach">Coach</a><a href="#example">Example</a><a href="#who">Who it’s for</a><a href="#questions">Questions</a><Link to="/login">Sign in</Link><Link to="/signup">Create an account</Link>
        </nav>
        <p>© {new Date().getFullYear()} DietX. Meal ideas, not medical advice.</p>
      </footer>
    </div>
  )
}
