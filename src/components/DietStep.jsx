import { useState } from 'react'
import { Choice, PageHeader, StepActions, Toggle } from './ui'

const dietTypes = [
  { id: 'none', label: 'No restrictions', desc: 'I eat everything' },
  { id: 'vegetarian', label: 'Vegetarian', desc: 'No meat or fish' },
  { id: 'vegan', label: 'Vegan', desc: 'No animal products' },
  { id: 'keto', label: 'Keto', desc: 'Low carb, high fat' },
  { id: 'paleo', label: 'Paleo', desc: 'Whole foods only' },
  { id: 'mediterranean', label: 'Mediterranean', desc: 'Balanced & heart healthy' },
]

const allergies = [
  { id: 'Gluten' },
  { id: 'Dairy' },
  { id: 'Nuts' },
  { id: 'Soy' },
  { id: 'Eggs' },
  { id: 'Shellfish' },
  { id: 'Fish' },
  { id: 'Sesame' },
  { id: 'Corn' },
  { id: 'Wheat' },
]

export default function DietStep({ data, onUpdate, onNext, onBack }) {
  const [dietType, setDietType] = useState(data.dietType || '')
  const [selectedAllergies, setSelectedAllergies] = useState(data.allergies || [])

  const [error, setError] = useState('')

  const toggleAllergy = (a) => {
    setSelectedAllergies(prev =>
      prev.includes(a) ? prev.filter(x => x !== a) : [...prev, a]
    )
  }

  const handleBack = () => {
    onUpdate({ dietType, allergies: selectedAllergies })
    onBack()
  }

  const handleNext = () => {
    if (!dietType) { setError('Please select a diet type'); return }
    onUpdate({ dietType, allergies: selectedAllergies })
    onNext()
  }

  return (
    <>
      <PageHeader title="Dietary restrictions">Any dietary preferences or allergies we should know about?</PageHeader>

      <section className="group">
        <h2 className="group-title">Diet type</h2>
        <div className="choice-grid">
          {dietTypes.map(d => (
            <Choice key={d.id} selected={dietType === d.id} onClick={() => setDietType(d.id)} label={d.label} desc={d.desc} />
          ))}
        </div>
      </section>

      <section className="group">
        <h2 className="group-title">Allergies and intolerances</h2>
        <p className="group-note">Tap all that apply. We&apos;ll strictly avoid these.</p>
        <div className="pill-set">
          {allergies.map(a => (
            <Toggle key={a.id} selected={selectedAllergies.includes(a.id)} onClick={() => toggleAllergy(a.id)}>{a.id}</Toggle>
          ))}
        </div>
      </section>

      <StepActions onBack={handleBack} onNext={handleNext} error={error} />
    </>
  )
}
