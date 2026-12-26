// Safety net for allergies: catches obvious allergens the AI includes despite its instructions.
// It is a word list, so it cannot catch every hidden ingredient.
const GLUTEN = 'wheat|flour|bread|breadcrumbs?|toast|pasta|spaghetti|penne|macaroni|noodles?|couscous|bulgur|semolina|suji|rava|maida|atta|rotis?|chapatis?|naans?|parathas?|pitas?|tortillas?|wraps?|buns?|bagels?|crackers?|seitan|soy sauce|farro|spelt'
const TERMS = {
  gluten: `${GLUTEN}|barley|rye|malt`,
  wheat: GLUTEN,
  dairy: 'milk|cheese|butter|buttermilk|ghee|cream|yogh?urt|curd|dahi|raita|lassi|kefir|paneer|whey|casein|feta|mozzarella|parmesan|cheddar|ricotta|halloumi|tzatziki',
  nuts: 'nuts?|peanuts?|almonds?|cashews?|walnuts?|pecans?|pistachios?|hazelnuts?|macadamias?|praline|marzipan|satay|nutella',
  soy: 'soy|soya|soybeans?|tofu|tempeh|edamame|miso|tamari',
  eggs: 'eggs?|omelett?es?|frittatas?|mayonnaise|mayo|meringue|shakshuka|quiche',
  shellfish: 'shellfish|shrimps?|prawns?|crabs?|lobsters?|crayfish|clams?|mussels?|oysters?|scallops?|squid|calamari',
  fish: 'fish|salmon|tuna|cod|tilapia|sardines?|anchov(?:y|ies)|mackerel|trout|haddock|halibut|basa|sea bass|snapper',
  sesame: 'sesame|tahini|hummus|halva|gomasio|til',
  corn: 'corn|cornstarch|cornflour|cornmeal|maize|polenta|popcorn|grits|sweetcorn',
}

// Phrases that contain an allergen's word but are not that allergen.
const SAFE = {
  gluten: /\b(?:rice|corn|almond|coconut|chickpea|gram|besan|buckwheat|millet|ragi|jowar|bajra|oat|tapioca) (?:flour|noodles?|pasta|bread|rotis?|tortillas?|wraps?|crackers?)\b|\blettuce wraps?\b/g,
  dairy: /\b(?:almond|coconut|soy|soya|oat|rice|cashew|hemp) (?:milk|cream|yogh?urt|butter|cheese|curd)\b|\b(?:peanut|nut|cocoa|apple|sunflower seed|seed) butter\b|\bbutter (?:beans?|lettuce)\b|\bcream of tartar\b/g,
  fish: /\bfish[- ]free\b/g,
}
SAFE.wheat = SAFE.gluten

// Other ways people type the allergies above
const ALIASES = {
  nut: 'nuts', 'tree nuts': 'nuts', 'tree nut': 'nuts', peanut: 'nuts', peanuts: 'nuts', egg: 'eggs',
  milk: 'dairy', lactose: 'dairy', soya: 'soy', soybean: 'soy', seafood: 'seafood', coeliac: 'gluten', celiac: 'gluten',
}
TERMS.seafood = `${TERMS.fish}|${TERMS.shellfish}`

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// Returns the user's allergies that appear in the meal.
export function findAllergens(meal, allergies) {
  const ingredients = Array.isArray(meal.ingredients) ? meal.ingredients : []
  const content = [meal.name, meal.description, ...ingredients.map((i) => i?.name ?? i)]
    .join(' | ')
    .toLowerCase()

  return allergies.filter((allergy) => {
    const typed = allergy.toLowerCase().trim()
    const key = ALIASES[typed] ?? typed
    const singular = escape(key.replace(/s$/, ''))
    const checked = content
      // "gluten-free bread", "no nuts" and "without dairy" are fine for that allergy
      .replace(new RegExp(`\\b${singular}s?[- ]free(?: [a-z]+){0,2}`, 'g'), ' ')
      .replace(new RegExp(`\\b(?:no|without) ${singular}s?\\b`, 'g'), ' ')
      .replace(SAFE[key] ?? /$^/, ' ')
    return new RegExp(`\\b(?:${TERMS[key] ?? `${singular}(?:e?s)?`})\\b`).test(checked)
  })
}
