// The browser's half: input, words, and handing the state of the night to the renderer. The game,
// the fluid and the sound are Blood (src/), in mary.wasm.
import { stage } from './stage.js'

const $ = s => document.querySelector(s)
const FIELDS = ['phase', 'since', 'clock', 'gaze', 'lift_a', 'lift_c', 'near', 'lamp', 'level', 'head', 'share', 'stream', 'top', 'foot', 'thick', 'order', 'ink', 'verdict', 'perfect', 'called', 'fizz']
const [TITLE, PLAY, DARK, CAUGHT, DAWN] = [0, 1, 2, 3, 4], EVENTS = FIELDS.length
const W = 48, H = 110, DW = 96, DH = 220, BEADS = 140
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const BOTTLES = [{ name: 'absinthe', x: -.088, y: .02, top: .285, side: -1, frame: [-.6, -.62] }, { name: 'champagne', x: .094, y: .025, top: .3, side: 1, frame: [-.05, -.62] }]
const FRAMES = 14, EYE = .36, FAR = .62

// ---- Load
const names = ['none', 'dawn', 'caught', ...Array(9).keys()].map(n => n === 'caught' ? n : `up-${n}`)
  .concat(['down-ac', 'down-a', 'down-c'], ['absinthe', 'champagne', 'opal', 'foam'].map(n => `bowl-${n}`), BOTTLES.flatMap(b => Array.from({ length: FRAMES }, (_, i) => `lift-${b.name}-${i}`)))
let got = 0
const picture = async name => {
  const r = await fetch(`art/${name}.webp`); if (!r.ok) throw new Error(`Missing ${name}`)
  const image = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' })
  $('#load').style.setProperty('--got', ++got / names.length)
  return [name, image]
}
const [module, boxes, ...pictures] = await Promise.all([
  fetch('mary.wasm').then(r => r.arrayBuffer()).then(b => WebAssembly.compile(b)),
  fetch('art/lift.json').then(r => r.json()),
  ...names.map(picture),
  document.fonts.load('80px "Reenie Beanie"', 'II'), document.fonts.load('80px "IM Fell English"', 'VI'),
])
const canvas = $('canvas'), show = stage(canvas, Object.fromEntries(pictures.filter(p => typeof p[0] === 'string')))

// ---- The Blood side
const blood = (await WebAssembly.instantiate(module, {})).exports
blood.__wasm_call_ctors?.()
const room = (count, size) => { const p = blood.blood_alloc(count * size, 16); new Uint8Array(blood.memory.buffer, p, count * size).fill(0); return p }
const night = room(256, 1), cells = room(W * H, 16), old = room(W * H, 16), dye = room(DW * DH, 8), was = room(DW * DH, 8), beads = room(BEADS, 16), paint = room(DW * DH, 2)
blood.mary_new(night)
{ const b = new Float32Array(blood.memory.buffer, beads, BEADS * 4); for (let i = 0; i < BEADS; i++) b[i * 4 + 3] = Math.random() }
const n = {}
const read = () => { const f = new Float32Array(blood.memory.buffer, night, FIELDS.length); FIELDS.forEach((k, i) => n[k] = f[i]) }
read()

// ---- Sound
let audio, node, muted = false
async function listen() {
  if (audio) return audio.resume()
  audio = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' })
  await audio.audioWorklet.addModule('audio.js')
  node = new AudioWorkletNode(audio, 'mary', { outputChannelCount: [2], processorOptions: { module } })
  const gain = audio.createGain(); node.connect(gain).connect(audio.destination)
  audio.master = gain; gain.gain.value = muted ? 0 : 1
}
$('#mute').onclick = () => { muted = !muted; $('#mute').setAttribute('aria-pressed', muted); if (audio) audio.master.gain.value = muted ? 0 : 1 }

