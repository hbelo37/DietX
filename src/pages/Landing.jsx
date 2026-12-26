import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import dal from '../assets/photos/dal.webp'
import fork from '../assets/photos/fork.webp'
import hands from '../assets/photos/hands.webp'
import dalSpoon from '../assets/photos/dal-spoon.webp'
import thumbDal from '../assets/photos/thumb-dal.webp'
import thumbGreens from '../assets/photos/thumb-greens.webp'
import thumbGrain from '../assets/photos/thumb-grain.webp'
import thumbBeet from '../assets/photos/thumb-beet.webp'
import thumbYoghurt from '../assets/photos/thumb-yoghurt.webp'
import greens from '../assets/photos/greens.webp'
import raita from '../assets/photos/raita.webp'
import peas from '../assets/photos/peas.webp'
import spinachDal from '../assets/photos/spinach-dal.webp'
import masala from '../assets/photos/masala.webp'
import kitchen from '../assets/photos/kitchen.webp'
import circleDal from '../assets/photos/circle-dal.webp'
import circleBowl from '../assets/photos/circle-bowl.webp'
import circleCream from '../assets/photos/circle-cream.webp'

const lunch = { type: 'LUNCH', time: '35 MIN', tag: 'cal', name: 'Chana Masala & Jeera Rice', calories: 530, protein: 20, carbs: 74, fat: 17 }
const dinners = [
  { type: 'DINNER', time: '30 MIN', tag: 'pro', name: 'Veg Pulao', calories: 670, protein: 18, carbs: 90, fat: 26 },
  { type: 'DINNER', time: '25 MIN', tag: 'pro', name: 'Paneer Bhurji & 2 Rotis', calories: 560, protein: 29, carbs: 48, fat: 28 },
]

const steps = [
  ['Tell us about you', 'Age, height, weight and your goals.'],
  ['Share your routine', 'How active you are, how long you can cook, and how many meals you eat.'],
  ['Set your taste', 'Foods you love, and foods to leave out.'],
  ['Pick your diet style', 'Vegetarian, vegan, keto and more, plus any allergies.'],
  ['Add health and budget', 'Then the AI writes your 7-day plan.'],
]

const goals = {
  'Lose weight': 'For weight loss, DietX aims for a calorie deficit, with lean protein and plenty of fibre in the week.',
  'Gain muscle': 'For muscle, DietX raises your calories and protein, and builds meals around complex carbs.',
  'Eat healthier': 'To eat healthier, DietX leans on whole foods and keeps processed ingredients to a minimum.',
}

const groceries = [['Paneer', '400g'], ['Chickpeas', '350g'], ['Basmati rice', '500g'], ['Spinach', '300g'], ['Eggs', '6']]
const monday = [['Breakfast', 'Moong Dal Chilla'], ['Lunch', lunch.name], ['Dinner', 'Veg Pulao']]

function StatusBar() {
  return (
    <div className="status-bar" aria-hidden="true">
      <span>9:41</span>
      <span className="status-marks">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.55a11 11 0 0 1 14.08 0" /><path d="M8.53 16.11a6 6 0 0 1 6.95 0" /><circle cx="12" cy="19" r="1" /></svg>
        <svg viewBox="0 0 24 24" width="16" height="14" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="7" width="16" height="10" rx="2" /><line x1="21" y1="10" x2="21" y2="14" /></svg>
      </span>
    </div>
  )
}

function SampleMeal({ meal }) {
  return (
    <div className="meal-card">
      <div className="meal-card-head">
        <span className="meal-type-label">{meal.type}</span>
        <span className={`macro-tag macro-tag--${meal.tag}`}>{meal.time}</span>
      </div>
      <h2 className="meal-dish-name">{meal.name}</h2>
      <div className="meal-macros">
        {[['CALORIES', `${meal.calories} CAL`], ['PROTEIN', `${meal.protein}G`], ['CARBS', `${meal.carbs}G`], ['FAT', `${meal.fat}G`]].map(([label, value]) => (
          <div key={label}><span className="macro-item-label">{label}</span><span className="macro-item-val">{value}</span></div>
        ))}
      </div>
    </div>
  )
}

