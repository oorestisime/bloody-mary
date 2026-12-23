// Renders the plates named in params.what. k scales resolution, samples the quality.
import * as K from './kit.js'
import * as S from './scene.js'
const { out, fonts, what, k = 1, q = 1 } = params, done = {}
const DOWN = [-0.52, 0.52, -1.0, -0.02], UP = [-0.47, 0.47, -0.3, 0.26], BOWL = [-0.052, 0.052, -0.54, -0.295]
export const STEPS = 9
const near = 2.95, far = 8.6
const start = o => { K.clear(); S.reseed(5); S.room(o) }
const rest = (...names) => names.forEach(n => S.pose(S.bottle(n, fonts), n, 0))

for (const w of what) {
  const [name, arg] = w.split(':')
  if (name === 'bar') { start(); done[w] = await S.plate(`${out}/bar.png`, [-0.56, 0.56, -0.98, 0], 3430 * k, { focus: 0.66, blur: 0.0024, samples: 110 * q, exposure: 0.8 }) }
  if (name === 'env') { start(); done[w] = await S.sphere(`${out}/env.png`, 2048 * k, 200 * q) }
  if (name === 'down') { // down:none|a|c|ac  the bar top, with the bottles that are standing on it
    start(); S.flute(); if (arg.includes('a') && arg !== 'none') rest('absinthe'); if (arg.includes('c')) rest('champagne')
    done[w] = await S.plate(`${out}/down-${arg}.png`, DOWN, 1600 * k, { focus: 0.62, samples: 128 * q })
  }
  if (name === 'her') { // her:0..8, or none, or dawn
    start({ dawn: arg === 'dawn', up: true })
    let focus = 3.6
    if (!isNaN(+arg)) {
      const i = +arg, t = i / (STEPS - 1), d = far * (near / far) ** t
      const drift = [0.012, 0.03, 0.004, 0.034, -0.004, 0.026, 0.006, 0.018, 0.0][i], lean = [0.05, 0.05, 0.12, 0.1, 0.24, 0.2, 0.36, 0.3, 0.5][i]
      S.her(drift * d, 1.5 - (d - 0.62), { lean, turn: [0, 0.2, -0.15, 0.1, -0.1, 0.12, 0, -0.06, 0][i], part: i > 5 ? [-0.3, 0.55] : undefined })
      focus = d
    }
    done[w] = await S.plate(`${out}/up-${arg}.png`, UP, 1700 * k, { focus, blur: 0.0055, samples: 160 * q, exposure: 0.75 })
  }
  if (name === 'caught' || name === 'bald') { // On your side of the bar.
    start({ up: true }); S.lamp([-0.42, -0.45, 0.12], [0, -0.05, 0.36], 0.05, 0.34, '#ffcf9c'); S.lamp([0.45, 0.1, 0.75], [0, 0, 0.35], 0.1, 2.2, '#a8dcd4')
    S.her(-0.02, -0.1, { turn: Math.PI - 0.12, lean: 0.22, drop: 0.2, part: [-0.75, 0.5], gape: 1.9, nod: 0, detail: 600, strands: name === 'bald' ? 0 : 2600, thick: 0.0013 })
    done[w] = await S.plate(`${out}/${name}.png`, UP, 1700 * k, { focus: 0.44, blur: 0.003, samples: 160 * q, exposure: 0.6 })
  }
  if (name === 'bowl') { // bowl:absinthe,5  the glass filled to level 5 of 12
    const [kind, l] = arg.split(',')
    start(); S.flute(); rest('absinthe', 'champagne'); if (+l) S.pour(kind, +l / 12 * 0.98)
    done[w] = await S.plate(`${out}/bowl-${kind}-${l}.png`, BOWL, 2700 * k, { focus: 0.62, samples: 160 * q })
  }
  if (name === 'lift') { // lift:absinthe,0..13
    const [kind, f] = arg.split(',')
    start(); for (const o of Array.from(K.scene().objects)) if (o.type === 'MESH' || o.type === 'CURVE') { o.visible_camera = false }
    const e = S.bottle(kind, fonts); S.pose(e, kind, +f / 13)
    const side = S.BOTTLES[kind].side
    done[w] = await S.plate(`${out}/lift-${kind}-${f}.png`, side < 0 ? [-0.6, 0.05, -0.62, 0.2] : [-0.05, 0.6, -0.62, 0.2], 1600 * k, { focus: 0.62, samples: 96 * q, alpha: true })
  }
}
return done
