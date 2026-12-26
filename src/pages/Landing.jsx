import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Icon, MacroChips } from '../components/ui'
import './Landing.css'

// Sample meals for the preview. Real plans are written by the AI.
const SAMPLES = {
  indian: {
    meals: [
      {
        type: 'Breakfast',
        time: '15 min',
        name: 'Moong Dal Chilla with Paneer Stuffing',
        p: 26, c: 32, f: 9, cal: 313,
        instructions: 'Blend soaked moong dal with ginger and green chilli, spread thin on a hot tawa, and fold with spiced crumbled paneer.',
        ingredients: ['Yellow moong dal 60g', 'Low-fat paneer 60g', 'Onion 35g', 'Ghee 5g'],
        alt: {
          type: 'Breakfast',
          time: '12 min',
          name: 'Besan Chilla with Hung Curd',
          p: 24, c: 28, f: 11, cal: 307,
          instructions: 'Whisk besan with chopped onion, ajwain, and turmeric; cook crisp on a lightly greased tawa and serve with spiced hung curd.',
          ingredients: ['Besan 60g', 'Hung curd 100g', 'Onion 40g', 'Ghee 5g']
        }
      },
      {
        type: 'Lunch',
        time: '20 min',
        name: 'Palak Dal with Jeera Rice',
        p: 28, c: 58, f: 10, cal: 434,
        instructions: 'Simmer toor dal with chopped palak and a light garlic-jeera tadka; serve over steamed basmati rice with a side of curd.',
        ingredients: ['Toor dal 60g', 'Spinach 100g', 'Basmati rice 65g', 'Curd 100g'],
        alt: {
          type: 'Lunch',
          time: '20 min',
          name: 'Soya Pulao with Cucumber Raita',
          p: 36, c: 54, f: 10, cal: 450,
          instructions: 'Pressure-cook soaked soya chunks and basmati rice with jeera and garam masala; serve alongside chilled cucumber raita.',
          ingredients: ['Soya chunks 55g', 'Basmati rice 65g', 'Curd 120g', 'Cucumber 80g']
        }
      }
    ]
  },
  western: {
    meals: [
      {
        type: 'Breakfast',
        time: '8 min',
        name: 'Greek Yogurt, Berry & Oat Bowl',
        p: 24, c: 42, f: 8, cal: 336,
        instructions: 'Layer thick Greek yogurt with rolled oats, mixed berries, and a light drizzle of honey.',
        ingredients: ['Greek yogurt 180g', 'Rolled oats 40g', 'Mixed berries 80g', 'Honey 10g'],
        alt: {
          type: 'Breakfast',
          time: '10 min',
          name: 'Scrambled Eggs on Sourdough Toast',
          p: 23, c: 28, f: 13, cal: 321,
          instructions: 'Soft-scramble three eggs with chives and black pepper; serve over toasted sourdough with halved cherry tomatoes.',
          ingredients: ['Eggs 150g', 'Sourdough bread 55g', 'Cherry tomatoes 70g', 'Olive oil 5g']
        }
      },
      {
        type: 'Lunch',
        time: '20 min',
        name: 'Lemon Herb Chicken & Quinoa Salad',
        p: 42, c: 44, f: 12, cal: 452,
        instructions: 'Pan-sear lemon-marinated chicken breast and toss with cooked quinoa, cucumber, and baby spinach.',
        ingredients: ['Chicken breast 160g', 'Quinoa 60g', 'Cucumber 90g', 'Olive oil 8g'],
        alt: {
          type: 'Lunch',
          time: '15 min',
          name: 'Turkey & Avocado Whole-Grain Wrap',
          p: 34, c: 42, f: 14, cal: 430,
          instructions: 'Layer sliced roast turkey, mashed avocado, spinach, and mustard inside a warm whole-grain tortilla.',
          ingredients: ['Roast turkey 130g', 'Whole-grain wrap 65g', 'Avocado 55g', 'Spinach 40g']
        }
      }
    ]
  }
}

const swapReasons = ['Too time-consuming', "Don't have ingredients", 'Dislike this dish']

