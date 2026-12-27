import test from 'node:test'
import assert from 'node:assert/strict'
import { COACH_PROMPT, describePerson, readReply, readTalk } from '../coach.js'
import { readAudio } from '../transcribe.js'
import { BadAnswerError, HttpError } from './ai.js'

test('the coach knows the person, and asks when allergies are unknown', () => {
  const days = Array.from({ length: 7 }, () => ({ day: 'Wednesday', meals: Array.from({ length: 5 }, () => ({ type: 'MORNING SNACK', name: 'x'.repeat(50), calories: 400, protein: 30 })) }))
  const about = describePerson({ dietary: { allergies: ['Nuts'] }, days, target: { calories: 1800 }, meal: { name: 'Rajma', day: 'Friday', type: 'LUNCH', ingredients: [{ name: 'Rajma', amount: '80g' }] } })
  assert.match(about, /Allergies: Nuts\./)
  assert.match(about, /looking at: Friday lunch, Rajma\. Ingredients for one: Rajma 80g/)
  assert.match(describePerson({}), /NOT KNOWN, so ask/)
  assert.ok((COACH_PROMPT.length + about.length) / 3.8 < 2200, String((COACH_PROMPT.length + about.length) / 3.8))
})

test('replies are cleaned, and allergens in them pointed out', () => {
  assert.deepEqual(readReply({ say: 'Have **almonds**.' }, ['Nuts']), { say: 'Have almonds.', change: '', newPlan: false, next: [], careful: ['Nuts'] })
  assert.equal(readReply({ change: 'Make Friday lighter' }).change, 'Make Friday lighter')
  assert.throws(() => readReply({}), BadAnswerError)
})

test('only a real message is sent on', () => {
  assert.deepEqual(readTalk([{ from: 'coach', text: 'Hi' }, { from: 'me', text: ' Hungry ' }]), [{ role: 'assistant', content: 'Hi' }, { role: 'user', content: 'Hungry' }])
  assert.throws(() => readTalk([{ from: 'coach', text: 'Hi' }]), HttpError)
})

test('recordings are checked', () => {
  assert.throws(() => readAudio({ audio: 'aGk=', type: 'audio/webm' }), /hear anything/)
  assert.throws(() => readAudio({ audio: 'x', type: 'text/html' }), /no recording/)
  assert.equal(readAudio({ audio: Buffer.alloc(300).toString('base64'), type: 'audio/webm;codecs=opus' }).length, 300)
})
