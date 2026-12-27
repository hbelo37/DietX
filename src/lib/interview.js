import { activities, allergies as allergyOptions, caloriesOf, conditions as conditionOptions, diets, goals, lengths, lengthName, missing } from './answers.js'
import { medicineOf, supplementOptions } from './care.js'
import { allergyOf, readSentence } from './sentence.js'

// Making a plan by talking. Each question is one message, and any reply can answer more than was asked.
// All of it runs here, so it is instant and works before signing in.
const names = (options) => options.map(([id, label]) => ({ id, label }))
const pick = (options, text) => options.find(({ label }) => label.toLowerCase() === text) ?? options.find(({ id, label }) => text.includes(label.toLowerCase()) || text === String(id).toLowerCase())
const NONE = /^(?:no|nope|none|nothing|nil|n\/a|nah|not really|no thanks?|no thank you|skip|all good)[.! ]*$|\bno (?:known )?allergies\b|\b(?:don'?t|do not) (?:have|think|take)\b|^nothing\b/

const lengthOptions = Object.entries(lengths).map(([days, [label]]) => ({ id: Number(days), label }))
const genders = ['Male', 'Female', 'Other'].map((id) => ({ id, label: id }))
const MACROS = 'I know my macros'
const goalOptions = [...names(goals), { id: 'macros', label: MACROS }]
const allergyChoices = names(allergyOptions).slice(1)
const conditionChoices = conditionOptions.map((id) => ({ id, label: id }))

const bodyAsk = { age: 'How old are you?', height: 'How tall are you? Centimetres or feet, whichever you know.', weight: 'And what do you weigh?' }

// The next thing to ask, or null when there is enough to make a plan. `sure` holds the lists already confirmed.
export function nextQuestion(answers, sure = []) {
  if (!answers.way || (answers.way === 'body' && !answers.goals?.length)) return { key: 'goal', ask: 'What would you like to work towards?', choices: goalOptions, hint: 'Say it your way, like “lose weight, vegetarian, no nuts”' }
  if (answers.way === 'macros' && missing(2, answers)) {
    const typed = caloriesOf(answers.macros) > 0
    return { key: 'macros', ask: typed ? `${missing(2, answers)} What should they be?` : 'What are your daily numbers? Calories and protein are enough, and I’ll work out the rest.', hint: '2,200 kcal, 180g protein' }
  }
  if (answers.way === 'body') {
    if (!answers.gender) return { key: 'gender', ask: 'To work out your calories, are you…', choices: genders }
    const left = ['age', 'height', 'weight'].filter((key) => !inRange(key, answers[key]))
    if (left.length === 3) return { key: 'body', left, ask: 'How old are you, how tall, and what do you weigh?', hint: '31, 180 cm, 77 kg' }
    if (left.length > 0) return { key: 'body', left, ask: bodyAsk[left[0]], hint: { age: '31', height: '180 cm or 5 ft 9', weight: '77 kg' }[left[0]] }
    if (!answers.activity) return { key: 'activity', ask: 'In a normal week, how much do you exercise?', choices: names(activities) }
  }
  if (!answers.dietType) return { key: 'dietType', ask: 'What do you eat?', choices: names(diets) }
  if (!sure.includes('allergies')) {
    const known = (answers.allergies ?? []).filter((x) => x !== 'None')
    return { key: 'allergies', many: true, none: 'No allergies', chosen: known, ask: known.length > 0 ? `I’ll keep ${known.join(' and ').toLowerCase()} out. Any other allergies?` : 'Any allergies? I check every meal against these.', choices: allergyChoices, hint: 'Pick them, or type any others' }
  }
  if (!sure.includes('conditions')) return { key: 'conditions', many: true, none: 'Nothing', chosen: (answers.conditions ?? []).filter((x) => x !== 'None'), ask: 'Anything about your health I should plan around?', choices: conditionChoices, hint: 'Pick any, or type it' }
  if (!sure.includes('medicines')) return { key: 'medicines', many: true, private: true, none: 'No medicines', chosen: (answers.medicines ?? []).filter((x) => x !== 'None'), ask: 'Do you take any medicines? A few don’t mix with certain foods, so I’d plan around those.', choices: [], hint: 'Type the names' }
  if (!sure.includes('supplements')) return { key: 'supplements', many: true, none: 'No supplements', chosen: (answers.supplements ?? []).filter((x) => x !== 'None'), ask: 'And any supplements?', choices: supplementOptions.map((id) => ({ id, label: id })), hint: 'Pick them, or type any others' }
  if (!answers.length) return { key: 'length', ask: 'How long shall we plan for?', choices: lengthOptions, hint: 'Or say “5 days”' }
  if (answers.notes == null) return { key: 'notes', ask: 'Last one. Any foods you love, or anything else I should know?', choices: [{ id: '', label: 'That’s everything' }], hint: 'I love paneer, I cook on Sundays' }
  return null
}

const limits = { age: [13, 100], height: [100, 230], weight: [30, 250] }
const inRange = (key, value) => Number(value) >= limits[key][0] && Number(value) <= limits[key][1]

// "31, 180 cm, 77 kg", "I'm 31 and 5 ft 9", "170 lbs", or a bare number when only one thing was asked
export function readBody(reply, left) {
  let text = reply.toLowerCase().replace(/[’‘′]/g, "'").replace(/[”“″]/g, '"')
  const found = {}
  const take = (pattern, key, value) => {
    const match = pattern.exec(text)
    if (!match) return
    found[key] = String(Math.round(value(match)))
    text = text.replace(match[0], ' ')
  }
  take(/(\d)\s*(?:'|ft|feet|foot)\s*(\d{1,2})?\s*(?:"|''|in(?:ch(?:es)?)?\b)?/, 'height', ([, feet, inches]) => (feet * 12 + Number(inches ?? 0)) * 2.54)
  take(/(\d{3})\s*(?:cms?|centimet\w+)/, 'height', ([, cm]) => cm)
  take(/([12]\.\d{1,2})\s*(?:m\b|met\w+)/, 'height', ([, m]) => m * 100)
  take(/(\d{2,3}(?:\.\d+)?)\s*(?:kgs?|kilos?|kilograms?)/, 'weight', ([, kg]) => kg)
  take(/(\d{2,3})\s*(?:lbs?|pounds?)/, 'weight', ([, lb]) => lb / 2.2046)
  take(/(\d{1,3})\s*(?:years?|yrs?|y\/?o)\b(?: old)?/, 'age', ([, age]) => age)
  // Numbers without a unit answer what is still missing, in the order it was asked.
  const open = left.filter((key) => !found[key])
  const bare = [...text.matchAll(/\d{2,3}(?:\.\d+)?/g)].map(([n]) => n)
  bare.slice(0, open.length).forEach((n, i) => { found[open[i]] = String(Math.round(Number(n))) })
  return found
}

// A list in someone's own words. Known names are matched; short unknown ones are kept as they are.
function readList(reply, find, most = 3) {
  const text = reply.toLowerCase().replace(/[’‘]/g, "'").trim()
  const [, exception] = /\b(?:except|apart from|other than|but)\b(.+)$/.exec(text) ?? []
  const rest = (exception ?? text).replace(/^.*\b(?:allergic to|allergy to|intolerant to|i have|i've got|i (?:can't|don't|cannot|do not) (?:eat|have)|i avoid|avoid|without|i take|i'm on|i am on|i'm taking|i am taking)\b/, '').replace(/\ballerg(?:y|ies|ic)\b/g, '')
  const parts = rest.split(/,|&|\band\b|\bor\b|\+/).map((part) => part.replace(/^\s*(?:no|any|to|my|also|only|just|the)\s+/, '').replace(/[.!?]+$/, '').trim()).filter(Boolean)
  const known = parts.map(find)
  if (!known.some(Boolean) && !exception && NONE.test(text)) return ['None']
  const items = parts.flatMap((part, i) => known[i] ?? (part.length > 2 && part.split(' ').length <= most && !NONE.test(part) ? [part.charAt(0).toUpperCase() + part.slice(1)] : []))
  return [...new Set(items)]
}
const supplementOf = (word) => supplementOptions.find((x) => x.toLowerCase() === word) ?? { whey: 'Whey protein', protein: 'Whey protein', b12: 'Vitamin B12', d3: 'Vitamin D', 'vitamin d3': 'Vitamin D', 'fish oil': 'Omega-3', 'omega 3': 'Omega-3', multivitamins: 'Multivitamin' }[word]
const LISTS = { allergies: allergyOf, conditions: (word) => conditionOf(word), medicines: medicineOf, supplements: supplementOf }
const conditionOf = (word) => {
  const other = { diabetic: 'Diabetes', 'high bp': 'High blood pressure', bp: 'High blood pressure', hypertension: 'High blood pressure', cholesterol: 'High cholesterol', pcod: 'PCOS', thyroid: 'Thyroid issues', hypothyroidism: 'Thyroid issues', pregnancy: 'Pregnant', "i'm pregnant": 'Pregnant', 'i am pregnant': 'Pregnant', "i'm diabetic": 'Diabetes', 'i am diabetic': 'Diabetes', "i'm breastfeeding": 'Breastfeeding' }
  return conditionOptions.find((x) => x.toLowerCase() === word) ?? other[word]
}

// What a reply tells us, as { found, sure }. Null when it doesn't answer anything.
export function readReply(question, reply, answers = {}) {
  const text = reply.trim()
  const low = text.toLowerCase().replace(/[’‘]/g, "'").replace(/[.!]+$/, '')
  const { key } = question
  // A question back to us is not an answer, however many food words are in it.
  if (/\?$/.test(text) || /^(?:what|why|how|which|should|can|could|is|are|do|does)\b/.test(low)) return null

  if (LISTS[key]) {
    const items = readList(text, LISTS[key], key === 'medicines' ? 6 : 3)
    if (items.length === 0) return null
    const had = key === 'allergies' ? question.chosen ?? [] : []
    const all = items[0] === 'None' ? had : [...new Set([...had, ...items])]
    return { found: { [key]: all.length > 0 ? all : ['None'] }, sure: [key] }
  }
  if (key === 'notes') {
    const { dislikedFoods, allergies } = readSentence(text)
    const nothing = NONE.test(low) || /that'?s (?:everything|all|it)/.test(low)
    const real = (answers.allergies ?? []).filter((x) => x !== 'None')
    return { found: { notes: nothing ? '' : text.slice(0, 400), ...(dislikedFoods && { dislikedFoods: [...new Set([...(answers.dislikedFoods ?? []), ...dislikedFoods])] }), ...(allergies && { allergies: [...new Set([...real, ...allergies])] }) } }
  }

  const said = readSentence(text)
  const found = { ...said }
  if (key === 'body') Object.assign(found, readBody(text, question.left))
  else if (key === 'macros') {
    // "2200 and 180" without units is common enough to understand.
    if (!said.macros) {
      const [calories, protein] = (low.replace(/(\d),(\d{3})/g, '$1$2').match(/\d{2,4}/g) ?? []).map(Number)
      if (calories >= 1000) Object.assign(found, readSentence(`${calories} kcal${protein ? `, ${protein}g protein` : ''}`))
    }
  } else {
    if (key === 'goal' && !said.macros && /\bmacros\b/.test(low)) return { found: { way: 'macros' }, sure: [] }
    const option = question.choices && pick([...question.choices].sort((a, b) => b.label.length - a.label.length), low)
    if (option && key === 'goal') Object.assign(found, { way: said.macros ? 'macros' : 'body', goals: [...new Set([...(said.goals ?? []), option.id])] })
    else if (option) found[key] = option.id
    if (key === 'gender' && !found.gender) {
      const gender = /\b(?:woman|girl|f)\b/.test(low) ? 'Female' : /\b(?:man|guy|boy|m)\b/.test(low) ? 'Male' : ''
      if (gender) found.gender = gender
    }
    if (key === 'dietType' && !found.dietType && /\b(?:anything|everything|all|non.?veg\w*)\b/.test(low)) found.dietType = 'none'
    if (key === 'dietType' && /\bnon.?veg/.test(low)) found.dietType = 'none'
    if (key === 'activity' && !found.activity) {
      const times = Number(/\d/.exec(low)?.[0])
      if (times >= 0) found.activity = times === 0 ? 'sedentary' : times <= 2 ? 'lightly' : times <= 4 ? 'moderately' : 'very'
      else if (/\b(?:none|never|no|nothing|rarely|hardly)\b/.test(low)) found.activity = 'sedentary'
      else if (/\b(?:daily|every ?day)\b/.test(low)) found.activity = 'very'
    }
    if (key === 'length' && !found.length && /^\d{1,2}$/.test(low)) Object.assign(found, readSentence(`${low} days`))
  }
  if (key !== 'goal' && found.way === 'body' && answers.way === 'macros') delete found.way
  return Object.keys(found).length > 0 ? { found, sure: [] } : null
}

// Numbers that can't be right are said so, not silently asked again.
export function problemWith(question, found) {
  if (question.key !== 'body') return ''
  const wrong = Object.keys(limits).find((key) => found[key] && !inRange(key, found[key]))
  return wrong ? `That ${wrong} doesn’t look right to me. It should be between ${limits[wrong][0]} and ${limits[wrong][1]} ${{ age: 'years', height: 'cm', weight: 'kg' }[wrong]}.` : ''
}

export function summaryOf(answers) {
  const real = (list) => (list ?? []).filter((x) => x !== 'None')
  const labelOf = (options, id) => options.find(([value]) => value === id)?.[1]
  return [
    ['For', lengthName(answers.length)],
    ['Goal', answers.way === 'macros' ? 'Your own macros' : goals.filter(([id]) => answers.goals?.includes(id)).map(([, label]) => label).join(', ')],
    ['Diet', labelOf(diets, answers.dietType)],
    ['Careful with', [...real(answers.allergies), ...real(answers.conditions)].join(', ') || 'No allergies'],
    ['Leaving out', real(answers.dislikedFoods).join(', ')],
  ].filter(([, value]) => value)
}
