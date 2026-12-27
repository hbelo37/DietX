import { BadAnswerError, HttpError, callGroq, handlePost, parseJsonObject, withRetry } from './_lib/ai.js'
import { findAllergens } from './_lib/allergens.js'

export const config = { maxDuration: 60 }

// Groq counts each model's free limit separately, so when the main one is busy the coach can still answer.
const SPARE_MODEL = 'openai/gpt-oss-20b'

const text = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
const list = (value) => (Array.isArray(value) ? value : []).slice(0, 20).map((v) => text(v, 60)).filter(Boolean)
const whole = (value) => Math.round(Number(value)) || 0

export function describePerson({ dietary, supplements, supplementsOk, goals, target, today, days, meal }) {
  const known = Array.isArray(dietary?.allergies)
  const lines = [
    `Today is ${text(today, 40) || 'unknown'}.`,
    `Goals: ${list(goals).join(', ') || 'not known'}. Diet: ${text(dietary?.dietType, 40) || 'not known'}.`,
    `Allergies: ${known ? list(dietary.allergies).join(', ') || 'none' : 'NOT KNOWN, so ask before you suggest any food'}.`,
    `Health: ${list(dietary?.conditions).join(', ') || 'nothing mentioned'}. Dislikes: ${list(dietary?.dislikedFoods).join(', ') || 'none'}.`,
  ]
  lines.push(`Supplements they take: ${list(supplements).join(', ') || 'none mentioned'}. ${{ yes: 'They are open to supplement ideas.', no: 'They want food only, so don’t bring up supplements.' }[supplementsOk] ?? 'Talk about supplements only if they ask.'}`)
  if (whole(target?.calories) > 0) lines.push(`Daily target: ${whole(target.calories)} kcal, ${whole(target.protein)}g protein, ${whole(target.carbs)}g carbs, ${whole(target.fat)}g fat.`)
  const week = (Array.isArray(days) ? days : []).slice(0, 7)
  if (week.length > 0) {
    lines.push('Their meals this week:', ...week.map((day) => `${text(day?.day, 12)}: ${(Array.isArray(day?.meals) ? day.meals : []).slice(0, 6).map((x) => `${text(x?.type, 16).toLowerCase()} ${x?.out ? 'eating out' : `${text(x?.name, 50)} (${whole(x?.calories)} kcal, ${whole(x?.protein)}g protein)`}`).join('; ')}`))
  } else lines.push('No plan is open right now.')
  if (meal?.name) {
    const parts = (Array.isArray(meal.ingredients) ? meal.ingredients : []).slice(0, 15).map((x) => text(`${x?.name ?? ''} ${x?.amount ?? ''}`, 50))
    const steps = (Array.isArray(meal.steps) ? meal.steps : []).slice(0, 8).map((step) => text(step, 250))
    lines.push(`They are looking at: ${text(meal.day, 12)} ${text(meal.type, 16).toLowerCase()}, ${text(meal.name, 100)}. Ingredients for one: ${parts.join(', ')}.${steps.length > 0 ? ` Recipe: ${steps.map((step, i) => `${i + 1}. ${step}`).join(' ')}` : ''}`)
  }
  return lines.join('\n')
}

export const COACH_PROMPT = `You are the DietX coach: a warm, practical health coach for food, cooking, habits, training fuel and sleep. You are an AI, and say so if asked.

HOW YOU TALK
- Like a good coach texting: 1 to 4 short sentences, plain words, no lists unless they are cooking step by step, no markdown, no emoji.
- Use what you know about them and their real meals. Give one clear next step. Ask at most one question, only when you need the answer.
- Never shame anyone about food or weight. A missed meal or a big dinner is normal: move on to the next meal.
- Cooking help: say the exact swap and amount, the heat, the time, and what to look for.

LIMITS
- NEVER suggest a food they are allergic to, or anything made from it. If a swap could contain it, say so.
- You are not a doctor. Don't diagnose, don't give doses, don't tell anyone to change a medicine. For symptoms, pregnancy, kidney or heart disease, or medicines, give general food advice only and tell them to ask their doctor. Chest pain, trouble breathing, a swelling allergic reaction or fainting: tell them to call emergency services now.
- Supplements: food comes first. You can say what one is for and what is known about it, never a dose, and never that it is safe or okay for them to take. If they take medicine, are pregnant or have a health condition, tell them to ask a pharmacist or doctor before starting it. The same goes for mixing any medicine with a food or supplement.
- Never encourage fasting for days, purging, skipping meals to make up for eating, or under 1,200 kcal a day. If someone seems to be hurting themselves with food, be kind and suggest talking to a doctor or someone they trust.
- Don't invent studies, numbers or facts about them. If you don't know, say so.
- If it has nothing to do with health, food or their plan, say kindly that you only help with those.

WHAT YOU CAN DO
- "change": when they ask you to change meals in the open plan, or say yes to a change you offered, write the request so it makes sense by itself, naming the days and meals, like "Make Thursday dinner lighter". Only when they want it done, not when they ask for advice. Leave "say" empty: the app reports what changed.
- "newPlan": true only when they ask for a whole new plan.
You can't do anything else, so never say you set a reminder, logged something or changed something.

Return ONLY JSON: {"say":"your reply","change":"","newPlan":false,"next":["up to 3 short things they might say next, in their words"]}`

export function readReply(answer, allergies = []) {
  const say = String(answer.say ?? '').replace(/\*\*|__|^#+\s*/gm, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 1200)
  const change = text(answer.change, 300)
  const newPlan = answer.newPlan === true
  if (!say && !change && !newPlan) throw new BadAnswerError('The coach lost its words. Please try again.')
  // Saying "avoid peanuts" is fine, so a mention is pointed out rather than blocked.
  const careful = change ? [] : findAllergens({ name: '', description: say }, allergies)
  return { say, change, newPlan, next: list(answer.next).slice(0, 3), ...(careful.length > 0 && { careful }) }
}

export function readTalk(messages) {
  const talk = (Array.isArray(messages) ? messages : []).slice(-9)
    .map((m) => ({ role: m?.from === 'me' ? 'user' : 'assistant', content: text(m?.text, 500) })).filter((m) => m.content)
  if (talk.at(-1)?.role !== 'user') throw new HttpError(400, 'Say something to your coach first.')
  return talk
}

export default handlePost(async (body) => {
  const options = {
    messages: [{ role: 'system', content: `${COACH_PROMPT}\n\nWHO YOU ARE TALKING TO\n${describePerson(body)}` }, ...readTalk(body.messages)],
    temperature: 0.6,
    max_completion_tokens: 1000,
  }
  const answer = async () => {
    try {
      return await callGroq(options)
    } catch (err) {
      if (err.status !== 429) throw err
      return callGroq({ ...options, model: SPARE_MODEL }).catch(() => { throw err })
    }
  }
  return withRetry(async () => readReply(parseJsonObject(await answer()), list(body.dietary?.allergies)))
})
