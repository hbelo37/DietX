import { useState } from 'react'
import { Choice, PageHeader, StepActions, Toggle } from './ui'

const activityLevels = [
  { id: 'sedentary', label: 'Sedentary', desc: 'Desk job, little exercise' },
  { id: 'lightly', label: 'Lightly active', desc: 'Light walks, 1-2x/week' },
  { id: 'moderately', label: 'Moderately active', desc: 'Exercise 3-4x/week' },
  { id: 'very', label: 'Very active', desc: 'Intense exercise 5-6x/week' },
]

const cookingTimes = [
  { id: '15', label: '< 15 min', desc: 'Super quick' },
  { id: '30', label: '15–30 min', desc: 'Fairly quick' },
  { id: '60', label: '30–60 min', desc: 'Moderate' },
  { id: '60+', label: '60+ min', desc: 'I love cooking' },
]

export default function LifestyleStep({ data, onUpdate, onNext, onBack }) {
  const [activity, setActivity] = useState(data.activity || '')
  const [cookingTime, setCookingTime] = useState(data.cookingTime || '')
  const [mealsPerDay, setMealsPerDay] = useState(data.mealsPerDay || '3')

  const [error, setError] = useState('')

  const handleBack = () => {
    onUpdate({ activity, cookingTime, mealsPerDay })
    onBack()
  }

  const handleNext = () => {
    if (!activity || !cookingTime) {
      setError('Please choose your activity level and cooking time')
      return
    }
    onUpdate({ activity, cookingTime, mealsPerDay })
    onNext()
  }

  return (
    <>
      <PageHeader title="Your lifestyle">How active are you and how much time do you have to cook?</PageHeader>

      <section className="group">
        <h2 className="group-title">Activity level</h2>
        <div className="stack">
          {activityLevels.map(a => (
            <Choice key={a.id} selected={activity === a.id} onClick={() => setActivity(a.id)} label={a.label} desc={a.desc} />
          ))}
        </div>
      </section>

      <section className="group">
        <h2 className="group-title">Max cooking time per meal</h2>
        <div className="choice-grid">
          {cookingTimes.map(t => (
            <Choice key={t.id} selected={cookingTime === t.id} onClick={() => setCookingTime(t.id)} label={t.label} desc={t.desc} />
          ))}
        </div>
      </section>

      <section className="group">
        <h2 className="group-title">Meals per day</h2>
        <div className="pill-set">
          {['2', '3', '4', '5'].map(n => (
            <Toggle key={n} selected={mealsPerDay === n} onClick={() => setMealsPerDay(n)}>{n} meals</Toggle>
          ))}
        </div>
      </section>

      <StepActions onBack={handleBack} onNext={handleNext} error={error} />
    </>
  )
}
