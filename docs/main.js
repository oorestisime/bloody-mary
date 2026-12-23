// The browser's half: your hand, the page, and passing the drops to the renderer. The physics and
// the sound are Blood (src/), in mary.wasm.
import { stage } from './stage.js'
import { recorder, decode, recipe } from './pour.js'

const $ = s => document.querySelector(s), canvas = $('canvas')
// These match src/: vessels, distance texels, drops, grid cells, pairs.
const V = 3, SIZE = 18, SR = 160, SZ = 480, DROPS = 7000, CELLS = 23296, PAIRS = 110000, HAND = 3
const SPANS = [[.2, .15, .0383, -1], [.34, .3, .0098, 0], [.28, .235, .0172, 1]], WIDE = [.0405, .0372, .0418]

const [module] = await Promise.all([
  fetch('mary.wasm').then(r => { if (!r.ok) throw new Error('mary.wasm is missing. Run ./build.'); return r.arrayBuffer() }).then(b => WebAssembly.compile(b)),
  document.fonts.load('80px "IM Fell English"', 'Vodka'), document.fonts.load('italic 80px "IM Fell English"', 'Vodka'),
])
const blood = (await WebAssembly.instantiate(module, {})).exports
blood.__wasm_call_ctors?.()
const room = (count, size) => { const p = blood.blood_alloc(count * size, 16); new Uint8Array(blood.memory.buffer, p, count * size).fill(0); return p }
const bar = room(1, 64), vessels = room(V, SIZE * 4), drops = room(DROPS, 48), spare = room(DROPS, 48), starts = room(CELLS + 2, 4), pairs = room(PAIRS, 20), FIELD = V * SR * SZ * 4, field = room(FIELD, 4)
blood.mary_turn(field, FIELD)
const tick = () => blood.mary_tick(bar, vessels, V, drops, DROPS, spare, DROPS, starts, CELLS + 2, pairs, PAIRS, field, FIELD)
// Set the bar, and let the bottles settle before anyone sees them.
const open = () => { blood.mary_open(bar, vessels, V, drops, DROPS, field, FIELD); for (let i = 0; i < 50; i++) tick() }
const floats = (p, n) => new Float32Array(blood.memory.buffer, p, n)
open()

// ---- What is printed on the bottles.
const label = document.createElement('canvas'), pen = label.getContext('2d')
label.width = 2048; label.height = 1024
pen.fillStyle = '#000'; pen.fillRect(0, 0, 2048, 1024); pen.fillStyle = pen.strokeStyle = '#fff'; pen.textAlign = 'center'
for (const [x, name, line, size] of [[512, 'Vodka', 'distilled after dark', 250], [1536, 'Tomato', 'pressed by hand', 226]]) {
  pen.font = `${size}px "IM Fell English"`; pen.fillText(name, x, 520)
  pen.font = 'italic 74px "IM Fell English"'; pen.fillText(line, x, 660)
  pen.lineWidth = 5; for (const y of [262, 740]) { pen.beginPath(); pen.moveTo(x - 300, y); pen.lineTo(x + 300, y); pen.stroke() }
}
const draw = stage(canvas, { field: floats(field, FIELD), sr: SR, sz: SZ, spans: SPANS, label })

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
    if (Math.abs(dx * c - dz * s) < WIDE[k] + .006 && dx * s + dz * c > -.01 && dx * s + dz * c < SPANS[k][1] + .008) return k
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
  if (v[3] < 20) mine.begin([v[0], v[SIZE], v[2 * SIZE]])
  mine.grab(holding, hand); blood.mary_grab(bar, vessels, V, holding, ...hand); cursor()
  if (mode === 'served') show('yours')
}
// A phone only lets sound start as a finger lifts.
canvas.onpointerup = canvas.onpointercancel = e => { listen(); if (e.isPrimary && holding >= 0) { holding = -1; mine.drop(); blood.mary_grab(bar, vessels, V, -1, 0, 0); cursor() } }
canvas.oncontextmenu = e => e.preventDefault()
addEventListener('keydown', e => { if (e.target.closest('dialog, button')) return; if (e.code === 'KeyR') fresh(); if (e.code === 'KeyM') $('#mute').click() })

// ---- Pouring for someone: the bottles move as the hand that sent them did.
const HOUSE = 'AYAFR6uIAAEAVHnCBVSJzwVUqfIGVOoxC1VauAVViu8FVasZBFXLLghWGzUHV5s_B1nrThFgS3gJYquIBWNLjAdje48UZFulBWProQZie5UGYDuCDlpbTwZYaz4GVzs0B1b7KwRWyxYFVnrsBVYKuAtU6jkGVGn-BlQZ1gVT-coAAiSricIFq3nPBatZ8garGjELqqq4Bap67wWqWxkFqjswBqoLNAeoqz0HpntLE59regadu4UFnOuLSZurpQWcG6EGnYuVBp_Lgg6lq08Gp5s-BqjLNAepCysEqTsWBamK7AWp-rgLqxo5BquZ_gar6dYFrAnKAA'
const mine = recorder(), link = new URLSearchParams(location.hash.slice(1))
let mode = 'pouring', script = null, at = 0, sip = -1, from = 0, code = ''
function play() {
  try { script = decode(link.get('p') || HOUSE) } catch (e) { script = decode(HOUSE); link.delete('n'); $('#note').textContent = 'That link was broken, so this one is on the house.' }
  open(); blood.mary_place(vessels, V, drops, DROPS, ...script.start); at = -40; holding = -1; code = link.get('p') || HOUSE; show('pouring')
}
function replay() {
  if (at < 0) return void at++
  const [k, ...to] = script.ticks[at] ?? [-1, 0, 0]
  if (k !== holding) { holding = k; blood.mary_grab(bar, vessels, V, k, ...to) }
  if (k >= 0) { hand = to; blood.mary_reach(bar, ...to) }
  // Let it settle before saying what it is.
  if (++at > script.ticks.length + 80) show('served')
}
function fresh() { holding = -1; sip = -1; open(); mine.begin([0, -.17, .17]); code = ''; show('yours') }
function drink() {
  const v = floats(vessels, V * SIZE); if (busy() || v[3] < 20) return
  holding = -1; blood.mary_grab(bar, vessels, V, -1, 0, 0); from = v[5]; sip = 0; events |= 4; listen(); show(mode)
}

