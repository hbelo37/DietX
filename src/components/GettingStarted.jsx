import { Icon } from './ui'

// Shown with someone's first plan until they have done each thing once
export default function GettingStarted({ steps, onHide }) {
  const done = steps.filter((step) => step.done).length
  return (
    <section className="start" aria-label="Getting started">
      <header><h2>Getting started</h2><span>{done} of {steps.length} done</span><button type="button" className="round" aria-label="Hide getting started" onClick={onHide}><Icon name="close" /></button></header>
      <ol>
        {steps.map(({ name, text, done: isDone, go }) => (
          <li key={name} className={isDone ? 'is-done' : ''}>
            <button type="button" disabled={isDone} onClick={go}>
              <i>{isDone && <Icon name="check" />}</i>
              <span><b>{name}</b><small>{text}</small></span>
              {!isDone && <Icon name="next" />}
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
