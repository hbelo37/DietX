import { supabase } from './dietx-supabase'

// Calls one of our /api endpoints as the signed-in user.
export async function postJson(path, body) {
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) throw new Error('Please sign in to use this feature')

  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify(body),
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) throw new Error(data?.error || `The server did not respond correctly (${response.status}). Please try again.`)
  return data
}
