import { useState } from 'react'
import { byAisle, forPeople } from '../lib/groceries'
import { usePeople, useTicks } from '../lib/ticks'
import { Icon } from './ui'

// The amount is part of the tick, so an item is unticked when a swap changes how much you need.
const tickOf = (item) => `${item.item} ${item.amount ?? ''}`.trim()

const STAPLES = 'Oils, spices and extras'

export default function Groceries({ items: list, planId, week = 0, preview, fixedPeople }) {
  const [people, setPeople] = usePeople(planId)
  const items = list.map(item => ({ ...item, amount: forPeople(item.amount, fixedPeople ? 1 : people) }))
  const [ticked, toggle] = useTicks(planId, week ? `bought-${week}` : 'bought')
  const [copied, setCopied] = useState('')
  const left = items.filter(item => !ticked.includes(tickOf(item)))

  const share = async () => {
    const text = left.map(item => [item.item, item.amount].filter(Boolean).join(' ')).join('\n')
    try {
      if (navigator.share) await navigator.share({ title: 'Groceries', text })
      else {
        await navigator.clipboard.writeText(text)
        setCopied('Copied')
        setTimeout(() => setCopied(''), 2000)
      }
    } catch (err) {
      if (err.name !== 'AbortError') setCopied('Could not share')
    }
  }

  const bought = items.length - left.length
  const line = (item) => (
    <li key={tickOf(item)}>
      <label>
        <input type="checkbox" checked={ticked.includes(tickOf(item))} onChange={() => toggle(tickOf(item))} />
        <span>{item.item}{item.amount && <small className="amount">{item.amount}</small>}</span>
      </label>
    </li>
  )

  return (
    <section className="groceries" aria-label="Weekly grocery list">
      <div className="grocery-top">
        <p role="status">{left.length > 0 ? <><strong>{left.length}</strong> to buy{bought > 0 && `, ${bought} in the basket`}</> : 'Everything is bought'}</p>
        {!preview && (
          <div className="grocery-tools">
            {!fixedPeople && <div className="stepper" role="group" aria-label="Cooking for">
              <button type="button" className="round" aria-label="Fewer people" disabled={people <= 1} onClick={() => setPeople(people - 1)}><Icon name="minus" /></button>
              <span aria-live="polite">{people === 1 ? 'For 1' : `For ${people}`}</span>
              <button type="button" className="round" aria-label="More people" disabled={people >= 6} onClick={() => setPeople(people + 1)}><Icon name="plus" /></button>
            </div>}
            {fixedPeople && <span className="muted">For 1 · Pantry plan</span>}
            {left.length > 0 && <button type="button" className="text-btn" onClick={share}><Icon name="share" />{copied || 'Share list'}</button>}
          </div>
        )}
        <i className="bought" aria-hidden="true"><b style={{ width: `${(bought / (items.length || 1)) * 100}%` }} /></i>
      </div>
      {byAisle(left).map(([aisle, group]) => (aisle === STAPLES && !preview ? (
        <details key={aisle} className="aisle">
          <summary><h3>You may have these already</h3><span>{group.length}</span><Icon name="down" /></summary>
          <ul>{group.map(line)}</ul>
        </details>
      ) : (
        <div key={aisle} className="aisle"><h3>{aisle}</h3><ul>{group.map(line)}</ul></div>
      )))}
      {bought > 0 && (
        <details className="aisle is-bought">
          <summary><h3>In the basket</h3><span>{bought}</span><Icon name="down" /></summary>
          <ul>{items.filter(item => ticked.includes(tickOf(item))).map(line)}</ul>
        </details>
      )}
    </section>
  )
}
