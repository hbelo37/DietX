import { useState, useCallback } from 'react'
import { PageHeader, StepActions, Toggle } from './ui'

const indianFoods = [
  'Paneer', 'Dal', 'Roti', 'Biryani', 'Rajma', 'Chole',
  'Idli', 'Dosa', 'Sambar', 'Poha', 'Upma', 'Khichdi',
  'Palak Paneer', 'Butter Chicken', 'Tandoori Chicken',
  'Methi', 'Bhindi', 'Moong Dal', 'Chana', 'Paratha'
]

const westernFoods = [
  'Chicken', 'Salmon', 'Eggs', 'Oats', 'Broccoli',
  'Avocado', 'Rice', 'Pasta', 'Greek Yogurt', 'Quinoa'
]

function TagInput({ id, tags, setTags, dislike }) {
  const [input, setInput] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)

  const search = useCallback(async (query) => {
    if (query.length < 2) { setResults([]); return }
    setLoading(true)
    try {
      const res = await fetch(
        `https://api.nal.usda.gov/fdc/v1/foods/search?query=${encodeURIComponent(query)}&pageSize=6&api_key=${import.meta.env.VITE_USDA_API_KEY}`
      )
      const data = await res.json()
      const foods = data.foods?.map(f => f.description.split(',')[0].trim()) || []
      setResults([...new Set(foods)].slice(0, 6))
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [])

  const handleChange = (e) => {
    setInput(e.target.value)
    search(e.target.value)
  }

  const addTag = (food) => {
    if (!tags.includes(food) && food.trim()) {
      setTags([...tags, food.trim()])
    }
    setInput('')
    setResults([])
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && input.trim()) addTag(input.trim())
  }

  const removeTag = (tag) => setTags(tags.filter(t => t !== tag))

  return (
    <div className="search">
      <input id={id} type="text" className="field" placeholder="Search any food and press Enter" value={input} onChange={handleChange} onKeyDown={handleKeyDown} aria-busy={loading} autoComplete="off" />

      {results.length > 0 && (
        <div className="results">
          {results.map(food => (
            <button type="button" key={food} onClick={() => addTag(food)}>{food}</button>
          ))}
        </div>
      )}

      {tags.length > 0 && (
        <div className="pill-set tags">
          {tags.map(tag => (
            <span key={tag} className={`tag ${dislike ? 'is-dislike' : ''}`}>
              {tag}
              <button type="button" onClick={() => removeTag(tag)} aria-label={`Remove ${tag}`}>×</button>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

export default function FoodsStep({ data, onUpdate, onNext, onBack }) {
  const [lovedFoods, setLovedFoods] = useState(data.lovedFoods || [])
  const [dislikedFoods, setDislikedFoods] = useState(data.dislikedFoods || [])
  const [activeTab, setActiveTab] = useState('indian')

  const toggleLoved = (food) => {
    setLovedFoods(prev => prev.includes(food) ? prev.filter(f => f !== food) : [...prev, food])
  }

  const handleBack = () => {
    onUpdate({ lovedFoods, dislikedFoods })
    onBack()
  }

  const handleNext = () => {
    onUpdate({ lovedFoods, dislikedFoods })
    onNext()
  }

  const displayFoods = activeTab === 'indian' ? indianFoods : westernFoods

  return (
    <>
      <PageHeader title="Foods you love and hate">Search any food or pick from the quick suggestions below.</PageHeader>

      <section className="group">
        <label className="field-label" htmlFor="loved">Foods you love</label>
        <TagInput id="loved" tags={lovedFoods} setTags={setLovedFoods} />
      </section>

      <section className="group">
        <label className="field-label" htmlFor="disliked">Foods you dislike</label>
        <TagInput id="disliked" tags={dislikedFoods} setTags={setDislikedFoods} dislike />
      </section>

      <section className="group">
        <h2 className="group-title">Quick add to loved foods</h2>
        <div className="pill-set tabs">
          {['indian', 'western'].map(tab => (
            <button type="button" key={tab} className="swap-btn" aria-pressed={activeTab === tab} onClick={() => setActiveTab(tab)}>
              {tab === 'indian' ? 'Indian' : 'Western'}
            </button>
          ))}
        </div>
        <div className="pill-set">
          {displayFoods.map(food => (
            <Toggle key={food} selected={lovedFoods.includes(food)} onClick={() => toggleLoved(food)}>{food}</Toggle>
          ))}
        </div>
      </section>

      <StepActions onBack={handleBack} onNext={handleNext} />
    </>
  )
}
