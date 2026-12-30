// Only a plan ID and the newest saved plan's server creation timestamp live
// in the account's auth metadata. The actual plan data stays in Supabase.
export const ACTIVE_PLAN_KEY = 'dietx_active_plan'

export function activeSelection(plans, id) {
  if (!plans.some(plan => plan.id === id)) throw new Error('This saved plan is no longer available.')
  return { id, through: plans[0].created_at }
}

// Newest-created plans are active by default. An explicit selection remains
// active until a newer plan is created, or the selected plan is deleted.
// Compare the server timestamps (not the device clock).
export function activeFirst(plans, selection) {
  if (!plans.length || !selection?.id || !selection.through) return plans
  const newest = plans[0].created_at
  const newestMs = Date.parse(newest), throughMs = Date.parse(selection.through)
  if (!Number.isFinite(newestMs) || !Number.isFinite(throughMs) || newestMs > throughMs || (newestMs === throughMs && newest > selection.through)) return plans
  const index = plans.findIndex(plan => plan.id === selection.id)
  if (index <= 0) return plans
  return [plans[index], ...plans.slice(0, index), ...plans.slice(index + 1)]
}
