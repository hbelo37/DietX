import { useEffect, useState } from 'react'
import { useAuth } from '../context/DietXAuthContext'

// The user's saved plans, active first, then newest first. `plans` is null until they load.
export function usePlans() {
  const { getSavedMealPlans } = useAuth()
  const [plans, setPlans] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let current = true
    getSavedMealPlans()
      .then(data => { if (current) setPlans(data) })
      .catch(err => {
        console.error('Error loading plans:', err)
        if (current) setError('We could not load your saved plans. Please refresh to try again.')
      })
    return () => { current = false }
  }, [getSavedMealPlans])

  return { plans, setPlans, error }
}
