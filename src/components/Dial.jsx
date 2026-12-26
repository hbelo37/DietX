import { energySplit } from '../lib/nutrition'

const TICKS = 64
const SWEEP = 270

// Which part of the day each tick belongs to. The first tick of a part is left out, to show where it starts.
function assignTicks(shares) {
  let part = 0
  let end = shares[0] ?? 1
  return Array.from({ length: TICKS }, (_, i) => {
    const at = i / TICKS
    let gap = false
    while (at >= end && part < shares.length - 1) {
      part += 1
      end += shares[part]
      gap = true
    }
    return { part, gap }
  })
}

// A gauge made of fine ticks. `shares` splits it into parts that add up to 1; `lit` picks one, or null for all.
export function TickDial({ shares = [1], lit = null, onPick, waiting, children }) {
  return (
    <div className={`dial ${waiting ? 'is-waiting' : ''}`}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        {assignTicks(shares).map(({ part, gap }, i) => (
          <g key={i} transform={`rotate(${(i / (TICKS - 1)) * SWEEP - SWEEP / 2} 100 100)`} onClick={onPick && (() => onPick(part))}>
            {onPick && <line x1="100" y1="0" x2="100" y2="34" stroke="transparent" strokeWidth="9" />}
            {!gap && <line className={`tick ${lit === null || lit === part ? 'is-lit' : ''}`} style={waiting && { animationDelay: `${(i / TICKS) * 2}s` }} x1="100" y1="8" x2="100" y2="24" />}
          </g>
        ))}
      </svg>
      <div className="dial-middle">{children}</div>
    </div>
  )
}

export function Macros({ macros }) {
  const split = energySplit(macros)
  return (
    <dl className="macros">
      {['protein', 'carbs', 'fat'].map((name, i) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{macros[name]}<small>g</small></dd>
          <i aria-hidden="true"><b style={{ width: `${split[i] * 100}%`, background: `var(--${name})` }} /></i>
        </div>
      ))}
    </dl>
  )
}

// One bar per day, split by where the calories come from
export function WeekBars({ days }) {
  const most = Math.max(...days.map(d => d.totals.calories), 1)
  return (
    <span className="bars" aria-hidden="true">
      {days.map(({ totals }, i) => {
        const split = energySplit(totals)
        return (
          <i key={i} style={{ height: `${(totals.calories / most) * 100}%` }}>
            {['protein', 'carbs', 'fat'].map((name, j) => <b key={name} style={{ flexGrow: split[j], background: `var(--${name})` }} />)}
          </i>
        )
      })}
    </span>
  )
}
