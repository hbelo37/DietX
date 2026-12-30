import { useEffect, useRef, useState } from 'react'
import { Icon, Notice, Sheet } from './ui'
import { postJson } from '../lib/api'
import { commonFoods, createFoodItem, customFood, defaultFoodUnit, existingFoodItems, foodUnits, recentFoods, summarizeFoodNutrition } from '../lib/foodLog'

const mealLabel = value => String(value).toLowerCase().replace(/^./, c => c.toUpperCase())
const foodKey = food => food.fdcId ? 'fdc:' + food.fdcId : food.name.toLowerCase()

export function LoggedNutrition({ items, compact = false }) {
  const { total, any, complete } = summarizeFoodNutrition(items)
  if (!any) return null
  const values = [total.calories != null && `~${Math.round(total.calories).toLocaleString('en-US')} kcal`, total.protein != null && `${total.protein}g protein`, total.carbs != null && `${total.carbs}g carbs`, total.fat != null && `${total.fat}g fat`].filter(Boolean)
  return <div className={`food-nutrition ${compact ? 'is-compact' : ''}`}><small className="muted">{complete ? 'Estimated logged nutrition' : 'Known nutrition only'}</small><p>{values.join(' · ')}</p>{!complete && !compact && <small className="muted">Some amounts or nutrients are unavailable.</small>}</div>
}

