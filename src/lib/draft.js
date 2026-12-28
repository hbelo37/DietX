// The answers and plan being worked on. Signed in, they stay in this browser tab.
// Before sign-in they are kept for a day, so they survive creating an account and confirming the email.
const KEY = 'dietx-draft'
const DAY = 24 * 60 * 60 * 1000
const EMPTY = { answers: {}, plan: null, planId: null }

const load = (storage) => {
  try {
    return JSON.parse(storage().getItem(KEY))
  } catch {
    return null
  }
}
const session = () => sessionStorage
const local = () => localStorage

function readGuest() {
  const saved = load(local)
  return saved && Date.now() - saved.at < DAY ? saved.answers ?? {} : null
}

export function readDraft(userId) {
  const guest = readGuest()
  if (!userId) return { ...EMPTY, answers: guest ?? {} }

  const saved = load(session)
  const own = saved?.userId === userId ? { ...EMPTY, ...saved.draft } : EMPTY
  if (!guest) return own
  // Answers given before signing in now belong to this account.
  const draft = { ...EMPTY, answers: { ...own.answers, ...guest } }
  writeDraft(userId, draft)
  try { localStorage.removeItem(KEY) } catch { /* nothing to remove */ }
  return draft
}

export function writeDraft(userId, draft) {
  try {
    if (userId) sessionStorage.setItem(KEY, JSON.stringify({ userId, draft }))
    else localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), answers: draft.answers }))
  } catch (err) {
    console.error('Could not keep a copy of your answers:', err)
  }
}

export function clearDraft() {
  try {
    sessionStorage.removeItem(KEY)
    localStorage.removeItem(KEY)
  } catch { /* storage is blocked, so there is nothing to clear */ }
}

// With allergies answered they are at, or close to, the end. The questions open at the first one still missing.
export const guestIsReady = () => Boolean(readGuest()?.allergies?.length)
export const afterSignIn = () => (guestIsReady() ? (readGuest()?.pantryResume ? '/onboarding?step=pantry' : '/onboarding?step=review') : '/dashboard')
