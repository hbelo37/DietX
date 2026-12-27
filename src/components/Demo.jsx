import { useState } from 'react'
import { quickChange, quickMealChange, smallIngredient } from '../lib/changes'
import { example } from '../lib/example'
import { groceriesOf, tradeDays, withMeal } from '../lib/plan'
import { whyThisMeal } from '../lib/why'
import Board from './Board'
import DayView from './DayView'
import Groceries from './Groceries'
import Insights, { GoalCard } from './Insights'
import MealSheet from './MealSheet'
import { Icon } from './ui'

const requests = ['Make Thursday lighter', 'I’m eating out Friday', 'No onions']
const tabs = [['home', 'Home'], ['week', 'Week'], ['groceries', 'Groceries']]
const TODAY = 1

// The real app on an example week. Everything happens here in the browser.
export default function Demo() {
  const [plan, setPlan] = useState(example)
  const [tab, setTab] = useState(() => (window.matchMedia('(max-width: 820px)').matches ? 'home' : 'week'))
  const [day, setDay] = useState(TODAY)
  const [open, setOpen] = useState(null)
  const [hits, setHits] = useState([])
  const [said, setSaid] = useState('')
  const [note, setNote] = useState(null)
  const meal = open && plan.days[open.day].meals[open.meal]
  const change = (next, message, changed) => { setPlan(next); setSaid(message); setHits(changed) }
  const show = (d, m, swapping) => { setNote(null); setOpen({ day: d, meal: m, swapping }) }
  const close = () => setOpen(null)
  const put = (next, message) => { change(withMeal(plan, open.day, open.meal, next), message, [`${open.day}-${open.meal}`]); close() }
  // The example has no AI behind it, so it offers the changes it can make itself.
  const small = meal && smallIngredient(meal)
  const askMeal = (request) => {
    const before = plan
    const { meal: next, say } = quickMealChange(request, meal)
    change(withMeal(plan, open.day, open.meal, next), `${plan.days[open.day].day} ${meal.type.toLowerCase()}: ${say}`, [`${open.day}-${open.meal}`])
    setNote({ text: say, undo: () => { change(before, '', []); setNote(null) } })
  }
  const ideas = meal && example.days.flatMap((d) => d.meals).filter((x) => x.type === meal.type && !plan.days[open.day].meals.some((y) => y.name === x.name)).slice(open.day % 3).slice(0, 3)
  const ask = (request) => { const answer = quickChange(request, plan.days); change({ ...plan, days: answer.days }, answer.say, answer.changed) }

  return (
    <div className="frame">
      <div className="frame-bar">
        <div className="views" role="group" aria-label="Example">{tabs.map(([id, name]) => <button type="button" key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{name}</button>)}</div>
        <span>Live example</span>
      </div>
      <div className="frame-body">
        {tab === 'week' && (
          <>
            <div className="demo-ask"><p><Icon name="say" />Ask for a change:</p>{requests.map((request) => <button type="button" key={request} className="pill" onClick={() => ask(request)}>{request}</button>)}</div>
            <div className="said" role="status">{said && <><p>{said}</p><button type="button" className="text-btn" onClick={() => change(example, '', [])}>Start over</button></>}</div>
            <Board days={plan.days} goal={plan.target} hits={hits} onOpen={(d, m) => show(d, m)} onSwap={(d, m) => show(d, m, true)} onTrade={(a, b, m) => change(tradeDays(plan, a, b, m), `${plan.days[a].day} and ${plan.days[b].day} traded a meal.`, [`${a}-${m}`, `${b}-${m}`])} />
          </>
        )}
        {tab === 'home' && (
          <>
            <GoalCard plan={plan} />
            <h3 className="part">{plan.days[day].day}’s meals</h3>
            <DayView days={plan.days} index={day} today={TODAY} next={day === TODAY ? 1 : -1} goal={plan.target} hits={hits} onPick={setDay} onOpen={(d, m) => show(d, m)} onSwap={(d, m) => show(d, m, true)} />
            <h3 className="part">Insights and goals</h3>
            <Insights plan={plan} week={0} />
          </>
        )}
        {tab === 'groceries' && <Groceries items={groceriesOf(plan, 0)} />}
      </div>
      {meal && (
        <MealSheet
          key={`${open.day}-${open.meal}`} day={plan.days[open.day].day} meal={meal} why={whyThisMeal(plan, open.day, open.meal)} others={open.swapping ? ideas : undefined} onClose={close}
          note={note} onAsk={askMeal} asks={[small && `No ${small.toLowerCase()}`, 'Smaller portion', 'Bigger portion'].filter(Boolean)}
          onSwap={() => show(open.day, open.meal, true)} onRecipe={() => setPlan(withMeal(plan, open.day, open.meal, { ...meal, description: meal.recipe }))}
          onPick={(i) => put(ideas[i], `${plan.days[open.day].day} ${meal.type.toLowerCase()} is now ${ideas[i].name}.`)}
          onOut={() => put({ ...meal, out: true }, 'That meal is off the plan and the grocery list.')} onBack={() => put({ ...meal, out: undefined }, 'Back on the plan.')}
        />
      )}
    </div>
  )
}
