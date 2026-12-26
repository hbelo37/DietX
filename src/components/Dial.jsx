import { energySplit } from '../lib/nutrition'

// Arcs around a circle. `parts` are shares that add up to 1; each is drawn with a gap after it.
function Arcs({ parts, radius, width, gap = 0.012, onPick, picked }) {
  const length = 2 * Math.PI * radius
  const starts = parts.map((_, i) => parts.slice(0, i).reduce((sum, p) => sum + p.share, 0))
  return parts.map((part, i) => {
    const size = Math.max(part.share - (parts.length > 1 ? gap : 0), 0.001) * length
    return (
      <circle
        key={part.key} className={`arc ${onPick ? 'is-pickable' : ''} ${picked === i ? 'is-picked' : ''}`} cx="100" cy="100" r={radius} fill="none"
        stroke={part.color} strokeWidth={width} strokeDasharray={`${size} ${length - size}`} strokeDashoffset={-starts[i] * length}
        onClick={onPick ? () => onPick(i) : undefined}
      />
    )
  })
}

const macroParts = (macros) => {
  const [protein, carbs, fat] = energySplit(macros)
  return [{ key: 'protein', share: protein, color: 'var(--protein)' }, { key: 'carbs', share: carbs, color: 'var(--carbs)' }, { key: 'fat', share: fat, color: 'var(--fat)' }]
}

// Colour always means a nutrient: protein, carbs or fat.
export function MacroRing({ macros, width = 5, children, className = '' }) {
  return (
    <div className={`dial ${className}`}>
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <circle cx="100" cy="100" r={98 - width / 2} fill="none" stroke="var(--line)" strokeWidth={width} />
        <Arcs parts={macroParts(macros)} radius={98 - width / 2} width={width} />
      </svg>
      <div className="dial-middle">{children}</div>
    </div>
  )
}

// A day as a plate: the outer ring is split between its meals, the inner ring between nutrients.
export function DayDial({ meals, macros, picked, onPick }) {
  const total = meals.reduce((sum, meal) => sum + meal.calories, 0)
  const parts = meals.map((meal, i) => ({ key: i, share: total ? meal.calories / total : 1 / meals.length, color: picked === i ? 'var(--ink)' : 'var(--rim)' }))
  const meal = meals[picked]
  return (
    <div className="dial day-dial">
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <Arcs parts={parts} radius={90} width={16} onPick={onPick} picked={picked} />
        <Arcs parts={macroParts(meal ?? macros)} radius={74} width={4} />
      </svg>
      <div className="dial-middle">
        <span className="dial-label">{meal ? meal.type?.toLowerCase() : 'Whole day'}</span>
        <strong>{(meal ?? macros).calories}</strong>
        <span className="dial-label">kcal</span>
      </div>
    </div>
  )
}

export function MacroBars({ macros }) {
  const [protein, carbs, fat] = energySplit(macros)
  return (
    <dl className="macro-bars">
      {[['Protein', macros.protein, protein, 'protein'], ['Carbs', macros.carbs, carbs, 'carbs'], ['Fat', macros.fat, fat, 'fat']].map(([label, grams, share, name]) => (
        <div key={name}>
          <dt>{label}</dt><dd>{grams}<small>g</small></dd>
          <i aria-hidden="true"><b style={{ width: `${share * 100}%`, background: `var(--${name})` }} /></i>
        </div>
      ))}
    </dl>
  )
}
