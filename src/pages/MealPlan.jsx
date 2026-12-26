import { useState } from 'react'
import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import { regenerateMeal } from '../lib/regenerateMeal'
import { dayTotals } from '../lib/nutrition'
import { Icon, MacroChips, PageHeader, Sheet, Toggle, TopBar } from '../components/ui'

const mealType = (type) => String(type ?? '').charAt(0).toUpperCase() + String(type ?? '').slice(1).toLowerCase()

const reasons = ['Too spicy', "Don't have ingredients", 'Dislike this dish', 'Too heavy', 'Too time-consuming', 'Other']

function SwapSheet({ meal, onSubmit, onClose }) {
  const [reason, setReason] = useState('')

  return (
    <Sheet title="Swap this meal?" onClose={onClose}>
      <p className="group-note">Tell us why {meal.name} isn&apos;t right for you.</p>
      <div className="pill-set">
        {reasons.map(r => <Toggle key={r} selected={reason === r} onClick={() => setReason(r)}>{r}</Toggle>)}
      </div>
      <label className="field-label" htmlFor="reason">Or describe it in your own words</label>
      <textarea id="reason" className="field" rows={2} value={reasons.includes(reason) ? '' : reason} onChange={e => setReason(e.target.value)} />
      <div className="actions-row">
        <button type="button" className="pill-btn pill-muted" onClick={onClose}>Cancel</button>
        <button type="button" className="pill-btn pill-primary" disabled={!reason.trim()} onClick={() => onSubmit(reason)}>Swap meal</button>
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
        <p className="group-note">This plan was saved without your allergies. We need them before we suggest a new meal.</p>
        <label className="field-label" htmlFor="allergies">List them separated by commas, or type &quot;none&quot;</label>
        <input id="allergies" className="field" value={answer} onChange={e => setAnswer(e.target.value)} />
        <div className="actions-row">
          <button type="button" className="pill-btn pill-muted" onClick={onClose}>Cancel</button>
          <button type="submit" className="pill-btn pill-primary" disabled={!answer.trim()}>Continue</button>
        </div>
      </form>
    </Sheet>
  )
}

function MealCard({ meal, onSwap, isSwapping, disabled }) {
  return (
    <article className={`meal-card ${isSwapping ? 'is-busy' : ''}`} aria-busy={isSwapping}>
      <div className="meal-top">
        <div>
          <div className="meal-type-time">{mealType(meal.type)} · {meal.prepTime} min</div>
          <h3 className="meal-name">{meal.name}</h3>
        </div>
        <button type="button" className="swap-btn" onClick={onSwap} disabled={disabled} aria-label={`Swap ${meal.name}`}>
          <Icon name="swap" small />
          <span>{isSwapping ? 'Swapping…' : 'Swap'}</span>
        </button>
      </div>
      <MacroChips {...meal} />
      <p className="meal-instructions">{meal.description}</p>
      {meal.ingredients?.length > 0 && (
        <div className="ingredients-list">
          {meal.ingredients.map((ing, i) => <span key={i} className="ing-pill">{ing.name} {ing.amount}</span>)}
        </div>
      )}
    </article>
  )
}

function DayBlock({ day, index, onSwap, swappingMeal, disabled }) {
  const [open, setOpen] = useState(index === 0)
  const totals = dayTotals(day)
  const panelId = `day-panel-${index}`

  return (
    <div className="day-block">
      <button type="button" className="day-trigger" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
        <span className="day-trigger-left">
          <span className="day-name">{day.day}</span>
          <span className="day-kcal-preview">{totals.calories} kcal</span>
        </span>
        <Icon name="down" className="chevron" />
      </button>
      <div className={`day-panel ${open ? 'is-open' : ''}`} id={panelId}>
        <MacroChips {...totals} label={`${day.day} nutrition totals`} />
        {day.whyThisWorks && (
          <div className="why-box">
            <div className="why-label">Why this works for you</div>
            <p className="why-text">{day.whyThisWorks}</p>
          </div>
        )}
        <div className="meal-list">
          {day.meals?.map((meal, i) => (
            <MealCard key={i} meal={meal} disabled={disabled} onSwap={() => onSwap(day.day, meal)} isSwapping={swappingMeal === `${day.day}-${meal.name}`} />
          ))}
        </div>
      </div>
    </div>
  )
}

