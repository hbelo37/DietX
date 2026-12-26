import { useState } from 'react'
import { PageHeader, StepActions, Toggle } from './ui'

const goals = [
  { id: 'lose', label: 'Lose weight' },
  { id: 'muscle', label: 'Gain muscle' },
  { id: 'maintain', label: 'Maintain weight' },
  { id: 'healthy', label: 'Eat healthier' },
  { id: 'energy', label: 'More energy' },
]

export default function StatsStep({ data, onUpdate, onNext }) {
  const [age, setAge] = useState(data.age || '')
  const [gender, setGender] = useState(data.gender || '')
  const [height, setHeight] = useState(data.height || '')
  const [weight, setWeight] = useState(data.weight || '')
  const [selectedGoals, setSelectedGoals] = useState(data.goals || [])

  const [error, setError] = useState('')

  const toggleGoal = (id) => {
    setSelectedGoals(prev =>
      prev.includes(id) ? prev.filter(g => g !== id) : [...prev, id]
    )
  }

  const handleNext = () => {
    if (!age || !gender || !height || !weight || selectedGoals.length === 0) {
      setError('Please fill in all fields and select at least one goal')
      return
    }
    onUpdate({ age, gender, height, weight, goals: selectedGoals })
    onNext()
  }

  return (
    <>
      <PageHeader title="Tell us about yourself">Let&apos;s start with the basics so we can personalize your plan.</PageHeader>

      <div className="field-grid">
        <div>
          <label className="field-label" htmlFor="age">Age</label>
          <input id="age" className="field" type="number" inputMode="numeric" placeholder="28" value={age} onChange={e => setAge(e.target.value)} />
        </div>
        <div>
          <label className="field-label" htmlFor="gender">Gender</label>
          <select id="gender" className="field" value={gender} onChange={e => setGender(e.target.value)}>
            <option value="">Select</option>
            <option>Male</option>
            <option>Female</option>
            <option>Other</option>
          </select>
        </div>
        <div>
          <label className="field-label" htmlFor="height">Height (cm)</label>
          <input id="height" className="field" type="number" inputMode="decimal" placeholder="175" value={height} onChange={e => setHeight(e.target.value)} />
        </div>
        <div>
          <label className="field-label" htmlFor="weight">Weight (kg)</label>
          <input id="weight" className="field" type="number" inputMode="decimal" placeholder="70" value={weight} onChange={e => setWeight(e.target.value)} />
        </div>
      </div>

      <section className="group">
        <h2 className="group-title">What are your goals?</h2>
        <p className="group-note">Select all that apply.</p>
        <div className="pill-set">
          {goals.map(g => (
            <Toggle key={g.id} selected={selectedGoals.includes(g.id)} onClick={() => toggleGoal(g.id)}>{g.label}</Toggle>
          ))}
        </div>
      </section>

      <StepActions onNext={handleNext} error={error} />
    </>
  )
}
