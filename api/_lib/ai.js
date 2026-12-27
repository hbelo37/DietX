import { jsonrepair } from 'jsonrepair'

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

function groqKey() {
  // VITE_GROQ_API_KEY is only a fallback for the old setup. Vercel should define GROQ_API_KEY.
  const apiKey = (process.env.GROQ_API_KEY || process.env.VITE_GROQ_API_KEY)?.trim()
  if (!apiKey) throw new HttpError(500, 'Missing GROQ_API_KEY on server')
  return apiKey
}

export async function callGroq(options, tooLongMessage = 'The AI response was cut off. Please try again.') {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${groqKey()}` },
    body: JSON.stringify({ model: GROQ_MODEL, reasoning_effort: 'low', response_format: { type: 'json_object' }, ...options }),
  })
  const data = await response.json().catch(() => null)

  // Groq rejects its own output when the JSON is slightly off, but sends it back. It can usually be repaired.
  if (response.status === 400 && data?.error?.code === 'json_validate_failed') {
    console.warn('Groq returned invalid JSON')
    return data.error.failed_generation ?? ''
  }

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

// Turns a short recording into text.
export async function transcribe(audio, type) {
  const form = new FormData()
  form.append('file', new Blob([audio], { type }), `voice.${/mp4|aac|m4a/.test(type) ? 'm4a' : /ogg/.test(type) ? 'ogg' : 'webm'}`)
  form.append('model', 'whisper-large-v3-turbo')
  form.append('temperature', '0')
  form.append('prompt', 'Talking to a food coach about meals: paneer, dal, roti, rajma, kcal, protein, carbs.')
  const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${groqKey()}` }, body: form })
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    console.error('Groq voice error:', response.status, data?.error?.message)
    if (response.status === 429) throw new HttpError(429, 'Voice is busy right now. Please type it, or try again in a minute.')
    throw new HttpError(502, 'We could not understand that recording. Please try again, or type it.')
  }
  return String(data?.text ?? '').trim()
}

// Thrown when the AI's answer can't be used, so asking again may help.
export class BadAnswerError extends HttpError {
  constructor(message) {
    super(502, message)
  }
}

export function parseJsonObject(content) {
  const start = content.indexOf('{')
  if (start !== -1) {
    // Drop any text after the last closing brace, unless the answer never closes.
    const end = content.lastIndexOf('}')
    const json = end > start ? content.slice(start, end + 1) : content.slice(start)
    for (const read of [JSON.parse, (text) => JSON.parse(jsonrepair(text))]) {
      try {
        const value = read(json)
        if (value && typeof value === 'object' && !Array.isArray(value)) return value
      } catch { /* try the next way */ }
    }
  }
  throw new BadAnswerError('The AI returned an unreadable response. Please try again.')
}

// Asks once more when the answer can't be used and there is still time before the function is stopped.
export async function withRetry(run, startedAt = Date.now()) {
  try {
    return await run()
  } catch (err) {
    if (!(err instanceof BadAnswerError) || Date.now() - startedAt > 25000) throw err
    console.warn('Asking the AI again:', err.message)
    return run()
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
