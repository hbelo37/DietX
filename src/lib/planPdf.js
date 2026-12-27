import { byAisle, forPeople } from './groceries.js'
import { averageTotals, cookingSteps, dayTotals } from './nutrition.js'

// Lays one week out on A4: the week on a page, each day in full, then the shopping list. Sizes are in mm, type in points.
const PAGE = { width: 210, height: 297, side: 16, top: 16, bottom: 279 }
const WIDTH = PAGE.width - PAGE.side * 2
const RIGHT = PAGE.width - PAGE.side
const INK = '#1b1a17'
const MUTED = '#6d6a62'
const LINE = '#dedcd5'
const ACCENT = '#56653a'
const TINT = '#f2f4ec'
const FONT = 'Instrument Sans'

const lineOf = (size) => size * 0.3528 * 1.32
const kcal = (value) => `${Math.round(value).toLocaleString('en-US')} kcal`
const short = (date) => date?.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const sentence = (text) => { const words = String(text ?? '').toLowerCase(); return words.charAt(0).toUpperCase() + words.slice(1) }

// The font has Latin letters only. Anything else, such as an emoji, would print as an empty box.
export const printable = (value) => String(value ?? '').normalize('NFC')
  .replace(/[^\x20-\x7e\u00a0-\u017f\u2010-\u2015\u2018-\u201d\u2022\u2026\u2044\u20ac\u20b9\u2122\u2153-\u215e\u2212]/g, (c) => (/\s/.test(c) ? ' ' : c.normalize('NFD').replace(/[^\x20-\x7e]/g, '')))
  .replace(/ +/g, ' ').trim()

