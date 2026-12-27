import test from 'node:test'
import assert from 'node:assert/strict'
import { BadAnswerError, callGroq, parseJsonObject, withRetry } from './ai.js'
import { checkPlan } from '../generate-plan.js'

test('reads answers with the mistakes AI models make', () => {
  const good = { name: 'Dal', list: [1, 2] }
  const answers = [
    '{"name":"Dal","list":[1,2]}', 'Here you go:\n```json\n{"name":"Dal","list":[1,2]}\n```\nEnjoy!',
    '{"name":"Dal","list":[1,2,],}', '{"name":"Dal" "list":[1 2]}', "{'name':'Dal','list':[1,2]}", '{"name":"Dal","list":[1,2]',
  ]
  for (const answer of answers) assert.deepEqual(parseJsonObject(answer), good, answer)
  assert.equal(parseJsonObject('{"d":"Cook the "tadka" for 2 min.\nServe."}').d, 'Cook the "tadka" for 2 min.\nServe.')
})

test('still refuses answers with no data in them', () => {
  for (const answer of ['', 'Sorry, I cannot help.', '[1,2]']) assert.throws(() => parseJsonObject(answer), BadAnswerError)
})

test('a plan must have seven days of named meals', () => {
  const plan = { days: Array.from({ length: 7 }, () => ({ meals: [{ name: 'Dal' }] })) }
  assert.equal(checkPlan(plan).days[6].day, 'Sunday')
  assert.throws(() => checkPlan({ days: plan.days.slice(0, 5) }), BadAnswerError)
  assert.throws(() => checkPlan({ days: [...plan.days.slice(0, 6), { day: 'Sunday', meals: [{}] }] }), BadAnswerError)
})

test('asks again once, only for unusable answers', async () => {
  let calls = 0
  assert.equal(await withRetry(async () => { if (++calls === 1) throw new BadAnswerError('x'); return 'ok' }), 'ok')
  calls = 0
  await assert.rejects(withRetry(async () => { calls++; throw new Error('network') }))
  assert.equal(calls, 1)
})

test('asks Groq for JSON and recovers an answer Groq rejected', async (t) => {
  process.env.GROQ_API_KEY = 'test'
  let sent
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    sent = JSON.parse(options.body)
    return Response.json({ error: { code: 'json_validate_failed', failed_generation: '{"name":"Dal",}' } }, { status: 400 })
  })
  assert.deepEqual(parseJsonObject(await callGroq({ messages: [] })), { name: 'Dal' })
  assert.equal(sent.response_format.type, 'json_object')
})
