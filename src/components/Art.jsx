// Small drawings of what a dish is mostly made of, so a week can be scanned without reading.
const SEEDS = [[26, 28, 20], [56, 20, -35], [82, 36, 40], [40, 50, -15], [70, 60, 15], [20, 70, 50], [48, 82, -30], [80, 86, -10]]
const seeds = (color, rx, ry, turn = 1) => SEEDS.map(([x, y, a], i) => <ellipse key={i} cx={x} cy={y} rx={rx} ry={ry} fill={color} transform={`rotate(${a * turn} ${x} ${y})`} />)

const DRAWINGS = {
  egg: <><path d="M50 10C78 6 94 34 88 58 84 86 58 94 36 88 10 82 6 52 16 34 22 20 34 12 50 10Z" fill="#e6e0d2" /><circle cx="52" cy="52" r="19" fill="#c79a4b" /></>,
  cubes: [[30, 56], [62, 40], [66, 76]].map(([x, y]) => (
    <g key={y}>
      <path d={`M${x - 20} ${y - 9}L${x} ${y - 20}L${x + 20} ${y - 9}L${x} ${y + 2}Z`} fill="#e9e3d4" />
      <path d={`M${x - 20} ${y - 9}L${x} ${y + 2}V${y + 25}L${x - 20} ${y + 14}Z`} fill="#c2b699" />
      <path d={`M${x + 20} ${y - 9}L${x} ${y + 2}V${y + 25}L${x + 20} ${y + 14}Z`} fill="#9f9378" />
    </g>
  )),
  leaf: <><path d="M14 90C6 44 34 10 88 8 94 58 64 92 26 84Z" fill="#68875c" /><path d="M12 96Q36 58 74 24M34 66 30 44M46 52 46 30M44 56 68 56M56 42 78 40" stroke="#33472f" strokeWidth="3.5" fill="none" strokeLinecap="round" /></>,
  floret: <><path d="M42 56h18l6 40H36Z" fill="#a3b184" />{[[30, 46, 19], [50, 30, 22], [72, 44, 19], [42, 54, 15], [62, 56, 15]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#567350" />)}{[[24, 40], [46, 22], [58, 34], [74, 38], [44, 50]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="5" fill="#7a9670" />)}</>,
  skewer: <g transform="rotate(-38 50 50)"><rect x="-10" y="47" width="124" height="5" rx="2" fill="#cdbb95" />{[6, 34, 62].map((x) => <g key={x}><rect x={x} y="33" width="25" height="33" rx="9" fill="#b07a5e" /><path d={`M${x + 7} 36v26M${x + 16} 35v28`} stroke="#6b4635" strokeWidth="3" strokeLinecap="round" /></g>)}</g>,
  fish: <><path d="M8 52C24 24 56 22 74 48L94 32V74L74 58C56 82 24 80 8 52Z" fill="#a9b3ad" /><circle cx="26" cy="48" r="4" fill="#33403c" /><path d="M42 36Q52 52 42 68M56 40Q64 52 56 65" stroke="#7c8883" strokeWidth="3" fill="none" strokeLinecap="round" /></>,
  chunks: [[28, 34], [62, 26], [44, 60], [76, 60], [24, 80], [60, 86]].map(([x, y], i) => <g key={i}><rect x={x - 14} y={y - 11} width="29" height="23" rx="10" fill="#92745c" transform={`rotate(${i * 31} ${x} ${y})`} /><circle cx={x - 3} cy={y - 1} r="2.6" fill="#5d4838" /></g>),
  beans: [[30, 32, 0], [66, 30, 60], [48, 58, -30], [80, 64, 20], [24, 76, 80], [58, 86, 10]].map(([x, y, a]) => <path key={x} transform={`translate(${x} ${y}) rotate(${a})`} d="M-15 0C-17-13 13-15 16-1 18 12 7 12 3 6 0 2-3 3-6 7-9 12-14 8-15 0Z" fill="#9b5f58" />),
  lentils: seeds('#c49b56', 13, 9.5),
  grains: seeds('#d6cfbf', 16, 5.5, 1.6),
  oats: seeds('#b5a384', 14, 7, 1.6),
  puffs: [[28, 34], [66, 28], [48, 62], [82, 64], [22, 82]].map(([x, y]) => <g key={x}><g fill="#ded6c8"><circle cx={x} cy={y} r="12" /><circle cx={x - 9} cy={y + 4} r="8" /><circle cx={x + 9} cy={y - 4} r="8" /></g><circle cx={x} cy={y} r="2.6" fill="#8b6f57" /></g>),
  swirl: <><circle cx="52" cy="52" r="42" fill="#dcdad1" /><path d="M54 54C62 46 72 58 60 68 42 80 24 60 34 42 48 20 86 28 84 58" stroke="#a5aaa3" strokeWidth="6" fill="none" strokeLinecap="round" /></>,
  sticks: [0, 1, 2, 3].map((i) => <rect key={i} x="42" y="14" width="15" height="84" rx="6" fill={i % 2 ? '#bf7d4c' : '#d29a69'} transform={`rotate(${-34 + i * 15} 50 104)`} />),
  sprouts: [[26, 36], [60, 24], [46, 62], [80, 56], [24, 82]].map(([x, y], i) => <g key={x}><path d={`M${x} ${y}q${i % 2 ? 16 : -14} 6 ${i % 2 ? 8 : -6} 22`} stroke="#d9dbc4" strokeWidth="5" fill="none" strokeLinecap="round" /><ellipse cx={x} cy={y} rx="10" ry="8" fill="#93a567" /></g>),
  flatbread: <><circle cx="51" cy="52" r="43" fill="#cfb088" />{[[38, 38, 8], [64, 44, 6], [46, 65, 9], [71, 69, 6], [28, 60, 5], [56, 25, 4]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#a37b54" />)}</>,
  fruit: <><circle cx="36" cy="62" r="24" fill="#8c5a66" /><circle cx="68" cy="58" r="20" fill="#74566f" /><circle cx="54" cy="34" r="16" fill="#a3666a" /><path d="M54 18Q60 8 72 10" stroke="#7a9670" strokeWidth="5" fill="none" strokeLinecap="round" /></>,
  pasta: [18, 34, 50, 66, 82].map((x, i) => <path key={x} d={`M${x} 12Q${x + (i % 2 ? 22 : -20)} 40 ${x} 58T${x} 92`} stroke="#d3b77e" strokeWidth="7" fill="none" strokeLinecap="round" />),
  bowl: <><path d="M8 50H92C92 76 74 90 50 90S8 76 8 50Z" fill="#8d8674" /><path d="M16 50C20 28 38 34 44 26 56 16 82 26 84 50Z" fill="#a3b184" /></>,
}

// The first match wins. The dish's name counts before its ingredients.
const KINDS = [
  ['skewer', /chicken|turkey|mutton|lamb|beef|pork|kebab|keema(?! matar)/], ['fish', /fish|salmon|tuna|prawn|shrimp|cod|basa|mackerel/],
  ['egg', /\begg|omelet|frittata|shakshuka/], ['chunks', /soya|mushroom|tempeh/], ['cubes', /paneer|tofu|cheese|feta|halloumi/],
  ['beans', /rajma|kidney bean|black bean|\bbeans?\b/], ['floret', /broccoli|cauliflower|gobi/], ['sprouts', /sprout|green peas|edamame/],
  ['leaf', /spinach|palak|methi|kale|salad|greens|lettuce/], ['oats', /oat|granola|muesli|porridge/], ['puffs', /makhana|popcorn|almond|cashew|walnut|\bnuts\b/],
  ['pasta', /pasta|spaghetti|noodle|penne/], ['fruit', /berr|banana|apple|mango|fruit|smoothie|orange|papaya/], ['sticks', /carrot|cucumber/],
  ['lentils', /\bdal\b|daal|lentil|chana|chickpea|chole|hummus|idli|dosa|sambar|chilla|cheela|besan|moong|masoor/],
  ['grains', /rice|poha|quinoa|pulao|biryani|khichdi|upma|millet|couscous/], ['flatbread', /roti|phulka|paratha|bread|toast|wrap|tortilla|naan|atta|sandwich/],
  ['swirl', /curd|yog|raita|lassi|milk/],
]

function kindOf(meal) {
  for (const text of [meal.name, ...(meal.ingredients ?? []).map((x) => x.name)]) {
    const words = String(text).toLowerCase()
    const found = KINDS.find(([, pattern]) => pattern.test(words))
    if (found) return found[0]
  }
  return 'bowl'
}

export default function Art({ meal }) {
  return <svg className="art" viewBox="0 0 100 100" aria-hidden="true">{DRAWINGS[kindOf(meal)]}</svg>
}
