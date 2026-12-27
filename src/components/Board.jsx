import { useState } from 'react'
import { dayTotals } from '../lib/nutrition'
import Art from './Art'
import { Icon } from './ui'

const kcal = (value) => value.toLocaleString('en-US')
const lower = (value) => String(value ?? '').toLowerCase()

// A week on one page: days across, meals down. On a phone each day is a list.
// `first` is where these days start in the whole plan; meals are named by plan day and meal number.
export default function Board({ days, first = 0, dates, goal, today = -1, hits = [], disabled, onOpen, onSwap, onTrade }) {
  const [over, setOver] = useState('')
  const [earlier, setEarlier] = useState(false)
  const types = days[0]?.meals.map((meal) => lower(meal.type)) ?? []
  // Meals can sit under shared labels only when every day has the same ones.
  const even = days.every((day) => day.meals.length === types.length && day.meals.every((meal, m) => lower(meal.type) === types[m]))
  const past = days.filter((_, i) => first + i < today).length

  const drop = (e, day, meal) => {
    e.preventDefault()
    setOver('')
    const [from, m] = e.dataTransfer.getData('text/plain').split('-').map(Number)
    if (m === meal && from !== day) onTrade(from, day, meal)
  }

  return (
    <div className={`week ${even ? '' : 'is-uneven'} ${earlier ? 'show-past' : ''}`}>
      {past > 0 && !earlier && <button type="button" className="text-btn earlier" onClick={() => setEarlier(true)}>Show earlier days</button>}
      {even && <div className="times" aria-hidden="true"><i />{types.map((type, i) => <span key={i} className="cap">{type}</span>)}</div>}
      <div className="board" style={{ '--days': Math.max(days.length, 3), '--meals': Math.max(...days.map((day) => day.meals.length), 1) }}>
        {days.map((day, i) => {
          const index = first + i
          const totals = dayTotals(day)
          return (
            <section key={i} className={`day ${index === today ? 'is-today' : ''} ${index < today ? 'is-past' : ''}`} aria-label={day.day}>
              <header>
                <h3>{day.day} {index === today ? <small>Today</small> : dates?.[i] && <small>{dates[i]}</small>}</h3>
                <p>{kcal(totals.calories)} kcal</p>
                <p>{totals.protein}{goal?.protein ? ` of ${goal.protein}` : ''}g protein</p>
              </header>
              {day.meals.map((meal, m) => {
                const id = `${index}-${m}`
                return (
                  <div
                    key={m} className={`tile ${meal.out ? 'is-out' : ''} ${hits.includes(id) ? 'is-hit' : ''} ${over === id ? 'is-over' : ''}`} draggable={Boolean(onTrade)}
                    onDragStart={(e) => e.dataTransfer.setData('text/plain', id)} onDragLeave={() => setOver('')}
                    onDragOver={onTrade && ((e) => { e.preventDefault(); setOver(id) })} onDrop={onTrade && ((e) => drop(e, index, m))}
                  >
                    <button type="button" className="tile-open" onClick={() => onOpen(index, m)}>
                      <span className="tile-type cap">{lower(meal.type)}</span>
                      <b>{meal.out ? 'Eating out' : meal.name}</b>
                      {!meal.out && <Art meal={meal} />}
                      {meal.allergens && !meal.out ? <span className="warn">Check allergens</span> : <span className="tile-kcal">{meal.out ? '' : `${kcal(meal.calories)} kcal`}</span>}
                    </button>
                    {!meal.out && <button type="button" className="swap" aria-label={`Swap ${meal.name}`} title="Swap this meal" disabled={disabled} onClick={() => onSwap(index, m)}><Icon name="swap" /><span>Swap</span></button>}
                  </div>
                )
              })}
            </section>
          )
        })}
      </div>
    </div>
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
