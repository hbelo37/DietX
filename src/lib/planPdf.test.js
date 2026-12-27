import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { jsPDF } from 'jspdf'
import { example } from './example.js'
import { groceriesOf } from './plan.js'
import { drawPlan, printable } from './planPdf.js'

function draw(week) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  for (const weight of [400, 500, 600]) {
    doc.addFileToVFS(`${weight}.ttf`, readFileSync(new URL(`../assets/fonts/InstrumentSans-${weight}.ttf`, import.meta.url)).toString('base64'))
    doc.addFont(`${weight}.ttf`, 'Instrument Sans', 'normal', weight)
  }
  const said = []
  const text = doc.text
  doc.text = (words, x, y, options) => {
    said.push({ words, x, y, end: options.align === 'right' ? x : x + doc.getTextWidth(words), page: doc.getCurrentPageInfo().pageNumber })
    return text.call(doc, words, x, y, options)
  }
  drawPlan(doc, week)
  return { said, all: said.map(({ words }) => words).join(' '), pages: doc.getNumberOfPages() }
}
const fits = (said) => said.forEach(({ words, x, y, end }) => assert.ok(x >= 15.9 && end <= 194.6 && y >= 15.9 && y <= 286, `"${words}" is off the page at ${x}, ${y}`))
const week = { title: 'My week', facts: 'About 1,830 kcal a day', days: example.days, goal: example.target, groceries: groceriesOf(example, 0) }

test('prints every day, meal and grocery inside the page', () => {
  const { said, all, pages } = draw(week)
  fits(said)
  for (const day of example.days) assert.ok(all.includes(day.day))
  for (const { item } of week.groceries) assert.ok(all.includes(item), item)
  assert.ok(pages <= 7, `${pages} pages`)
})

test('keeps long recipes, many meals and odd plans inside the page', () => {
  const steps = Array.from({ length: 9 }, () => 'Stir the pan slowly for a few minutes until everything is soft and smells good, then turn the heat down and cover it. '.repeat(2))
  const days = example.days.map((day) => ({ ...day, meals: [...day.meals, ...day.meals.slice(0, 2)].map((meal) => ({ ...meal, steps, tip: 'It keeps for two days.' })) }))
  fits(draw({ ...week, days, prep: steps }).said)
  fits(draw({ title: 'Old plan', days: [{ day: 'Monday', meals: [{ name: 'Soup' }, { type: 'dinner', out: true }] }, { day: 'Tuesday' }] }).said)
})

test('leaves out a meal eaten out, and scales groceries for more people', () => {
  const [first, ...rest] = example.days
  const days = [{ ...first, meals: first.meals.map((meal, i) => (i === 0 ? { ...meal, name: 'Secret dish', out: true } : meal)) }, ...rest]
  const { all } = draw({ ...week, days, groceries: [{ item: 'Curd', amount: '150g' }], people: 2 })
  assert.ok(!all.includes('Secret dish') && all.includes('Eating out') && all.includes('300g') && all.includes('for 2 people'))
})

test('drops characters the font cannot print', () => {
  assert.equal(printable('🍲 Crème brûlée – ½ cup\n₹20'), 'Crème brûlée – ½ cup ₹20')
})
