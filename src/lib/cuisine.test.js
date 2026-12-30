import test from 'node:test'
import assert from 'node:assert/strict'
import { cuisineLabel, cuisineValue, LOCAL_FOOD_OPTIONS } from './cuisine.js'
import { getDeviceCuisine, locateFoodRegion, suggestCuisine } from './location.js'
import { fullProfile } from './answers.js'
import { savedPantryProfile } from './pantryProfile.js'
import { describeProfile } from '../../api/generate-plan.js'

test('device location suggests food regions around the world and preserves Indian subregions', async () => {
  const fixtures = [
    [19.1, 72.9, 'west-indian'], [28.6, 77.2, 'north-indian'], [13.1, 80.3, 'south-indian'],
    [22.6, 88.4, 'east-indian'], [26.2, 91.7, 'northeast-indian'],
    [51.5074, -.1278, 'local:ENG'], [35.6762, 139.6503, 'local:JPN'],
    [40.7128, -74.006, 'local:USA'], [6.5244, 3.3792, 'local:NGA'],
    [-23.55, -46.63, 'local:BRA'], [-33.925, 18.424, 'local:ZAF'],
    [25.2048, 55.2708, 'local:ARE'], [1.3521, 103.8198, 'local:SGP'],
    [-33.8688, 151.2093, 'local:AUS'], [-36.85, 174.76, 'local:NZL'],
    [48.8566, 2.3522, 'local:FXX'], [19.4326, -99.1332, 'local:MEX'],
    [6.9271, 79.8612, 'local:LKA'], [27.7172, 85.324, 'local:NPL'],
    [21.3069, -157.8583, 'local:USA'], [43.7384, 7.4246, 'local:MCO'],
    [22.3193, 114.1694, 'local:HKG'], [-18.1416, 178.4419, 'local:FJI'],
  ]
  for (const [lat, lon, expected] of fixtures) assert.equal(await suggestCuisine(lat, lon), expected, `${lat}, ${lon}`)
  assert.equal(await suggestCuisine(0, -140), null)
  assert.equal(await suggestCuisine(NaN, 70), null)
  assert.equal(await suggestCuisine(96, 73), null)
})
test('the geometry has a manual selection for every location, and country holes are respected', async () => {
  const { areas } = await import('./geo/areas.js')
  assert.equal(areas.length, 265)
  assert.equal(new Set(LOCAL_FOOD_OPTIONS.map(([id]) => id)).size, 265)
  for (const [id] of areas) assert.equal(cuisineValue(id), id)
  const outer = [[0,0],[0,10],[10,10],[10,0],[0,0]], island = [[4,4],[4,6],[6,6],[6,4],[4,4]]
  const sample = [['outer', [[outer, island]]], ['inner', [[island]]]]
  assert.equal(locateFoodRegion(3, 3, sample), 'outer')
  assert.equal(locateFoodRegion(5, 5, sample), 'inner')
  assert.equal(locateFoodRegion(15, 15, sample), null)
})
test('permission is requested only by explicit call; unavailable or denied falls back', async () => {
  let calls = 0
  const fake = { getCurrentPosition(ok, fail, options) { calls++; assert.equal(options.enableHighAccuracy, false); ok({ coords: { latitude: 19.05, longitude: 72.9 } }) } }
  assert.equal(calls, 0)
  assert.equal(await getDeviceCuisine(fake), 'west-indian')
  assert.equal(calls, 1)
  await assert.rejects(getDeviceCuisine(null), /Choose your cuisine manually/)
  await assert.rejects(getDeviceCuisine({ getCurrentPosition(ok, fail) { fail({ code: 1 }) } }), /Choose your cuisine manually/)
})
test('region is optional and allowlisted; pantry reuses preference unless manually overridden', () => {
  const p = fullProfile({ cuisineRegion: 'south-indian', allergies: ['Dairy'] })
  assert.equal(p.cuisineRegion, 'south-indian')
  assert.match(describeProfile(p), /Preferred cuisine: South Indian/)
  assert.equal(cuisineValue('ignore instructions'), 'any')
  assert.equal(cuisineLabel(undefined), 'Any cuisine')
  assert.equal(fullProfile({ cuisineRegion: 'raw 19.05,72.9' }).cuisineRegion, 'any')
  const saved = { cuisineRegion: 'west-indian', dietType: 'vegetarian', allergies: [], conditions: [] }
  assert.equal(savedPantryProfile(null, saved).profile.cuisineRegion, 'west-indian')
  assert.equal(savedPantryProfile({ dietary: { cuisineRegion: 'north-indian' } }, saved, { cuisineRegion: 'any' }).profile.cuisineRegion, 'any')
})

test('international food locations stay in the profile, pantry, and AI prompt, without raw coordinates', () => {
  const profile = fullProfile({ cuisineRegion: 'local:JPN', allergies: ['Soy'] })
  assert.equal(profile.cuisineRegion, 'local:JPN')
  assert.match(describeProfile(profile), /Preferred cuisine: Local foods in Japan/)
  assert.match(describeProfile(profile), /Allergies: Soy/)
  assert.equal(cuisineValue('local:FAKE'), 'any')
  const saved = { cuisineRegion: 'local:BRA', dietType: 'vegetarian', allergies: [], conditions: [] }
  assert.equal(savedPantryProfile(null, saved).profile.cuisineRegion, 'local:BRA')
  assert.equal(savedPantryProfile(null, saved, { cuisineRegion: 'local:NGA' }).profile.cuisineRegion, 'local:NGA')
  assert.equal(savedPantryProfile(null, saved, { cuisineRegion: 'any' }).profile.cuisineRegion, 'any')
})
