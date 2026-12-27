import { goalOf, insightsOf, lovedIn, quickGoals, worthTrying } from '../lib/insights'
import { useTicks } from '../lib/ticks'
import Art from './Art'
import { Totals } from './DayView'
import { Icon } from './ui'

export function GoalCard({ plan }) {
  const { name, text, also, target, average } = goalOf(plan)
  return (
    <section className="card goal" aria-label="Your goal">
      <div><p className="muted">Your goal</p><h2>{name}</h2><p>{text}</p>{also.length > 0 && <p className="muted">Also: {also.join(', ').toLowerCase()}</p>}</div>
      <Totals totals={average} goal={target} label="on an average day" />
    </section>
  )
}

// What the plan says about someone, one thing to try, and small goals for the week
export default function Insights({ plan, week, planId, onTry, busy, working }) {
  const [done, toggle] = useTicks(planId, week ? `goals-${week}` : 'goals')
  const facts = insightsOf(plan, week)
  const { missing } = lovedIn(plan, week)
  const trying = worthTrying(plan, week)
  const goals = quickGoals(plan, week)
  return (
    <div className="insights">
      {facts.length > 0 && (
        <section className="card" aria-label="About you">
          <h2>About you and this week</h2>
          <dl>{facts.map(([number, text]) => <div key={text}><dt>{number}</dt><dd>{text}</dd></div>)}</dl>
          {missing.length > 0 && <p className="ask-line"><span>You love {missing[0].toLowerCase()}, but it isn’t in this week.</span>{onTry && <button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={() => onTry(`Use ${missing[0]} in one meal this week`)}>{working ? 'Adding…' : 'Add it'}</button>}</p>}
        </section>
      )}
      <section className="card" aria-label="Quick goals">
        <h2>Quick goals this week</h2>
        <p className="muted">{done.filter((x) => goals.includes(x)).length} of {goals.length} done</p>
        <ul className="checks">{goals.map((goal) => <li key={goal}><label><input type="checkbox" checked={done.includes(goal)} onChange={() => toggle(goal)} /><span>{goal}</span></label></li>)}</ul>
      </section>
      {trying && (
        <section className="card try" aria-label="Worth another try">
          <Art meal={{ name: trying.food }} />
          <div><h2>Worth another try: {trying.food}</h2><p>You left it out, and that’s fine. It {trying.why}. Many people like it better {trying.how}.</p></div>
          {onTry && <button type="button" className="btn btn-quiet btn-small" disabled={busy} onClick={() => onTry(`Use ${trying.food} in one meal this week, ${trying.how}`, trying.food)}>{working ? 'Adding…' : 'Try it in one meal'}<Icon name="next" /></button>}
        </section>
      )}
    </div>
  )
}
