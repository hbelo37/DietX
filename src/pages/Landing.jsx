import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import DayView, { SwapSheet, WeekStrip } from '../components/DayView'
import { MacroRing } from '../components/Dial'
import { Icon, Logo } from '../components/ui'
import { sampleWeek } from '../lib/sampleWeek'
import dal from '../assets/bowls/dal.webp'
import greens from '../assets/bowls/greens.webp'
import grain from '../assets/bowls/grain.webp'
import beet from '../assets/bowls/beet.webp'
import yoghurt from '../assets/bowls/yoghurt.webp'
import hummus from '../assets/bowls/hummus.webp'
import kitchen from '../assets/photos/kitchen.webp'

const bowls = [
  { name: 'Dal tadka', src: dal, calories: 289, protein: 14, carbs: 38, fat: 9 },
  { name: 'Sesame broccoli', src: greens, calories: 242, protein: 11, carbs: 18, fat: 14 },
  { name: 'Quinoa and lentils', src: grain, calories: 348, protein: 17, carbs: 52, fat: 8 },
  { name: 'Beetroot poriyal', src: beet, calories: 168, protein: 4, carbs: 20, fat: 8 },
  { name: 'Jeera raita', src: yoghurt, calories: 147, protein: 9, carbs: 12, fat: 7 },
  { name: 'Hummus bowl', src: hummus, calories: 338, protein: 12, carbs: 32, fat: 18 },
]

const groceries = [['Paneer', '400g'], ['Toor dal', '350g'], ['Spinach', '300g'], ['Basmati rice', '500g'], ['Curd', '600g'], ['Chicken breast', '680g'], ['Eggs', '6'], ['Bhindi', '280g']]

function Hero() {
  const [index, setIndex] = useState(0)
  const [touched, setTouched] = useState(false)
  const bowl = bowls[index]

  useEffect(() => {
    if (touched || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => setIndex(i => (i + 1) % bowls.length), 4200)
    return () => clearInterval(timer)
  }, [touched])

  return (
    <section className="hero">
      <div className="hero-copy">
        <h1>Seven days of food, built around you</h1>
        <p>Tell DietX your body, your goals and the food you love. AI writes the whole week, measured to the gram.</p>
        <Link to="/signup" className="btn btn-lg">Build my week</Link>
      </div>
      <div className="hero-plate">
        <MacroRing macros={bowl} width={3.4}>
          {bowls.map((b, i) => <img key={b.name} src={b.src} alt={i === index ? b.name : ''} className={i === index ? 'is-on' : ''} />)}
        </MacroRing>
        <dl className="hero-data">
          <div><dt>{bowl.name}</dt><dd>{bowl.calories}<small>kcal</small></dd></div>
          {['protein', 'carbs', 'fat'].map(key => <div key={key} className={`dot ${key}`}><dt>{key}</dt><dd>{bowl[key]}<small>g</small></dd></div>)}
        </dl>
      </div>
      <div className="hero-picker" role="group" aria-label="Choose a bowl">
        {bowls.map((b, i) => <button type="button" key={b.name} aria-label={b.name} aria-pressed={i === index} onClick={() => { setTouched(true); setIndex(i) }}><img src={b.src} alt="" /></button>)}
      </div>
    </section>
  )
}

// The real plan screen, running on an example week
function TryIt() {
  const [week, setWeek] = useState(sampleWeek)
  const [index, setIndex] = useState(0)
  const [swap, setSwap] = useState(null)
  const day = week[index]

  const doSwap = () => {
    const used = new Set(day.meals.map(m => m.name))
    const choices = sampleWeek.flatMap(d => d.meals).filter(m => m.type === swap.type && !used.has(m.name))
    const replacement = choices[(index + 1) % choices.length]
    setWeek(week.map((d, i) => i === index ? { ...d, meals: d.meals.map(m => m.name === swap.name ? replacement : m) } : d))
    setSwap(null)
  }

  return (
    <section className="try" id="week">
      <div className="section-head">
        <h2>This is the app. Go on, use it.</h2>
        <p>Pick a day. Tap a slice of the plate. Swap a meal you don&apos;t fancy.</p>
      </div>
      <div className="try-screen">
        <WeekStrip days={week} index={index} onPick={setIndex} />
        <DayView key={index} day={day} onSwap={setSwap} />
      </div>
      <p className="fine">Example week. Yours is written from your own answers.</p>
      {swap && <SwapSheet meal={swap} onClose={() => setSwap(null)} onSubmit={doSwap} />}
    </section>
  )
}

