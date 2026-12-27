import { useState } from 'react'

// One line to say what you want, with examples to tap
export default function Ask({ id, label, button, examples = [], onAsk, busy, wait = 'Working on it…', clear = true, focus }) {
  const [text, setText] = useState('')
  const submit = (e) => {
    e.preventDefault()
    if (!text.trim() || busy) return
    onAsk(text.trim())
    if (clear) setText('')
  }
  return (
    <div className="ask">
      <form onSubmit={submit}>
        <input id={id} aria-label={label} placeholder={label} value={text} maxLength={300} autoFocus={focus} autoComplete="off" onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="btn" disabled={busy}>{busy ? wait : button}</button>
      </form>
      {examples.length > 0 && <div className="examples">{examples.map((example) => <button type="button" key={example} className="pill" disabled={busy} onClick={() => onAsk(example)}>{example}</button>)}</div>}
    </div>
  )
}
