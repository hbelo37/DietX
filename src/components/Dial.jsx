import { useEffect, useRef, useState } from 'react'
import { energySplit } from '../lib/nutrition'

// Counts up or down to a new number instead of jumping
export function Count({ value }) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    const start = performance.now()
    const first = from.current
    const quick = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = requestAnimationFrame(function step(now) {
      const t = quick ? 1 : Math.min((now - start) / 450, 1)
      from.current = Math.round(first + (value - first) * (1 - (1 - t) ** 3))
      setShown(from.current)
      if (t < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [value])
  return shown.toLocaleString('en-US')
}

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

// A gauge made of fine ticks. `shares` splits it into parts that add up to 1; `lit` lists the parts to light, or null for all.
export function TickDial({ shares = [1], lit = null, onPick, waiting, children }) {
  return (
    <div className={`dial ${waiting ? 'is-waiting' : ''}`}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        {assignTicks(shares).map(({ part, gap }, i) => (
          <g key={i} transform={`rotate(${(i / (TICKS - 1)) * SWEEP - SWEEP / 2} 100 100)`} onClick={onPick && (() => onPick(part))}>
            {onPick && <line x1="100" y1="0" x2="100" y2="34" stroke="transparent" strokeWidth="9" />}
            {!gap && <line className={`tick ${lit === null || lit.includes(part) ? 'is-lit' : ''}`} style={waiting ? { animationDelay: `${(i / TICKS) * 2}s` } : { transitionDelay: `${i * 5}ms` }} x1="100" y1="8" x2="100" y2="24" />}
          </g>
        ))}
      </svg>
      <div className="dial-middle">{children}</div>
    </div>
  )
}

// With `goal`, shows how much of the day's plan has been eaten. Without it, how the energy is split.
export function Macros({ macros, goal }) {
  const split = goal ? ['protein', 'carbs', 'fat'].map(name => (goal[name] ? macros[name] / goal[name] : 0)) : energySplit(macros)
  return (
    <dl className="macros">
      {['protein', 'carbs', 'fat'].map((name, i) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd><Count value={macros[name]} /><small>{goal ? `/ ${goal[name]}g` : 'g'}</small></dd>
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
