import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { highlightsOf } from '../lib/insights'
import { dayTotals } from '../lib/nutrition'
import Art from './Art'
import { Icon } from './ui'

const kcal = (value) => value.toLocaleString('en-US')
const minutesOf = (meal) => Number.parseInt(meal.prepTime, 10) || 0
const lower = (value) => String(value ?? '').toLowerCase()

// A week on one page: days across, meals down. On a phone each day is a list.
// `first` is where these days start in the whole plan; meals are named by plan day and meal number.
export default function Board({ days, first = 0, dates, goal, today = -1, hits = [], disabled, onOpen, onSwap, onTrade, canSwap, ideasOnly = false }) {
  const [over, setOver] = useState('')
  const [earlier, setEarlier] = useState(false)
  const [picked, setPicked] = useState('')
  const board = useRef(null)
  const groups = highlightsOf(days)
  const lit = groups.find((group) => group.label === picked)?.at
  const types = days[0]?.meals.map((meal) => lower(meal.type)) ?? []
  // Meals can sit under shared labels only when every day has the same ones.
  const even = days.every((day) => day.meals.length === types.length && day.meals.every((meal, m) => lower(meal.type) === types[m]))
  const past = days.filter((_, i) => first + i < today).length

  // On a phone, earlier days are tucked away until someone goes to one.
  const jump = (i) => {
    if (first + i < today) flushSync(() => setEarlier(true))
    board.current.children[i].scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
  }

  const drop = (e, day, meal) => {
    e.preventDefault()
    setOver('')
    const [from, m] = e.dataTransfer.getData('text/plain').split('-').map(Number)
    if (m === meal && from !== day) onTrade(from, day, meal)
  }

  return (
    <>
    {!ideasOnly && groups.length > 0 && (
      <div className="finds" role="group" aria-label="Highlight meals">
        {groups.map(({ label, at }) => <button type="button" key={label} className="find" aria-pressed={picked === label} onClick={() => setPicked(picked === label ? '' : label)}><b>{at.length}</b> {label}</button>)}
      </div>
    )}
    <div className="strip jump" role="group" aria-label="Go to a day">
      {days.map((day, i) => <button type="button" key={i} aria-label={`Go to ${day.day}`} className={first + i === today ? 'is-today' : ''} onClick={() => jump(i)}><span>{String(day.day).slice(0, 3)}</span>{dates?.[i] && <b>{Number.parseInt(dates[i], 10)}</b>}</button>)}
    </div>
    <div className={`week ${even ? '' : 'is-uneven'} ${dates ? '' : 'is-undated'} ${earlier ? 'show-past' : ''}`}>
      {past > 0 && !earlier && <button type="button" className="text-btn earlier" onClick={() => setEarlier(true)}>Show earlier days</button>}
      {even && <div className="times" aria-hidden="true">{types.map((type, i) => <p key={i}><span className="cap">{type}</span></p>)}</div>}
      <div ref={board} className="board" style={{ '--days': Math.max(days.length, 3), '--meals': Math.max(...days.map((day) => day.meals.length), 1) }}>
        {days.map((day, i) => {
          const index = first + i
          const totals = dayTotals(day)
          return (
            <section key={i} className={`day ${index === today ? 'is-today' : ''} ${index < today ? 'is-past' : ''}`} aria-label={day.day}>
              <header>
                <h3>{day.day} {(index === today || dates?.[i]) && <small className={dates?.[i] ? 'unseen' : undefined}>{index === today ? 'Today' : dates[i]}</small>}</h3>
                {dates?.[i] && <i className="date" aria-hidden="true">{Number.parseInt(dates[i], 10)}</i>}
                {ideasOnly ? <p>{day.meals.length} {day.meals.length === 1 ? 'meal idea' : 'meal ideas'}</p> : <><p><b>{kcal(totals.calories)}</b> kcal</p>
                <p>{totals.protein}{goal?.protein ? <span> of {goal.protein}</span> : ''}g protein</p></>}
              </header>
              {day.meals.map((meal, m) => {
                const id = `${index}-${m}`
                return (
                  <div
                    key={m} className={`tile ${meal.out ? 'is-out' : ''} ${hits.includes(id) ? 'is-hit' : ''} ${over === id ? 'is-over' : ''} ${lit ? (lit.includes(`${i}-${m}`) ? 'is-lit' : 'is-dim') : ''}`} draggable={Boolean(onTrade)}
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', id)} onDragLeave={() => setOver('')}
                    onDragOver={onTrade && ((e) => { e.preventDefault(); setOver(id) })} onDrop={onTrade && ((e) => drop(e, index, m))}
                  >
                    <button type="button" className="tile-open" onClick={() => onOpen(index, m)}>
                      <span className="tile-type cap">{lower(meal.type)}</span>
                      <b>{meal.out ? 'Eating out' : meal.name}</b>
                      {!meal.out && <Art meal={meal} />}
                      {meal.allergens && !meal.out ? <span className="warn">Check allergens</span> : <span className="tile-kcal">{meal.out ? '' : `${kcal(meal.calories)} kcal`}{!meal.out && minutesOf(meal) > 0 && <i>{minutesOf(meal)} min</i>}</span>}
                    </button>
                    {!meal.out && onSwap && (!canSwap || canSwap(index)) && <button type="button" className="swap" aria-label={`Swap ${meal.name}`} title="Swap this meal" disabled={disabled} onClick={() => onSwap(index, m)}><Icon name="swap" /><span>Swap</span></button>}
                  </div>
                )
              })}
            </section>
          )
        })}
      </div>
    </div>
    </>
  )
}

// The shape of the board, while a week is being written or when there is none yet
export function BoardShape({ days = 7, meals = 3, writing }) {
  return (
    <div className={`shape ${writing ? 'is-writing' : ''}`} style={{ '--days': days }} aria-hidden="true">
      {Array.from({ length: days * meals }, (_, i) => <i key={i} style={{ animationDelay: `${(i % days) * 0.22 + Math.floor(i / days) * 0.12}s` }} />)}
    </div>
  )
}
