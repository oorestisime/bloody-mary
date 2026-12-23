// The browser's half: your hand, the page, and passing the drops to the renderer. The physics and
// the sound are Blood (src/), in mary.wasm.
import { stage } from './stage.js'
import { recorder, decode } from './pour.js'
import { DRINKS, SHAPES, recipe, verdict } from './drinks.js'

const $ = s => document.querySelector(s), canvas = $('canvas')
// These match src/: vessels, distance texels, drops, grid cells, pairs.
const V = 3, SIZE = 19, SR = 160, SZ = 480, DROPS = 7000, CELLS = 23296, PAIRS = 110000, HAND = 3
let which = 0, drink = DRINKS[0], kinds = [0, 1, 2]

const [module] = await Promise.all([
  fetch('mary.wasm').then(r => { if (!r.ok) throw new Error('mary.wasm is missing. Run ./build.'); return r.arrayBuffer() }).then(b => WebAssembly.compile(b)),
  document.fonts.load('80px "IM Fell English"', 'Vodka'), document.fonts.load('italic 80px "IM Fell English"', 'Vodka'),
])
const blood = (await WebAssembly.instantiate(module, {})).exports
blood.__wasm_call_ctors?.()
const room = (count, size) => { const p = blood.blood_alloc(count * size, 16); new Uint8Array(blood.memory.buffer, p, count * size).fill(0); return p }
const bar = room(1, 64), vessels = room(V, SIZE * 4), drops = room(DROPS, 48), spare = room(DROPS, 48), starts = room(CELLS + 2, 4), pairs = room(PAIRS, 20), LAYER = SR * SZ * 4, FIELD = SHAPES.length * LAYER, field = room(FIELD, 4)
const turned = new Set(), turn = k => { if (!turned.has(k)) { blood.mary_turn(field, FIELD, k); turned.add(k) } }
const tick = () => blood.mary_tick(bar, vessels, V, drops, DROPS, spare, DROPS, starts, CELLS + 2, pairs, PAIRS, field, FIELD)
// Set the bar, and let the bottles settle before anyone sees them.
const open = () => { blood.mary_open(bar, vessels, V, drops, DROPS, field, FIELD, ...kinds); for (let i = 0; i < 16; i++) tick() }
const floats = (p, n) => new Float32Array(blood.memory.buffer, p, n)
const draw = stage(canvas, { sr: SR, sz: SZ })

// ---- Set the bar for a drink: its glass, its two bottles, and what is printed on them.
const label = document.createElement('canvas'), pen = label.getContext('2d', { willReadFrequently: true })
label.width = 2048; label.height = 1024
function serve(n) {
  which = n; drink = DRINKS[n]; kinds = [drink.glass, drink.left.shape, drink.right.shape]
  kinds.forEach(turn)
  pen.fillStyle = '#000'; pen.fillRect(0, 0, 2048, 1024); pen.fillStyle = pen.strokeStyle = '#fff'; pen.textAlign = 'center'
  for (const [x, { name, line }] of [[512, drink.left], [1536, drink.right]]) {
    const words = (name[0].toUpperCase() + name.slice(1)).split(' ')
    let size = words.length > 1 ? 190 : 250; pen.font = `${size}px "IM Fell English"`
    size *= Math.min(1, 640 / Math.max(...words.map(w => pen.measureText(w).width))); pen.font = `${size}px "IM Fell English"`
    words.forEach((w, i) => pen.fillText(w, x, words.length > 1 ? 400 + i * size * .92 : 520))
    pen.font = 'italic 74px "IM Fell English"'; pen.fillText(line, x, words.length > 1 ? 690 : 660)
    pen.lineWidth = 5; for (const y of words.length > 1 ? [212, 760] : [262, 740]) { pen.beginPath(); pen.moveTo(x - 300, y); pen.lineTo(x + 300, y); pen.stroke() }
  }
  draw.set(kinds.map((k, i) => ({ field: floats(field + k * LAYER * 4, LAYER), shape: SHAPES[k], label: i - 1 })), drink, label)
  canvas.setAttribute('aria-label', `A glass between a bottle of ${drink.left.name} and a bottle of ${drink.right.name}, on a black bar`)
  document.querySelectorAll('#menu button').forEach((b, i) => b.setAttribute('aria-pressed', i === n))
  open()
}
DRINKS.forEach(({ name }, i) => { const b = document.createElement('button'); b.textContent = name; b.onclick = () => { listen(); serve(i); fresh() }; $('#menu').append(b) })

