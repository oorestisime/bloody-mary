// What can stand on the bar, in the order of the shapes in src/vessel.blood: height its distance
// field covers, height of the lip, radius there, widest radius, floor of the inside, radius of the foot.
export const SHAPES = [
  [.2, .15, .0383, .0405, .0125, 0], [.34, .3, .0098, .0372, .012, 0], [.28, .235, .0172, .0418, .007, 0], [.14, .092, .0388, .0411, .0148, 0],
  [.2, .15, .0497, .0517, .0865, .0363], [.22, .166, .0296, .0368, .077, .0338], [.24, .19, .0231, .0298, .068, .0298], [.34, .3, .0096, .0378, .012, 0],
]
const HIGHBALL = 0, SPIRIT = 1, JUG = 2, TUMBLER = 3, COCKTAIL = 4, GOBLET = 5, FLUTE = 6, WINE = 7

// How a liquid looks. `tint`: what is left of white light that has crossed a glass of it. `body`: its
// own colour where light cannot cross. `glow`: its edges, and the light it throws on the bar.
// `murk`: how little light crosses. `fizz`: bubbles.
const vodka = { name: 'vodka', line: 'distilled after dark', shape: SPIRIT, tint: [.98, 1, 1], body: [.02, .03, .03], glow: [.35, .50, .50], murk: 0, fizz: 0 }
const tomato = { name: 'tomato', line: 'pressed by hand', shape: JUG, tint: [.60, .0067, .0025], body: [.140, .0022, .0034], glow: [.85, .14, .10], murk: 1, fizz: 0 }
const gin = { name: 'gin', line: 'cut with juniper', shape: SPIRIT, tint: [.96, 1, .99], body: [.02, .03, .03], glow: [.36, .52, .52], murk: 0, fizz: 0 }
const lime = { name: 'lime cordial', line: 'sharp as a tack', shape: JUG, tint: [.66, .78, .30], body: [.078, .092, .026], glow: [.66, .76, .36], murk: .7, fizz: 0 }
const coffee = { name: 'coffee liqueur', line: 'black as they come', shape: SPIRIT, tint: [.22, .035, .006], body: [.011, .0032, .0011], glow: [.62, .26, .10], murk: .8, fizz: 0 }
const white = { name: 'white wine', line: 'cold from the cellar', shape: WINE, tint: [.95, .90, .62], body: [.06, .05, .015], glow: [.62, .58, .36], murk: 0, fizz: 0 }
const cassis = { name: 'cassis', line: 'blackcurrant and sin', shape: SPIRIT, tint: [.26, .003, .040], body: [.040, .0010, .009], glow: [.74, .08, .27], murk: .8, fizz: 0 }
const absinthe = { name: 'absinthe', line: 'one is plenty', shape: SPIRIT, tint: [.66, .84, .40], body: [.120, .150, .085], glow: [.50, .66, .32], murk: 0, fizz: 0 }
const champagne = { name: 'champagne', line: 'opened too early', shape: WINE, tint: [.96, .88, .62], body: [.125, .165, .092], glow: [.74, .66, .42], murk: 0, fizz: 1 }

// `best` is the share that should come from the right-hand bottle, `pour` how many drops make one,
// `cloud` how milky the two turn when they meet. A link names a drink by its place here, so only add
// to the end.
export const DRINKS = [
  { name: 'Bloody Mary', glass: HIGHBALL, left: vodka, right: tomato, best: 2 / 3, pour: 1290, cloud: 0, only: ['Neat vodka. Good luck.', 'All tomato. A Virgin Mary.'] },
  { name: 'Gimlet', glass: COCKTAIL, left: gin, right: lime, best: 1 / 2, pour: 280, cloud: 0, only: ['Neat gin. No questions asked.', 'All lime. Your face will fold in half.'] },
  { name: 'Black Russian', glass: TUMBLER, left: vodka, right: coffee, best: 2 / 7, pour: 420, cloud: 0, only: ['Neat vodka. Good luck.', 'All coffee liqueur. Dessert, then.'] },
  { name: 'Kir', glass: GOBLET, left: white, right: cassis, best: 1 / 6, pour: 400, cloud: 0, only: ['Just white wine. Safe choice.', 'All cassis. Bring a toothbrush.'] },
  { name: 'Death in the Afternoon', glass: FLUTE, left: absinthe, right: champagne, best: 3 / 4, pour: 400, cloud: .85, only: ['Neat absinthe. See you next week.', 'Just champagne. Congratulations.'] },
]

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten']
const parts = n => { const half = Math.round(n * 2) / 2, whole = Math.floor(half); return n > 10.25 ? 'a lot of' : half === whole ? `${WORDS[whole]} part${whole > 1 ? 's' : ''}` : `${WORDS[whole]} and a half parts` }
function ratio({ left, right }, share) {
  const big = Math.max(share, 1 - share) / Math.min(share, 1 - share), [a, b] = share > .5 ? ['one part', parts(big)] : [parts(big), 'one part']
  const text = a === b ? `half ${left.name}, half ${right.name}` : `${a} ${left.name}, ${b} ${right.name}`
  return text[0].toUpperCase() + text.slice(1) + '.'
}
const odds = x => Math.log(x / (1 - x))
export const recipe = drink => ratio(drink, drink.best)
export function verdict(drink, share) {
  if (share < .02) return drink.only[0]
  if (share > .97) return drink.only[1]
  const off = odds(share) - odds(drink.best)
  return Math.abs(off) < .22 ? `${recipe(drink)} The golden ratio.` : `${ratio(drink, share)} ${off < 0 ? `Needs more ${drink.right.name}.` : `Heavy on the ${drink.right.name}.`}`
}
