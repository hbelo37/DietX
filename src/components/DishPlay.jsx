import { useState } from 'react'
import { quickMealChange } from '../lib/changes'
import { example } from '../lib/example'
import Art from './Art'

const dish = example.days[1].meals[1]
const tofu = { ...dish, name: dish.name.replace('Paneer', 'Tofu'), ingredients: dish.ingredients.map((x) => (/paneer/i.test(x.name) ? { ...x, name: 'Tofu' } : x)) }
const asks = [
  ['Use tofu, not paneer', { meal: tofu, say: 'Tofu goes in and paneer comes out.' }],
  ...['No capsicum', 'Smaller portion', 'Bigger portion'].map((request) => [request, quickMealChange(request, dish)]),
]

// One dish and a few things to say about it, for the website
export default function DishPlay() {
  const [picked, setPicked] = useState(0)
  const [request, { meal, say }] = asks[picked]
  const was = (name) => dish.ingredients.find((x) => x.name === name)?.amount
  return (
    <div className="card play">
      <div className="pills" role="group" aria-label="Ask for">{asks.map(([name], i) => <button type="button" key={name} className="pill" aria-pressed={picked === i} onClick={() => setPicked(i)}>{name}</button>)}</div>
      <div className="talk" key={request} role="status"><p>{request}</p><p>{say}</p></div>
      <header><Art meal={meal} /><div><b>{meal.name}</b><small>{meal.calories} kcal, {meal.protein}g protein</small></div></header>
      <ul className="rows">
        {meal.ingredients.map(({ name, amount }) => <li key={name} className={was(name) === amount ? '' : 'is-new'}><span>{name}</span><span>{amount}</span></li>)}
        {dish.ingredients.filter((x) => !meal.ingredients.some((y) => y.name === x.name)).map(({ name }) => <li key={name} className="is-gone"><s>{name}</s><span>Left out</span></li>)}
      </ul>
    </div>
  )
}