// ---- Sound
let audio, node, muted = false, events = 0
async function listen() {
  if (audio) return audio.resume()
  audio = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' })
  await audio.audioWorklet.addModule('audio.js')
  node = new AudioWorkletNode(audio, 'mary', { outputChannelCount: [2], processorOptions: { module } })
  audio.master = audio.createGain(); node.connect(audio.master).connect(audio.destination); audio.master.gain.value = muted ? 0 : 1
}
$('#mute').onclick = () => { muted = !muted; $('#mute').setAttribute('aria-pressed', muted); if (audio) audio.master.gain.value = muted ? 0 : 1 }

// ---- Your hand
const view = [0, .15, .455, 1]
let scale = Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 2 : 3), hand = [0, 0], holding = -1
function size() {
  canvas.width = Math.round(innerWidth * scale); canvas.height = Math.round(innerHeight * scale)
  view[3] = innerWidth / innerHeight; view[2] = Math.max(.455, .5 / view[3]); view[1] = view[2] * (view[3] < 1 ? .25 : .36)
}
addEventListener('resize', size); size()
const place = e => [view[0] + (e.clientX / innerWidth - .5) * view[2] * view[3], view[1] - (e.clientY / innerHeight - .5) * view[2]]
function under([x, z]) {
  const v = floats(vessels, V * SIZE)
  for (const k of [1, 2, 0]) {
    const dx = x - v[k * SIZE], dz = z - v[k * SIZE + 1], s = Math.sin(v[k * SIZE + 2]), c = Math.cos(v[k * SIZE + 2])
    if (Math.abs(dx * c - dz * s) < SHAPES[kinds[k]][3] + .006 && dx * s + dz * c > -.01 && dx * s + dz * c < SHAPES[kinds[k]][1] + .008) return k
  }
  return HAND
}
const busy = () => mode === 'pouring' || sip >= 0
const cursor = () => canvas.style.cursor = busy() ? 'default' : holding === HAND ? 'none' : holding >= 0 ? 'grabbing' : under(hand) === HAND ? 'crosshair' : 'grab'
canvas.onpointermove = e => { if (!e.isPrimary || busy()) return; hand = place(e); if (holding >= 0) blood.mary_reach(bar, ...hand); cursor() }
canvas.onpointerdown = e => {
  if (!e.isPrimary || e.button) return
  listen(); if (busy()) return
  canvas.setPointerCapture(e.pointerId); hand = place(e); holding = under(hand)
  const v = floats(vessels, V * SIZE)
  // A link starts from the first thing you do to an empty glass.
  if (v[3] < 20) mine.begin([v[0], v[SIZE], v[2 * SIZE]], which)
  mine.grab(holding, hand); blood.mary_grab(bar, vessels, V, holding, ...hand); cursor()
  if (mode === 'served') show('yours')
}
// A phone only lets sound start as a finger lifts.
canvas.onpointerup = canvas.onpointercancel = e => { listen(); if (e.isPrimary && holding >= 0) { holding = -1; mine.drop(); blood.mary_grab(bar, vessels, V, -1, 0, 0); cursor() } }
canvas.oncontextmenu = e => e.preventDefault()
addEventListener('keydown', e => { if (e.target.closest('dialog, button')) return; if (e.code === 'KeyR') fresh(); if (e.code === 'KeyM') $('#mute').click() })

