import { useCallback, useEffect, useRef, useState } from 'react'
import { postJson } from './api.js'

const LONGEST = 60 // seconds
const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']
export const canRecord = () => Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder)

const base64 = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
  reader.onerror = () => reject(new Error('We could not read that recording. Please try again.'))
  reader.readAsDataURL(blob)
})

// Tap to talk, tap to send. `state` is 'idle', 'starting', 'listening' or 'reading'.
export function useVoice({ onText, onError }) {
  const [state, setState] = useState('idle')
  const [seconds, setSeconds] = useState(0)
  const live = useRef(null)
  const gone = useRef(false)
  const handlers = useRef({ onText, onError })
  useEffect(() => { handlers.current = { onText, onError } })

  const end = useCallback((keep) => {
    const now = live.current
    if (!now) return
    now.keep = keep
    clearInterval(now.timer)
    if (now.recorder.state !== 'inactive') now.recorder.stop()
  }, [])

  useEffect(() => {
    gone.current = false
    return () => { gone.current = true; end(false) }
  }, [end])

  const start = async () => {
    setState('starting')
    let stream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (err) {
      setState('idle')
      return handlers.current.onError(err.name === 'NotAllowedError' ? 'Your browser is blocking the microphone. Allow it for this site, or type instead.' : 'We could not find a microphone. You can type instead.')
    }
    const quiet = () => stream.getTracks().forEach((track) => track.stop())
    if (gone.current) return quiet()
    const type = TYPES.find((x) => MediaRecorder.isTypeSupported(x))
    const recorder = new MediaRecorder(stream, { ...(type && { mimeType: type }), audioBitsPerSecond: 32000 })
    const parts = []
    const began = Date.now()
    const now = { recorder, keep: true, timer: setInterval(() => {
      const passed = Math.floor((Date.now() - began) / 1000)
      setSeconds(passed)
      if (passed >= LONGEST) end(true)
    }, 250) }
    live.current = now
    recorder.ondataavailable = ({ data }) => { if (data.size > 0) parts.push(data) }
    recorder.onstop = async () => {
      quiet()
      live.current = null
      if (gone.current) return
      if (!now.keep) return setState('idle')
      setState('reading')
      try {
        const blob = new Blob(parts, { type: recorder.mimeType || 'audio/webm' })
        const { text } = await postJson('/api/transcribe', { audio: await base64(blob), type: blob.type })
        if (gone.current) return
        setState('idle')
        handlers.current.onText(text)
      } catch (err) {
        if (gone.current) return
        setState('idle')
        handlers.current.onError(err.message)
      }
    }
    setSeconds(0)
    recorder.start()
    setState('listening')
  }

  return { state, seconds, start, send: () => end(true), cancel: () => end(false) }
}
