import { useState } from 'react'
import { byAisle, forPeople } from '../lib/groceries'
import { usePeople, useTicks } from '../lib/ticks'
import { Icon } from './ui'

// The amount is part of the tick, so an item is unticked when a swap changes how much you need.
const tickOf = (item) => `${item.item} ${item.amount ?? ''}`.trim()

export default function Groceries({ items: list, planId, preview }) {
  const [people, setPeople] = usePeople(planId)
  const items = list.map(item => ({ ...item, amount: forPeople(item.amount, people) }))
  const [ticked, toggle] = useTicks(planId, 'bought')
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

  return (
    <section className="groceries" aria-label="Weekly grocery list">
      {!preview && (
        <div className="people">
          <p id="people">Cooking for</p>
          <div className="tabs" role="group" aria-labelledby="people">{[1, 2, 3, 4, 5, 6].map(n => <button type="button" key={n} aria-pressed={people === n} aria-label={n === 1 ? '1 person' : `${n} people`} onClick={() => setPeople(n)}>{n}</button>)}</div>
        </div>
      )}
      <div className="grocery-count">
        <p role="status">{left.length > 0 ? <><strong>{left.length}</strong> left to buy</> : 'Everything is bought'}</p>
        {!preview && left.length > 0 && <button type="button" className="text-btn" onClick={share}><Icon name="share" />{copied || 'Share list'}</button>}
      </div>
      <div className="grocery-bar" aria-hidden="true"><i style={{ width: `${(1 - left.length / Math.max(items.length, 1)) * 100}%` }} /></div>
      {byAisle(items).map(([aisle, group]) => (
        <div key={aisle} className="aisle">
          <h3>{aisle}</h3>
          <ul className="card">
            {group.map((item, i) => (
              <li key={i}>
                <label>
                  <input type="checkbox" checked={ticked.includes(tickOf(item))} onChange={() => toggle(tickOf(item))} />
                  <span>{item.item}</span>
                  {item.amount && <span className="amount">{item.amount}</span>}
                </label>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}