export default function CustomFoodLog({ slots, initialMeal, entries, allEntries, dateLabel, busy, error, onClose, onSave, onDelete, chooseMeal = false }) {
  const [type, setType] = useState(initialMeal.type)
  const existing = entries.find(entry => entry.type === type)
  const [items, setItems] = useState(() => existingFoodItems(entries.find(entry => entry.type === initialMeal.type)))
  const [dirty, setDirty] = useState(false)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [choice, setChoice] = useState(null)
  const [quantity, setQuantity] = useState('')
  const [unit, setUnit] = useState('serving')
  const [editing, setEditing] = useState(null)
  const [detailsBusy, setDetailsBusy] = useState(false)
  const [issue, setIssue] = useState('')
  const detailId = useRef(0)
  const recents = recentFoods(allEntries)
  const q = query.trim()
  const slot = slots.find(meal => meal.type === type)

  useEffect(() => {
    if (q.length < 2 || choice) return
    let current = true
    const timer = setTimeout(async () => {
      try {
        const data = await postJson('/api/food-search', { query: q })
        if (current) { setResults(data.foods ?? []); setUnavailable(Boolean(data.unavailable)) }
      } catch { if (current) { setResults([]); setUnavailable(true) } }
      finally { if (current) setSearching(false) }
    }, 350)
    return () => { current = false; clearTimeout(timer) }
  }, [q, choice])

  const changeQuery = value => {
    setQuery(value); setResults([]); setUnavailable(false); setSearching(value.trim().length >= 2); setIssue('')
  }

  const selectFood = async (food, item = null, index = null) => {
    const requestId = ++detailId.current
    setChoice(food); setQuantity(item ? String(item.quantity) : ''); setUnit(item?.unit ?? defaultFoodUnit(food)); setEditing(index); setIssue('')
    setSearching(false)
    if (!food.fdcId) { setDetailsBusy(false); return }
    setDetailsBusy(true)
    try {
      const data = await postJson('/api/food-search', { fdcId: food.fdcId })
      if (detailId.current === requestId && data.food) {
        setChoice(prev => prev?.fdcId === data.food.fdcId ? { ...prev, ...data.food, basis: data.food.basis ?? prev.basis, per100: data.food.per100 ?? prev.per100, portions: [...new Map([...(prev.portions ?? []), ...(data.food.portions ?? [])].map(p => [p.id, p])).values()] } : prev)
      }
    } catch { /* gram and manual portions remain usable */ }
    finally { if (detailId.current === requestId) setDetailsBusy(false) }
  }
  const clearChoice = () => { detailId.current++; setDetailsBusy(false); setChoice(null); setEditing(null); setQuantity(''); changeQuery('') }
  const changeMeal = value => {
    setType(value); setItems(existingFoodItems(entries.find(entry => entry.type === value))); clearChoice(); setDirty(false)
  }
  let preview = null
  if (choice && quantity) { try { preview = createFoodItem(choice, quantity, unit) } catch { /* validation on Add */ } }
  const add = () => {
    try {
      const item = createFoodItem(choice, quantity, unit)
      if (editing === null && items.length >= 30) throw new Error('You can add up to 30 foods per meal.')
      setItems(prev => editing === null ? [...prev, item] : prev.map((p, i) => i === editing ? item : p))
      setDirty(true); clearChoice(); setIssue('')
    } catch (err) { setIssue(err.message) }
  }

  const filteredRecent = recents.filter(item => !q || item.food.name.toLowerCase().includes(q.toLowerCase())).slice(0, q ? 3 : 5)
  const common = commonFoods(q, q ? 5 : 6).filter(food => !filteredRecent.some(item => foodKey(item.food) === foodKey(food)))
  return <Sheet title={chooseMeal ? 'Log food' : existing ? 'Edit logged foods' : 'Log food'} onClose={busy ? () => {} : onClose}>
    <div className="food-log-editor">
      <div className="food-log-meal">
        <label className="label" htmlFor="custom-meal-type">Meal · {dateLabel}</label>
        {chooseMeal ? <select className="field" id="custom-meal-type" value={type} disabled={busy || dirty || Boolean(choice)} onChange={e => changeMeal(e.target.value)}>{slots.map(meal => <option key={meal.type} value={meal.type}>{mealLabel(meal.type)}</option>)}</select> : <p>{mealLabel(type)}</p>}
      </div>
      {!choice ? <>
        <div className="food-search-box extra">
          <label className="label" htmlFor="food-search">Search food</label>
          <input id="food-search" className="field" value={query} maxLength={120} disabled={busy} autoComplete="off" placeholder="e.g. Poha, paneer, banana" onChange={e => changeQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && q) { e.preventDefault(); selectFood(customFood(q)) } }} />
        </div>
        {q && <button type="button" className="text-btn food-custom-add" disabled={busy} onClick={() => selectFood(customFood(q))}><Icon name="plus" />Add “{q}” manually</button>}
        {searching && <small className="muted" role="status">Searching food database…</small>}
        {unavailable && <small className="muted">Database search is unavailable. You can still log any food manually.</small>}
        {results.length > 0 && <div className="food-result-list" aria-label="Food database matches">
          <p className="label">Database matches · USDA</p>
          {results.slice(0, 7).map(food => <button type="button" key={foodKey(food)} disabled={busy} onClick={() => selectFood(food)}><span><b>{food.name}</b><small>{food.brand || (food.basis ? 'USDA food data' : 'USDA · portion data unavailable')}</small></span><Icon name="plus" /></button>)}
        </div>}
        {filteredRecent.length > 0 && <div className="food-result-list" aria-label="Recently logged foods"><p className="label">Recent</p>{filteredRecent.map(item => <button key={foodKey(item.food)} type="button" disabled={busy} onClick={() => selectFood(item.food, item)}><span><b>{item.food.name}</b><small>{item.amountLabel}</small></span><Icon name="plus" /></button>)}</div>}
        {common.length > 0 && <div className="food-result-list" aria-label="Common foods"><p className="label">{q ? 'Common matches' : 'Common foods'}</p>{common.map(food => <button key={foodKey(food)} type="button" disabled={busy} onClick={() => selectFood(food)}><span><b>{food.name}</b><small>Manual portion</small></span><Icon name="plus" /></button>)}</div>}
      </> : <section className="food-portion-card card extra">
        <div className="food-choice-head"><h3>{choice.name}</h3><button className="text-btn" type="button" disabled={busy} onClick={clearChoice}>Change</button></div>
        {choice.brand && <small className="muted">{choice.brand}</small>}
        <div className="food-portion-fields">
          <div><label className="label" htmlFor="food-quantity">Amount</label><input id="food-quantity" className="field" type="number" inputMode="decimal" min="0.001" max="1000000" step="any" value={quantity} disabled={busy} onChange={e => { setQuantity(e.target.value); setIssue('') }} placeholder="e.g. 1" /></div>
          <div><label className="label" htmlFor="food-unit">Unit</label><select id="food-unit" className="field" value={unit} disabled={busy} onChange={e => { setUnit(e.target.value); setIssue('') }}>{foodUnits(choice).map(u => <option key={u.id} value={u.id}>{u.label}</option>)}</select></div>
        </div>
        {detailsBusy && <small className="muted" role="status">Checking serving sizes…</small>}
        {preview?.nutrition ? <LoggedNutrition items={[preview]} compact /> : <small className="muted">{choice.per100 ? 'Choose a measured portion for a nutrient estimate.' : 'No verified nutrition for this food. You can still record the amount.'}</small>}
        <button type="button" className="btn btn-quiet wide" disabled={busy || !preview} onClick={add}>{editing === null ? 'Add food' : 'Update food'}</button>
      </section>}
      <Notice>{issue || error}</Notice>
      {items.length > 0 && <section className="food-selected extra" aria-label="Foods in this meal">
        <h3>Foods in this meal ({items.length})</h3>
        {items.map((item, i) => <div className="food-selected-row" key={i}>
          <div><b>{item.food.name}</b><small className="muted">{item.amountLabel}{item.nutrition?.calories != null ? ` · ~${Math.round(item.nutrition.calories)} kcal` : ''}</small></div>
          {!item.legacy && <button type="button" className="text-btn" disabled={busy || Boolean(choice)} onClick={() => selectFood(item.food, item, i)}>Edit</button>}
          <button type="button" className="text-btn food-remove" disabled={busy || Boolean(choice)} aria-label={`Remove ${item.food.name}`} onClick={() => { setItems(prev => prev.filter((_, j) => j !== i)); setDirty(true) }}><Icon name="close" /></button>
        </div>)}
        <LoggedNutrition items={items} />
      </section>}
      <div className="sheet-actions food-log-actions">
        <button type="button" className="btn btn-quiet" disabled={busy} onClick={onClose}>Cancel</button>
        <button type="button" className="btn" disabled={busy || !items.length || !dirty || Boolean(choice)} onClick={() => onSave(slot, items)}>{busy ? 'Saving…' : 'Save log'}</button>
      </div>
      {existing && <button type="button" className="text-btn extra" disabled={busy || Boolean(choice)} onClick={() => onDelete(slot)}>Remove meal log</button>}
    </div>
  </Sheet>
}