export function drawPlan(doc, { title, facts, days, dates, goal, prep = [], groceries = [], people = 1 }, artOf = () => null) {
  let y = PAGE.top
  const type = (size, weight = 400, color = INK) => doc.setFont(FONT, 'normal', weight).setFontSize(size).setTextColor(color)
  const say = (text, x, at, align = 'left') => doc.text(text, x, at, { align, baseline: 'top' })
  const wrap = (text, width) => doc.splitTextToSize(printable(text), width)
  const rule = (at, from = PAGE.side, to = RIGHT) => doc.setDrawColor(LINE).setLineWidth(0.2).line(from, at, to, at)
  const newPage = () => { doc.addPage(); y = PAGE.top }
  const pageNow = () => doc.getCurrentPageInfo().pageNumber
  const paragraph = (lines, x, size, at) => { lines.forEach((line, i) => say(line, x, at + i * lineOf(size))); return at + lines.length * lineOf(size) }

  // The week on one page
  const links = []
  type(12, 600); say('DietX', PAGE.side, y)
  if (dates?.length) { type(9, 400, MUTED); say([short(dates[0]), short(dates.at(-1))].filter((x, i, all) => all.indexOf(x) === i).join(' to '), RIGHT, y + 0.8, 'right') }
  y += 15
  type(24, 600); y = paragraph(wrap(title, WIDTH), PAGE.side, 24, y)
  if (facts) { type(10, 400, MUTED); y = paragraph(wrap(facts, WIDTH), PAGE.side, 10, y + 1) }
  y += 6

  const average = averageTotals({ days })
  if (average?.calories) {
    const box = [['An average day', 'calories', kcal], ['Protein', 'protein', (v) => `${v}g`], ['Carbs', 'carbs', (v) => `${v}g`], ['Fat', 'fat', (v) => `${v}g`]]
    doc.setFillColor(TINT).roundedRect(PAGE.side, y, WIDTH, 21, 3, 3, 'F')
    box.forEach(([name, key, show], i) => {
      const x = PAGE.side + 6 + i * (WIDTH / 4)
      type(8, 400, MUTED); say(name, x, y + 4)
      type(14, 600); say(show(average[key]), x, y + 7.8)
      if (goal?.[key]) { type(7.5, 400, MUTED); say(`Goal ${show(goal[key])}`, x, y + 14.6) }
    })
    y += 28
  }

  // A column for each kind of meal. A day with two snacks gets two snack columns.
  const slotsOf = (day) => { const seen = {}; return new Map((day.meals ?? []).map((meal) => { const kind = sentence(meal.type) || 'Meal'; seen[kind] = (seen[kind] ?? 0) + 1; return [`${kind}|${seen[kind]}`, meal] })) }
  const rows = days.map(slotsOf)
  const columns = [...rows.reduce((a, b) => (b.size > a.size ? b : a), new Map()).keys()]
  rows.forEach((row) => row.forEach((_, key) => { if (!columns.includes(key)) columns.push(key) }))
  const first = 27
  const wide = (WIDTH - first) / Math.max(columns.length, 1)
  const size = columns.length > 4 ? 7.5 : 9.5
  const headRow = () => {
    type(8, 500, MUTED); columns.forEach((key, i) => say(key.split('|')[0], PAGE.side + first + i * wide, y))
    y += 6
  }
  headRow()
  days.forEach((day, d) => {
    type(size, 500)
    const cells = columns.map((key) => { const meal = rows[d].get(key); return meal && { meal, lines: wrap(meal.out ? 'Eating out' : meal.name, wide - 4) } })
    const tall = Math.max(...cells.map((cell) => (cell ? cell.lines.length * lineOf(size) + 4.4 : 0)), 11) + 7
    if (y + tall > PAGE.bottom) { newPage(); headRow() }
    rule(y)
    type(10, 600); say(printable(day.day), PAGE.side, y + 3)
    type(8, 400, MUTED); [short(dates?.[d]), kcal(dayTotals(day).calories)].filter(Boolean).forEach((text, i) => say(text, PAGE.side, y + 7.8 + i * 3.8))
    cells.forEach((cell, i) => {
      if (!cell) return
      const x = PAGE.side + first + i * wide
      type(size, 500, cell.meal.out ? MUTED : INK)
      const end = paragraph(cell.lines, x, size, y + 3)
      if (!cell.meal.out) { type(7.5, 400, MUTED); say(kcal(cell.meal.calories), x, end + 0.6) }
    })
    links.push({ page: pageNow(), y, tall })
    y += tall
  })
  rule(y)

  // Things to do before the week starts go under the table, or with the shopping list when they don't fit there.
  type(9.5)
  const ahead = prep.map((step) => wrap(step, WIDTH - 7))
  const drawAhead = () => {
    type(12, 600); say('Get ahead', PAGE.side, y)
    y += 7
    y = numbered(ahead, PAGE.side, 9.5)
  }
  const aheadFits = y + 15 + ahead.reduce((sum, lines) => sum + lines.length * lineOf(9.5) + 1.2, 0) <= PAGE.bottom
  if (ahead.length > 0 && aheadFits) { y += 8; drawAhead() }

  function numbered(steps, x, at) {
    steps.forEach((lines, i) => {
      if (y + lines.length * lineOf(at) > PAGE.bottom) newPage()
      type(at, 500, ACCENT); say(String(i + 1), x, y)
      type(at); y = paragraph(lines, x + 6, at, y) + 1.2
    })
    return y
  }

  // Each day in full. A meal is measured first, so it is never cut across two pages.
  const left = PAGE.side + 17
  const room = RIGHT - left
  const HEAD = 15
  const measure = (meal) => {
    if (meal.out) return { meal, tall: 17 }
    type(11.5, 600)
    const name = wrap(meal.name, room - 34)
    const pieces = (meal.ingredients ?? []).map((ing) => {
      type(9); const food = printable(ing.name); const foodWide = doc.getTextWidth(food)
      const amount = printable(ing.amount); return { food, amount, foodWide, wide: foodWide + (amount ? doc.getTextWidth(amount) + 1.2 : 0) }
    }).filter((piece) => piece.food)
    let [x, row] = [0, 0]
    pieces.forEach((piece) => { if (x > 0 && x + piece.wide > room) { x = 0; row += 1 } piece.x = x; piece.row = row; x += piece.wide + 5 })
    type(9)
    const steps = cookingSteps(meal).map((step) => wrap(step, room - 6)).filter((lines) => lines.join(''))
    const tip = meal.tip ? wrap(`Tip: ${meal.tip}`, room) : []
    const tall = 4.6 + name.length * lineOf(11.5) + (pieces.length ? 2 + (row + 1) * 4.9 : 0) + (steps.length ? 2.4 + steps.reduce((sum, lines) => sum + lines.length * lineOf(9) + 1.2, 0) : 0) + (tip.length ? 1.6 + tip.length * lineOf(9) : 0) + 8
    return { meal, name, pieces, lastRow: row, steps, tip, tall: Math.max(tall, 21) }
  }
  const drawMeal = ({ meal, name, pieces, lastRow, steps, tip, tall }) => {
    const start = y
    const from = pageNow()
    const minutes = parseInt(meal.prepTime, 10)
    type(8, 400, MUTED); say([sentence(meal.type), !meal.out && minutes > 0 && `${minutes} min`].filter(Boolean).join(', '), left, y)
    if (meal.out) { type(11.5, 500, MUTED); say('Eating out', left, y + 4.6); y += tall; return }
    const art = artOf(meal)
    doc.setFillColor(INK).roundedRect(PAGE.side, y, 12, 12, 2.8, 2.8, 'F')
    if (art) doc.addImage(art, 'PNG', PAGE.side + 2.25, y + 2.25, 7.5, 7.5, art.slice(-60))
    type(10, 600); say(kcal(meal.calories), RIGHT, y + 0.2, 'right')
    type(8, 400, MUTED); say(`${meal.protein}g protein`, RIGHT, y + 4.8, 'right'); say(`${meal.carbs}g carbs, ${meal.fat}g fat`, RIGHT, y + 8.6, 'right')
    type(11.5, 600); y = paragraph(name, left, 11.5, y + 4.6)
    if (pieces.length) {
      y += 2
      // The figures on the right take more lines than a short name, so the ingredients start below them.
      y = Math.max(y, start + 13)
      pieces.forEach((piece) => {
        type(9); say(piece.food, left + piece.x, y + piece.row * 4.9)
        type(9, 400, MUTED); if (piece.amount) say(piece.amount, left + piece.x + piece.foodWide + 1.2, y + piece.row * 4.9)
      })
      y += (lastRow + 1) * 4.9
    }
    if (steps.length) { y += 2.4; numbered(steps, left, 9) }
    if (tip.length) {
      if (y + 1.6 + tip.length * lineOf(9) > PAGE.bottom) newPage()
      type(9, 400, MUTED); y = paragraph(tip, left, 9, y + 1.6)
    }
    y = pageNow() === from ? Math.max(y + 8, start + 21) : y + 8
  }

  const tallest = PAGE.bottom - PAGE.top
  days.forEach((day, d) => {
    const meals = (day.meals ?? []).map(measure)
    const whole = HEAD + meals.reduce((sum, meal) => sum + meal.tall + 2, 0) - 8
    // A day stays on one page when it fits on one, so two days often share a page.
    const need = whole <= tallest ? whole : HEAD + (meals[0]?.tall ?? 0)
    if (d === 0 || y + 6 + need > PAGE.bottom) newPage()
    else y += 6
    links[d].to = pageNow()
    const head = (note) => {
      type(16, 600); say(printable(day.day), PAGE.side, y)
      const at = PAGE.side + doc.getTextWidth(printable(day.day)) + 3
      type(9, 400, MUTED); say([short(dates?.[d]), note].filter(Boolean).join(', '), at, y + 2.1)
      const sum = dayTotals(day)
      say(`${kcal(sum.calories)}, ${sum.protein}g protein`, RIGHT, y + 2.1, 'right')
      rule(y + 9)
      y += HEAD
    }
    head()
    meals.forEach((meal, i) => {
      if (i > 0 && y + meal.tall - 8 > PAGE.bottom && y > PAGE.top + HEAD) { newPage(); head('continued') }
      drawMeal(meal)
    })
  })

  // The shopping list, in two columns with boxes to tick
  let listPage
  const late = ahead.length > 0 && !aheadFits
  if (late) { newPage(); drawAhead(); y += 10 }
  if (groceries.length > 0) {
    if (!late || y > PAGE.height / 2) newPage()
    listPage = pageNow()
    type(20, 600); say('Groceries', PAGE.side, y)
    type(9, 400, MUTED); say(`${groceries.length} items, for ${people === 1 ? 'one person' : `${people} people`}`, RIGHT, y + 3.2, 'right')
    y += 14
    const gap = 12
    const column = (WIDTH - gap) / 2
    let side = 0
    let top = y
    const next = () => { if (side === 0) { side = 1; y = top } else { newPage(); top = y; side = 0 } }
    const groups = byAisle(groceries).map(([aisle, items]) => [aisle === 'Oils, spices and extras' ? 'You may have these already' : aisle, items.map((item) => {
      type(9.5); const amount = printable(forPeople(item.amount, people)); const lines = wrap(item.item, column - 9 - (amount ? Math.min(doc.getTextWidth(amount), 34) : 0))
      return { lines, amount, tall: Math.max(lines.length * lineOf(9.5), 4.4) + 2.6 }
    })])
    // Fill the first column to about half, so the two end level.
    const all = groups.reduce((sum, [, items]) => sum + 14 + items.reduce((a, item) => a + item.tall, 0), 0)
    groups.forEach(([aisle, items], g) => {
      const group = 8 + items.reduce((a, item) => a + item.tall, 0)
      const past = side === 0 && g > 0 && y - top + group / 2 > all / 2
      if (past || (y + Math.min(group, 30) > PAGE.bottom)) next()
      const x = () => PAGE.side + side * (column + gap)
      type(11, 600); say(aisle, x(), y)
      y += 7
      items.forEach((item) => {
        if (y + item.tall > PAGE.bottom) next()
        doc.setDrawColor('#a9a69c').setLineWidth(0.25).roundedRect(x(), y, 3.6, 3.6, 0.8, 0.8, 'S')
        type(9.5); paragraph(item.lines, x() + 6.4, 9.5, y)
        type(9.5, 400, MUTED); if (item.amount) say(item.amount, x() + column, y, 'right')
        y += item.tall
      })
      y += 6
    })
  }

  // On a screen, a day on the first page opens that day.
  links.forEach(({ page, y: at, tall, to }) => { doc.setPage(page); doc.link(PAGE.side, at, WIDTH, tall, { pageNumber: to }) })
  doc.outline.add(null, 'The week', { pageNumber: 1 })
  days.forEach((day, d) => doc.outline.add(null, printable(day.day), { pageNumber: links[d].to }))
  if (listPage) doc.outline.add(null, 'Groceries', { pageNumber: listPage })

  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page)
    type(7.5, 400, MUTED)
    say(page === 1 ? 'Calories and nutrients are estimates.' : printable(`DietX, ${title}`), PAGE.side, 285)
    say(`${page} of ${pages}`, RIGHT, 285, 'right')
  }
  return doc
}