function GroceryList({ items }) {
  const [open, setOpen] = useState(false)

  return (
    <section className="grocery-section" aria-label="Weekly grocery list">
      <button type="button" className="grocery-toggle" aria-expanded={open} aria-controls="groceryPanel" onClick={() => setOpen(!open)}>
        <span className="grocery-toggle-left">
          <Icon name="bag" />
          <span>
            <span className="grocery-title" style={{ display: 'block' }}>Weekly Grocery List</span>
            <span className="grocery-meta" style={{ display: 'block' }}>{items.length} items for the week</span>
          </span>
        </span>
        <Icon name="down" className="chevron" />
      </button>
      <div className={`grocery-panel ${open ? 'is-open' : ''}`} id="groceryPanel">
        <ul className="grocery-list">
          {items.map((item, i) => (
            <li key={i} className="grocery-item">
              <label className="grocery-check-label">
                <input type="checkbox" className="grocery-check" />
                <span>{typeof item === 'object' ? item.item : item}</span>
              </label>
              {item.amount && <span className="grocery-qty">{item.amount}</span>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default function MealPlan({ plan: initialPlan, onBack, onSave, onRegeneratePlan }) {
  const [plan, setPlan] = useState(initialPlan)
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

      setPlan(prev => ({
        ...prev,
        days: prev.days.map(day =>
          day.day === dayName
            ? { ...day, meals: day.meals.map(m => m.name === meal.name ? newMeal : m) }
            : day
        )
      }))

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
      setPlan(await onRegeneratePlan())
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
      const chip = (text, bg, ink) => `<span style="display:inline-block;background:${bg};color:${ink};padding:5px 10px;border-radius:15px;font-size:12px;margin:0 6px 6px 0;">${esc(text)}</span>`
      const macros = (m) => chip(`P ${m.protein}g`, '#e3efdc', '#4f6844') + chip(`C ${m.carbs}g`, '#e9e2f4', '#64548a') + chip(`F ${m.fat}g`, '#faeadf', '#8a5f46') + chip(`${m.calories} kcal`, '#111111', '#ffffff')
      const serif = "font-family:Tinos,Georgia,serif;font-weight:400;"

      const printDiv = document.createElement('div')
      printDiv.style.cssText = 'position:fixed;top:0;left:0;width:800px;background:#ffffff;color:#1e1e1b;padding:40px;z-index:9999;font-family:Arimo,Arial,sans-serif;line-height:1.45;'
      printDiv.innerHTML = `
        <div style="font-size:20px;font-weight:700;letter-spacing:-1px;margin-bottom:20px;">DietX</div>
        <h1 style="${serif}font-size:44px;line-height:1.04;letter-spacing:-1.4px;margin-bottom:12px;">Your 7-Day Meal Plan</h1>
        <p style="font-size:14px;color:#666666;margin-bottom:28px;">${esc(plan.summary)}</p>
        ${(plan.days ?? []).map(day => `
          <div style="border-top:1px solid #dddddd;padding:20px 0 8px;">
            <h2 style="${serif}font-size:28px;margin-bottom:10px;">${esc(day.day)}</h2>
            <div>${macros(dayTotals(day))}</div>
            ${day.whyThisWorks ? `<p style="background:#f7f6f5;border-radius:14px;padding:12px 14px;font-size:13px;color:#666666;margin:8px 0 14px;">${esc(day.whyThisWorks)}</p>` : ''}
            ${(day.meals ?? []).map(meal => `
              <div style="border:1px solid #eeeeee;border-radius:18px;padding:15px;margin-bottom:12px;">
                <div style="font-size:12px;color:#777777;">${esc(mealType(meal.type))} · ${esc(meal.prepTime)} min</div>
                <h3 style="${serif}font-size:20px;margin:3px 0 8px;">${esc(meal.name)}</h3>
                <div>${macros(meal)}</div>
                <p style="font-size:13px;color:#666666;margin:4px 0 10px;">${esc(meal.description)}</p>
                <div>${(meal.ingredients ?? []).map(ing => chip(`${ing.name} ${ing.amount}`, '#e9e9e9', '#222222')).join('')}</div>
              </div>
            `).join('')}
          </div>
        `).join('')}
        ${plan.groceryList?.length > 0 ? `
          <div style="border-top:1px solid #dddddd;padding:20px 0;">
            <h2 style="${serif}font-size:28px;margin-bottom:12px;">Weekly Grocery List</h2>
            <div>${plan.groceryList.map(item => chip(typeof item === 'object' ? `${item.item} ${item.amount}` : item, '#e9e9e9', '#222222')).join('')}</div>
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

  return (
    <div className="screen screen-plan">
      <TopBar onBack={onBack} />
      <main className="content">
        <PageHeader title="Your 7-Day Meal Plan">{plan.summary}</PageHeader>

        {/* The keys reset ticks and open days when a whole new plan arrives */}
        {plan.groceryList?.length > 0 && <GroceryList key={`groceries-${version}`} items={plan.groceryList} />}
        <section key={`days-${version}`} className="days-section" aria-label="Seven day meal plan">
          {plan.days?.map((day, i) => (
            <DayBlock key={i} day={day} index={i} onSwap={(dayName, meal) => setSwap({ day: dayName, meal })} swappingMeal={regeneratingMeal} disabled={busy} />
          ))}
        </section>

        <section className="actions-section" aria-label="Plan actions">
          {typeof onSave === 'function' && (
            <button type="button" className="pill-btn pill-primary" onClick={handleSave} disabled={busy}>
              <Icon name="save" small />
              <span>{saving ? 'Saving…' : 'Save plan'}</span>
            </button>
          )}
          <div className="actions-row">
            <button type="button" className="pill-btn pill-outline" onClick={exportPDF} disabled={busy}>
              <Icon name="download" small />
              <span>Export PDF</span>
            </button>
            <button type="button" className="pill-btn pill-muted" onClick={handleRegeneratePlan} disabled={busy}>
              <Icon name="refresh" small />
              <span>{regeneratingPlan ? 'Regenerating…' : 'Regenerate Plan'}</span>
            </button>
          </div>
        </section>
      </main>

      {swap && !swap.needsAllergies && (
        <SwapSheet meal={swap.meal} onClose={() => setSwap(null)} onSubmit={(reason) => handleRegenerate(swap.day, swap.meal, reason)} />
      )}
      {swap?.needsAllergies && <AllergySheet onClose={() => setSwap(null)} onSubmit={handleAllergies} />}

      <div className={`toast ${toast ? 'is-visible' : ''}`} role={toast?.type === 'error' ? 'alert' : 'status'}>{toast?.msg}</div>
    </div>
  )
}
