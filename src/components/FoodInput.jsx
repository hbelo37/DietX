import { useEffect, useRef, useState } from 'react'

export default function FoodInput({ id, label, tags, setTags }) {
  const [input, setInput] = useState('')
  const [results, setResults] = useState([])
  const latest = useRef('')
  const timer = useRef()

  useEffect(() => () => clearTimeout(timer.current), [])

  const search = async (query) => {
    try {
      const res = await fetch(`https://api.nal.usda.gov/fdc/v1/foods/search?query=${encodeURIComponent(query)}&pageSize=6&api_key=${import.meta.env.VITE_USDA_API_KEY}`)
      const data = await res.json()
      // A slow answer to an older search must not replace a newer one.
      if (latest.current !== query) return
      const foods = data.foods?.map(f => f.description.split(',')[0].trim()) || []
      setResults([...new Set(foods)].slice(0, 6))
    } catch (e) {
      console.error(e)
    }
  }

  const change = (value) => {
    setInput(value)
    const query = value.trim()
    latest.current = query
    clearTimeout(timer.current)
    if (query.length < 2) setResults([])
    else timer.current = setTimeout(() => search(query), 250)
  }

  const add = (food) => {
    const name = food.trim()
    if (name && !tags.includes(name)) setTags([...tags, name])
    change('')
  }

  return (
    <div className="search">
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} className="field" placeholder="Type a food, press Enter" value={input} autoComplete="off" onChange={e => change(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(input) } }} />
      {results.length > 0 && <div className="results">{results.map(food => <button type="button" key={food} onClick={() => add(food)}>{food}</button>)}</div>}
      {tags.length > 0 && <div className="tags">{tags.map(tag => <button type="button" key={tag} aria-label={`Remove ${tag}`} onClick={() => setTags(tags.filter(t => t !== tag))}>{tag}<span aria-hidden="true">×</span></button>)}</div>}
    </div>
  )
}