// ---- What the page says and offers.
const glass = () => { const v = floats(vessels, V * SIZE); return { count: v[3], red: v[4] } }
function show(next) {
  mode = next; document.body.dataset.mode = mode; const { count, red } = glass()
  $('#note').hidden = mode === 'yours'
  $('#hint').textContent = mode === 'served' && count > 20 ? recipe(red) : mode === 'yours' && count < 20 ? 'Bring a bottle up over the glass. The higher you go, the harder it pours.' : mode === 'yours' && count > 200 ? recipe(red) : ''
  offer()
}
function offer() {
  const full = glass().count > 200 && !busy()
  $('#drink').hidden = !full; $('#back').hidden = mode !== 'served' || busy(); $('#send').hidden = mode !== 'yours' || !full || mine.empty; $('#watch').hidden = mode !== 'served' || full || busy()
}
if (link.get('n')) $('#note').textContent = link.get('n').slice(0, 80)
$('#drink').onclick = drink; $('#back').onclick = $('#fresh').onclick = fresh; $('#watch').onclick = play
$('#send').onclick = () => { code = mine.code(); $('#sent').textContent = ''; $('#ask').showModal() }
$('#ask').onclick = e => { if (e.target === $('#ask')) $('#ask').close() }
$('#ask form').onsubmit = async e => {
  e.preventDefault()
  const note = $('#words').value.trim(), url = `${location.origin}${location.pathname}#p=${code}${note ? `&n=${encodeURIComponent(note)}` : ''}`
  try {
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: 'I poured you a drink', url }); $('#ask').close() }
    else { await navigator.clipboard.writeText(url); $('#sent').textContent = 'Link copied. Paste it to someone thirsty.' }
  } catch (e) { if (e.name !== 'AbortError') { $('#sent').textContent = 'Copy this link:'; $('#words').value = url; $('#words').select() } }
}
addEventListener('hashchange', () => location.reload())

// ---- Frames
let seen = 0, last = 0, owed = 0, slow = 0, frames = 0
const pose = new Float32Array(V * 4), fill = new Float32Array(V * 2)
function swallow() {
  if (sip < 0) return
  blood.mary_drink(vessels, V, drops, DROPS, from, Math.min(++sip / 156, 1))
  if (sip >= 160) { sip = -1; mine.begin([0, 0, 0]); show(mode) }
}
function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(now - last, 50); last = now; owed += dt
  if (window.mary?.still) owed = window.mary.skip ? (window.mary.skip--, 16.7) : 0
  let n = 0; while (owed > 8.4 && n++ < 2) { if (mode === 'pouring') replay(); mine.tick(hand); tick(); swallow(); owed -= 1000 / 60 }
  if (n > 2) owed = 0
  const b = floats(bar, 16), u = new Uint32Array(b.buffer, bar, 16), v = floats(vessels, V * SIZE)
  events |= u[3]; u[3] = 0
  if (node) { node.port.postMessage({ events, set: [Math.min((b[1] + b[2]) / 260, 1), Math.min(v[5] / .13, 1), 0, 0, 1, 0, 1] }); events = 0 }
  if (++seen % 20 === 0 && mode === 'yours') show(mode)
  for (let k = 0; k < V; k++) fill.set([v[k * SIZE + 3] / 1500, v[k * SIZE + 4]], k * 2)
  for (let k = 0; k < V; k++) pose.set([v[k * SIZE], v[k * SIZE + 1], Math.sin(v[k * SIZE + 2]), Math.cos(v[k * SIZE + 2])], k * 4)
  draw(new Uint8Array(blood.memory.buffer, drops, DROPS * 48), DROPS, { view, pose, fill, hand, time: now / 1000 % 600, hold: holding === HAND ? 1 : 0 })
  // Trade sharpness for smoothness only if the machine cannot keep up.
  if (dt > 24) slow++
  if (++frames === 90) { if (slow > 45 && scale > 1) { scale = Math.max(1, scale * .8); size() } frames = slow = 0 }
}
document.body.dataset.ready = ''
play()
requestAnimationFrame(t => { last = t; frame(t) })
if (link.has('test')) Object.assign(window, { mary: { floats, bar, vessels, drops, tick, view, canvas, blood, glass, fresh, get mode() { return mode } } })
