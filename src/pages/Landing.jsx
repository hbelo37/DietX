import { Link, useNavigate } from 'react-router-dom'
import Art from '../components/Art'
import Ask from '../components/Ask'
import Demo from '../components/Demo'
import { Totals } from '../components/DayView'
import { Icon, Logo } from '../components/ui'
import { readDraft, writeDraft } from '../lib/draft'
import { example } from '../lib/example'
import { groceriesOf } from '../lib/plan'
import { readSentence } from '../lib/sentence'
import { whyThisMeal } from '../lib/why'

const promises = ['No food diary to fill in', 'Plans around your allergies', 'Bring your own macros']

const chores = [
  ['Work out your calories and macros', 'Set from your body and goal, or type your own'],
  ['Search for recipes that fit', 'Every meal is chosen to add up to your day'],
  ['Write the shopping list', 'One list for the week, sorted by aisle'],
  ['Start over when plans change', 'Say “I’m eating out Friday” and it adjusts'],
]

const audiences = [
  ['Losing weight', 'Eat less without guessing. Your day has a target, and the meals already add up to it.', 'Plan to lose weight', { way: 'body', goals: ['lose'] }, 'Grilled chicken'],
  ['Training', 'Type in your protein, carbs and fat. Get real food that reaches them, not another spreadsheet.', 'Use my macros', { way: 'macros' }, 'Egg curry'],
  ['Eating around allergies', 'Every dish is checked against your list, and risky ones are replaced before you see them.', 'Set my allergies', {}, 'Palak dal'],
  ['Cooking for a family', 'Shop for up to six people. The grocery list changes its amounts to match.', 'Plan for my home', {}, 'Paneer tikka'],
]

const questions = [
  ['Do I need an account?', 'Not to answer the questions. You create one at the end, so your plan can be made and kept.'],
  ['I already know my macros. Can I just enter them?', 'Yes. Enter your protein, carbs and fat and skip the questions about your body. If you only know calories and protein, we fill in the rest.'],
  ['Do I have to log what I eat?', 'No. DietX plans ahead, so there is no diary to keep. You open it to see what to cook and what to buy.'],
  ['How long can a plan be?', 'Three days, one, two or four weeks. Longer plans are written a week at a time, and you can add a week whenever you like.'],
  ['What if I don’t like a meal?', 'Tap Swap. You get three other dishes with the difference in protein and cooking time, and your grocery list follows.'],
  ['Do I get recipes?', 'Yes, when you want one. Each meal shows what goes in it and what you can use instead. Ask for the recipe and it is written for you.'],
  ['How are my calories worked out?', 'From your age, height, weight, activity and goal, using the Mifflin-St Jeor equation. It is an estimate for healthy adults.'],
  ['Does it handle allergies?', 'Your allergies go into every plan, swap and recipe, and meals that look risky are replaced before you see them. AI can still make mistakes, so always check ingredients and labels yourself.'],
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
  const dinner = example.days[0].meals[3]
  const [swapFrom, ...swapTo] = [example.days[1].meals[1], example.days[3].meals[1], example.days[5].meals[1]]
  return (
    <div className="landing">
      <header className="bar">
        <Logo to="/" />
        <nav className="nav nav-site" aria-label="Primary"><a href="#example">Product</a><a href="#how">How it works</a><a href="#who">Who it’s for</a><a href="#questions">Questions</a></nav>
        <div className="bar-actions"><Link to="/login" className="text-link">Sign in</Link><Link to="/onboarding" className="btn btn-small">Get started</Link></div>
      </header>
      <main>
        <section className="hero">
          <h1>Stop wondering what to eat</h1>
          <p>DietX plans your meals around your goal, your allergies and the food you love. You get the week, the recipes and one grocery list.</p>
          <div className="hero-actions"><Link to="/onboarding" className="btn">Plan my week<Icon name="next" /></Link><a href="#example" className="btn btn-quiet">Try the example</a></div>
          <ul className="promises">{promises.map((promise) => <li key={promise}><Icon name="check" />{promise}</li>)}</ul>
        </section>

        <section className="show" id="example" aria-label="Example plan">
          <Demo />
          <p className="muted">This is the real product on an example week. Swap a meal, ask for a change or open the groceries.</p>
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
              <h3>Shop once, then cook</h3><p className="muted">Every ingredient in one list. Open a meal for its recipe when you’re in the kitchen.</p>
            </li>
          </ol>
        </section>

        <section className="block split">
          <div>
            <h2>It tells you why</h2>
            <p className="muted">Every meal comes with its reasons. Your home page goes further: which foods you love made the week, where your protein comes from, and a few small goals that help.</p>
            <Link to="/onboarding" className="btn btn-quiet">See mine</Link>
          </div>
          <div className="card sample">
            <header><Art meal={dinner} /><div><small>Monday dinner</small><b>{dinner.name}</b></div></header>
            <ul className="why">{whyThisMeal(example, 0, 3).map((reason) => <li key={reason}>{reason}</li>)}</ul>
            <ul className="rows">{dinner.ingredients.slice(0, 3).map(({ name, amount }) => <li key={name}><span>{name}</span><span>{amount}</span></li>)}</ul>
          </div>
        </section>

        <section className="block" id="who">
          <h2>Made for the way you eat</h2>
          <div className="who">
            {audiences.map(([name, text, action, answers, art]) => (
              <article key={name} className="card"><Art meal={{ name: art }} /><h3>{name}</h3><p className="muted">{text}</p><button type="button" className="link-btn" onClick={() => begin(answers, answers.way ? 2 : 1)}>{action}<Icon name="next" /></button></article>
            ))}
          </div>
        </section>

        <section className="block split" id="questions">
          <div><h2>Questions people ask first</h2></div>
          <div className="questions">{questions.map(([q, a]) => <details key={q}><summary>{q}<Icon name="down" /></summary><p>{a}</p></details>)}</div>
        </section>

        <section className="block">
          <div className="closing">
            <h2>Next week, already decided</h2>
            <p>Say what you want. We ask for anything that’s missing.</p>
            <Ask id="start" label="2,200 kcal, 180g protein" button="Plan it" onAsk={start} examples={['1,800 kcal, vegetarian, 1 week', 'Lose weight, no dairy', 'Vegan, no mushrooms, 3 days']} />
          </div>
        </section>
      </main>
      <footer className="site-foot">
        <div><Logo to="/" /><p>Meal plans built around you.</p></div>
        <nav aria-label="Footer">
          <a href="#example">Product</a><a href="#how">How it works</a><a href="#who">Who it’s for</a><a href="#questions">Questions</a><Link to="/login">Sign in</Link><Link to="/signup">Create an account</Link>
        </nav>
        <p>© {new Date().getFullYear()} DietX. Meal ideas, not medical advice.</p>
      </footer>
    </div>
  )
}
