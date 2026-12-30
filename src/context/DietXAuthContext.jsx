import { createContext, useCallback, useContext, useMemo, useState, useEffect } from 'react'
import { supabase } from '../lib/dietx-supabase'
import { forgetCare } from '../lib/care'
import { clearDraft } from '../lib/draft'
import { forgetTalk } from '../lib/talk'
import { cuisineValue } from '../lib/cuisine.js'
import { ACTIVE_PLAN_KEY, activeFirst, activeSelection } from '../lib/activePlan'

const AuthContext = createContext()

function mapFormToPreferenceRow(userId, formData) {
  const n = (v, fallback = 0) => {
    const x = Number(v)
    return Number.isFinite(x) ? x : fallback
  }
  // Column names match the live table, which has no underscores in the multi-word ones.
  return {
    user_id: userId,
    age: Math.round(n(formData.age)),
    gender: formData.gender ?? '',
    height: Math.round(n(formData.height)),
    weight: n(formData.weight),
    goals: Array.isArray(formData.goals) ? formData.goals : [],
    activity: formData.activity ?? '',
    cookingtime: formData.cookingTime ?? '',
    mealsperday: n(formData.mealsPerDay, 3),
    lovedfoods: Array.isArray(formData.lovedFoods) ? formData.lovedFoods : [],
    dislikedfoods: Array.isArray(formData.dislikedFoods) ? formData.dislikedFoods : [],
    diettype: formData.dietType ?? '',
    allergies: Array.isArray(formData.allergies) ? formData.allergies : [],
    conditions: Array.isArray(formData.conditions) ? formData.conditions : [],
    budget: formData.budget ?? '',
    notes: typeof formData.notes === 'string' ? formData.notes : '',
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    const restoreSession = async () => {
      try {
        // initialize() reads the OAuth result from the URL, and is the only call that reports why it failed.
        const { error } = await supabase.auth.initialize()
        if (error) setAuthError(error.message || 'Sign-in failed')
        const { data: { session } } = await supabase.auth.getSession()
        setUser(session?.user ?? null)
      } catch (err) {
        console.error('Failed to restore session:', err)
        setAuthError(err.message || 'Sign-in failed')
      } finally {
        setLoading(false)
      }
    }
    restoreSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  const savePreferences = useCallback(async (formData) => {
    const u = (await supabase.auth.getUser()).data.user
    if (!u) throw new Error('You must be signed in to save preferences')

    const row = mapFormToPreferenceRow(u.id, formData)
    const { error } = await supabase.from('user_preferences').upsert(row, { onConflict: 'user_id' })
    if (error) throw error
    if (formData.cuisineRegion != null) {
      const { error: cuisineError } = await supabase.auth.updateUser({ data: { dietx_cuisine_region: cuisineValue(formData.cuisineRegion) } })
      if (cuisineError) console.error("Could not remember cuisine preference:", cuisineError.message)
    }
  }, [])

  // Last time's answers, in the shape the questions use, or null
  const getPreferences = useCallback(async () => {
    const u = (await supabase.auth.getUser()).data.user
    if (!u) return null
    const { data: row, error } = await supabase.from('user_preferences').select('*').eq('user_id', u.id).maybeSingle()
    if (error) throw error
    if (!row) return null
    return {
      cuisineRegion: cuisineValue(u.user_metadata?.dietx_cuisine_region),
      age: row.age, gender: row.gender, height: row.height, weight: row.weight, goals: row.goals ?? [], activity: row.activity,
      cookingTime: row.cookingtime, mealsPerDay: String(row.mealsperday ?? ''), lovedFoods: row.lovedfoods ?? [], dislikedFoods: row.dislikedfoods ?? [],
      dietType: row.diettype, allergies: row.allergies ?? [], conditions: row.conditions ?? [], budget: row.budget, notes: row.notes ?? '',
    }
  }, [])

  // Updates the saved plan when there is one, otherwise saves a new one. Returns its id.
  const storeMealPlan = useCallback(async (id, planName, planData, expectedUpdatedAt) => {
    const u = (await supabase.auth.getUser()).data.user
    if (!u) throw new Error('You must be signed in to save a meal plan')

    if (id) {
      let update = supabase.from('saved_meal_plans')
        .update({ plan_data: planData, updated_at: new Date().toISOString() }).eq('id', id)
      if (expectedUpdatedAt) update = update.eq('updated_at', expectedUpdatedAt)
      const { data, error } = await update.select('id')
      if (error) throw new Error(error.message || 'Could not save meal plan.')
      if (data?.length) return id
      if (expectedUpdatedAt) throw new Error('Your active plan changed. Refresh before saving.')
    }
    const { data, error } = await supabase.from('saved_meal_plans')
      .insert({ user_id: u.id, plan_name: planName, plan_data: planData }).select('id').single()
    if (error) throw new Error(error.message || 'Could not save meal plan. Check that saved_meal_plans exists in Supabase.')
    return data.id
  }, [])

  const deleteMealPlan = useCallback(async (id) => {
    const { data, error } = await supabase.from('saved_meal_plans').delete().eq('id', id).select('id')
    if (error || !data?.length) throw new Error(error?.message || 'Could not delete this plan.')
  }, [])

  const getSavedMealPlans = useCallback(async () => {
    const u = (await supabase.auth.getUser()).data.user
    if (!u) return []

    const { data, error } = await supabase
      .from('saved_meal_plans')
      .select('id, user_id, plan_name, plan_data, created_at, updated_at')
      .eq('user_id', u.id)
      .order('created_at', { ascending: false })

    if (error) throw error
    return activeFirst(data ?? [], u.user_metadata?.[ACTIVE_PLAN_KEY])
  }, [])

  const makeActivePlan = useCallback(async id => {
    const u = (await supabase.auth.getUser()).data.user
    if (!u) throw new Error('Sign in to choose your active plan.')
    const { data: rows, error: loadError } = await supabase.from('saved_meal_plans')
      .select('id, created_at').eq('user_id', u.id).order('created_at', { ascending: false })
    if (loadError) throw new Error(loadError.message || 'Could not load your plans.')
    const selection = activeSelection(rows ?? [], id)
    const { error } = await supabase.auth.updateUser({ data: { [ACTIVE_PLAN_KEY]: selection } })
    if (error) throw new Error(error.message || 'Could not make this plan active.')
  }, [])

  const signInWithGoogle = useCallback(() => {
    // Use site root so Vercel always serves SPA + Supabase can finish PKCE / hash recovery before client routes elsewhere.
    const redirectTo = `${window.location.origin}/`
    return supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    })
  }, [])

  const value = useMemo(
    () => ({
      user,
      loading,
      authError,
      signUp: (email, password) => supabase.auth.signUp({ email, password }),
      signIn: (email, password) => supabase.auth.signInWithPassword({ email, password }),
      signInWithGoogle,
      signOut: () => {
        clearDraft()
        forgetTalk()
        forgetCare()
        return supabase.auth.signOut()
      },
      savePreferences,
      getPreferences,
      storeMealPlan,
      deleteMealPlan,
      getSavedMealPlans,
      makeActivePlan,
    }),
    [user, loading, authError, signInWithGoogle, savePreferences, getPreferences, storeMealPlan, deleteMealPlan, getSavedMealPlans, makeActivePlan]
  )

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components -- pairing hook with AuthProvider is intentional
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}