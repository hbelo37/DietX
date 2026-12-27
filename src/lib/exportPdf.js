import { jsPDF } from 'jspdf'
import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import regular from '../assets/fonts/InstrumentSans-400.ttf?url'
import medium from '../assets/fonts/InstrumentSans-500.ttf?url'
import bold from '../assets/fonts/InstrumentSans-600.ttf?url'
import Art from '../components/Art'
import { drawPlan } from './planPdf'

async function addFont(doc, url, weight) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`The font did not load (${response.status}).`)
  let text = ''
  for (const byte of new Uint8Array(await response.arrayBuffer())) text += String.fromCharCode(byte)
  doc.addFileToVFS(`${weight}.ttf`, btoa(text))
  doc.addFont(`${weight}.ttf`, 'Instrument Sans', 'normal', weight)
}

// The app's small food drawings, as pictures a PDF can hold. Many meals share one.
async function drawingsFor(meals) {
  const holder = document.createElement('div')
  const root = createRoot(holder)
  const pictures = new Map()
  const byMeal = new Map()
  for (const meal of meals) {
    flushSync(() => root.render(createElement(Art, { meal })))
    const svg = holder.firstChild
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    svg.setAttribute('width', 200)
    svg.setAttribute('height', 200)
    const text = svg.outerHTML
    if (!pictures.has(text)) {
      const image = new Image()
      image.src = `data:image/svg+xml,${encodeURIComponent(text)}`
      await image.decode()
      const canvas = Object.assign(document.createElement('canvas'), { width: 200, height: 200 })
      canvas.getContext('2d').drawImage(image, 0, 0)
      pictures.set(text, canvas.toDataURL('image/png'))
    }
    byMeal.set(meal, pictures.get(text))
  }
  root.unmount()
  return byMeal
}

export async function exportPdf(week) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true })
  doc.setProperties({ title: week.title, creator: 'DietX' })
  const [drawings] = await Promise.all([
    // The plan is still useful without its drawings.
    drawingsFor(week.days.flatMap((day) => day.meals)).catch(() => new Map()),
    addFont(doc, regular, 400), addFont(doc, medium, 500), addFont(doc, bold, 600),
  ])
  drawPlan(doc, week, (meal) => drawings.get(meal))
  const start = week.dates?.[0]?.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
  doc.save(`DietX meal plan${start ? ` ${start}` : ''}.pdf`)
}
