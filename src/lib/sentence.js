// Reads "2,200 kcal, 180g protein, no eggs, 5 days" into answers to our questions.
const DIETS = [['vegan', /\bvegan\b/], ['vegetarian', /\bveg(?:etarian|gie)?\b/], ['keto', /\bketo\b/], ['paleo', /\bpaleo\b/], ['mediterranean', /\bmediterranean\b/]]
const GOALS = [['lose', /\b(?:lose|losing|loss|cut|cutting)\b/], ['muscle', /\b(?:muscle|bulk|bulking)\b/]]
const ALLERGIES = { gluten: 'Gluten', dairy: 'Dairy', milk: 'Dairy', lactose: 'Dairy', nut: 'Nuts', peanut: 'Nuts', soy: 'Soy', soya: 'Soy', egg: 'Eggs', shellfish: 'Shellfish', prawn: 'Shellfish', shrimp: 'Shellfish', fish: 'Fish', sesame: 'Sesame', corn: 'Corn', wheat: 'Wheat' }
export const allergyOf = (word) => ALLERGIES[word] ?? ALLERGIES[word.replace(/s$/, '')]
export const LENGTHS = [3, 7, 14, 28]
// Up to a week can be any number of days. Longer plans come in whole weeks.
const lengthFor = (days) => (days <= 7 ? Math.max(days, 1) : days <= 17 ? 14 : 28)

// Only calories and protein known? Fat takes 28% and carbs take what is left.
export function fillMacros({ calories, protein, carbs, fat }) {
  const p = protein || Math.round((calories * 0.25) / 4)
  const f = fat || (carbs ? Math.max(Math.round((calories - p * 4 - carbs * 4) / 9), 0) : Math.round((calories * 0.28) / 9))
  return { protein: p, carbs: carbs || Math.max(Math.round((calories - p * 4 - f * 9) / 4), 0), fat: f }
}

export function readSentence(sentence) {
  const text = sentence.toLowerCase().replace(/[’‘]/g, "'")
  const number = (pattern) => { const found = pattern.exec(text); return found ? Number(found[1].replace(/,/g, '')) : 0 }
  const gramsOf = (name) => number(new RegExp(`(\\d{2,3})\\s*g?(?:rams?)?(?: of)? ${name}`)) || number(new RegExp(`${name}:? (\\d{2,3})`))
  const found = {}

  const [protein, carbs, fat] = [gramsOf('protein'), gramsOf('carb(?:ohydrate)?s?'), gramsOf('fat')]
  const calories = number(/(\d,?\d{3}|\d{3})\s*(?:k?cals?\b|calories)/) || (protein && carbs && fat ? protein * 4 + carbs * 4 + fat * 9 : 0)
  if (calories) Object.assign(found, { way: 'macros', macros: fillMacros({ calories, protein, carbs, fat }) })

  const goals = GOALS.filter(([, words]) => words.test(text)).map(([id]) => id)
  if (goals.length > 0) Object.assign(found, { goals }, !calories && { way: 'body' })

  const diet = DIETS.find(([, words]) => words.test(text))
  if (diet) found.dietType = diet[0]

  const span = /(\d+|a|an|one|two|three|four)[ -](day|week|month)s?\b/.exec(text)
  if (span) {
    const count = Number(span[1]) || { two: 2, three: 3, four: 4 }[span[1]] || 1
    found.length = lengthFor(count * { day: 1, week: 7, month: 28 }[span[2]])
  }

  const avoid = [...text.matchAll(/\b(?:no|without|avoid|allergic to|hate)\s+([a-z]+(?:(?:\s*,\s*|\s+(?:and|or)\s+)(?:no\s+)?[a-z]+)*)/g)]
    .flatMap(([, words]) => words.split(/\s*,\s*|\s+(?:and|or)\s+/)).map((word) => word.replace(/^no\s+/, '').trim())
    .filter((word) => word.length > 2 && !/^(?:vegan|vegetarian|keto|paleo|mediterranean|cooking|lose|gain|restrictions?|allerg\w+|one|two|three|four)$/.test(word))
  const allergies = [...new Set(avoid.map(allergyOf).filter(Boolean))]
  const disliked = avoid.filter((word) => !allergyOf(word)).map((word) => word.charAt(0).toUpperCase() + word.slice(1))
  if (allergies.length > 0) found.allergies = allergies
  if (disliked.length > 0) found.dislikedFoods = disliked
  return found
}
