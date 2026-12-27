import { useEffect, useRef, useState } from 'react'
import { example } from '../lib/example'
import { groceriesOf } from '../lib/plan'
import Art from './Art'
import { Totals } from './DayView'
import Scene from './Scene'
import { Icon } from './ui'

const lunch = example.days[1].meals[1]
const others = [example.days[3].meals[1], example.days[5].meals[1]]
const recipe = ['Fry the onion with cumin until golden.', 'Add tomato, capsicum and haldi. Cook until soft.', 'Crumble in the paneer and stir for 3 minutes.', 'Serve hot with two phulkas.']
const Chat = ({ ask, reply }) => <div className="glass tour-chat"><p>{ask}</p><p>{reply}</p></div>

const stops = [
  ['Decide', 'Say your goal, or the macros you already follow.', 'plan', () => (
    <><Chat ask="1,850 kcal, high protein, no beetroot" reply="Got it. Here’s what every day will add up to." /><div className="glass"><Totals totals={example.target} /></div></>
  )],
  ['Adjust', 'Trade any dish for another that still fits your day.', 'board', () => (
    <><Chat ask="Something else for Tuesday lunch?" reply="Two that fit just as well." />
      <div className="glass tour-swap"><p><Art meal={lunch} /><s>{lunch.name}</s></p>{others.map((meal) => <p key={meal.name}><Art meal={meal} /><span>{meal.name}</span><Icon name="swap" /></p>)}</div></>
  )],
  ['Shop', 'One list for the whole week, sorted by aisle.', 'shelf', () => (
    <><Chat ask="What do I need to buy?" reply="Here’s the start of your list, with exact amounts." /><div className="glass"><ul className="rows">{groceriesOf(example, 0).slice(0, 6).map(({ item, amount }) => <li key={item}><span>{item}</span><span>{amount}</span></li>)}</ul></div></>
  )],
  ['Cook', 'Ask for a recipe only when you’re in the kitchen.', 'pan', () => (
    <><Chat ask="How do I make the paneer bhurji?" reply="Here’s how, one step at a time." /><div className="glass"><h3>{lunch.name}</h3><ol className="steps">{recipe.map((step) => <li key={step}>{step}</li>)}</ol></div></>
  )],
]

// Goes round once by itself while it is in view, and stops for good as soon as someone takes over.
export default function WeekTour() {
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const box = useRef(null)
  const done = useRef(window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => setPlaying(entry.isIntersecting && !done.current), { threshold: 0.5 })
    watch.observe(box.current)
    return () => watch.disconnect()
  }, [])
  useEffect(() => {
    if (!playing) return undefined
    const timer = setTimeout(() => {
      if (at === stops.length - 1) { done.current = true; setPlaying(false) }
      setAt((at + 1) % stops.length)
    }, 5000)
    return () => clearTimeout(timer)
  }, [playing, at])
  const stop = () => { done.current = true; setPlaying(false) }
  const Now = stops[at][3]

  return (
    <div className="tour" ref={box} onPointerEnter={stop} onFocus={stop}>
      <div className="tour-tabs" role="group" aria-label="Your week">
        {stops.map(([name, text], i) => (
          <button type="button" key={name} aria-pressed={at === i} className={playing && at === i ? 'is-playing' : ''} onClick={() => { stop(); setAt(i) }}><b>{name}</b><span>{text}</span></button>
        ))}
      </div>
      <div className="tour-stage">
        {stops.map(([name, , scene], i) => <div key={name} className="tour-scene" data-on={at === i}><Scene name={scene} /></div>)}
        <div className="tour-in" key={at}><Now /></div>
      </div>
    </div>
  )
}
