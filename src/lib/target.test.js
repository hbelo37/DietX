import test from 'node:test'
import assert from 'node:assert/strict'
import { dailyTarget } from './target.js'

const me = { age: 30, gender: 'Male', height: 180, weight: 80, activity: 'moderately', goals: ['maintain'] }

test('works out calories from body and activity', () => {
  // 10*80 + 6.25*180 - 5*30 + 5 = 1780 at rest, times 1.55
  assert.equal(dailyTarget(me).calories, 2760)
  assert.equal(dailyTarget({ ...me, goals: ['lose'] }).calories, 2260)
  assert.equal(dailyTarget({ ...me, goals: ['muscle'] }).calories, 3030)
})

test('nutrients add up to the calories', () => {
  for (const extra of [{}, { goals: ['lose'] }, { dietType: 'keto' }, { gender: 'Other', weight: 150 }]) {
    const t = dailyTarget({ ...me, ...extra })
    assert.ok(Math.abs(t.protein * 4 + t.carbs * 4 + t.fat * 9 - t.calories) < 12, JSON.stringify(t))
    assert.ok(Math.min(t.protein, t.carbs, t.fat) > 0)
  }
})

test('never cuts calories where it could do harm', () => {
  assert.equal(dailyTarget({ ...me, age: 15, goals: ['lose'] }).calories, undefined)
  assert.equal(dailyTarget({ ...me, conditions: ['Pregnant'], goals: ['lose'] }).calories, undefined)
  const thin = { ...me, weight: 55 }
  assert.equal(dailyTarget({ ...thin, goals: ['lose'] }).calories, dailyTarget(thin).calories)
  assert.equal(dailyTarget({ age: 80, gender: 'Female', height: 150, weight: 45, activity: 'sedentary', goals: ['lose'] }).calories, 1200)
  assert.equal(dailyTarget({}), null)
})
