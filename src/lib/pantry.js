// Inventory is for one person for the whole requested period. No implicit staples except water.
export const pantryKey = name => String(name ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
export function pantryAmount(input) {
  const m = /^(\d+(?:\.\d+)?)\s*(g|kg|ml|l|pcs?|pieces?)?$/i.exec(String(input ?? '').trim())
  if (!m || !Number.isFinite(Number(m[1])) || Number(m[1]) <= 0) return null
  const unit = (m[2] || 'pc').toLowerCase()
  const value = Number(m[1]) * (['kg', 'l'].includes(unit) ? 1000 : 1)
  if (!Number.isFinite(value) || value < 0.001 || value > 1000000) return null
  return { value, unit: ['kg', 'g'].includes(unit) ? 'g' : ['l', 'ml'].includes(unit) ? 'ml' : 'pc' }
}
export const amountLabel = ({ value, unit }) => `${Math.round(value * 1000) / 1000}${unit === 'pc' ? ' pcs' : unit}`

export function normalizePantry(items) {
  if (!Array.isArray(items) || !items.length || items.length > 40) throw new Error('Add between 1 and 40 ingredients.')
  const seen = new Set()
  return items.map(item => {
    const name = String(item?.name ?? '').trim().replace(/\s+/g, ' ')
    const key = pantryKey(name)
    if (!key || name.length > 80 || seen.has(key)) throw new Error('Use a unique name for each ingredient (up to 80 characters).')
    seen.add(key)
    const raw = String(item.amount ?? '').trim()
    const amount = raw ? pantryAmount(raw) : null
    if (raw && !amount) throw new Error(`Enter a positive quantity for ${name}, such as 500g, 1kg, 250ml or 3 pcs, or leave it blank.`)
    return { name, amount: amount ? amountLabel(amount) : '' }
  })
}

export function mergePantry(base, extra) {
  const items = normalizePantry(base)
  for (const item of extra) {
    const [addition] = normalizePantry([item])
    const existing = items.find(x => pantryKey(x.name) === pantryKey(addition.name))
    if (!existing) items.push(addition)
    else if (existing.amount) {
      const a = pantryAmount(existing.amount), b = pantryAmount(addition.amount)
      if (!b || a.unit !== b.unit) throw new Error(`Use the same unit when adding more ${existing.name}.`)
      existing.amount = amountLabel({ value: a.value + b.value, unit: a.unit })
    }
  }
  return normalizePantry(items)
}

export const hasPantry = days => days.some(day => Boolean(day?.pantry))
export const pantryWarnings = days => [...new Set(days.flatMap(day => day?.pantry?.warnings ?? []))]

// Compact, user-facing caution. Only pass the selected day on Home; old saved
// warnings remain readable and available in the underlying plan data.
export function pantryNotice(days) {
  if (!hasPantry(days)) return ''
  const warnings = pantryWarnings(days)
  const stock = warnings.some(w => /^Quantities were not given/i.test(w))
  const restricted = warnings.some(w => /^Excluded due to dietary restrictions/i.test(w))
  const goals = warnings.some(w => !/^(Quantities were not given|Excluded due to dietary restrictions)/i.test(w))
  return [
    goals ? 'Pantry plan may not meet your nutrition goals.' : 'Pantry-based meals.',
    stock && 'Check estimated quantities.',
    restricted && 'Restricted ingredients excluded.',
  ].filter(Boolean).join(' ')
}
