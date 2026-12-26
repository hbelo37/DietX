import { useState } from 'react'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import { regenerateMeal } from '../lib/regenerateMeal'
import { cleanPlan, dayTotals } from '../lib/nutrition'
import { AppShell, Icon, Macros, Sheet, Toggle } from '../components/ui'

const mealType = (type) => String(type ?? '').charAt(0).toUpperCase() + String(type ?? '').slice(1).toLowerCase()

const reasons = ['Too spicy', "Don't have ingredients", 'Dislike this dish', 'Too heavy', 'Too time-consuming', 'Other']

function SwapSheet({ meal, onSubmit, onClose }) {
  const [reason, setReason] = useState('')

  return (
    <Sheet title="Swap this meal?" onClose={onClose}>
      <p className="small">Tell us why {meal.name} isn&apos;t right for you.</p>
      <div className="pills">
        {reasons.map(r => <Toggle key={r} selected={reason === r} onClick={() => setReason(r)}>{r}</Toggle>)}
      </div>
      <label className="field-label" htmlFor="reason">Or describe it in your own words</label>
      <textarea id="reason" className="field" rows={2} value={reasons.includes(reason) ? '' : reason} onChange={e => setReason(e.target.value)} />
      <div className="row">
        <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
        <button type="button" className="btn-primary" disabled={!reason.trim()} onClick={() => onSubmit(reason)}>Swap meal</button>
      </div>
    </Sheet>
  )
}

function AllergySheet({ onSubmit, onClose }) {
  const [answer, setAnswer] = useState('')
  const submit = (e) => {
    e.preventDefault()
    if (answer.trim()) onSubmit(answer.trim())
  }

  return (
    <Sheet title="Any allergies?" onClose={onClose}>
      <form onSubmit={submit}>
        <p className="small">This plan was saved without your allergies. We need them before we suggest a new meal.</p>
        <label className="field-label" htmlFor="allergies">List them separated by commas, or type &quot;none&quot;</label>
        <input id="allergies" className="field" value={answer} onChange={e => setAnswer(e.target.value)} />
        <div className="row">
          <button type="button" className="btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={!answer.trim()}>Continue</button>
        </div>
      </form>
    </Sheet>
  )
}

function MealCard({ meal, onSwap, isSwapping, disabled }) {
  return (
    <article className={`card meal ${isSwapping ? 'is-busy' : ''}`} aria-busy={isSwapping}>
      <div className="meal-head">
        <span className="meal-type">{meal.type}</span>
        {meal.prepTime && <span className="macro-tag">{Number.parseInt(meal.prepTime, 10) || meal.prepTime} min</span>}
      </div>
      <h3>{meal.name}</h3>
      <Macros {...meal} />
      <p className="steps">{meal.description}</p>
      {meal.ingredients.length > 0 && (
        <ul className="ingredients" aria-label="Ingredients">
          {meal.ingredients.map((ing, i) => <li key={i}><span>{ing.name}</span><span>{ing.amount}</span></li>)}
        </ul>
      )}
      <button type="button" className="btn-swap" onClick={onSwap} disabled={disabled} aria-label={`Swap ${meal.name}`}>{isSwapping ? 'Swapping…' : 'Swap meal'}</button>
    </article>
  )
}

function GroceryList({ items }) {
  // Open beside the days on a wide screen, closed above them on a phone
  const [open, setOpen] = useState(() => window.matchMedia('(min-width: 1101px)').matches)
  return (
    <aside className="card grocery" aria-label="Weekly grocery list">
      <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary>
          <span><h2 className="heading">Grocery list</h2><span className="small">{items.length} items for the week</span></span>
          <Icon name="down" />
        </summary>
        <ul>
          {items.map((item, i) => (
            <li key={i}>
              <label><input type="checkbox" /><span>{item.item}</span></label>
              {item.amount && <span className="grocery-qty">{item.amount}</span>}
            </li>
          ))}
        </ul>
      </details>
    </aside>
  )
}

