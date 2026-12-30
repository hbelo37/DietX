import { useState } from 'react'
import { postJson } from '../lib/api'
import { fullProfile, goals } from '../lib/answers'
import { careFor, withCare } from '../lib/care'
import { nextQuestion, problemWith, readReply, summaryOf } from '../lib/interview'
import { dailyTarget } from '../lib/target'
import CuisinePreference from './CuisinePreference'
import { Composer, Thread } from './Chat'

const THANKS = ['Got it.', 'Good to know.', 'Thanks.', 'Perfect.']
const ready = 'That’s all I need. Shall I write it?'

// Making a plan by talking to the coach. It fills in the same answers as the step-by-step screens.
export default function PlanChat({ answers, update, confirmed = [], signedIn, remembered, error, onMake, onDetails, onPantry }) {
  const [sure, setSure] = useState(confirmed)
  const question = nextQuestion(answers, sure)
  const [messages, setMessages] = useState(() => {
    const started = Boolean(answers.way)
    const hello = remembered ? 'Welcome back. I still have your answers from last time.' : started ? 'Let’s pick up where you left off.' : 'Hi, I’m your DietX coach. A few quick questions and I’ll write your meals.'
    return [{ from: 'coach', text: `${hello}\n\n${question ? question.ask : ready}` }]
  })
  const [chosen, setChosen] = useState(question?.chosen ?? [])
  const [waiting, setWaiting] = useState(false)
  const add = (...more) => setMessages((prev) => [...prev, ...more])

  const take = (said, { found, sure: now = [] }) => {
    const nextAnswers = { ...answers, ...found }
    const nextSure = [...sure, ...now]
    const next = nextQuestion(nextAnswers, nextSure)
    update(found)
    setSure(nextSure)
    setChosen(next?.chosen ?? [])
    // The same question again means something in the reply was missing, so no thanks yet.
    const { notes, unknown } = careFor(nextAnswers)
    const about = question.key === 'medicines' ? [...notes, unknown.length > 0 && `I have no food advice for ${unknown.join(' or ')}, so ask your pharmacist if any food matters.`] : question.key === 'supplements' ? notes.slice(careFor(answers).notes.length) : []
    const learned = about.filter(Boolean).map((note) => `${note}\n\n`).join('')
    const thanks = next?.key === question.key ? '' : `${THANKS[messages.length % THANKS.length]} ${learned}`
    add({ from: 'me', text: said, private: question.private }, { from: 'coach', private: question.private, text: next ? `${thanks}${next.ask}` : `${thanks}${ready}` })
  }

  const send = async (said) => {
    const read = question && readReply(question, said, answers)
    if (read) {
      const problem = problemWith(question, read.found)
      if (problem) return add({ from: 'me', text: said }, { from: 'coach', text: problem })
      return take(said, read)
    }
    const again = question ? question.ask : 'Tap “Make my plan” when you’re ready, or check the details first.'
    if (!question && /^(?:yes|yeah|yep|ok|okay|sure|go|go ahead|do it|make it|please)\b/i.test(said)) return onMake()
    if (!signedIn) return add({ from: 'me', text: said }, { from: 'coach', text: `${/\?$/.test(said) ? 'I can talk that through once you have an account.' : 'I didn’t quite get that.'} ${again}` })
    const talk = [...messages, { from: 'me', text: said }]
    add({ from: 'me', text: said })
    setWaiting(true)
    try {
      const { allergies, conditions, dietType, dislikedFoods, supplements } = withCare(fullProfile(answers)).profile
      const { say, careful } = await postJson('/api/coach', {
        messages: talk.slice(-6).map(({ from, text, private: hidden }) => ({ from, text: hidden ? (from === 'me' ? 'I told you about my medicines.' : 'Noted.') : text })),
        supplements,
        dietary: { ...(sure.includes('allergies') && { allergies }), conditions, dietType, dislikedFoods },
        goals: goals.filter(([id]) => answers.goals?.includes(id)).map(([, label]) => label),
      })
      add({ from: 'coach', text: say || 'I didn’t quite get that.', careful }, { from: 'coach', text: again })
    } catch (err) {
      add({ from: 'coach', text: err.message, error: true }, { from: 'coach', text: again })
    } finally {
      setWaiting(false)
    }
  }

  const toggle = (id) => setChosen((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  const target = question ? null : dailyTarget(fullProfile(answers))

  return (
    <>
      <main className="plan-chat">
        <h1 className="unseen">Plan with your coach</h1>
        <Thread messages={messages} waiting={waiting && 'Your coach is typing'}>
          {!waiting && question?.choices && (
            <div className="replies" role="group" aria-label="Quick replies">
              {question.many && <button type="button" className="pill" onClick={() => take(question.none, { found: { [question.key]: ['None'] }, sure: [question.key] })}>{question.none}</button>}
              {question.choices.map(({ id, label }) => question.many
                ? <button type="button" key={id} className="pill" aria-pressed={chosen.includes(id)} onClick={() => toggle(id)}>{label}</button>
                : <button type="button" key={id} className="pill" onClick={() => take(label, question.key === 'goal' ? readReply(question, label, answers) : { found: { [question.key]: id } })}>{label}</button>)}
              {question.many && question.choices.length === 0 && chosen.map((name) => <button type="button" key={name} className="pill" aria-pressed="true" onClick={() => toggle(name)}>{name}</button>)}
              {question.many && chosen.length > 0 && <button type="button" className="btn btn-small" onClick={() => take(chosen.join(', '), { found: { [question.key]: chosen }, sure: [question.key] })}>That’s all</button>}
            </div>
          )}
          {!question && (
            <section className="card brief" aria-label="Your plan so far">
              {target?.calories && <p className="total"><strong>{target.calories.toLocaleString('en-US')}</strong> kcal a day</p>}
              {target?.calories && <p className="muted">{target.protein}g protein, {target.carbs}g carbs, {target.fat}g fat</p>}
              {target?.why && <p className="muted">{target.why}</p>}
              <ul className="rows">{summaryOf(answers).map(([name, value]) => <li key={name}><span className="muted">{name}</span><span>{value}</span></li>)}</ul>
              <CuisinePreference value={answers.cuisineRegion} onChange={cuisineRegion => update({ cuisineRegion })} />
              <div className="brief-actions">
                <button type="button" className="btn" onClick={onMake}>{signedIn ? 'Make my plan' : 'Get my plan'}</button>
                <button type="button" className="btn btn-quiet" onClick={onPantry}>Use my pantry</button>
                <button type="button" className="btn btn-quiet" onClick={onDetails}>Check the details</button>
              </div>
              {error && <p className="notice" role="alert">{error}</p>}
            </section>
          )}
        </Thread>
      </main>
      <footer className="setup-foot">
        <Composer id="plan-chat" label={question?.hint ?? 'Type your answer'} busy={waiting} voice={signedIn} onSend={send} onError={(text) => add({ from: 'coach', text, error: true })} />
      </footer>
    </>
  )
}
