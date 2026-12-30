import { handlePost, HttpError } from './_lib/ai.js'
import { normalizeFdcFood } from './_lib/foods.js'

export const config = { maxDuration: 15 }

// Only the food query or FDC ID goes to USDA, never the user's plan or profile.
export default handlePost(async ({ query, fdcId }) => {
  const key = (process.env.USDA_API_KEY || process.env.VITE_USDA_API_KEY)?.trim()
  if (!key) return { foods: [], unavailable: true }
  const detail = fdcId !== undefined
  const q = typeof query === 'string' ? query.trim() : ''
  if (detail ? !Number.isSafeInteger(fdcId) || fdcId <= 0 : q.length < 2 || q.length > 120) throw new HttpError(400, 'Enter a valid food search.')
  const url = new URL(detail ? `https://api.nal.usda.gov/fdc/v1/food/${fdcId}` : 'https://api.nal.usda.gov/fdc/v1/foods/search')
  url.searchParams.set('api_key', key)
  if (!detail) {
    url.searchParams.set('query', q)
    url.searchParams.set('pageSize', '12')
  }
  try {
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(8000) })
    if (!res.ok) return { foods: [], unavailable: true }
    const result = await res.json()
    if (detail) return { food: normalizeFdcFood(result) }
    return { foods: (Array.isArray(result.foods) ? result.foods : []).map(normalizeFdcFood).filter(Boolean).slice(0, 12) }
  } catch {
    // Manual logging is always available even when the external service isn't.
    return { foods: [], unavailable: true }
  }
})