export default function MealPlan({ plan: initialPlan, onBack, backLabel = 'Saved plans', onSave, onChange, onRegeneratePlan }) {
  const [plan, setPlan] = useState(() => cleanPlan(initialPlan))
  const [dayIndex, setDayIndex] = useState(0)
  const [version, setVersion] = useState(0)
  const [swap, setSwap] = useState(null)
  const [regeneratingMeal, setRegeneratingMeal] = useState(null)
  const [saving, setSaving] = useState(false)
  const [regeneratingPlan, setRegeneratingPlan] = useState(false)
  const [toast, setToast] = useState(null)

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  // Plans saved before dietary details were stored have none, so ask once instead of guessing.
  const handleAllergies = (answer) => {
    const allergies = /^(none|no|nil|n\/a)$/i.test(answer) ? [] : answer.split(/,|&|\band\b/i).map(a => a.trim()).filter(Boolean)
    const dietary = { allergies }
    setPlan(prev => ({ ...prev, dietary }))
    handleRegenerate(swap.day, swap.meal, swap.reason, dietary)
  }

  const handleRegenerate = async (dayName, meal, reason, dietary = plan.dietary) => {
    if (!dietary) {
      setSwap({ day: dayName, meal, reason, needsAllergies: true })
      return
    }

    setSwap(null)
    const key = `${dayName}-${meal.name}`
    setRegeneratingMeal(key)

    try {
      const newMeal = await regenerateMeal(meal, reason, dietary)

      const nextPlan = cleanPlan({
        ...plan,
        dietary,
        days: plan.days.map(day =>
          day.day === dayName
            ? { ...day, meals: day.meals.map(m => m.name === meal.name ? newMeal : m) }
            : day
        )
      })
      setPlan(nextPlan)
      onChange?.(nextPlan)

      showToast(`Swapped to ${newMeal.name}`)
    } catch (err) {
      console.error('Regeneration error:', err)
      showToast(err.message || 'Failed to regenerate meal. Try again.', 'error')
    } finally {
      setRegeneratingMeal(null)
    }
  }

  const handleRegeneratePlan = async () => {
    // Saved plans don't store the full answers, so there the button goes back to the list.
    if (!onRegeneratePlan) { onBack(); return }
    setRegeneratingPlan(true)
    try {
      setPlan(cleanPlan(await onRegeneratePlan()))
      setDayIndex(0)
      setVersion(v => v + 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      console.error('Plan regeneration error:', err)
      showToast(err.message || 'Failed to regenerate plan. Try again.', 'error')
    } finally {
      setRegeneratingPlan(false)
    }
  }

  const handleSave = async () => {
    if (typeof onSave !== 'function' || saving) return
    setSaving(true)
    try {
      await onSave(plan)
    } catch (err) {
      console.error('Save error:', err)
      showToast(err.message || 'Failed to save meal plan. Try again.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const exportPDF = async () => {
    try {
      // Plan text comes from the AI and from saved data, so it must not be read as HTML.
      const esc = (value) => String(value ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
      const chip = (text, bg, ink) => `<span style="display:inline-block;background:${bg};color:${ink};padding:1px 10px 9px;border-radius:15px;font-size:12px;margin:0 6px 6px 0;">${esc(text)}</span>`
      const macros = (m) => chip(`P ${m.protein}g`, '#eaf7fa', '#2f7180') + chip(`C ${m.carbs}g`, '#f0f7e6', '#54682f') + chip(`F ${m.fat}g`, '#fbf7e4', '#7d6626') + chip(`${m.calories} kcal`, '#111111', '#ffffff')
      const serif = "font-family:Lora,Georgia,serif;font-weight:400;"

      const printDiv = document.createElement('div')
      printDiv.style.cssText = 'position:fixed;top:0;left:0;width:800px;background:#ffffff;color:#1e1e1b;padding:40px;z-index:9999;font-family:Inter,Arial,sans-serif;line-height:1.45;'
      printDiv.innerHTML = `
        <div style="font-size:20px;font-weight:900;letter-spacing:-1px;margin-bottom:20px;">DietX</div>
        <h1 style="${serif}font-size:44px;line-height:1.04;letter-spacing:-1.4px;margin-bottom:12px;">Your 7-Day Meal Plan</h1>
        <p style="font-size:14px;color:#666666;margin-bottom:28px;">${esc(plan.summary)}</p>
        ${(plan.days ?? []).map(day => `
          <div style="border-top:1px solid #dddddd;padding:20px 0 8px;">
            <h2 style="${serif}font-size:28px;margin-bottom:10px;">${esc(day.day)}</h2>
            <div>${macros(dayTotals(day))}</div>
            ${day.whyThisWorks ? `<p style="background:#fffde7;border-radius:14px;padding:12px 14px;font-size:13px;color:#666666;margin:8px 0 14px;">${esc(day.whyThisWorks)}</p>` : ''}
            ${(day.meals ?? []).map(meal => `
              <div style="border:1px solid #eeeeee;border-radius:18px;padding:15px;margin-bottom:12px;">
                <div style="font-size:12px;color:#777777;">${esc(mealType(meal.type))} · ${esc(meal.prepTime)} min</div>
                <h3 style="${serif}font-size:20px;margin:3px 0 8px;">${esc(meal.name)}</h3>
                <div>${macros(meal)}</div>
                <p style="font-size:13px;color:#666666;margin:4px 0 10px;">${esc(meal.description)}</p>
                <div>${(meal.ingredients ?? []).map(ing => chip(`${ing.name} ${ing.amount ?? ''}`, '#f3f8fa', '#161616')).join('')}</div>
              </div>
            `).join('')}
          </div>
        `).join('')}
        ${plan.groceryList?.length > 0 ? `
          <div style="border-top:1px solid #dddddd;padding:20px 0;">
            <h2 style="${serif}font-size:28px;margin-bottom:12px;">Weekly Grocery List</h2>
            <div>${plan.groceryList.map(item => chip(`${item.item} ${item.amount ?? ''}`, '#f3f8fa', '#161616')).join('')}</div>
          </div>
        ` : ''}
      `

      document.body.appendChild(printDiv)
      const canvas = await html2canvas(printDiv, { scale: 2, backgroundColor: '#ffffff', width: 800, windowWidth: 800 })
        .finally(() => printDiv.remove())

      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF('p', 'mm', 'a4')
      const pdfWidth = pdf.internal.pageSize.getWidth()
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width
      let heightLeft = pdfHeight
      let position = 0

      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight)
      heightLeft -= pdf.internal.pageSize.getHeight()
      while (heightLeft > 0) {
        position = heightLeft - pdfHeight
        pdf.addPage()
        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, pdfHeight)
        heightLeft -= pdf.internal.pageSize.getHeight()
      }

      pdf.save('DietX-MealPlan.pdf')
    } catch (err) {
      console.error('Export error:', err)
      showToast(`Export failed. ${err.message}`, 'error')
    }
  }

  const busy = regeneratingPlan || saving || regeneratingMeal !== null

  const day = plan.days[dayIndex]

  return (
    <AppShell>
      <main>
        <section className="plan-top">
          <div className="wrap">
            <button type="button" className="back" onClick={onBack}><Icon name="back" />{backLabel}</button>
            <h1 className="title">Your 7-Day Meal Plan</h1>
            <p className="lead">{plan.summary}</p>
            <div className="row plan-actions">
              {typeof onSave === 'function' && (
                <button type="button" className="btn-primary" onClick={handleSave} disabled={busy}><Icon name="save" small />{saving ? 'Saving…' : 'Save plan'}</button>
              )}
              <button type="button" className="btn-outline" onClick={exportPDF} disabled={busy}><Icon name="download" small />Export PDF</button>
              <button type="button" className="btn-outline" onClick={handleRegeneratePlan} disabled={busy}><Icon name="refresh" small />{regeneratingPlan ? 'Regenerating…' : 'Regenerate Plan'}</button>
            </div>
          </div>
        </section>

        {day ? (
          <>
            <nav className="plan-days" aria-label="Days">
              <div className="wrap">
                {plan.days.map((d, i) => <Toggle key={i} selected={i === dayIndex} onClick={() => setDayIndex(i)}>{d.day}</Toggle>)}
              </div>
            </nav>
            <div className="wrap plan-body">
              <section aria-label={day.day}>
                <div className="day-head">
                  <h2 className="title">{day.day}</h2>
                  <Macros {...dayTotals(day)} large label={`${day.day} totals`} />
                </div>
                {day.whyThisWorks && <div className="why"><b>Why this works for you</b><p>{day.whyThisWorks}</p></div>}
                <div className="meals" style={{ marginTop: day.whyThisWorks ? 0 : 26 }}>
                  {day.meals.map((meal, i) => (
                    <MealCard key={i} meal={meal} disabled={busy} onSwap={() => setSwap({ day: day.day, meal })} isSwapping={regeneratingMeal === `${day.day}-${meal.name}`} />
                  ))}
                </div>
              </section>
              {/* The key resets the ticks when a whole new plan arrives */}
              {plan.groceryList.length > 0 && <GroceryList key={version} items={plan.groceryList} />}
            </div>
          </>
        ) : <p className="loading">This plan has no meals in it.</p>}
      </main>

      {swap && !swap.needsAllergies && (
        <SwapSheet meal={swap.meal} onClose={() => setSwap(null)} onSubmit={(reason) => handleRegenerate(swap.day, swap.meal, reason)} />
      )}
      {swap?.needsAllergies && <AllergySheet onClose={() => setSwap(null)} onSubmit={handleAllergies} />}

      <div className={`toast ${toast ? 'is-visible' : ''}`} role={toast?.type === 'error' ? 'alert' : 'status'}>{toast?.msg}</div>
    </AppShell>
  )
}
