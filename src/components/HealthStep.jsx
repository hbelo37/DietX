import { useState } from 'react'
import circleDal from '../assets/photos/circle-dal.webp'
import circleBowl from '../assets/photos/circle-bowl.webp'
import circleCream from '../assets/photos/circle-cream.webp'
import { Choice, StepIntro, StepActions, Toggle } from './ui'

const healthConditions = [
  { id: 'Diabetes' },
  { id: 'High blood pressure' },
  { id: 'High cholesterol' },
  { id: 'PCOS' },
  { id: 'IBS' },
  { id: 'Thyroid issues' },
  { id: 'Heart disease' },
  { id: 'None' },
]

const budgets = [
  { id: 'budget', label: 'Budget-friendly', desc: 'Keep it affordable' },
  { id: 'moderate', label: 'Moderate', desc: 'Balance of quality & cost' },
  { id: 'nolimit', label: 'No limit', desc: 'Best ingredients, no restrictions' },
]

export default function HealthStep({ data, onUpdate, onBack, onGenerate }) {
  const [conditions, setConditions] = useState(data.conditions || [])
  const [budget, setBudget] = useState(data.budget || '')
  const [notes, setNotes] = useState(data.notes || '')
  const [loading, setLoading] = useState(false)

  const [error, setError] = useState('')

  const toggleCondition = (c) => {
    if (c === 'None') { setConditions(['None']); return }
    setConditions(prev =>
      prev.includes(c) ? prev.filter(x => x !== c) : [...prev.filter(x => x !== 'None'), c]
    )
  }

  const handleBack = () => {
    onUpdate({ conditions, budget, notes })
    onBack()
  }

  const handleGenerate = async () => {
    if (!budget) { setError('Please select a budget'); return }
    setError('')
    setLoading(true)
    onUpdate({ conditions, budget, notes })

    try {
      await onGenerate({ ...data, conditions, budget, notes })
    } catch (err) {
      console.error('Error generating plan:', err)
      setError(`We couldn't make your plan. ${err.message}`)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="writing" role="status">
        <div className="circles">{[circleDal, circleBowl, circleCream].map(src => <img key={src} src={src} alt="" />)}</div>
        <h1 className="title">Writing your 7-day plan</h1>
        <p className="lead">This takes about 10-15 seconds. Please keep this page open.</p>
      </div>
    )
  }

  return (
    <>
      <StepIntro title="Almost done">Last details to fit the plan to your health and budget.</StepIntro>

      <section className="group">
        <h2 className="group-title">Health conditions</h2>
        <p className="small">We&apos;ll take these into account in your plan.</p>
        <div className="pills">
          {healthConditions.map(c => (
            <Toggle key={c.id} selected={conditions.includes(c.id)} onClick={() => toggleCondition(c.id)}>{c.id}</Toggle>
          ))}
        </div>
      </section>

      <section className="group">
        <h2 className="group-title">Weekly grocery budget</h2>
        <div className="choices choices-3">
          {budgets.map(b => (
            <Choice key={b.id} selected={budget === b.id} onClick={() => setBudget(b.id)} label={b.label} desc={b.desc} />
          ))}
        </div>
      </section>

      <section className="group">
        <label className="field-label" htmlFor="notes">Anything else? (optional)</label>
        <textarea id="notes" className="field" rows={3} placeholder="E.g. I'm training for a marathon, I meal prep on Sundays, I prefer Indian cuisine" value={notes} onChange={e => setNotes(e.target.value)} />
      </section>

      <StepActions onBack={handleBack} onNext={handleGenerate} nextLabel="Generate My Plan" error={error} />
    </>
  )
}
