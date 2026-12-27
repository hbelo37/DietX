// The last part of the conversation with the coach. It stays on this device, for this account.
const KEY = 'dietx-coach'

export function readTalk(userId) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    return saved?.userId === userId && Array.isArray(saved.messages) ? saved.messages : []
  } catch {
    return []
  }
}

export function writeTalk(userId, messages) {
  try {
    const kept = messages.filter((m) => !m.error).slice(-40).map(({ from, text, careful }) => ({ from, text, careful }))
    localStorage.setItem(KEY, JSON.stringify({ userId, messages: kept }))
  } catch { /* storage is blocked, so it lasts until the coach closes */ }
}

export function forgetTalk() {
  try { localStorage.removeItem(KEY) } catch { /* nothing to remove */ }
}
