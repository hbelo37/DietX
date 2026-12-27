import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { CoachContext } from '../context/CoachContext'
import { useAuth } from '../context/DietXAuthContext'
import { goals as goalNames } from '../lib/answers'
import { postJson } from '../lib/api'
import { forgetTalk, readTalk, writeTalk } from '../lib/talk'
import { Composer, Thread } from './Chat'
import { Icon } from './ui'

const HELLO = 'Hi, I’m your coach. Ask me about food, cooking, training or habits, or tell me what to change in your plan.'

// What is worth asking right now, from the plan on screen
function ideas(page, meal) {
  if (meal) return [meal.ingredients[0] && `What can I use instead of ${meal.ingredients[0].name.toLowerCase()}?`, 'How do I know it’s cooked?', 'Can I make it ahead?', 'Make it quicker'].filter(Boolean)
  if (!page) return ['How do I eat more protein?', 'I get hungry between meals', 'Help me start a new plan']
  return [page.tomorrow && `Make ${page.tomorrow} lighter`, 'I’m hungry between meals', 'What should I eat before a workout?', 'I had a big dinner. What now?'].filter(Boolean)
}

function CoachPanel({ meal: about, page, userId, onClose }) {
  const ref = useRef(null)
  const navigate = useNavigate()
  const [meal, setMeal] = useState(about)
  const [messages, setMessages] = useState(() => readTalk(userId))
  const [waiting, setWaiting] = useState('')
  const [next, setNext] = useState(null)
  const now = page.current

  // A small chat window beside the page. On a phone, or over an open meal, it takes the whole focus instead.
  const [alone] = useState(() => Boolean(about) || window.matchMedia('(max-width: 640px)').matches)

  useEffect(() => {
    const dialog = ref.current
    if (alone) dialog.showModal()
    else {
      dialog.show()
      dialog.querySelector('#coach')?.focus()
    }
    // Pick up where they left off
    const body = dialog.querySelector('.coach-body')
    body.scrollTop = body.scrollHeight
    return () => dialog.close()
  }, [alone])
  useEffect(() => { writeTalk(userId, messages) }, [userId, messages])

  // Only the newest message can offer something to tap, so an old Undo can't bring back an old plan.
  const add = (message) => setMessages((prev) => [...prev.map((m) => ({ ...m, actions: undefined })), message])
  const leave = (path) => { onClose(); navigate(path) }

  const change = async (request) => {
    const plan = page.current
    if (!plan) return add({ from: 'coach', text: 'I need your plan open to change it.', actions: [{ label: 'Open my week', icon: 'plans', onClick: () => leave('/week') }] })
    const { say, undo } = await plan.change(request)
    setNext(null)
    add({ from: 'coach', text: say, ...(undo && { actions: [{ label: 'Undo', icon: 'swap', onClick: () => add({ from: 'coach', text: undo() ? 'Done. Your plan is back to how it was.' : page.current ? 'Your plan has changed since then, so I left it as it is.' : 'I can only undo that while your plan is open, so I left it as it is.' }) }] }) })
  }

  const send = async (text) => {
    const talk = [...messages, { from: 'me', text }]
    add({ from: 'me', text })
    setNext([])
    setWaiting('Your coach is typing')
    const plan = page.current
    try {
      // Simple changes are understood right here, so they are instant.
      if (plan?.isSimple(text)) return await change(text)
      const answer = await postJson('/api/coach', {
        messages: talk.slice(-9).filter((m) => !m.error).map(({ from, text: said }) => ({ from, text: said })),
        today: new Date().toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' }),
        meal, supplements: plan?.supplements, supplementsOk: plan?.supplementsOk, ...plan?.about, goals: goalNames.filter(([id]) => plan?.goals?.includes(id)).map(([, label]) => label),
      })
      if (answer.change) {
        setWaiting('Changing your plan')
        return await change(answer.change)
      }
      setNext(answer.next)
      add({ from: 'coach', text: answer.say || 'Let’s make a new plan together.', careful: answer.careful, ...(answer.newPlan && { actions: [{ label: 'Start a new plan', icon: 'plus', onClick: () => leave('/onboarding?chat=1') }] }) })
    } catch (err) {
      setNext(null)
      add({ from: 'coach', text: err.message || 'Something went wrong. Please try again.', error: true })
    } finally {
      setWaiting('')
    }
  }

  const said = messages.filter((m) => m.from === 'me').slice(-6).map((m) => m.text)
  const replies = (next?.length > 0 ? next : ideas(now, meal)).filter((idea) => !said.includes(idea))
  return (
    <dialog ref={ref} className="panel coach" aria-label="Your coach" onCancel={(e) => { e.preventDefault(); onClose() }} onKeyDown={(e) => { if (!alone && e.key === 'Escape') onClose() }} onClick={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="coach-in">
        <div className="coach-head">
          <div><h2>Coach</h2><p>AI guidance, not medical advice</p></div>
          {messages.length > 0 && <button type="button" className="text-btn" disabled={Boolean(waiting)} onClick={() => { forgetTalk(); setMessages([]); setNext(null) }}>Clear</button>}
          <button type="button" className="round" aria-label="Close coach" onClick={onClose}><Icon name="close" /></button>
        </div>
        <div className="coach-body">
          <Thread messages={[{ from: 'coach', text: HELLO }, ...messages]} waiting={waiting} listen>
            {!waiting && <div className="replies" role="group" aria-label="Quick replies">{replies.map((idea) => <button type="button" key={idea} className="pill" onClick={() => send(idea)}>{idea}</button>)}</div>}
          </Thread>
        </div>
        <footer>
          {meal && <p className="about"><span>About {meal.name}</span><button type="button" className="round" aria-label="Talk about everything" onClick={() => setMeal(null)}><Icon name="close" /></button></p>}
          <Composer id="coach" label="Ask, or say what to change" busy={Boolean(waiting)} voice focus={window.matchMedia('(min-width: 821px)').matches} onSend={send} onError={(text) => add({ from: 'coach', text, error: true })} />
        </footer>
      </div>
    </dialog>
  )
}

// Keeps one coach for the whole app, over any screen.
export default function CoachProvider({ children }) {
  const { user } = useAuth()
  const page = useRef(null)
  const [shown, setShown] = useState(null)
  const { pathname } = useLocation()
  const open = useCallback((about = {}) => setShown(about), [])
  const close = useCallback(() => setShown(null), [])
  const isOpen = Boolean(shown && user)
  const value = useMemo(() => ({ open, close, isOpen, page }), [open, close, isOpen])
  // Making a plan has its own chat, so this one steps aside.
  if (shown && pathname === '/onboarding') setShown(null)
  return (
    <CoachContext.Provider value={value}>
      {children}
      {isOpen && <CoachPanel key={shown.meal?.name ?? ''} meal={shown.meal} page={page} userId={user.id} onClose={close} />}
    </CoachContext.Provider>
  )
}
