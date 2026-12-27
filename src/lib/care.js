// Medicines and supplements that change what someone should eat. This runs on their device: a medicine becomes
// a food rule here, and only the rule is sent on. Sources: NHS and MHRA pages, and hospital diet sheets.
// It is a short list of well-known ones, never proof that something is safe, and every screen says so.
const MEDICINES = [
  { is: /warfarin|coumadin|acenocoumarol|acitrom/, avoid: ['Grapefruit', 'Cranberry'], rule: 'Keep leafy greens about the same every day', note: 'Grapefruit and cranberry can affect one of your medicines, so they stay out. Leafy greens are kept steady rather than cut.' },
  { is: /simvastatin|atorvastatin|lovastatin|lipitor|\bstatins?\b|felodipine|amlodipine|nifedipine/, avoid: ['Grapefruit'], note: 'Grapefruit can raise the level of some medicines like yours, so it stays out. Your pharmacist can tell you if a little is fine.' },
  { is: /phenelzine|tranylcypromine|isocarboxazid|\bmaois?\b/, avoid: ['Aged cheese', 'Cheddar', 'Parmesan', 'Blue cheese', 'Feta', 'Soy sauce', 'Miso', 'Kimchi', 'Salami', 'Pepperoni'], rule: 'Low tyramine: no aged, cured or fermented food', note: 'Aged, cured and fermented foods can be dangerous with one of your medicines, so they stay out. Follow the food sheet you were given.' },
  { is: /ramipril|lisinopril|enalapril|perindopril|losartan|telmisartan|valsartan|olmesartan|candesartan|spironolactone|eplerenone|amiloride/, avoid: ['Salt substitute', 'Low sodium salt'], rule: 'No potassium salt substitutes', potassium: true, note: 'Low-sodium salt is often made with potassium, which can build up with one of your medicines. We leave it out.' },
  { is: /levothyroxine|thyroxine|thyronorm|eltroxin|euthyrox|synthroid/, thyroid: true, note: 'Thyroid tablets work best away from food, coffee and soya. Take yours the way your doctor told you.' },
  { is: /metformin|glycomet|glucophage/, note: 'Metformin can lower vitamin B12 over time. Ask your doctor if yours should be checked, and keep taking it.' },
  { is: /insulin|gliclazide|glimepiride|glipizide|glibenclamide/, rule: 'Regular meals with some carbs, never skip one', note: 'Some diabetes medicines can drop your sugar if you eat much less. Speak to your doctor before you cut calories or carbs.' },
]
export const supplementOptions = ['Whey protein', 'Creatine', 'Vitamin D', 'Vitamin B12', 'Iron', 'Calcium', 'Omega-3', 'Magnesium', 'Multivitamin']

const real = (list) => (list ?? []).filter((x) => x && x !== 'None')
const lower = (list) => real(list).map((x) => x.toLowerCase())
const ruleFor = (medicine) => MEDICINES.find(({ is }) => is.test(medicine))
export const medicineOf = (words) => { const name = MEDICINES.map(({ is }) => is.exec(words)?.[0]).find(Boolean); return name && name.charAt(0).toUpperCase() + name.slice(1) }

// What it all means for food: foods to leave out, rules for the AI, notes for the person, and names we know nothing about.
export function careFor({ medicines, supplements, conditions }) {
  const names = real(medicines)
  const rules = [...new Set(lower(medicines).map(ruleFor).filter(Boolean))]
  const taken = lower(supplements)
  const takes = (pattern) => taken.some((x) => pattern.test(x))
  const notes = rules.map(({ note }) => note)
  if (rules.some((x) => x.thyroid) && takes(/iron|calcium|multivitamin/)) notes.push('Iron and calcium can stop a thyroid tablet working. Keep them at least 4 hours apart.')
  if (rules.some((x) => x.potassium) && takes(/potassium/)) notes.push('Potassium supplements can be risky with one of your medicines. Check with your doctor before the next one.')
  if (takes(/st\.? john/)) notes.push('St John’s wort affects many medicines, including antidepressants, the contraceptive pill and warfarin. Check with your pharmacist first.')
  if (takes(/\biron\b/)) notes.push('Tea and coffee block iron. Have them at least an hour before it or two hours after.')
  if (taken.length > 0 && (names.length > 0 || lower(conditions).some((x) => /pregnan|breastfeeding|kidney|heart/.test(x)))) notes.push('Show your pharmacist everything you take together, supplements included.')
  return {
    avoid: [...new Set(rules.flatMap((x) => x.avoid ?? []))],
    rules: [...(names.length > 0 ? ['Takes regular medicine'] : []), ...rules.map((x) => x.rule).filter(Boolean)],
    notes,
    unknown: names.filter((name) => !ruleFor(name.toLowerCase())),
  }
}

// The profile to plan from. Medicine names are taken off and what they mean for food is put in their place.
export function withCare({ medicines, ...profile }) {
  const { avoid, rules, notes, unknown } = careFor({ ...profile, medicines })
  return {
    profile: { ...profile, supplements: real(profile.supplements), allergies: [...new Set([...(profile.allergies ?? []), ...avoid])], conditions: [...new Set([...(profile.conditions ?? []), ...rules])] },
    care: [...notes, ...(unknown.length > 0 ? ['We have no food advice for some of what you take. That does not mean there is none, so ask your pharmacist.'] : [])],
  }
}

// Remembered on this device only, for this account
const KEY = 'dietx-care'
export function rememberCare(userId, { medicines, supplements, supplementsOk }) {
  try { localStorage.setItem(KEY, JSON.stringify({ userId, medicines, supplements, supplementsOk })) } catch { /* asked for next time */ }
}
export function knownCare(userId) {
  try {
    const { userId: owner, ...saved } = JSON.parse(localStorage.getItem(KEY)) ?? {}
    return owner === userId ? saved : null
  } catch {
    return null
  }
}
export function forgetCare() {
  try { localStorage.removeItem(KEY) } catch { /* nothing to remove */ }
}