// ---- Words on the mirror
const slate = document.createElement('canvas'), pen = slate.getContext('2d', { willReadFrequently: true })
slate.width = 1024; slate.height = 512
const COUNT = ['', 'one', 'two', 'three', 'four', 'five', 'six']
const ROMAN = ['', 'I', 'II', 'III', 'IIII', 'V', 'VI']
const ORDERS = [[0, 2, 5], [0, 3, 6], [1, 4, 5], [0, 1, 6], [1, 3, 6]]
const DRINK = ['absinthe', 'champagne']
function words() {
  if (n.phase === TITLE) return n.called ? Array(n.called).fill('Bloody Mary') : ['say my name', 'three times']
  if (n.phase === DAWN) return ['tomorrow,', 'a Bloody Mary']
  const o = ORDERS[Math.min(n.order, 4)]
  const opinion = ['', 'no. again.', 'it will do.', 'perfect.'][n.verdict]
  const lines = [`${DRINK[o[0]]} to ${COUNT[o[1]]}`, `then ${DRINK[1 - o[0]]} to ${COUNT[o[2]]}`]
  return opinion ? [opinion, ...lines] : lines
}
let written = '', rows = 2
function write() {
  const lines = words(), key = lines.join('|'); if (key === written) return
  written = key; rows = lines.length
  if (n.phase === PLAY) $('#order').textContent = lines.join('. ')
  const row = 512 / rows, size = Math.min(row * .98, 190)
  const pass = (blur, width) => {
    pen.globalCompositeOperation = 'source-over'; pen.fillStyle = '#000'; pen.fillRect(0, 0, 1024, 512)
    pen.filter = blur ? `blur(${blur}px)` : 'none'; pen.fillStyle = pen.strokeStyle = '#fff'; pen.lineWidth = width; pen.lineJoin = 'round'
    pen.textAlign = 'center'; pen.textBaseline = 'middle'
    lines.forEach((l, i) => {
      let px = size; pen.font = `${px}px "Reenie Beanie"`; const w = pen.measureText(l).width; if (w > 960) { px *= 960 / w; pen.font = `${px}px "Reenie Beanie"` }
      pen.save(); pen.translate(512 + (i % 2 ? 14 : -10), (i + .5) * row); pen.rotate((i % 2 ? 1 : -1) * .012); pen.strokeText(l, 0, 0); pen.fillText(l, 0, 0); pen.restore()
    })
    pen.filter = 'none'
    return pen.getImageData(0, 0, 1024, 512)
  }
  const sharp = pass(1.2, 7), soft = pass(7, 14)
  for (let i = 0; i < sharp.data.length; i += 4) sharp.data[i + 1] = soft.data[i]
  show.paint('writing', sharp)
}
{ // The engraved numerals.
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 768; c.height = 128
  x.fillStyle = '#000'; x.fillRect(0, 0, 768, 128); x.fillStyle = '#fff'; x.font = '84px "IM Fell English"'; x.textBaseline = 'middle'
  for (let i = 0; i < 6; i++) x.fillText(ROMAN[i + 1], i * 128 + 6, 68, 116)
  show.paint('marks', c)
}

// ---- Looking and pouring
let zone = 1, held = 0, keyLook = false, keyHeld = 0, hover = ''
const view = [0, 0, .5, 1]
const place = e => { const r = canvas.getBoundingClientRect(); return [view[0] + ((e.clientX - r.left) / r.width - .5) * view[2] * view[3], view[1] - ((e.clientY - r.top) / r.height - .5) * view[2]] }
const under = ([x, y]) => n.gaze > .5 || y < -.62 || y > -.07 ? '' : x > -.215 && x < -.07 ? 'absinthe' : x > .07 && x < .225 ? 'champagne' : Math.abs(x) < .062 && y < -.28 ? 'glass' : ''
function look(e) { const y = e.clientY / innerHeight; if (y < .24) zone = 1; else if (y > .36) zone = 0 }
canvas.onpointermove = e => { look(e); hover = under(place(e)); canvas.style.cursor = hover && n.phase === PLAY ? 'pointer' : 'default' }
canvas.onpointerdown = e => {
  canvas.setPointerCapture(e.pointerId); const on = under(place(e))
  if (on === 'glass') blood.mary_serve(night); else if (on) held = on === 'absinthe' ? 1 : 2
  look(e)
}
canvas.onpointerup = canvas.onpointercancel = () => { held = 0 }
canvas.oncontextmenu = e => e.preventDefault()
const keys = { KeyA: 1, ArrowLeft: 1, KeyD: 2, ArrowRight: 2 }
addEventListener('keydown', e => {
  if (e.repeat || e.target.closest?.('button')) return
  if (keys[e.code]) keyHeld = keys[e.code]
  else if (['Space', 'KeyW', 'ArrowUp'].includes(e.code)) { keyLook = true; zone = 0 }
  else if (['Enter', 'KeyS', 'ArrowDown'].includes(e.code)) blood.mary_serve(night)
  else if (e.code === 'KeyM') return $('#mute').click()
  else return
  e.preventDefault()
})
addEventListener('keyup', e => { if (keys[e.code] === keyHeld) keyHeld = 0; if (['Space', 'KeyW', 'ArrowUp'].includes(e.code)) keyLook = false })
addEventListener('blur', () => { held = keyHeld = 0; keyLook = false })

