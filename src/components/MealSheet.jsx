import { useEffect, useRef } from 'react'
import { smallIngredient } from '../lib/changes'
import { cookingSteps } from '../lib/nutrition'
import Art from './Art'
import Ask from './Ask'
import { Icon } from './ui'

const kcal = (value) => value.toLocaleString('en-US')
const minutesOf = (meal) => Number.parseInt(meal.prepTime, 10) || 0

// What is different about another dish: protein first, then time
function difference(from, to) {
  const protein = to.protein - from.protein
  const minutes = minutesOf(to) - minutesOf(from)
  return [
    Math.abs(protein) < 2 ? 'Same protein' : `${protein > 0 ? '+' : '−'}${Math.abs(protein)}g protein`,
    minutesOf(to) > 0 && minutesOf(from) > 0 && (minutes === 0 ? 'same time' : `${Math.abs(minutes)} min ${minutes < 0 ? 'quicker' : 'longer'}`),
  ].filter(Boolean).join(', ')
}

export default function MealSheet({ day, meal, why = [], others, working, disabled, error, note, moves = [], onClose, onAsk, asks, onCoach, onRecipe, onUse, onSwap, onMore, onPick, onMove, onOut, onBack }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  const type = String(meal.type ?? '').toLowerCase()
  const steps = cookingSteps(meal)
  const small = smallIngredient(meal)
  const examples = asks ?? ['Make it quicker', 'More protein', small && `No ${small.toLowerCase()}`, 'Smaller portion'].filter(Boolean)

  return (
    <dialog ref={ref} className="panel" aria-label={meal.out ? 'Eating out' : meal.name} onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="panel-in">
        <header>
          <p>{day} {type}</p>
          <button type="button" className="round" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
          <h2>{meal.out ? 'Eating out' : meal.name}</h2>
          {!meal.out && <Art meal={meal} />}
        </header>
        {meal.out ? (
          <div className="panel-body">
            <p className="muted">You planned to eat out, so nothing is cooked and nothing is on the grocery list.</p>
            {onBack && <button type="button" className="btn" disabled={disabled} onClick={onBack}>Plan {meal.name} again</button>}
          </div>
        ) : (
          <div className="panel-body">
            <p className="facts">{kcal(meal.calories)} kcal, with {meal.protein}g protein, {meal.carbs}g carbs and {meal.fat}g fat</p>
            {meal.allergens && <p className="notice">This may contain {meal.allergens.join(' and ').toLowerCase()}. Choose something else, or check every ingredient first.</p>}

            {!others && working !== 'others' && (
              <div className="panel-actions">
                {onSwap && <button type="button" className="btn" disabled={disabled} onClick={onSwap}><Icon name="swap" />Swap this meal</button>}
                {onRecipe && steps.length === 0 && meal.ingredients.length > 0 && <button type="button" className="btn btn-quiet" disabled={disabled} onClick={onRecipe}>{working === 'recipe' ? 'Writing it…' : 'Get the recipe'}</button>}
              </div>
            )}
            {error && <p className="notice" role="alert">{error}</p>}
            {(others || working === 'others') && (
              <section>
                <h3>{others ? 'Swap it for' : 'Finding three ideas…'}</h3>
                {others ? (
                  <>
                    <ul className="others">
                      {others.map((other, i) => (
                        <li key={other.name}><button type="button" disabled={disabled} onClick={() => onPick(i)}><Art meal={other} /><span><b>{other.name}</b><small>{difference(meal, other)}</small></span><em>Choose</em></button></li>
                      ))}
                    </ul>
                    {onMore && <button type="button" className="text-btn" disabled={disabled} onClick={onMore}>Show me three more</button>}
                  </>
                ) : <div className="others is-loading" role="status" aria-label="Finding three ideas"><i /><i /><i /></div>}
              </section>
            )}

            {onAsk && (
              <section className="meal-ask">
                <h3>{others || working === 'others' ? 'Or change this one' : 'Ask for a change'}</h3>
                {asks
                  ? <div className="pills">{examples.map((example) => <button type="button" key={example} className="pill" onClick={() => onAsk(example)}>{example}</button>)}</div>
                  : <Ask id="meal-change" label="Make it spicy, use tofu…" button="Change" wait={working === 'change' ? 'Changing…' : 'Change'} busy={disabled} onAsk={onAsk} examples={examples} />}
                <div role="status">{note && <p className="done"><span>{note.text}</span>{note.undo && <button type="button" className="text-btn" disabled={disabled} onClick={note.undo}>Undo</button>}</p>}</div>
              </section>
            )}

            {why.length > 0 && <section><h3>Why this meal</h3><ul className="why">{why.map((reason) => <li key={reason}>{reason}</li>)}</ul></section>}

            {meal.ingredients.length > 0 && (
              <section>
                <h3>What goes in</h3>
                <ul className="rows" aria-label="Ingredients">
                  {meal.ingredients.map((ing, i) => (
                    <li key={i}>
                      <span>{ing.name}{ing.or && onUse && <button type="button" className="or" disabled={disabled} onClick={() => onUse(i)} aria-label={`Use ${ing.or} instead of ${ing.name}`}>or {ing.or}</button>}</span>
                      <span>{ing.amount}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {steps.length > 0 ? (
              <section>
                <h3>Recipe</h3>
                {steps.length > 1 ? <ol className="steps" aria-label="Cooking steps">{steps.map((step, i) => <li key={i}>{step}</li>)}</ol> : <p className="steps">{steps[0]}</p>}
                {meal.tip && <p className="muted tip">{meal.tip}</p>}
              </section>
            ) : onRecipe && (others || working === 'others') && meal.ingredients.length > 0 && <button type="button" className="btn btn-quiet wide" disabled={disabled} onClick={onRecipe}>{working === 'recipe' ? 'Writing the recipe…' : 'Get the recipe'}</button>}

            {onCoach && <button type="button" className="coach-line" onClick={onCoach}><Icon name="say" /><span>Cooking this? Ask your coach</span><Icon name="next" /></button>}

            {(moves.length > 1 || onOut) && (
              <section>
                <h3>Change the day</h3>
                <div className="pills">
                  {moves.map(({ label, name, here, go }) => <button type="button" key={name} className="pill" aria-label={here ? `On ${name}` : `Move to ${name}`} aria-pressed={here} disabled={disabled || here} onClick={() => onMove(go)}>{label}</button>)}
                  {onOut && <button type="button" className="pill" disabled={disabled} onClick={onOut}>I’m eating out</button>}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </dialog>
  )
}
