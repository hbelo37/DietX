import { findAllergens } from '../../api/_lib/allergens.js'
import { averageTotals } from './nutrition.js'
import { prepOf, weekOf } from './plan.js'
import { dailyTarget } from './target.js'
import { EVERYDAY } from './why.js'

// Everything here is worked out from someone's own plan and answers, so it is true for them.
const lower = (value) => String(value ?? '').toLowerCase()
const listed = (items) => items.join(', ').replace(/, ([^,]*)$/, ' and $1')
const minutesOf = (meal) => Number.parseInt(meal.prepTime, 10) || 0
const mealsOf = (plan, week) => weekOf(plan, week).flatMap((day) => day.meals).filter((meal) => !meal.out)
const wordsOf = (meal) => lower([meal.name, ...meal.ingredients.map((x) => x.name)].join(' | '))
// "Eggs" is also in "Egg curry"
const has = (meal, food) => wordsOf(meal).includes(lower(food).replace(/(?<=\w{2})s$/, ''))
const kcal = (value) => value.toLocaleString('en-US')

const GOALS = { lose: 'Lose weight', muscle: 'Gain muscle', maintain: 'Maintain your weight', healthy: 'Eat healthier', energy: 'More energy' }

export function goalOf(plan) {
  const goals = plan.asks?.goals ?? []
  const target = plan.target?.calories ? plan.target : null
  const average = averageTotals(plan)
  const name = GOALS[goals[0]] ?? (target ? 'Hit your daily numbers' : 'Eat well this week')
  const uses = target && plan.asks?.age ? dailyTarget({ ...plan.asks, goals: ['maintain'], conditions: plan.dietary?.conditions, dietType: plan.dietary?.dietType })?.calories : 0
  const gap = uses ? Math.round((uses - average.calories) / 10) * 10 : 0
  let text = target ? `Your plan averages ${kcal(average.calories)} kcal and ${average.protein}g protein a day.` : `Your plan averages ${kcal(average.calories)} kcal a day.`
  if (goals.includes('lose') && gap >= 100 && gap <= 1000) text += ` That is about ${kcal(gap)} kcal under what we estimate you use.`
  else if (goals.includes('muscle') && gap <= -100 && gap >= -1000) text += ` That is about ${kcal(-gap)} kcal over what we estimate you use, to build with.`
  return { name, text, also: goals.slice(1).map((id) => GOALS[id]).filter(Boolean), target, average }
}

export function lovedIn(plan, week) {
  const loved = plan.asks?.lovedFoods ?? []
  const meals = mealsOf(plan, week)
  const found = loved.filter((food) => meals.some((meal) => has(meal, food)))
  return { loved, found, missing: loved.filter((food) => !found.includes(food)) }
}

export function insightsOf(plan, week) {
  const meals = mealsOf(plan, week)
  if (meals.length === 0) return []
  const facts = []
  const { loved, found } = lovedIn(plan, week)
  if (found.length > 0) facts.push([`${found.length} of ${loved.length}`, `foods you love ${found.length === 1 ? 'is' : 'are'} in this week: ${listed(found.slice(0, 4)).toLowerCase()}`])
  const quick = meals.filter((meal) => minutesOf(meal) > 0 && minutesOf(meal) <= 20).length
  if (quick > 0) facts.push([`${quick} of ${meals.length}`, 'meals take 20 minutes or less'])
  const different = new Set(meals.flatMap((meal) => meal.ingredients.map((x) => lower(x.name)))).size
  if (different > 0) facts.push([String(different), 'different ingredients, so you are not eating the same thing every day'])
  const types = {}
  meals.forEach((meal) => { types[lower(meal.type)] = (types[lower(meal.type)] ?? 0) + meal.protein })
  const protein = meals.reduce((sum, meal) => sum + meal.protein, 0)
  const [top] = Object.entries(types).sort((a, b) => b[1] - a[1])
  if (protein > 0) facts.push([`${Math.round((top[1] / protein) * 100)}%`, `of your protein comes from ${top[0]}, so that is the meal not to skip`])
  return facts
}