$('#say').onclick = () => { listen(); blood.mary_call(night) }
$('#again').onclick = () => { blood.mary_new(night); written = ''; zone = 1; last = ''; for (let i = 0; i < 3; i++) blood.mary_call(night) }
const result = () => n.phase === DAWN
  ? `I made Bloody Mary all five drinks and lived. ${n.perfect} of them were perfect.`
  : `Bloody Mary got me ${n.order ? `after ${n.order} drink${n.order > 1 ? 's' : ''}` : 'before I served a single drink'}.`
$('#share').onclick = async () => {
  const text = `${result()} She only moves when you look away.`
  try { if (navigator.share) return await navigator.share({ text, url: location.href }); await navigator.clipboard.writeText(`${text} ${location.href}`); $('#share').textContent = 'Copied' } catch {}
}

/** What a new bartender needs to hear, and only until they have done it. */
function hint() {
  if (n.phase !== PLAY) return ''
  if (n.near >= 8) return n.gaze > .5 ? 'She is right behind you. Serve her quickly.' : 'Look up.'
  if (n.order > 0 || n.verdict) return n.order === 2 && !n.level && n.gaze < .4 && n.verdict > 1 ? 'Champagne first, this time.' : ''
  if (n.gaze > .5) return n.level ? 'She has stopped. She moves when you look down.' : 'That is your order. Move down to look at the bar.'
  if (n.thick > 0) return n.stream ? 'Gently, or it foams over.' : 'Let go to stop.'
  if (!n.level) return 'Hold the absinthe to pour, up to the second mark.'
  if (n.share > .99) return 'Now champagne, to the fifth. Move up to check on her.'
  return n.head - n.level > .03 ? 'Let the foam settle.' : 'Short? Pour a little more. Then touch the glass to serve it.'
}
let last = '', said = ''
function interface_() {
  const at = n.phase === TITLE ? (n.called >= 3 ? 'gone' : 'title') : n.phase === CAUGHT ? (n.since > 2.6 ? 'end' : 'gone') : n.phase === DAWN ? (n.since > 3 ? 'end' : 'gone') : 'play'
  if (at !== last) {
    last = at; document.body.dataset.at = at
    if (at === 'end') { $('#result').textContent = n.phase === DAWN ? 'Dawn.' : 'She has you.'; $('#score').textContent = n.phase === DAWN ? `Five drinks. ${n.perfect} perfect.` : `Drinks served: ${n.order} of 5`; $('#share').textContent = 'Share'; $('#again').focus({ preventScroll: true }) }
  }
  $('#say').dataset.said = n.called
  const h = hint(); if (h !== said) { said = h; const p = $('#hint'); p.classList.remove('on'); if (h) { p.textContent = h; p.offsetWidth; p.classList.add('on') } }
}

