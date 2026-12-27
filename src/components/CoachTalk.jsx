import { useState } from 'react'

// Three example conversations, written by us, to show what the coach is for
const talks = [
  ['Cooking', 'I’m out of curd. What can I use in this raita?', 'Whisk soft paneer with a splash of milk and a squeeze of lemon until it’s smooth. Salt it just before serving so the cucumber stays crisp.'],
  ['Hungry', 'I’m always hungry at four.', 'That usually means lunch was light on protein or fibre. Try roasted chana or a boiled egg around 3:30 today. Want me to make tomorrow’s lunch higher in protein?'],
  ['Off plan', 'Big dinner last night. Should I skip breakfast?', 'No need. One dinner doesn’t undo a week. Have your usual breakfast, drink some water and carry on with today’s plan.'],
]

export default function CoachTalk() {
  const [at, setAt] = useState(0)
  const [, ask, reply] = talks[at]
  return (
    <div className="card coach-talk">
      <div className="tabs" role="group" aria-label="Example conversations">{talks.map(([name], i) => <button type="button" key={name} aria-pressed={at === i} onClick={() => setAt(i)}>{name}</button>)}</div>
      <div key={at} className="thread" aria-live="polite">
        <div className="turn is-me"><p>{ask}</p></div>
        <div className="turn"><p>{reply}</p></div>
      </div>
      <p className="muted small">Example conversation</p>
    </div>
  )
}
