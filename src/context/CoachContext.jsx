import { createContext, useContext } from 'react'

// `open({ meal })` shows the coach over whatever is on screen. `page` is a ref to the plan being looked at, if any.
export const CoachContext = createContext({ open: () => {}, page: { current: null } })
export const useCoach = () => useContext(CoachContext)
