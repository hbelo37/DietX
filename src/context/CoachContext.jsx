import { createContext, useContext } from 'react'

// `open({ meal })` shows the coach over whatever is on screen, `close()` puts it away. `page` is a ref to the plan being looked at, if any.
export const CoachContext = createContext({ open: () => {}, close: () => {}, isOpen: false, page: { current: null } })
export const useCoach = () => useContext(CoachContext)
