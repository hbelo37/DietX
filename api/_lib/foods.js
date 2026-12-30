// FoodData Central search and detail responses use different nutrient shapes.
// Non-branded nutrient amounts are per 100 g; branded products may use 100 ml.
const FIELD_IDS = { calories: [1008, 2047, 2048], protein: [1003], carbs: [1005], fat: [1004] }
const clean = (v, max = 180) => typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : ''
const amount = x => typeof x === 'number' && Number.isFinite(x) && x >= 0
export function normalizeFdcFood(row) {
  const name = clean(row?.description)
  const fdcId = Number(row?.fdcId)
  if (!name || !Number.isSafeInteger(fdcId) || fdcId <= 0) return null
  const brand = clean(row.brandName || row.brandOwner, 100)
  const branded = row.dataType === 'Branded'
  const servingUnit = clean(row.servingSizeUnit).toLowerCase()
  const basis = branded ? (['g','ml'].includes(servingUnit) ? servingUnit : null) : ['Foundation', 'SR Legacy', 'Survey (FNDDS)'].includes(row.dataType) ? 'g' : null
  const nutrients = Array.isArray(row.foodNutrients) ? row.foodNutrients : []
  const per100 = Object.fromEntries(Object.entries(FIELD_IDS).map(([key, ids]) => {
    for (const id of ids) {
      const nutrient = nutrients.find(n => Number(n.nutrientId ?? n.nutrient?.id) === id && clean(n.unitName ?? n.nutrient?.unitName).toLowerCase() === (key === 'calories' ? 'kcal' : 'g'))
      const value = nutrient?.value ?? nutrient?.amount
      if (amount(value) && value <= (key === 'calories' ? 1000 : 100)) return [key, value]
    }
    return [key, null]
  }))
  const portions = []
  if (basis && amount(row.servingSize) && row.servingSize > 0 && row.servingSize <= 5000 && servingUnit === basis) {
    portions.push({ id: 'fdc:serving', label: `1 serving (${row.servingSize} ${basis})`, amount: row.servingSize, basis })
  }
  if (basis === 'g') {
    for (const [i, p] of (Array.isArray(row.foodPortions) ? row.foodPortions : []).entries()) {
      if (!amount(p?.gramWeight) || p.gramWeight <= 0 || p.gramWeight > 5000) continue
      const measure = clean(p.measureUnit?.name).toLowerCase()
      const description = clean(p.portionDescription) || clean([p.amount, measure === 'undetermined' ? '' : measure, p.modifier].filter(Boolean).join(' '))
      if (!description || /^\d+(\.\d+)?$/.test(description)) continue
      portions.push({ id: 'fdc:' + i, label: `${description} (${p.gramWeight} g)`, amount: p.gramWeight, basis: 'g' })
      if (portions.length >= 8) break
    }
  }
  return { fdcId, name, ...(brand && { brand }), source: 'usda', basis, per100: basis && Object.values(per100).some(v => v !== null) ? per100 : null, portions }
}
