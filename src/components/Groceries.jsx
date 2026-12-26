import { useState } from 'react'

export default function Groceries({ items }) {
  const [ticked, setTicked] = useState([])
  const toggle = (i) => setTicked(prev => prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i])
  return (
    <section className="groceries" aria-label="Weekly grocery list">
      <p className="grocery-count"><span><strong>{items.length - ticked.length}</strong> left to buy</span><span>{ticked.length} of {items.length}</span></p>
      <ul className="card">
        {items.map((item, i) => (
          <li key={i}>
            <label>
              <input type="checkbox" checked={ticked.includes(i)} onChange={() => toggle(i)} />
              <span>{item.item}</span>
              {item.amount && <span className="amount">{item.amount}</span>}
            </label>
          </li>
        ))}
      </ul>
    </section>
  )
}