// ---- Pouring for someone: the bottles move as the hand that sent them did.
const HOUSE = 'AgCABUeriAABAFR5wgUBDQUCIwYEPwuAVVq4BQM3BQIqBAIVCAUHBxgKByUPEWYqCSYQBQoEBwIDFQ8WBfn8Bun0BtztDqLNBuHvBu32B_z3BP3rBfvWBfnMC-6BBvjFBvvYBf70AAIkq4nCBf8NBf4jBvw_C4CqqrgF_TcF_ioE_hUH_QYH6gkH3Q4Tjy8G5QsF8wZH7BoFB_wGF_QGJO0OXs0GH-8GE_YHBPcEA-sFBdYFB8wLEoEGCMUGBdgFAvQA'
const mine = recorder(), link = new URLSearchParams(location.hash.slice(1))
let mode = 'pouring', script = null, at = 0, sip = -1, from = 0, code = ''
let broken = false
function play() {
  try { script = decode(link.get('p') || HOUSE); if (!DRINKS[script.drink]) throw new Error('Not a drink we know.') } catch (e) { script = decode(HOUSE); broken = true; $('#note').textContent = 'That link was broken, so this one is on the house.' }
  serve(script.drink); if (link.get('p') && !broken) $('#note').textContent = link.get('n')?.slice(0, 80) || `Someone poured you a ${drink.name}`
  blood.mary_place(vessels, V, drops, DROPS, ...script.start); at = -40; holding = -1; code = link.get('p') || HOUSE; show('pouring')
}
function replay() {
  if (at < 0) return void at++
  const [k, ...to] = script.ticks[at] ?? [-1, 0, 0]
  if (k !== holding) { holding = k; blood.mary_grab(bar, vessels, V, k, ...to) }
  if (k >= 0) { hand = to; blood.mary_reach(bar, ...to) }
  // Let it settle before saying what it is.
  if (++at > script.ticks.length + 80) show('served')
}
function fresh() { holding = -1; sip = -1; open(); mine.begin([0, -.17, .17], which); code = ''; show('yours') }
function drain() {
  const v = floats(vessels, V * SIZE); if (busy() || v[3] < 20) return
  holding = -1; blood.mary_grab(bar, vessels, V, -1, 0, 0); from = v[5]; sip = 0; events |= 4; listen(); show(mode)
}

// ---- What the page says and offers.
const glass = () => { const v = floats(vessels, V * SIZE); return { count: v[3], red: v[4] } }
function show(next) {
  mode = next; document.body.dataset.mode = mode; const { count, red } = glass()
  $('#note').hidden = mode === 'yours'
  const some = count > drink.pour * .16, empty = count < 20
  // What else there is to drink: always in view, unless it would cost you the one you are pouring, or
  // spoil the one you were sent.
  $('#menu').hidden = sip >= 0 || mode === 'yours' && !empty || mode === 'pouring' && link.has('p')
  const text = mode === 'served' && !empty || mode === 'yours' && some ? verdict(drink, red) : mode === 'yours' && empty ? `${recipe(drink)} Bring a bottle up over the glass to pour.` : ''
  if ($('#hint').textContent !== text) $('#hint').textContent = text
  offer()
}
function offer() {
  const full = glass().count > drink.pour * .16 && !busy()
  $('#drink').hidden = !full; $('#back').hidden = mode !== 'served' || busy(); $('#send').hidden = mode !== 'yours' || !full || mine.empty; $('#watch').hidden = mode !== 'served' || full || busy()
}
$('#drink').onclick = drain; $('#back').onclick = $('#fresh').onclick = fresh; $('#watch').onclick = play
$('#send').onclick = () => { code = mine.code(); $('#sent').textContent = ''; $('#ask').showModal() }
$('#ask').onclick = e => { if (e.target === $('#ask')) $('#ask').close() }
$('#ask form').onsubmit = async e => {
  e.preventDefault()
  const note = $('#words').value.trim(), url = `${location.origin}${location.pathname}#p=${code}${note ? `&n=${encodeURIComponent(note)}` : ''}`
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: `I poured you a ${drink.name}`, url }); $('#ask').close() }
    else { await navigator.clipboard.writeText(url); $('#sent').textContent = 'Link copied. Paste it to someone thirsty.' }
  } catch (e) { if (e.name !== 'AbortError') { $('#sent').textContent = 'Copy this link:'; $('#words').value = url; $('#words').select() } }
}
addEventListener('hashchange', () => location.reload())

