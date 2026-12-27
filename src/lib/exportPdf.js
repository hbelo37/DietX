import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import { cookingSteps, dayTotals } from './nutrition'

const mealType = (type) => String(type ?? '').charAt(0).toUpperCase() + String(type ?? '').slice(1).toLowerCase()

export async function exportPdf(plan) {
  // Plan text comes from the AI and from saved data, so it must not be read as HTML.
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
  const chip = (text, bg, ink) => `<span style="display:inline-block;background:${bg};color:${ink};padding:1px 10px 9px;border-radius:15px;font-size:12px;margin:0 6px 6px 0;">${esc(text)}</span>`
  const macros = (m) => chip(`P ${m.protein}g`, '#ffe5df', '#a02c14') + chip(`C ${m.carbs}g`, '#fff1cc', '#7a5200') + chip(`F ${m.fat}g`, '#e2f5dc', '#2f6b1f') + chip(`${m.calories} kcal`, '#111111', '#ffffff')
  const serif = "font-family:Geist,Arial,sans-serif;font-weight:600;"

  const printDiv = document.createElement('div')
  printDiv.style.cssText = 'position:fixed;top:0;left:0;width:800px;background:#ffffff;color:#1e1e1b;padding:40px;z-index:9999;font-family:Geist,Arial,sans-serif;line-height:1.45;'
  printDiv.innerHTML = `
    <div style="font-size:20px;font-weight:900;letter-spacing:-1px;margin-bottom:20px;">DietX</div>
    <h1 style="${serif}font-size:44px;line-height:1.04;letter-spacing:-1.4px;margin-bottom:12px;">Your 7-Day Meal Plan</h1>
    <p style="font-size:14px;color:#666666;margin-bottom:28px;">${esc(plan.summary)}</p>
    ${(plan.days ?? []).map(day => `
      <div style="border-top:1px solid #dddddd;padding:20px 0 8px;">
        <h2 style="${serif}font-size:28px;margin-bottom:10px;">${esc(day.day)}</h2>
        <div>${macros(dayTotals(day))}</div>
        ${day.whyThisWorks ? `<p style="background:#f4f3f0;border-radius:14px;padding:12px 14px;font-size:13px;color:#666666;margin:8px 0 14px;">${esc(day.whyThisWorks)}</p>` : ''}
        ${(day.meals ?? []).map(meal => `
          <div style="border:1px solid #eeeeee;border-radius:18px;padding:15px;margin-bottom:12px;">
            <div style="font-size:12px;color:#777777;">${esc(mealType(meal.type))} · ${esc(meal.prepTime)} min</div>
            <h3 style="${serif}font-size:20px;margin:3px 0 8px;">${esc(meal.name)}</h3>
            <div>${macros(meal)}</div>
            <p style="font-size:13px;color:#666666;margin:4px 0 10px;">${esc(cookingSteps(meal).join(' '))}</p>
            <div>${(meal.ingredients ?? []).map(ing => chip(`${ing.name} ${ing.amount ?? ''}`, '#f1f0ed', '#161616')).join('')}</div>
          </div>
        `).join('')}
      </div>
    `).join('')}
    ${plan.groceryList?.length > 0 ? `
      <div style="border-top:1px solid #dddddd;padding:20px 0;">
        <h2 style="${serif}font-size:28px;margin-bottom:12px;">Weekly Grocery List</h2>
        <div>${plan.groceryList.map(item => chip(`${item.item} ${item.amount ?? ''}`, '#f1f0ed', '#161616')).join('')}</div>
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
}
