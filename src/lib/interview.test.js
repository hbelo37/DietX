import test from 'node:test'
import assert from 'node:assert/strict'
import { missing } from './answers.js'
import { nextQuestion, problemWith, readBody, readReply, summaryOf } from './interview.js'

// Talks through a whole plan and returns what was asked and understood.
function talk(replies, answers = {}) {
  let sure = []
  const asked = []
  for (const reply of replies) {
    const question = nextQuestion(answers, sure)
    asked.push(question.key)
    const read = readReply(question, reply, answers)
    assert.ok(read, `${question.key}: ${reply}`)
    answers = { ...answers, ...read.found }
    sure = [...sure, ...(read.sure ?? [])]
  }
  return { answers, asked, done: nextQuestion(answers, sure) === null }
}

test('a whole plan by talking', () => {
  const { answers, done, asked } = talk(['Lose weight', 'I am a woman', "31, 5'9 and 70 kg", '3 times', 'vegetarian', 'nuts and mustard', 'thyroid', 'I take thyronorm 50mcg and vitamin b tablets', 'whey and creatine', '5 days', 'I love paneer, no mushrooms'])
  assert.ok(done, asked.join())
  assert.deepEqual([answers.goals, answers.gender, answers.age, answers.height, answers.weight, answers.activity], [['lose'], 'Female', '31', '175', '70', 'moderately'])
  assert.deepEqual([answers.allergies, answers.conditions, answers.length, answers.dislikedFoods, answers.medicines, answers.supplements], [['Nuts', 'Mustard'], ['Thyroid issues'], 5, ['Mushrooms'], ['Thyronorm', 'Vitamin b tablets'], ['Whey protein', 'Creatine']])
  assert.equal(missing(2, answers) + missing(3, answers), '')
})

test('macros in one sentence skip the body questions, and allergies are still confirmed', () => {
  const { answers, asked, done } = talk(['2,200 kcal, 180g protein, vegan, no eggs, two weeks', 'none', 'no', "I don't take any", 'none', 'skip'])
  assert.deepEqual(asked, ['goal', 'allergies', 'conditions', 'medicines', 'supplements', 'notes'])
  assert.ok(done)
  assert.deepEqual([answers.allergies, answers.macros.protein, answers.length], [['Eggs'], 180, 14])
  assert.deepEqual(talk(['I know my macros', '2200 and 180']).answers.macros.protein, 180)
})

test('allergies are never lost in how they are said', () => {
  const ask = nextQuestion({ way: 'macros', macros: { protein: 180, carbs: 200, fat: 60 }, dietType: 'none' })
  const of = (reply) => readReply(ask, reply)?.found.allergies
  assert.deepEqual(of('No'), ['None'])
  assert.deepEqual(of("I don't have any"), ['None'])
  assert.deepEqual(of('no allergies except mustard'), ['Mustard'])
  assert.deepEqual(of("I don't have any but peanuts"), ['Nuts'])
  assert.deepEqual(of("I don't eat mustard"), ['Mustard'])
  assert.deepEqual(of('no peanuts'), ['Nuts'])
  assert.deepEqual(of("I'm allergic to shellfish and kiwi."), ['Shellfish', 'Kiwi'])
  assert.equal(of('what counts as an allergy?'), undefined)
})

test('body numbers in any order and unit', () => {
  const left = ['age', 'height', 'weight']
  assert.deepEqual(readBody('31, 180, 77', left), { age: '31', height: '180', weight: '77' })
  assert.deepEqual(readBody('77 kg, 180cm, 31', left), { height: '180', weight: '77', age: '31' })
  assert.deepEqual(readBody('1.8 m and 170 lbs', left), { height: '180', weight: '77' })
  assert.match(problemWith({ key: 'body' }, { age: '5' }), /between 13 and 100/)
})

test('questions back are not answers', () => {
  const ask = nextQuestion({ way: 'macros', macros: { protein: 180, carbs: 200, fat: 60 } })
  assert.equal(readReply(ask, 'what is keto?'), null)
  assert.equal(readReply(ask, 'non veg').found.dietType, 'none')
  assert.equal(readReply(ask, 'Everything').found.dietType, 'none')
  assert.deepEqual(summaryOf({ way: 'macros', dietType: 'vegan', allergies: ['None'], length: 7 }), [['For', '1 week'], ['Goal', 'Your own macros'], ['Diet', 'Vegan'], ['Careful with', 'No allergies']])
})
