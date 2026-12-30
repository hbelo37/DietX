import { useEffect, useId, useRef, useState } from 'react'
import { CUISINE_OPTIONS, cuisineValue, getDeviceCuisine } from '../lib/cuisine.js'

export default function CuisinePreference({ value, onChange }) {
  const id = useId()
  const request = useRef(0)
  const [locating, setLocating] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => () => { request.current++ }, [])
  const locate = async () => {
    const token = ++request.current
    setLocating(true); setMessage('')
    try {
      const region = await getDeviceCuisine()
      if (token !== request.current) return
      if (region) { onChange(region); setMessage('Suggested from your approximate location. You can change it.') }
      else setMessage('No regional match for this location. Choose a cuisine manually.')
    } catch (error) { if (token === request.current) setMessage(error.message) }
    finally { if (token === request.current) setLocating(false) }
  }
  return <div className="extra cuisine-preference">
    <label className="label" htmlFor={id}>Preferred cuisine (optional)</label>
    <select id={id} className="field" value={cuisineValue(value)} onChange={e => { request.current++; setLocating(false); setMessage(''); onChange(e.target.value) }}>
      {CUISINE_OPTIONS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select>
    <button type="button" className="text-btn" disabled={locating} onClick={locate}>{locating ? 'Finding your region…' : 'Use my location'}</button>
    <p className="muted">{message || 'Suggest Indian regional food from your device location. Only the cuisine preference is saved.'}</p>
  </div>
}
