import { fullProfile } from './answers.js'
import { withCare } from './care.js'

const real = list => Array.isArray(list) ? list.filter(x => x && x !== 'None') : []
const union = (...lists) => [...new Set(lists.flatMap(real))]
const present = record => Object.fromEntries(Object.entries(record ?? {}).filter(([, value]) => value != null && value !== '' && value !== 0 && (!Array.isArray(value) || value.length)))
const validMacros = ({ protein, carbs, fat } = {}) => [protein, carbs, fat].every(x => x != null && x !== '' && Number.isFinite(Number(x)) && Number(x) >= 0)

// A saved plan may predate its dietary metadata. Reuse its target and the account's
// saved answers instead of reopening the entire interview. Never assume no allergies.
export function savedPantryProfile(source, saved, answers = {}) {
  const asks = source?.asks ?? {}
  const dietary = source?.dietary ?? {}
  const target = source?.target
  const detail = { ...present(saved), ...present(asks), ...present(dietary) }
  // A saved account age is preferred to an older plan's age.
  if (Number(saved?.age) > 0) detail.age = saved.age
  const dietType = dietary.dietType || asks.dietType || saved?.dietType || answers.pantryDietType
  const lists = [saved?.allergies, asks.allergies, dietary.allergies]
  const knownAllergies = lists.some(Array.isArray)
  const knownHealth = [saved?.conditions, asks.conditions, dietary.conditions].some(Array.isArray)
  const selectedAllergies = answers.pantryAllergies
  const missingAllergies = !knownAllergies && !selectedAllergies?.length
  const missingHealth = !knownHealth && answers.pantryHealthy !== true
  const macros = target?.calories && validMacros(target)
    ? { protein: target.protein, carbs: target.carbs, fat: target.fat }
    : validMacros(saved?.macros) ? saved.macros : undefined
  const raw = fullProfile({
    ...detail, cuisineRegion: answers.cuisineRegion ?? detail.cuisineRegion, dietType, allergies: union(...lists, selectedAllergies),
    conditions: union(saved?.conditions, asks.conditions, dietary.conditions),
    dislikedFoods: union(saved?.dislikedFoods, asks.dislikedFoods, dietary.dislikedFoods),
    way: macros ? 'macros' : 'body', macros,
  })
  const { profile, care } = withCare(raw)
  return { profile, care: union(source?.care, care), missingDiet: !dietType, missingAllergies, missingHealth }
}