// ---- Each frame
const pose = (b, t) => {
  const q = t * t * (3 - 2 * t), tilt = 1.92 * Math.max(0, (t - .12) / .88) ** 1.25 * -b.side
  const x = b.x + (b.side * .0125 - b.x) * q, y = b.y * (1 - q), z = b.top + (.226 - b.top) * q + .075 * Math.sin(Math.PI * Math.min(1, t * 1.05))
  return { tilt, at: [x / (FAR + y), (z - EYE) / (FAR + y)] }
}
const box = (b, i) => { const [x, y, w, h] = boxes[`lift-${b.name}-${i}`]; return [b.frame[0] + x / 1600, .2 - (y + h) / 1600, w / 1600, h / 1600] }
const mix = (a, b, t) => a + (b - a) * t, ease = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t) }
const bubbles = new Float32Array(BEADS * 4)
function frame() {
  const aspect = canvas.width / canvas.height, g = n.gaze
  const low = Math.min(Math.max(.585, .47 / aspect), .95, 1.04 / aspect), high = Math.min(Math.max(.5, .27 / aspect), .53, .93 / aspect)
  const sway = still ? 0 : 1
  view[0] = .0022 * Math.sin(n.clock * .53) * sway; view[1] = mix(Math.max(-.392, -1 + low / 2), -.02, g) + .0016 * Math.sin(n.clock * .91) * sway
  view[2] = mix(low, high, g); view[3] = aspect
  const lift = Math.max(n.lift_a, n.lift_c), b = BOTTLES[n.lift_c > n.lift_a ? 1 : 0]
  const f = Math.min(lift * (FRAMES - 1), FRAMES - 1.001), i = Math.floor(f), now = pose(b, lift)
  const plate = j => { const p = pose(b, j / (FRAMES - 1)), d = now.tilt - p.tilt; return [...p.at, Math.cos(d), Math.sin(d)] }
  const wide = Math.min(.42, view[2] * aspect * .94), tall = Math.min(wide * .5, .145)
  const caught = n.phase === CAUGHT && n.since > .85
  show.draw({
    up: caught ? 'caught' : n.phase === DAWN ? 'up-dawn' : n.phase === TITLE || n.phase === DARK ? 'up-none' : `up-${Math.min(Math.floor(n.near), 8)}`,
    down: 'down-ac', downTo: b.side < 0 ? 'down-c' : 'down-a', liftA: `lift-${b.name}-${i}`, liftB: `lift-${b.name}-${i + 1}`,
    set: {
      view, gaze: caught ? 1 : g, swap: ease(0, .05, lift), level: n.level, head: Math.max(n.head, n.level), lamp: still ? (n.lamp > .3 ? 1 : 0) : n.lamp, time: n.clock % 600, ink: n.ink, rows,
      gone: caught && n.since > 2.1 ? 1 : 0, fear: caught ? .15 + Math.min((n.since - .85) / 1.2, 1) : 0, still: still ? 1 : 0, dawn: n.phase === DAWN ? 1 : 0,
      box0: box(BOTTLES[0], 0), box1: box(BOTTLES[1], 0), boxA: box(b, i), boxB: box(b, i + 1), poseA: plate(i), poseB: plate(i + 1), mouth: now.at,
      lifted: ease(0, .03, lift), between: f - i, restA: n.lift_a > .004 ? 0 : 1, restC: n.lift_c > .004 ? 0 : 1,
      stream: [n.top, n.foot, n.thick, n.stream ? 1 : -1], board: [-wide / 2, high / 2 - .035 - tall, wide, tall],
    },
  }, g < .9 && n.level ? risen() : bubbles.subarray(0, 0))
}
function risen() {
  const q = new Float32Array(blood.memory.buffer, beads, BEADS * 4), d = new Float32Array(blood.memory.buffer, dye, DW * DH * 2)
  let k = 0
  for (let i = 0; i < BEADS; i++) {
    const [x, y, r] = q.subarray(i * 4, i * 4 + 3); if (r <= 0) continue
    const at = Math.min(Math.floor(y * DH), DH - 1) * DW + Math.min(Math.max(Math.floor(48 + x * DH), 0), DW - 1)
    bubbles.set([x, y, r, (1 - .9 * d[at * 2 + 1]) * (1 - .6 * d[at * 2])], k); k += 4
  }
  return bubbles.subarray(0, k)
}

let before = 0, owed = 0
export function step(dt) {
  owed = Math.min(owed + dt, .07)
  while (owed >= 1 / 60) {
    owed -= 1 / 60
    blood.mary_act(night, keyHeld || held, keyLook || zone ? 1 : 0)
    blood.mary_tick(night, cells, W * H, old, W * H, dye, DW * DH, was, DW * DH, beads, BEADS, 1 / 60)
  }
  read(); write(); interface_()
  const e = new Uint32Array(blood.memory.buffer, night + EVENTS * 4, 1)
  node?.port.postMessage({ set: [n.thick > 0 && n.foot <= n.head + .06 ? n.thick : 0, Math.max(n.level, n.head), n.near, n.gaze, n.lamp, n.level ? n.fizz : 0, n.phase], events: e[0] })
  e[0] = 0
  if (n.level) { blood.mary_paint(dye, DW * DH, paint, DW * DH * 2); show.dye(new Uint8Array(blood.memory.buffer, paint, DW * DH * 2), DW, DH) }
}
function resize() { const d = Math.min(devicePixelRatio, 2, 2200 / Math.max(innerWidth, innerHeight)); canvas.width = innerWidth * d; canvas.height = innerHeight * d }
addEventListener('resize', resize); resize()
show.dye(new Uint8Array(DW * DH * 2), DW, DH)
document.body.dataset.ready = ''
// For the tests in tools/: the state, and a way to run the night without waiting for it.
if (location.hash === '#test') Object.assign(window, { n, step, frame, blood, night, hold: h => { held = h }, eyes: u => { zone = u }, paused: false })
requestAnimationFrame(function loop(t) {
  if (!window.paused) { if (!document.hidden) step(Math.min((t - before) / 1000, .1)); frame() }
  before = t; requestAnimationFrame(loop)
})
