import test from 'node:test'
import assert from 'node:assert/strict'
import { cuisineLabel, cuisineValue, getDeviceCuisine, suggestCuisine } from './cuisine.js'
import { fullProfile } from './answers.js'
import { savedPantryProfile } from './pantryProfile.js'
import { describeProfile } from '../../api/generate-plan.js'

test('device location suggests broad Indian regions, rather than storing coordinates', () => {
  assert.equal(suggestCuisine(19.1, 72.9), 'west-indian')
  assert.equal(suggestCuisine(28.6, 77.2), 'north-indian')
  assert.equal(suggestCuisine(13.1, 80.3), 'south-indian')
  assert.equal(suggestCuisine(22.6, 88.4), 'east-indian')
  assert.equal(suggestCuisine(26.2, 91.7), 'northeast-indian')
  assert.equal(suggestCuisine(51.5, -.1), null)
  assert.equal(suggestCuisine(NaN, 70), null)
  assert.equal(suggestCuisine(96, 73), null)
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