// ---- Frames
let clock = 0, seen = 0, last = 0, owed = 0, slow = 0, frames = 0
const pose = new Float32Array(V * 4), fill = new Float32Array(V * 2)
function swallow() {
  if (sip < 0) return
  blood.mary_drink(vessels, V, drops, DROPS, from, Math.min(++sip / 156, 1))
  if (sip >= 160) { sip = -1; mine.begin([0, 0, 0]); show(mode) }
}
function look(into) { const v = floats(vessels, V * SIZE); for (let k = 0; k < V; k++) into.set([v[k * SIZE], v[k * SIZE + 1], Math.sin(v[k * SIZE + 2]), Math.cos(v[k * SIZE + 2])], k * 4) }
function step() { if (mode === 'pouring') replay(); mine.tick(hand); tick(); clock++; swallow() }
// Slow motion, for the film: a sixth of a tick at a time.
let sixth = 0
function creep() {
  if (!sixth) { if (mode === 'pouring') replay(); mine.tick(hand) }
  blood.mary_creep(bar, vessels, V, drops, DROPS, spare, DROPS, starts, CELLS + 2, pairs, PAIRS, field, FIELD)
  if (++sixth === 6) { sixth = 0; blood.mary_rest(bar, vessels, V, drops, DROPS); clock++; swallow() }
}
// `ahead` is how far into the next sixth to draw.
function paint(view, ahead = 0) {
  const v = floats(vessels, V * SIZE); let data = new Uint8Array(blood.memory.buffer, drops, DROPS * 48)
  for (let k = 0; k < V; k++) fill.set([v[k * SIZE + 3] / (k ? 1500 : drink.pour), v[k * SIZE + 4]], k * 2)
  look(pose)
  if (ahead) { const d = floats(drops, DROPS * 12).slice(); for (let i = 0; i < DROPS * 12; i += 12) { d[i] += d[i + 2] * ahead / 360; d[i + 1] += d[i + 3] * ahead / 360 } data = new Uint8Array(d.buffer) }
  draw(data, DROPS, { view, pose, fill, hand, time: (clock + (sixth + ahead) / 6) / 60 % 600, hold: holding === HAND ? 1 : 0 })
}
function frame(now) {
  if (window.mary?.film) return
  requestAnimationFrame(frame)
  const dt = Math.min(now - last, 50); last = now; owed += dt
  if (window.mary?.still) owed = window.mary.skip ? (window.mary.skip--, 16.7) : 0
  let n = 0; while (owed > 8.4 && n++ < 2) { step(); owed -= 1000 / 60 }
  if (n > 2) owed = 0
  const b = floats(bar, 16), u = new Uint32Array(b.buffer, bar, 16), v = floats(vessels, V * SIZE)
  events |= u[3]; u[3] = 0
  if (node) { node.port.postMessage({ events, set: [Math.min((b[1] + b[2]) / 260, 1), Math.min(v[5] / .13, 1), 0, 0, 1, v[3] > 20 ? drink.left.fizz * (1 - v[4]) + drink.right.fizz * v[4] : 0, 1] }); events = 0 }
  if (++seen % 20 === 0 && mode === 'yours') show(mode)
  // Get the other glasses ready while nothing is moving.
  if (seen % 40 === 0 && mode === 'served' && sip < 0 && turned.size < SHAPES.length) turn(SHAPES.findIndex((_, k) => !turned.has(k)))
  paint(view)
  // Trade sharpness for smoothness only if the machine cannot keep up.
  if (dt > 24) slow++
  if (++frames === 90) { if (slow > 45 && scale > 1) { scale = Math.max(1, scale * .8); size() } frames = slow = 0 }
}
document.body.dataset.ready = ''
play()
requestAnimationFrame(t => { last = t; frame(t) })
if (link.has('test')) Object.assign(window, { mary: { floats, bar, vessels, drops, tick, view, canvas, blood, glass, fresh, serve, size, step, creep, paint, drain, get mode() { return mode } } })
