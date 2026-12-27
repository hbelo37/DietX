// The daily calories and nutrients a plan should aim for. The app shows it and the AI is given the same numbers.
// Calories use the Mifflin-St Jeor equation, which is made for healthy adults, so some people get no target.
const ACTIVITY = { sedentary: 1.2, lightly: 1.375, moderately: 1.55, very: 1.725 }
const ASK_A_DOCTOR = ['pregnant', 'breastfeeding', 'kidney disease']

export function dailyTarget({ age, gender, height, weight, activity, goals = [], conditions = [], dietType, macros }) {
  // Someone who knows their numbers gets exactly those.
  if (macros) {
    const [protein, carbs, fat] = [macros.protein, macros.carbs, macros.fat].map((x) => Math.round(Number(x)) || 0)
    const calories = protein * 4 + carbs * 4 + fat * 9
    return calories > 0 ? { calories, protein, carbs, fat } : null
  }
  const [years, cm, kg] = [age, height, weight].map(Number)
  if (!(years > 0 && cm > 0 && kg > 0 && ACTIVITY[activity])) return null
  if (years < 18) return { why: 'You are still growing, so we don’t set a calorie target.' }
  const care = conditions.find((c) => ASK_A_DOCTOR.includes(String(c).toLowerCase()))
  if (care) return { why: 'Your needs are different right now, so we don’t set a calorie target. Ask your doctor what suits you.' }

  const lose = goals.includes('lose')
  const muscle = goals.includes('muscle')
  const healthyMost = 25 * (cm / 100) ** 2
  const light = kg < 18.5 * (cm / 100) ** 2

  const resting = 10 * kg + 6.25 * cm - 5 * years + ({ Male: 5, Female: -161 }[gender] ?? -78)
  const change = lose && !light ? (muscle ? 0.9 : 0.82) : muscle ? 1.1 : 1
  const least = { Male: 1500, Female: 1200 }[gender] ?? 1350
  const calories = Math.round(Math.max(resting * ACTIVITY[activity] * change, least) / 10) * 10

  const perKg = muscle ? 1.8 : lose ? 1.6 : 1.2
  const protein = Math.round(Math.min(perKg * Math.min(kg, healthyMost), (calories * 0.35) / 4))
  const keto = dietType === 'keto'
  const fat = Math.round((keto ? calories - protein * 4 - 30 * 4 : calories * 0.3) / 9)
  const carbs = keto ? 30 : Math.round((calories - protein * 4 - fat * 9) / 4)
  return {
    calories, protein, carbs, fat,
    ...(lose && light && { why: 'You are already light for your height, so this doesn’t cut calories.' }),
  }
}
