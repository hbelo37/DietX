import { cuisineValue } from './cuisine.js'

// The questions behind a plan, shared by the step-by-step screens and the chat.
export const same = (names) => names.map(name => [name, name])

export const goals = [['lose', 'Lose weight'], ['muscle', 'Gain muscle'], ['maintain', 'Maintain weight'], ['healthy', 'Eat healthier'], ['energy', 'More energy']]
export const activities = [['sedentary', 'Barely exercise'], ['lightly', 'Exercise 1 to 2 times'], ['moderately', 'Exercise 3 to 4 times'], ['very', 'Exercise 5 or more times']]
export const diets = [['none', 'Everything'], ['vegetarian', 'Vegetarian'], ['vegan', 'Vegan'], ['keto', 'Keto'], ['paleo', 'Paleo'], ['mediterranean', 'Mediterranean']]
export const allergies = [['None', 'No allergies'], ...same(['Gluten', 'Dairy', 'Nuts', 'Soy', 'Eggs', 'Shellfish', 'Fish', 'Sesame', 'Corn', 'Wheat'])]
export const conditions = ['Diabetes', 'High blood pressure', 'High cholesterol', 'PCOS', 'IBS', 'Thyroid issues', 'Heart disease', 'Kidney disease', 'Pregnant', 'Breastfeeding']
export const lengths = { 3: ['3 days', 'A quick start'], 7: ['1 week', 'One shop'], 14: ['2 weeks', 'Two shops'], 28: ['4 weeks', 'Four shops'] }
export const lengthName = (days) => lengths[days]?.[0] ?? `${days} ${days === 1 ? 'day' : 'days'}`
export const LAST = 4

// Already filled in with a common answer, and changed on the last screen only by people who want to.
export const extras = [
  { key: 'mealsPerDay', short: 'Meals a day', start: '3', options: same(['2', '3', '4', '5']) },
  { key: 'cookingTime', short: 'Time to cook a meal', start: '30', options: [['15', '15 min'], ['30', '30 min'], ['60', '1 hour'], ['60+', 'Longer']] },
  { key: 'budget', short: 'Grocery budget', start: 'moderate', options: [['budget', 'Low'], ['moderate', 'Medium'], ['nolimit', 'No limit']] },
]

export const caloriesOf = ({ protein, carbs, fat } = {}) => (Number(protein) || 0) * 4 + (Number(carbs) || 0) * 4 + (Number(fat) || 0) * 9

// What is sent to the AI and saved: every question answered, with "None" left out of lists.
export function fullProfile({ way, macros, ...rest }) {
  const answers = { ...rest, length: undefined }
  const real = (list) => (list ?? []).filter(x => x !== 'None')
  return {
    ...Object.fromEntries(extras.map(({ key, start }) => [key, start])),
    ...Object.fromEntries(Object.entries(answers).filter(([key, value]) => value && !key.startsWith('pantry'))),
    cuisineRegion: cuisineValue(answers.cuisineRegion),
    allergies: real(answers.allergies),
    conditions: real(answers.conditions),
    medicines: real(answers.medicines),
    supplements: real(answers.supplements),
    ...(way === 'macros' && { macros }),
  }
}

export const bodyFields = [['age', 'Age', 'years', 13, 100], ['height', 'Height', 'cm', 100, 230], ['weight', 'Weight', 'kg', 30, 250]]

// What is still missing on a screen, or '' when it is done
export function missing(step, answers) {
  if (step === 1) return answers.way ? '' : 'Choose how to start'
  if (step === 2 && answers.way === 'macros') {
    const { protein, carbs, fat } = answers.macros ?? {}
    if (![protein, carbs, fat].every(x => Number(x) >= 0 && x !== '' && x != null)) return 'Enter your protein, carbs and fat'
    const calories = caloriesOf(answers.macros)
    if (calories < 1000) return 'That is under 1,000 kcal a day, which is too little for us to plan. Please check your numbers.'
    return calories > 7000 ? 'That is over 7,000 kcal a day. Please check your numbers.' : ''
  }
  if (step === 2) {
    if (!answers.goals?.length) return 'Choose at least one goal'
    if (!answers.gender) return 'Choose your gender'
    const wrong = bodyFields.find(([key, , , min, max]) => !(Number(answers[key]) >= min && Number(answers[key]) <= max))
    if (wrong) return `Enter your ${wrong[0]}, between ${wrong[3]} and ${wrong[4]} ${wrong[2]}`
    return answers.activity ? '' : 'Choose how much you exercise'
  }
  if (step === 3) {
    if (!answers.dietType) return 'Choose what you eat'
    return answers.allergies?.length ? '' : 'Choose your allergies, or "No allergies"'
  }
  return ''
}
