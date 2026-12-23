// Finds a hand that pours a drink just right (its number in drinks.js, then height and reach), and checks a link pours what was sent.
import fs from 'node:fs'
import { recorder, decode } from '../docs/pour.js'
import { DRINKS } from '../docs/drinks.js'
const which = +(process.argv[2] ?? 0), drink = DRINKS[which], kinds = [drink.glass, drink.left.shape, drink.right.shape], A = drink.pour * (1 - drink.best), B = drink.pour * drink.best
const module = new WebAssembly.Module(fs.readFileSync(new URL('../docs/mary.wasm', import.meta.url)))
const V = 3, D = 7000, C = 23296, P = 110000, F = 8 * 160 * 480 * 4
function bar() {
  const b = new WebAssembly.Instance(module, {}).exports; b.__wasm_call_ctors?.()
  const room = (c, s) => { const p = b.blood_alloc(c * s, 16); new Uint8Array(b.memory.buffer, p, c * s).fill(0); return p }
  const m = room(1, 64), v = room(V, 76), d = room(D, 48), s = room(D, 48), st = room(C + 2, 4), pr = room(P, 20), f = room(F, 4)
  for (const k of kinds) b.mary_turn(f, F, k); b.mary_open(m, v, V, d, D, f, F, ...kinds)
  const tick = () => b.mary_tick(m, v, V, d, D, s, D, st, C + 2, pr, P, f, F)
  for (let i = 0; i < 50; i++) tick()
  return { tick, grab: (k, at) => b.mary_grab(m, v, V, k, ...at), reach: at => b.mary_reach(m, ...at), spilt: () => { const u = new Uint32Array(b.memory.buffer, d, D * 12); let n = 0; for (let i = 0; i < D; i++) n += u[i * 12 + 5] === 3 || u[i * 12 + 5] === 5; return n }, glass: () => { const x = new Float32Array(b.memory.buffer, v, 54); return { count: x[3], red: +x[4].toFixed(3) } } }
}
const ease = t => t * t * (3 - 2 * t)
function live(h1, h2, z) {
  const w = bar(), r = recorder(); r.begin([0, -.17, .17], which); let at, mess = 0
  const go = (to, n) => { const from = at; for (let i = 1; i <= n; i++) { at = from.map((x, k) => x + (to[k] - x) * ease(i / n)); w.reach(at); r.tick(at); w.tick() } }
  const pour = (k, s, hold) => { at = [s * .17, .11]; r.grab(k, at); w.grab(k, at); go([s * .165, .20], 44); go([s * X, z], 52); go([s * (X - .004), z + .006], hold); go([s * .16, .20], 46); go([s * .172, .112], 46); r.drop(); w.grab(-1, [0, 0]); mess += w.spilt(); for (let i = 0; i < 36; i++) { r.tick(at); w.tick() } }
  pour(1, -1, h1); const a = w.glass().count; pour(2, 1, h2); for (let i = 0; i < 60; i++) w.tick()
  return { mess, code: r.code(), vodka: a, ...w.glass() }
}
function again(code) {
  const w = bar(), { ticks } = decode(code); let held = -1
  for (const [k, ...at] of ticks) { if (k !== held) { w.grab(k, at); held = k } if (k >= 0) w.reach(at); w.tick() }
  w.grab(-1, [0, 0]); for (let i = 0; i < 96; i++) w.tick()
  return { ...w.glass(), seconds: +(ticks.length / 60).toFixed(1) }
}
const z = +(process.argv[3] ?? .225), X = +(process.argv[4] ?? .112)
let h1 = 15 + A * .05, h2 = 15 + B * .05, best
for (let i = 0; i < 9; i++) {
  best = live(Math.round(h1), Math.round(h2), z); const t = best.count - best.vodka
  console.log(Math.round(h1), Math.round(h2), best.vodka, best.count, best.red, 'spilt', best.mess)
  if (Math.abs(best.vodka - A) < 6 + A * .03 && Math.abs(t - B) < 6 + B * .03) break
  h1 = Math.max(5, h1 + (A - best.vodka) * .1); h2 = Math.max(5, h2 + (B - t) * .1)
}
console.log('poured', best.count, best.red, '| from the link', again(best.code)); console.log(best.code.length, best.code)