function Shopping() {
  const [ticked, setTicked] = useState([0, 2])
  const toggle = (i) => setTicked(prev => prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i])
  return (
    <section className="shopping" id="groceries">
      <div className="section-head">
        <h2>One shop.<br />The whole week.</h2>
        <p>Every ingredient across seven days, added up into one list. Tick it off in the aisle, or take it with you as a PDF.</p>
      </div>
      <ul className="receipt">
        {groceries.map(([item, amount], i) => <li key={item}><label><input type="checkbox" checked={ticked.includes(i)} onChange={() => toggle(i)} /><span>{item}</span><span className="amount">{amount}</span></label></li>)}
      </ul>
    </section>
  )
}

export default function Landing() {
  const root = useRef(null)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const page = root.current
    const move = () => page.style.setProperty('--scroll', window.scrollY)
    window.addEventListener('scroll', move, { passive: true })
    return () => window.removeEventListener('scroll', move)
  }, [])

  return (
    <div className="landing" ref={root}>
      <header className="bar">
        <Logo to="/" />
        <nav className="nav nav-site" aria-label="Primary"><a href="#week">The app</a><a href="#you">Made for you</a><a href="#groceries">Groceries</a></nav>
        <div className="bar-actions"><Link to="/login" className="text-link">Sign in</Link><Link to="/signup" className="btn">Get started</Link></div>
      </header>
      <main>
        <Hero />
        <TryIt />

        <section className="you" id="you">
          <h2>It starts with you, not a template</h2>
          <div className="you-grid">
            <article className="you-goal"><h3>Your goal sets the numbers</h3><p>Lose weight, gain muscle, hold steady, eat healthier, or have more energy.</p><div className="you-rings">{[bowls[2], bowls[1], bowls[0]].map(b => <MacroRing key={b.name} macros={b} width={6}><img src={b.src} alt="" /></MacroRing>)}</div></article>
            <article className="you-taste"><img src={beet} alt="" /><h3>Your taste sets the menu</h3><p>Rajma or risotto. Add what you love, and leave out what you don&apos;t.</p></article>
            <article className="you-allergy"><h3>Your allergies are respected</h3><p>They go into every plan and every swap. Always check labels too.</p><div className="pills" aria-hidden="true">{['Gluten', 'Dairy', 'Nuts', 'Soy', 'Sesame'].map((a, i) => <span key={a} className={`pill ${i === 2 || i === 4 ? 'is-out' : ''}`}>{a}</span>)}</div></article>
            <article className="you-time"><h3>Your evening sets the clock</h3><p>Fifteen minutes or an hour. Say how long you have to cook.</p><strong>15<small>min</small></strong></article>
          </div>
        </section>

        <section className="kitchen" aria-label="Home cooking">
          <img src={kitchen} alt="A person in a rust-coloured jumper preparing a salad in a warm wooden kitchen" />
          <h2>Food you would cook anyway. Just measured.</h2>
        </section>

        <Shopping />

        <section className="closing">
          <div className="closing-bowls" aria-hidden="true">{[greens, dal, beet].map(src => <img key={src} src={src} alt="" />)}</div>
          <h2>What will you eat on Monday?</h2>
          <Link to="/signup" className="btn btn-lg">Build my week<Icon name="next" /></Link>
        </section>
      </main>
      <footer className="site-foot">
        <Logo to="/" />
        <nav aria-label="Footer"><a href="#week">The app</a><a href="#you">Made for you</a><a href="#groceries">Groceries</a><Link to="/login">Sign in</Link></nav>
        <p>© {new Date().getFullYear()} DietX. Meal ideas, not medical advice.</p>
      </footer>
    </div>
  )
}
