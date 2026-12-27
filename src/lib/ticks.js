import { useState } from 'react'

// Meals eaten and groceries bought, remembered on this device for each plan.
const keyFor = (planId) => `dietx-ticks-${planId}`

function read(planId) {
  try {
    return JSON.parse(localStorage.getItem(keyFor(planId))) ?? {}
  } catch {
    return {}
  }
}

export function useTicks(planId, name, initial = []) {
  const [ticked, setTicked] = useState(() => (planId ? read(planId)[name] ?? initial : initial))
  const toggle = (item) => {
    const next = ticked.includes(item) ? ticked.filter(x => x !== item) : [...ticked, item]
    setTicked(next)
    navigator.vibrate?.(8)
    if (!planId) return
    try {
      localStorage.setItem(keyFor(planId), JSON.stringify({ ...read(planId), [name]: next }))
    } catch { /* storage is blocked, so ticks last until the page closes */ }
  }
  return [ticked, toggle]
}

export function usePeople(planId) {
  const [people, setPeople] = useState(() => (planId && read(planId).people) || 1)
  const change = (count) => {
    setPeople(count)
    if (!planId) return
    try {
      localStorage.setItem(keyFor(planId), JSON.stringify({ ...read(planId), people: count }))
    } catch { /* storage is blocked, so this lasts until the page closes */ }
  }
  return [people, change]
}

export function clearTicks(planId) {
  try { localStorage.removeItem(keyFor(planId)) } catch { /* nothing to clear */ }
}

export const dateKey = () => new Date().toLocaleDateString('en-CA')