// Groups of meals worth finding in a week. A group is left out when it holds nothing, or everything.
export function highlightsOf(days) {
  const meals = days.flatMap((day, d) => day.meals.map((meal, m) => ({ meal, at: `${d}-${m}` }))).filter(({ meal }) => !meal.out)
  const group = (label, test) => ({ label, at: meals.filter(({ meal }) => test(meal)).map(({ at }) => at) })
  const protein = meals.some(({ meal }) => meal.protein >= 30) ? 30 : 20
  const uses = {}
  meals.forEach(({ meal }) => new Set(meal.ingredients.map((x) => lower(x.name))).forEach((name) => { if (name && !EVERYDAY.test(name) && !/tomato|flour|atta|cucumber/.test(name)) uses[name] = (uses[name] ?? 0) + 1 }))
  const [common] = Object.entries(uses).sort((a, b) => b[1] - a[1])
  return [
    group('ready in 15 min', (meal) => minutesOf(meal) > 0 && minutesOf(meal) <= 15),
    group(`with ${protein}g+ protein`, (meal) => meal.protein >= protein),
    ...(common?.[1] >= 3 ? [group(`with ${common[0]}`, (meal) => meal.ingredients.some((x) => lower(x.name) === common[0]))] : []),
  ].filter(({ at }) => at.length > 0 && at.length < meals.length)
}

// Foods people often dislike that are worth another go, and an easier way to have them.
const TRY = [
  [/spinach|palak|methi/, 'has iron and folate', 'blended into dal or a paratha dough, where you hardly taste it'],
  [/broccoli/, 'has vitamin C and fibre', 'roasted until the edges are crisp'],
  [/cauliflower|gobi/, 'has vitamin C and is low in calories', 'roasted with spices, or grated in place of rice'],
  [/mushroom/, 'adds a meaty taste for very few calories', 'fried until golden, so they are not soft'],
  [/okra|bhindi/, 'is high in fibre', 'dry-fried whole, so it is not sticky'],
  [/eggplant|aubergine|baingan|brinjal/, 'is high in fibre', 'charred and mashed with spices'],
  [/beet/, 'has folate and fibre', 'grated raw into curd or a salad'],
  [/carrot/, 'has vitamin A', 'cut into sticks with a dip'],
  [/oats|oatmeal/, 'keeps you full with soluble fibre', 'as a savoury chilla in place of porridge', /keto/],
  [/lentil|\bdal\b/, 'has protein and fibre together', 'ground into a crisp chilla', /keto/],
  [/bean|rajma|chickpea|chole|chana/, 'has protein and fibre together', 'roasted until crunchy, as a snack', /keto/],
  [/tofu/, 'is a lean source of protein', 'pressed and fried until crisp'],
  [/\begg/, 'is a complete protein', 'scrambled into rice or a bhurji', /vegan|vegetarian/],
  [/curd|yog/, 'has protein and calcium', 'as a spiced raita or a dip', /vegan/],
  [/paneer/, 'has protein and calcium', 'grilled as tikka', /vegan/],
  [/fish|salmon|tuna/, 'has protein and omega-3 fats', 'grilled with lemon and spices', /vegan|vegetarian/],
]

// One disliked food that could help. Never something they are allergic to, and nothing for someone with a health condition.
export function worthTrying(plan, week) {
  const { dislikedFoods = [], allergies = [], conditions = [], dietType = '' } = plan.dietary ?? {}
  if (conditions.length > 0) return null
  for (const food of dislikedFoods) {
    const match = TRY.find(([pattern]) => pattern.test(lower(food)))
    if (!match || match[3]?.test(lower(dietType)) || findAllergens({ name: food }, allergies).length > 0) continue
    if (mealsOf(plan, week).some((meal) => has(meal, food))) continue
    return { food: lower(food), why: match[1], how: match[2] }
  }
  return null
}

// A few small things to do this week that help with the goal
export function quickGoals(plan, week) {
  const goals = plan.asks?.goals ?? []
  const well = (plan.dietary?.conditions ?? []).length === 0
  const meals = mealsOf(plan, week)
  const list = []
  const [prep] = prepOf(plan, week)
  if (prep) list.push(prep)
  if (goals.includes('muscle')) {
    const snack = meals.find((meal) => lower(meal.type).includes('snack') && meal.protein >= 8)
    list.push(snack ? `Don’t skip your snacks. ${snack.name} has ${snack.protein}g of protein` : 'Have some protein at every meal, not only at dinner')
    if (well) list.push('Do two strength sessions')
  }
  if (goals.includes('lose')) {
    list.push('Swap sugary drinks for water, or tea and coffee without sugar')
    if (well) list.push('Take a 10 minute walk after dinner on three days')
  }
  if (goals.includes('energy')) list.push('Eat breakfast on every day it is planned')
  const fiber = Math.round(meals.reduce((sum, meal) => sum + (meal.fiber || 0), 0) / (weekOf(plan, week).length || 1))
  if (fiber > 0 && fiber < 25) list.push(`Add a fruit or a handful of vegetables a day. Your plan has about ${fiber}g of fibre, and adults are advised to have at least 25g`)
  list.push('Buy everything on your list in one trip', 'Drink a glass of water with every meal')
  return [...new Set(list)].slice(0, 4)
}

