import test from 'node:test'
import assert from 'node:assert/strict'
import { activeFirst, activeSelection } from './activePlan.js'
const rows = [
  { id: 'b', created_at: '2026-12-30T05:00:00.000001+00:00' },
  { id: 'a', created_at: '2026-12-29T05:00:00.000001+00:00' },
]
test('newest saved plan is active by default; account selection switches without modifying plan data', () => {
  assert.equal(activeFirst(rows, null), rows)
  const active = activeFirst(rows, activeSelection(rows, 'a'))
  assert.deepEqual(active.map(p => p.id), ['a', 'b'])
  assert.equal(active[0], rows[1])
  assert.equal(activeFirst(rows, { id: 'unknown', through: rows[0].created_at }), rows)
  assert.throws(() => activeSelection(rows, 'unknown'), /no longer available/)
})
test('a newly created plan becomes active; deleting an unrelated plan keeps selection, deleting active falls back', () => {
  const selection = activeSelection(rows, 'a')
  const newest = { id: 'c', created_at: '2026-12-30T06:00:00+00:00' }
  assert.equal(activeFirst([newest, ...rows], selection)[0].id, 'c')
  assert.equal(activeFirst([rows[1]], selection)[0].id, 'a')
  assert.equal(activeFirst([rows[0]], selection)[0].id, 'b')
  const microsecondsLater = { id: 'd', created_at: '2026-12-30T05:00:00.000002+00:00' }
  assert.equal(activeFirst([microsecondsLater, ...rows], selection)[0].id, 'd')
})