export default function Landing() {
  const root = useRef(null)
  const [dinner, setDinner] = useState(0)
  const [activeStep, setActiveStep] = useState(0)
  const [quizGoal, setQuizGoal] = useState('Lose weight')
  const [quizMeals, setQuizMeals] = useState('3')
  const [goal, setGoal] = useState('Eat healthier')

  useEffect(() => {
    const page = root.current
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return
    page.classList.add('js-animate', 'js-scroll')
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => page.classList.add('is-loaded')))
    const observer = new IntersectionObserver((entries) => {
      entries.filter(e => e.isIntersecting).forEach(({ target }) => {
        setTimeout(() => target.classList.add('is-visible'), Number(target.dataset.delay ?? 0))
        observer.unobserve(target)
      })
    }, { threshold: 0.1 })
    page.querySelectorAll('.reveal-photo, .reveal-card, .closing-phone').forEach(el => observer.observe(el))
    return () => { cancelAnimationFrame(frame); observer.disconnect() }
  }, [])

  return (
    <div className="landing" ref={root}>
      <header className="site-header">
        <div className="header-left">
          <Link to="/" className="wordmark" aria-label="DietX home">DietX</Link>
          <nav className="header-nav" aria-label="Primary">
            <a href="#meal-plans" className="nav-link">Meal Plans</a>
            <a href="#how-it-works" className="nav-link">How it works</a>
          </nav>
        </div>
        <div className="header-right">
          <Link to="/signup" className="btn-primary">Get started</Link>
          <Link to="/login" className="btn-outline">Sign in</Link>
        </div>
      </header>

      <main>
        <section className="hero" aria-label="Introduction">
          <div className="hero-copy">
            <h1 className="hero-title">
              {['Your personalised ', 'meal plan, powered ', 'by AI'].map(line => <span key={line} className="hero-line-wrap"><span className="hero-line">{line}</span></span>)}
            </h1>
            <p className="hero-lead hero-fade">DietX writes a custom 7-day plan around your goals, your allergies and the food you love.</p>
            <div className="hero-cta hero-fade"><Link to="/signup" className="btn-primary">Get started</Link></div>
          </div>
          <div className="hero-media"><img src={dal} alt="A ceramic bowl of golden dal topped with fresh coriander" /></div>
        </section>

        <section id="meal-plans" className="collage-section" aria-label="Sample meal plan">
          <div className="collage-stage">
            <div className="collage-item collage-photo collage-fork reveal-photo"><img src={fork} alt="A fork lifting saffron rice and dal from a bowl" /></div>
            <article className="collage-item collage-plan-card reveal-card" data-delay="140">
              <div className="plan-date">Monday</div>
              <div className="meal-cards-row"><SampleMeal meal={lunch} /><SampleMeal meal={dinners[dinner]} /></div>
              <div className="plan-card-actions"><button type="button" className="btn-swap" onClick={() => setDinner(d => 1 - d)}>Swap Meal</button></div>
            </article>
            <div className="collage-item collage-photo collage-hands reveal-photo" data-delay="280"><img src={hands} alt="Two hands holding a bowl of home-cooked food" /></div>
            <div className="collage-item collage-photo collage-dal reveal-photo"><img src={dalSpoon} alt="A bowl of yellow dal with a steel spoon across its rim" /></div>
            <aside className="collage-item collage-guide-card reveal-card">
              <h3 className="guide-card-title">Weekly Grocery List</h3>
              <p className="guide-card-text">Everything the week needs, in one list with amounts, so you shop once.</p>
              <div className="guide-card-cta"><a href="#grocery-list" className="btn-primary btn-primary--sm">Read more</a></div>
            </aside>
          </div>
        </section>

        <section id="how-it-works" className="steps-section" aria-label="How DietX works">
          <div className="steps-inner">
            <div className="steps-left">
              <h2 className="chapter-heading">Create your<br />perfect plan in<br />just a few steps</h2>
              <ol className="steps-list">
                {steps.map(([title, desc], i) => (
                  <li key={title} className={`step-item ${i === activeStep ? 'is-active' : ''}`} onClick={() => setActiveStep(i)}>
                    <span className="step-dot" aria-hidden="true" />
                    <span className="step-num">{i + 1}</span>
                    <div><div className="step-title">{title}</div><p className="step-desc">{desc}</p></div>
                  </li>
                ))}
              </ol>
            </div>
            <div className="steps-right">
              <div className="phone-frame step-phone" role="group" aria-label="Preview of the first step">
                <div className="phone-island" aria-hidden="true" />
                <div className="step-phone-bar"><span className="step-phone-icon" /><span>DietX</span><span className="step-phone-icon" /></div>
                <div className="quiz-card">
                  <div className="quiz-title">Tell us what you are looking for</div>
                  <div className="quiz-sub">What are your goals?</div>
                  <div className="quiz-options">
                    {['Lose weight', 'Gain muscle', 'Maintain weight', 'Eat healthier', 'More energy'].map(g => (
                      <button key={g} type="button" className={`quiz-pill ${quizGoal === g ? 'is-selected' : ''}`} aria-pressed={quizGoal === g} onClick={() => setQuizGoal(g)}>{g}</button>
                    ))}
                  </div>
                  <div className="quiz-sub">How many meals a day?</div>
                  <div className="quiz-options">
                    {['2', '3', '4', '5'].map(n => (
                      <button key={n} type="button" className={`quiz-pill ${quizMeals === n ? 'is-selected' : ''}`} aria-pressed={quizMeals === n} onClick={() => setQuizMeals(n)}>{n} meals</button>
                    ))}
                  </div>
                  <div className="quiz-thumbs">
                    {[thumbDal, thumbGreens, thumbGrain, thumbBeet, thumbYoghurt].map(src => <div key={src} className="quiz-thumb"><img src={src} alt="" /></div>)}
                  </div>
                </div>
                <Link to="/signup" className="btn-save">Continue</Link>
              </div>
            </div>
          </div>
        </section>

        <section className="meal-types-section" aria-label="Plans for your goal">
          <div className="meal-types-header">
            <h2 className="chapter-heading">A meal plan that<br />actually fits your life</h2>
            <div className="meal-pills">
              {Object.keys(goals).map(g => <button key={g} type="button" className={`meal-pill ${goal === g ? 'is-active' : ''}`} aria-pressed={goal === g} onClick={() => setGoal(g)}>{g}</button>)}
            </div>
          </div>
          <div className="meal-photos-track" tabIndex={0} role="group" aria-label="Food photos">
            {[[greens, 'Greens and grain in a pale bowl'], [raita, 'Pink beetroot raita in a steel bowl'], [peas, 'Yellow dal topped with green peas'], [spinachDal, 'Yellow lentil stew with leafy greens'], [masala, 'Spiced vegetables with coriander']].map(([src, alt], i) => (
              <div key={src} className="meal-photo-frame reveal-photo" data-delay={i * 90}><img src={src} alt={alt} /></div>
            ))}
          </div>
          <p className="meal-types-copy" aria-live="polite">{goals[goal]}</p>
        </section>

        <section id="grocery-list" className="guide-section" aria-label="Weekly grocery list">
          <div className="guide-inner">
            <div className="guide-left">
              <h2 className="chapter-heading">Your shopping,<br />already written down</h2>
              <p className="guide-desc">Every plan comes with one grocery list for the whole week. Tick things off as you shop, or export the plan as a PDF and stick it on the fridge.</p>
              <div className="guide-cta"><Link to="/signup" className="btn-primary">Get started</Link></div>
            </div>
            <div className="guide-right">
              <div className="guide-panel">
                <div className="phone-frame guide-phone" role="img" aria-label="Preview of a weekly grocery list">
                  <StatusBar />
                  <div className="guide-phone-thumb"><img src={thumbGreens} alt="" /></div>
                  <div className="guide-phone-title">Grocery list</div>
                  <ul className="guide-list">
                    {groceries.map(([item, amount]) => <li key={item} className="guide-list-item"><div className="guide-list-text"><strong>{item}</strong></div><div className="guide-list-text"><span>{amount}</span></div></li>)}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="kitchen-section" aria-label="Home cooking with DietX">
          <img className="kitchen-bg" src={kitchen} alt="A person in a rust-coloured jumper preparing a salad in a warm wooden kitchen" />
          <div className="kitchen-scrim" aria-hidden="true" />
          <div className="kitchen-content">
            <p className="kitchen-quote">Real home-cooked meals, planned around your week</p>
            <p className="kitchen-sub">Indian and Western dishes, with ingredients in grams and short cooking steps.</p>
          </div>
        </section>

        <section className="closing-section" aria-label="Get started">
          <h2 className="closing-title">AI-powered.<br />Personalised.<br />Delicious.</h2>
          <p className="closing-lead">Answer five short steps and get your personalised 7-day meal plan.</p>
          <div className="closing-phone-wrap">
            <div className="phone-frame closing-phone" role="img" aria-label="Preview of a day in a DietX plan">
              <div className="closing-island" />
              <StatusBar />
              <div className="closing-circles">{[circleDal, circleBowl, circleCream].map(src => <div key={src} className="closing-circle"><img src={src} alt="" /></div>)}</div>
              <div className="closing-phone-heading">Monday</div>
              <ul className="guide-list closing-day">
                {monday.map(([type, name]) => <li key={type} className="guide-list-item"><div className="guide-list-text"><strong>{name}</strong><span>{type}</span></div></li>)}
              </ul>
              <div className="phone-home-bar" />
            </div>
          </div>
          <div className="closing-cta"><Link to="/signup" className="btn-primary">Get started</Link></div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-top">
            <Link to="/" className="wordmark footer-wordmark" aria-label="DietX home">DietX</Link>
            <div className="footer-actions">
              <Link to="/signup" className="btn-footer-white">Get started</Link>
              <Link to="/login" className="btn-footer-outline">Sign in</Link>
            </div>
          </div>
          <div className="footer-middle">
            <p className="footer-col-title">Seven days of meals, made for you.</p>
            <div>
              <div className="footer-col-title">Product</div>
              <ul className="footer-links">
                <li><a href="#meal-plans">Meal Plans</a></li>
                <li><a href="#how-it-works">How it works</a></li>
                <li><a href="#grocery-list">Grocery list</a></li>
              </ul>
            </div>
            <div>
              <div className="footer-col-title">Account</div>
              <ul className="footer-links">
                <li><Link to="/signup">Get started</Link></li>
                <li><Link to="/login">Sign in</Link></li>
              </ul>
            </div>
          </div>
          <div className="footer-bottom"><div>© {new Date().getFullYear()} DietX</div></div>
        </div>
      </footer>
    </div>
  )
}