function PlanPreview() {
  const [cuisine, setCuisine] = useState('indian')
  const [openDrawer, setOpenDrawer] = useState(-1)
  const [swapped, setSwapped] = useState({})

  const meals = SAMPLES[cuisine].meals.map((meal, i) => (swapped[`${cuisine}-${i}`] ? meal.alt : meal))
  const total = (key) => meals.reduce((sum, meal) => sum + meal[key], 0)

  const pickCuisine = (id) => {
    setCuisine(id)
    setOpenDrawer(-1)
  }
  const swapMeal = (i) => {
    const key = `${cuisine}-${i}`
    setSwapped(prev => ({ ...prev, [key]: !prev[key] }))
    setOpenDrawer(-1)
  }

  return (
    <div className="preview-shell" role="group" aria-label="Interactive DietX meal plan preview">
      <div className="preview-screen">
        <div className="preview-bar">
          <span className="preview-day">Monday</span>
          <div className="cuisine-toggle" role="group" aria-label="Sample cuisine style">
            {['indian', 'western'].map(id => (
              <button type="button" key={id} className={`cuisine-tab ${cuisine === id ? 'is-active' : ''}`} aria-pressed={cuisine === id} onClick={() => pickCuisine(id)}>
                {id === 'indian' ? 'Indian' : 'Western'}
              </button>
            ))}
          </div>
        </div>

        <MacroChips label="Sample day totals" protein={total('p')} carbs={total('c')} fat={total('f')} calories={total('cal')} />
        <div className="meal-list" aria-live="polite">
          {meals.map((meal, i) => (
            <article className="meal-card" key={i}>
              <div className="meal-top">
                <div>
                  <div className="meal-type-time">{meal.type} · {meal.time}</div>
                  <h3 className="meal-name">{meal.name}</h3>
                </div>
                <button type="button" className="swap-btn" aria-expanded={openDrawer === i} aria-label={`Swap ${meal.name}`} onClick={() => setOpenDrawer(openDrawer === i ? -1 : i)}>
                  <Icon name="swap" small />
                  <span>Swap</span>
                </button>
              </div>
              <MacroChips protein={meal.p} carbs={meal.c} fat={meal.f} calories={meal.cal} />
              <p className="meal-instructions">{meal.instructions}</p>
              <div className="ingredients-list">
                {meal.ingredients.map(item => <span className="ing-pill" key={item}>{item}</span>)}
              </div>
              <div className={`swap-drawer ${openDrawer === i ? 'is-open' : ''}`}>
                <div className="swap-drawer-label">Why swap this meal?</div>
                <div className="reason-chips">
                  {swapReasons.map(reason => (
                    <button type="button" className="reason-chip" key={reason} onClick={() => swapMeal(i)}>{reason}</button>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function Landing() {
  return (
    <div className="landing">
    <header className="topbar">
      <div className="container topbar-inner">
        <Link to="/" className="wordmark">DietX</Link>
        <nav className="nav-links" aria-label="Main navigation">
          <a href="#how-it-works">How it works</a>
          <a href="#features">What&apos;s inside</a>
          <a href="#cuisines">Cuisines</a>
        </nav>
        <div className="nav-actions">
          <Link to="/login" className="signin-link">Sign in</Link>
          <Link to="/signup" className="pill-btn pill-primary pill-btn-sm">Get started</Link>
        </div>
      </div>
    </header>

    <main>

      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="eyebrow">AI-Powered 7-Day Meal Planner</span>
            <div className="title-wrap">
              <h1 className="hero-title">Your 7-day meal plan, built around you.</h1>
            </div>
            <p className="hero-summary">
              Answer five short steps and DietX writes a full week of meals—complete with calories, protein, carbs, fat, ingredients in grams, short cooking steps, and a weekly grocery list.
            </p>
            <div className="hero-actions">
              <Link to="/signup" className="pill-btn pill-primary">Get started</Link>
              <Link to="/login" className="signin-link">Already have an account? Sign in</Link>
            </div>
            <p className="hero-auth-note">Create an account with Google or with email and password.</p>
          </div>

          <PlanPreview />
        </div>
      </section>

      <section className="section" id="how-it-works">
        <div className="container">
          <div className="section-header">
            <span className="eyebrow">How it works</span>
            <h2 className="section-title">Five short steps to your week.</h2>
            <p className="section-subtitle">
              Tell DietX how you actually eat, cook, and shop. Your plan is written from scratch around your answers.
            </p>
          </div>

          <div className="steps-grid">
            <article className="step-card">
              <div className="step-num">01</div>
              <h3 className="step-title">Stats &amp; goals</h3>
              <p className="step-desc">Your age, height and weight, and whether you want to lose weight, maintain, or gain muscle.</p>
            </article>

            <article className="step-card">
              <div className="step-num">02</div>
              <h3 className="step-title">Lifestyle &amp; cooking time</h3>
              <p className="step-desc">How active you are, how many meals you eat each day, and how long you have to cook each one.</p>
            </article>

            <article className="step-card">
              <div className="step-num">03</div>
              <h3 className="step-title">Foods you love &amp; dislike</h3>
              <p className="step-desc">Keep your favourite dishes in the week and leave out ingredients you never want to see.</p>
            </article>

            <article className="step-card">
              <div className="step-num">04</div>
              <h3 className="step-title">Diet type &amp; allergies</h3>
              <p className="step-desc">Vegetarian, vegan, keto, paleo, Mediterranean, or no restrictions, plus any allergies to avoid.</p>
            </article>

            <article className="step-card">
              <div className="step-num">05</div>
              <h3 className="step-title">Health &amp; budget</h3>
              <p className="step-desc">Note any health conditions and your weekly grocery budget so every meal stays practical.</p>
            </article>
          </div>
        </div>
      </section>

      <section className="section" id="features">
        <div className="container">
          <div className="section-header">
            <span className="eyebrow">What&apos;s inside</span>
            <h2 className="section-title">Everything you need to cook the week.</h2>
            <p className="section-subtitle">
              No guesswork, no vague portions. Every day is laid out clearly so you can shop once and cook without friction.
            </p>
          </div>

          <div className="features-grid">

            <article className="feature-card">
              <div>
                <div className="feature-head">
                  <span className="feature-icon" aria-hidden="true">
                    <Icon name="chart" />
                  </span>
                  <h3 className="feature-title">Macros, grams &amp; short steps</h3>
                </div>
                <p className="feature-desc">
                  Every meal shows calories, protein, carbs, and fat alongside exact ingredient weights in grams and brief, clear cooking steps.
                </p>
              </div>
              <div>
                <div className="meal-macros" style={{ marginBottom: 10 }}>
                  <span className="chip chip-p">P 26g</span>
                  <span className="chip chip-c">C 32g</span>
                  <span className="chip chip-f">F 9g</span>
                  <span className="chip chip-cal">313 kcal</span>
                </div>
                <div className="ingredients-list">
                  <span className="ing-pill">Yellow moong dal 60g</span>
                  <span className="ing-pill">Low-fat paneer 60g</span>
                  <span className="ing-pill">Onion 35g</span>
                  <span className="ing-pill">Ghee 5g</span>
                </div>
              </div>
            </article>

            <article className="feature-card">
              <div>
                <div className="feature-head">
                  <span className="feature-icon" aria-hidden="true">
                    <Icon name="swap" />
                  </span>
                  <h3 className="feature-title">Swap any meal—and say why</h3>
                </div>
                <p className="feature-desc">
                  Don&apos;t feel like a dish? Swap that single meal without regenerating the whole week, and tell DietX why so the replacement fits better.
                </p>
              </div>
              <div className="reason-chips">
                <span className="ing-pill">Too time-consuming</span>
                <span className="ing-pill">Don&apos;t have ingredients</span>
                <span className="ing-pill">Too heavy</span>
              </div>
            </article>

            <article className="feature-card">
              <div>
                <div className="feature-head">
                  <span className="feature-icon" aria-hidden="true">
                    <Icon name="bag" />
                  </span>
                  <h3 className="feature-title">Weekly grocery list</h3>
                </div>
                <p className="feature-desc">
                  All seven days combined into one tidy shopping list with total quantities, so you can shop once for the week and check items off as you go.
                </p>
              </div>
              <div className="mini-grocery">
                <ul className="mini-grocery-list">
                  <li className="mini-grocery-item">
                    <label className="grocery-check-label"><input type="checkbox" className="grocery-check" defaultChecked /><span>Low-fat paneer</span></label>
                    <span className="grocery-qty">650 g</span>
                  </li>
                  <li className="mini-grocery-item">
                    <label className="grocery-check-label"><input type="checkbox" className="grocery-check" /><span>Yellow moong dal</span></label>
                    <span className="grocery-qty">350 g</span>
                  </li>
                  <li className="mini-grocery-item">
                    <label className="grocery-check-label"><input type="checkbox" className="grocery-check" /><span>Spinach (palak)</span></label>
                    <span className="grocery-qty">400 g</span>
                  </li>
                </ul>
              </div>
            </article>

            <article className="feature-card">
              <div>
                <div className="feature-head">
                  <span className="feature-icon" aria-hidden="true">
                    <Icon name="save" />
                  </span>
                  <h3 className="feature-title">Save plans &amp; export PDF</h3>
                </div>
                <p className="feature-desc">
                  Save any 7-day plan to your account to come back to later, or export it as a clean PDF to print for the fridge or share with your kitchen.
                </p>
              </div>
              <div className="mini-actions">
                <span className="mini-pill mini-pill-dark">
                  <Icon name="save" small />
                  Save plan
                </span>
                <span className="mini-pill mini-pill-outline">
                  <Icon name="download" small />
                  Export PDF
                </span>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="section" id="cuisines">
        <div className="container">
          <div className="section-header">
            <span className="eyebrow">Cuisines</span>
            <h2 className="section-title">Indian home cooking and Western food.</h2>
            <p className="section-subtitle">
              Whether your kitchen runs on dal, sabzi, paneer, and phulkas—or oats, grilled bowls, and pasta—DietX plans with familiar ingredients you actually cook at home.
            </p>
          </div>

          <div className="cuisine-grid">
            <div className="cuisine-box">
              <div className="cuisine-label">Indian Home Cooking</div>
              <ul className="cuisine-dishes">
                <li className="cuisine-dish">
                  <div>
                    <div className="cuisine-dish-name">Moong Dal Chilla with Paneer Stuffing</div>
                    <div className="cuisine-dish-meta">Breakfast · 15 min</div>
                  </div>
                  <span className="chip chip-cal">313 kcal</span>
                </li>
                <li className="cuisine-dish">
                  <div>
                    <div className="cuisine-dish-name">Palak Dal with Jeera Rice &amp; Curd</div>
                    <div className="cuisine-dish-meta">Lunch · 20 min</div>
                  </div>
                  <span className="chip chip-cal">434 kcal</span>
                </li>
                <li className="cuisine-dish">
                  <div>
                    <div className="cuisine-dish-name">Tawa Chicken Tikka &amp; Sautéed Bhindi</div>
                    <div className="cuisine-dish-meta">Dinner · 20 min</div>
                  </div>
                  <span className="chip chip-cal">348 kcal</span>
                </li>
              </ul>
            </div>

            <div className="cuisine-box">
              <div className="cuisine-label">Western Food</div>
              <ul className="cuisine-dishes">
                <li className="cuisine-dish">
                  <div>
                    <div className="cuisine-dish-name">Greek Yogurt, Berry &amp; Oat Bowl</div>
                    <div className="cuisine-dish-meta">Breakfast · 8 min</div>
                  </div>
                  <span className="chip chip-cal">336 kcal</span>
                </li>
                <li className="cuisine-dish">
                  <div>
                    <div className="cuisine-dish-name">Lemon Herb Chicken &amp; Quinoa Salad</div>
                    <div className="cuisine-dish-meta">Lunch · 20 min</div>
                  </div>
                  <span className="chip chip-cal">452 kcal</span>
                </li>
                <li className="cuisine-dish">
                  <div>
                    <div className="cuisine-dish-name">Pan-Seared Salmon &amp; Roasted Broccoli</div>
                    <div className="cuisine-dish-meta">Dinner · 18 min</div>
                  </div>
                  <span className="chip chip-cal">410 kcal</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="cta-box">
            <h2 className="cta-title">Plan your week in five steps.</h2>
            <p className="cta-desc">
              Create your account with Google or email and password to build, save, and export your personalised 7-day meal plan.
            </p>
            <div className="cta-actions">
              <Link to="/signup" className="pill-btn pill-primary">Get started</Link>
              <p className="cta-signin">
                Already have an account? <Link to="/login">Sign in</Link>
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>

    <footer className="footer">
      <div className="container footer-inner">
        <span className="wordmark">DietX</span>
        <div className="footer-links">
          <a href="#how-it-works">How it works</a>
          <a href="#features">What&apos;s inside</a>
          <a href="#cuisines">Cuisines</a>
          <Link to="/login">Sign in</Link>
          <Link to="/signup">Get started</Link>
        </div>
      </div>
    </footer>
    </div>
  )
}
