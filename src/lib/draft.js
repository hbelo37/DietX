// The answers and plan being worked on, kept only in this browser tab.
const KEY = 'dietx-draft'
const EMPTY = { answers: {}, plan: null }

export function readDraft(userId) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY))
    return saved?.userId === userId ? { answers: saved.answers ?? {}, plan: saved.plan ?? null } : EMPTY
  } catch {
    return EMPTY
  }
}

export function writeDraft(userId, { answers, plan }) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ userId, answers, plan }))
  } catch (err) {
    console.error('Could not keep a copy of your answers:', err)
  }
}

export function clearDraft() {
  try {
    sessionStorage.removeItem(KEY)
  } catch { /* storage is blocked, so there is nothing to clear */ }
}
