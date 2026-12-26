// Shared by the AI endpoints. Files under a "_" folder are not deployed as endpoints.

// If AI features start failing with "model does not exist", check
// https://console.groq.com/docs/deprecations and update this ID.
const GROQ_MODEL = 'openai/gpt-oss-120b'

export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

async function requireUser(req) {
  const url = process.env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, '')
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY?.trim()
  if (!url || !anonKey) throw new HttpError(500, 'Supabase is not configured on the server')

  const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1]
  if (!token) throw new HttpError(401, 'Please sign in to use this feature')

  const response = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
  })
  if (response.status === 401 || response.status === 403) {
    throw new HttpError(401, 'Your session has expired. Please sign in again.')
  }
  if (!response.ok) throw new HttpError(503, 'Could not check your sign-in. Please try again.')
}

export async function callGroq(options, tooLongMessage = 'The AI response was cut off. Please try again.') {
  // VITE_GROQ_API_KEY is only a fallback for the old setup. Vercel should define GROQ_API_KEY.
  const apiKey = (process.env.GROQ_API_KEY || process.env.VITE_GROQ_API_KEY)?.trim()
  if (!apiKey) throw new HttpError(500, 'Missing GROQ_API_KEY on server')

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({ model: GROQ_MODEL, reasoning_effort: 'low', ...options }),
  })
  const data = await response.json().catch(() => null)

  if (!response.ok) {
    console.error('Groq error:', response.status, data?.error?.message)
    if (response.status === 401) throw new HttpError(502, 'The AI service rejected the server\'s Groq API key.')
    if (response.status === 429) {
      throw new HttpError(429, 'The AI service is busy or its usage limit was reached. Please wait a minute and try again.')
    }
    throw new HttpError(502, data?.error?.message || 'The AI service failed. Please try again.')
  }

  const choice = data?.choices?.[0]
  if (choice?.finish_reason === 'length') throw new HttpError(502, tooLongMessage)
  if (!choice?.message?.content) throw new HttpError(502, 'Empty response from AI')
  return choice.message.content
}

export function parseJsonObject(content) {
  const json = content.match(/\{[\s\S]*\}/)?.[0].replace(/,\s*([\]}])/g, '$1')
  try {
    return JSON.parse(json)
  } catch {
    throw new HttpError(502, 'The AI returned an unreadable response. Please try again.')
  }
}

// Wraps an endpoint: POST only, signed-in users only, errors returned as { error }.
export function handlePost(run) {
  return async function handler(req, res) {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
    try {
      await requireUser(req)
      return res.status(200).json(await run(req.body ?? {}))
    } catch (err) {
      if (err instanceof HttpError) return res.status(err.status).json({ error: err.message })
      console.error('AI endpoint error:', err)
      return res.status(500).json({ error: 'Something went wrong. Please try again.' })
    }
  }
}
