// GPS is used only in the browser to suggest a broad food region. No coordinates
// are persisted, logged, or included in API requests. Preferences are allowlisted.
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
export const cuisineValue = value => CUISINE_OPTIONS.some(([id]) => id === value) ? value : 'any'
export const cuisineLabel = value => CUISINE_OPTIONS.find(([id]) => id === cuisineValue(value))[1]

// Approximate coverage around representative Indian cities, not reverse
// geocoding or an assertion of someone's identity, residence or food habits.
const anchors = [
  [19.1, 72.9, 'west-indian'], [18.5, 73.9, 'west-indian'], [21.2, 72.8, 'west-indian'],
  [23.0, 72.6, 'west-indian'], [22.3, 70.8, 'west-indian'], [16.7, 74.2, 'west-indian'], [15.5, 73.8, 'west-indian'],
  [28.6, 77.2, 'north-indian'], [30.7, 76.8, 'north-indian'], [26.9, 75.8, 'north-indian'],
  [26.8, 80.9, 'north-indian'], [25.3, 83.0, 'north-indian'], [31.6, 74.9, 'north-indian'], [30.3, 78.0, 'north-indian'],
  [12.9, 77.6, 'south-indian'], [13.1, 80.3, 'south-indian'], [17.4, 78.5, 'south-indian'],
  [9.9, 76.3, 'south-indian'], [11.0, 76.9, 'south-indian'], [16.5, 80.6, 'south-indian'],
  [12.9, 74.9, 'south-indian'], [8.5, 76.9, 'south-indian'], [15.4, 75.1, 'south-indian'],
  [22.6, 88.4, 'east-indian'], [20.3, 85.8, 'east-indian'], [23.4, 85.3, 'east-indian'], [25.6, 85.1, 'east-indian'],
  [23.3, 77.4, 'central-indian'], [21.1, 79.1, 'central-indian'], [21.3, 81.6, 'central-indian'], [22.7, 75.9, 'central-indian'],
  [26.2, 91.7, 'northeast-indian'], [25.6, 91.9, 'northeast-indian'], [24.8, 93.9, 'northeast-indian'],
  [23.7, 92.7, 'northeast-indian'], [25.7, 94.1, 'northeast-indian'], [27.3, 88.6, 'northeast-indian'],
]
export function suggestCuisine(latitude, longitude) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null
  // Round before classifying to avoid requiring precise device location.
  const lat = Math.round(latitude * 2) / 2, lon = Math.round(longitude * 2) / 2
  let closest = null, distance = 225
  for (const [a, b, region] of anchors) {
    const km = 111 * Math.hypot(lat - a, (lon - b) * Math.cos((lat + a) * Math.PI / 360))
    if (km < distance) { closest = region; distance = km }
  }
  return closest
}

export async function getDeviceCuisine(geolocation = globalThis.navigator?.geolocation) {
  if (!geolocation?.getCurrentPosition) throw new Error('Location is unavailable. Choose your cuisine manually.')
  return new Promise((resolve, reject) => {
    geolocation.getCurrentPosition(({ coords }) => resolve(suggestCuisine(coords.latitude, coords.longitude)), () => reject(new Error('Location is unavailable. Choose your cuisine manually.')), { enableHighAccuracy: false, timeout: 8000, maximumAge: 0 })
  })
}
