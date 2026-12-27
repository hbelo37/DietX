import { useEffect, useRef, useState } from 'react'
import { canRecord, useVoice } from '../lib/useVoice'
import { Icon } from './ui'

const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
const canSpeak = 'speechSynthesis' in window

// Reads a reply out loud, for when your hands are busy
function Listen({ text }) {
  const [on, setOn] = useState(false)
  useEffect(() => () => { if (on) window.speechSynthesis.cancel() }, [on])
  const toggle = () => {
    window.speechSynthesis.cancel()
    if (on) return setOn(false)
    const speech = new SpeechSynthesisUtterance(text)
    speech.onend = speech.onerror = () => setOn(false)
    window.speechSynthesis.speak(speech)
    setOn(true)
  }
  return <button type="button" className="text-btn" onClick={toggle}><Icon name={on ? 'stop' : 'sound'} />{on ? 'Stop' : 'Listen'}</button>
}

export function Thread({ messages, waiting, listen, children }) {
  const end = useRef(null)
  const count = messages.length
  useEffect(() => { end.current?.scrollIntoView({ block: 'end', behavior: count > 2 ? 'smooth' : 'instant' }) }, [count, waiting])
  return (
    <div className="thread" role="log" aria-label="Conversation">
      {messages.map((message, i) => (
        <div key={i} className={`turn ${message.from === 'me' ? 'is-me' : ''} ${message.error ? 'is-error' : ''}`}>
          <p>{message.text}</p>
          {message.careful && <p className="warn">This mentions {message.careful.join(' and ').toLowerCase()}, which you avoid. Leave it out.</p>}
          {(message.actions?.length > 0 || (listen && canSpeak && message.from !== 'me' && !message.error && i === count - 1 && i > 0)) && (
            <div className="turn-actions">
              {message.actions?.map(({ label, icon, onClick }) => <button type="button" key={label} className="text-btn" onClick={onClick}>{icon && <Icon name={icon} />}{label}</button>)}
              {listen && canSpeak && message.from !== 'me' && !message.error && i === count - 1 && i > 0 && <Listen text={message.text} />}
            </div>
          )}
        </div>
      ))}
      {waiting && <div className="turn" role="status"><p className="typing" aria-label={waiting}><i /><i /><i /></p></div>}
      {children}
      <div ref={end} className="thread-end" />
    </div>
  )
}

// Type or talk. `voice` is off for people who haven't signed in, because turning speech into text needs an account.
export function Composer({ id, label, busy, voice, focus, onSend, onError }) {
  const [text, setText] = useState('')
  const { state, seconds, start, send, cancel } = useVoice({ onText: onSend, onError })
  const submit = (e) => {
    e.preventDefault()
    if (!text.trim() || busy) return
    onSend(text.trim())
    setText('')
  }
  if (state === 'listening' || state === 'reading') {
    return (
      <div className="composer is-live">
        <button type="button" className="round" aria-label="Cancel recording" disabled={state === 'reading'} onClick={cancel}><Icon name="close" /></button>
        <p role="status">{state === 'reading' ? 'Writing down what you said…' : <><i className="live" />Listening <span aria-hidden="true">{clock(seconds)}</span></>}</p>
        <button type="button" className="btn send" aria-label="Send recording" disabled={state === 'reading'} onClick={send}><Icon name="up" /></button>
      </div>
    )
  }
  const talk = voice && !text.trim() && canRecord()
  return (
    <form className="composer" onSubmit={submit}>
      <input id={id} aria-label={label} placeholder={label} value={text} maxLength={400} autoFocus={focus} autoComplete="off" enterKeyHint="send" onChange={(e) => setText(e.target.value)} />
      {talk
        ? <button type="button" className="btn send" aria-label="Talk" disabled={busy || state === 'starting'} onClick={start}><Icon name="mic" /></button>
        : <button type="submit" className="btn send" aria-label="Send" disabled={busy || !text.trim()}><Icon name="up" /></button>}
    </form>
  )
}
