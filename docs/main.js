// The browser's half: your hand, the page, and passing the drops to the renderer. The physics and
// the sound are Blood (src/), in mary.wasm.
import { stage } from './stage.js'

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
  view[3] = innerWidth / innerHeight; view[2] = Math.max(.455, .5 / view[3]); view[1] = view[2] * .36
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
const cursor = () => canvas.style.cursor = holding === HAND ? 'none' : holding >= 0 ? 'grabbing' : under(hand) === HAND ? 'crosshair' : 'grab'
canvas.onpointermove = e => { if (!e.isPrimary) return; hand = place(e); if (holding >= 0) blood.mary_reach(bar, ...hand); cursor() }
canvas.onpointerdown = e => {
  if (!e.isPrimary || e.button) return
  listen(); canvas.setPointerCapture(e.pointerId); hand = place(e); holding = under(hand)
  blood.mary_grab(bar, vessels, V, holding, ...hand); cursor(); learn(holding)
}
// A phone only lets sound start as a finger lifts.
canvas.onpointerup = canvas.onpointercancel = e => { listen(); if (e.isPrimary) { holding = -1; blood.mary_grab(bar, vessels, V, -1, 0, 0); cursor() } }
canvas.oncontextmenu = e => e.preventDefault()
addEventListener('keydown', e => { if (e.code === 'KeyR') open(); if (e.code === 'KeyM') $('#mute').click() })
$('#fresh').onclick = open

// ---- One line of help at a time, gone once you have done it.
const HINTS = ['Bring a bottle up over the glass. The higher you go, the harder it pours.', 'Now press and hold on empty air, just above the drink.', '']
let step = -1, mixed = 0
function learn(k) { if (step === 1 && k === HAND) next() }
function next() { step++; $('#hint').className = ''; setTimeout(() => { $('#hint').textContent = HINTS[step]; $('#hint').className = 'on' }, 700) }

// ---- Frames
let last = 0, owed = 0, slow = 0, frames = 0
const pose = new Float32Array(V * 4), fill = new Float32Array(V * 2)
function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(now - last, 50); last = now; owed += dt
  let n = 0; while (owed > 8.4 && n++ < 2) { tick(); owed -= 1000 / 60 }
  if (n > 2) owed = 0
  const b = floats(bar, 16), u = new Uint32Array(b.buffer, bar, 16), v = floats(vessels, V * SIZE)
  events |= u[3]; u[3] = 0
  if (node) { node.port.postMessage({ events, set: [Math.min((b[1] + b[2]) / 260, 1), Math.min(v[5] / .13, 1), 0, 0, 1, 0, 1] }); events = 0 }
  if (step === 0 && v[3] > 500) next()
  for (let k = 0; k < V; k++) fill.set([v[k * SIZE + 3] / 1500, v[k * SIZE + 4]], k * 2)
  for (let k = 0; k < V; k++) pose.set([v[k * SIZE], v[k * SIZE + 1], Math.sin(v[k * SIZE + 2]), Math.cos(v[k * SIZE + 2])], k * 4)
  draw(new Uint8Array(blood.memory.buffer, drops, DROPS * 48), DROPS, { view, pose, fill, hand, hold: holding === HAND ? 1 : 0 })
  // Trade sharpness for smoothness only if the machine cannot keep up.
  if (dt > 24) slow++
  if (++frames === 90) { if (slow > 45 && scale > 1) { scale = Math.max(1, scale * .8); size() } frames = slow = 0 }
}
document.body.dataset.ready = ''
next()
requestAnimationFrame(t => { last = t; frame(t) })
if (location.hash === '#test') Object.assign(window, { mary: { floats, bar, vessels, drops, tick, view, canvas, blood } })
