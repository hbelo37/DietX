// GPS is used only in the browser to suggest a broad food region. No coordinates
// are persisted, logged, or included in API requests. Preferences are allowlisted.
import locationOptions from './geo/locations.json' with { type: 'json' }
export const CUISINE_OPTIONS = [
  ['any', 'Any cuisine'],
  ['indian', 'Indian (all regions)'],
  ['west-indian', 'Western Indian (Maharashtrian, Gujarati, Goan)'],
  ['north-indian', 'North Indian'],
  ['south-indian', 'South Indian'],
  ['east-indian', 'Eastern Indian'],
  ['central-indian', 'Central Indian'],
  ['northeast-indian', 'Northeastern Indian'],
  ['mediterranean', 'Mediterranean'],
  ['east-asian', 'East Asian'],
  ['southeast-asian', 'Southeast Asian'],
  ['middle-eastern', 'Middle Eastern'],
  ['north-american', 'North American'],
  ['latin-american', 'Latin American'],
  ['european', 'European'],
  ['african', 'African'],
]
export const LOCAL_FOOD_OPTIONS = locationOptions
const cuisines = new Map(CUISINE_OPTIONS)
const locations = new Map(LOCAL_FOOD_OPTIONS)
export const cuisineValue = value => cuisines.has(value) || locations.has(value) ? value : 'any'
export const cuisineLabel = value => locations.has(value) ? `Local foods in ${locations.get(value)}` : cuisines.get(cuisineValue(value))
