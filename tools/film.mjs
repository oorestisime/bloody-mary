// Shoots the announcement film from the game itself, frame by frame.
//   node tools/film.mjs out/        (needs the page on :8333, ffmpeg, Playwright, and python3 with numpy)
//   node tools/film.mjs out/ 0,300  only these frames, as stills
import { createRequire } from 'node:module'
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
const POURS = { mary: 'AgCABUeriAABAFR5wgUBDQUCIwYEPwuAVVq4BQM3BQIqBAIVCAUHBxgKByUPEWYqCSYQBQoEBwIDFQ8WBfn8Bun0BtztDqLNBuHvBu32B_z3BP3rBfvWBfnMC-6BBvjFBvvYBf70AAIkq4nCBf8NBf4jBvw_C4CqqrgF_TcF_ioE_hUH_QYH6gkH3Q4Tjy8G5QsF8wZH7BoFB_wGF_QGJO0OXs0GH-8GE_YHBPcEA-sFBdYFB8wLEoEGCMUGBdgFAvQA', gimlet: 'AgGABUeriAABAFR5wgUBDQUCIwYEPwuAVVq4BQM3BQIqBAIVCAUGBxgHByUKEWYdCSYLBgsDHRAYBfn-Bun2BtzyDqLaBuHzBu35B_z3BP3rBfvWBfnMC-6BBvjFBvvYBf70AAIkq4nCBf8NBf4jBvw_C4CqqrgF_TcF_ioE_hUI-wYH6AcH2woRmh0J2gsG9QMY8BgFB_4GF_YGJPIOXtoGH_MGE_kHBPcEA-sFBdYFB8wLEoEGCMUGBdgFAvQA', russian: 'AgKABUeriAABAFR5wgUBDQUCIwYEPwuAVVq4BQM3BQIqBQIXBwUDBxgCByUEEmsKBRcCBQ8BDQcDJQ8XBfn-Bun7Btz5DqLsBuH5Bu38BP3_A__5BP3rBfvWBfnMC-6BBvjFBvvYBf70AAIkq4nCBf8NBf4jBvw_C4CqqrgF_TcF_ioE_hUG_gUH7QEH3wQQnwkH2wMG6wIG-AEF8BkFB_4GF_sGJPkOXuwGH_kGE_wEA_8DAfkEA-sFBdYFB8wLEoEGCMUGBdgFAvQA', kir: 'AgOABUeriAABAFR5wgUBDQUCIwYEPw-AVYrlBQItBAEYAwEIBgUEBxgQByUYEGBACCYYBAsIBAYESRAYBfn7BuntBtzlDqK1BuHnBu3yBf38A__2BPzoBfrUD4BU6jkG-MUG-9gF_vQAAiSricIF_w0F_iMG_D8PgKp65QX-LQT_GAP_CAX9AwbuCwjZGg-lPAbgFQfmEgf2BwTyFgUH-wYX7QYk5Q5etQYf5wYT8gUD_AMB9gQE6AUG1A-Aqxo5BgjFBgXYBQL0AA', death: 'AgSABUeriAABAFR5wgUBDQUCIwYEPw-AVYrlBAImBAEaAwELBgMHBxYZByMpEmx-CCMpBQwOBgMEDg8XBfn3BunhBtzSDqKFBuHWBu3oBf37A__2BPzoBfrUD4BU6jkG-MUG-9gF_vQAAiSricIF_w0F_iMG_D8PgKp65QT-JgT_GgP_Cwb9BwfqGQfdKRKUfgjdKQT2DAP8BDPwGQUH9wYX4QYk0g5ehQYf1gYT6AUD-wMB9gQE6AUG1A-Aqxo5BgjFBgXYBQL0AA' }
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright')
const out = process.argv[2] || 'out/', stills = process.argv[3]?.split(',').map(Number)
const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * t * (t * (6 * t - 15) + 10) }, mix = (a, b, t) => a + (b - a) * t
const close = (pour, from, x, z, h, name, what) => ({ pour, from, clear: true, long: 1.5, speed: () => .36, view: t => [x, mix(z, z - .003, t), mix(h, h * .9, ease(t * .5 + .25) * 1.0)], text: ['drink', name, what] })

// Cuts fall on the beat: three quarters of a second.
const SHOTS = [
  { pour: 'mary', from: 404, long: 2.25, speed: () => .26, view: t => [.004, mix(.074, .072, t), mix(.118, .134, t)] },
  { on: true, long: 3.75, speed: t => mix(.26, .9, ease(t * 2.4)), view: t => { const k = ease(t * 1.25); return [mix(.004, 0, k), mix(.072, .222, k), Math.exp(mix(Math.log(.134), Math.log(.60), k))] }, text: ['title', 'A Bloody Mary, made in Blood', 'Every drop is simulated'], show: .34 },
  close('kir', 449, -.040, .121, .125, 'Kir', 'white wine, cassis'),
  close('gimlet', 424, -.046, .124, .122, 'Gimlet', 'gin, lime cordial'),
  close('russian', 423, -.044, .050, .118, 'Black Russian', 'vodka, coffee liqueur'),
  close('death', 441, -.050, .132, .150, 'Death in the Afternoon', 'absinthe, champagne'),
  { pour: 'mary', from: 620, long: 3, speed: () => 1, view: t => [0, .16, mix(.455, .43, t)], ask: 'For Kit, who earned it' },
  { phone: true, pour: 'mary', from: 345, long: 4.5, speed: () => 1.1, text: ['side', 'It pours itself', 'on their screen'], show: .03, stay: true },
  { pour: 'mary', from: 640, long: 5.25, speed: () => 1, view: t => [0, .222, mix(.60, .575, ease(t))], drink: .20, text: ['title', 'Send someone a Bloody Mary', 'oorestisime.github.io/bloody-mary'], show: .03, stay: true },
]
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu'] })
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: stills ? 1 : 1.5 })
page.on('pageerror', e => console.log('ERROR', e.message))
await page.goto('http://localhost:8333/film-stage')
await page.evaluate(() => {
  document.head.innerHTML = `<style>
    @font-face { font-family: Fell; src: url(/fonts/IMFellEnglish.woff2) } @font-face { font-family: Fell; font-style: italic; src: url(/fonts/IMFellEnglish-Italic.woff2) }
    * { margin: 0; box-sizing: border-box } html { background: #060c0d } body { height: 100vh; background: radial-gradient(60% 80% at 50% 30%, #14292c, #060c0d 75%); overflow: hidden; color: #f0e2c4; font-family: Fell }
    #wide { position: fixed; inset: 0; width: 1920px; height: 1080px; border: 0 }
    #phone { position: fixed; left: 1130px; top: 44px; width: 460px; height: 992px; border: 10px solid #0a0d0e; border-radius: 66px; overflow: hidden; box-shadow: 0 0 0 2px #4a5a5c, 0 60px 140px #000 } #phone iframe { width: 390px; height: 862px; border: 0; transform-origin: 0 0; transform: scale(1.128) }
    #text { position: fixed; text-shadow: 0 2px 30px #000a } #text b { display: block; font-weight: 400; line-height: 1; letter-spacing: -.015em } #text i { display: block; line-height: 1.2 }
    .title { left: 0; right: 0; top: 64px; text-align: center } .title b { font-size: 124px } .title i { font-size: 58px; margin-top: 18px; opacity: .88 }
    .drink { left: 130px; top: 50%; width: 760px; transform: translateY(-50%) } .drink b { font-size: 150px; text-wrap: balance } .drink i { font-size: 52px; margin-top: 26px; opacity: .85 }
    .side { left: 210px; top: 50%; width: 860px; transform: translateY(-50%) } .side b { font-size: 142px } .side i { font-size: 66px; margin-top: 22px; opacity: .88 }
  </style>`
  document.body.innerHTML = '<iframe id="wide"></iframe><div id="phone"><iframe></iframe></div><div id="text"></div>'
  window.settle = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
  window.load = async (phone, code, from, clear) => {
    const f = document.querySelector(phone ? '#phone iframe' : '#wide')
    await new Promise(r => { f.onload = r; f.src = `/index.html?${Math.random()}#test=1&p=${code}${phone ? '&n=For%20Kit%2C%20who%20earned%20it' : ''}` })
    const w = f.contentWindow; while (!w.mary) await new Promise(r => setTimeout(r, 30))
    const s = w.document.createElement('style'); s.textContent = `* { animation: none !important; transition: none !important } canvas { opacity: 1 !important } #load, nav { display: none !important } ${phone ? '#note { font-size: 40px !important } header { inset: 74px 0 auto !important }' : 'header, footer { display: none !important } dialog { zoom: 2.1 } dialog::backdrop { background: #0006 }'}`
    w.document.head.append(s); w.mary.film = true; await settle(); for (let i = 0; i < from; i++) w.mary.step()
    // Take the bottle that is done with out of the shot.
    if (clear) { const m = w.mary, v = m.floats(m.vessels, 57); m.blood.mary_place(m.vessels, 3, m.drops, 7000, v[0], -.31, v[38]) }
    new Uint32Array(w.mary.floats(w.mary.bar, 16).buffer, w.mary.bar, 16)[3] = 0
    window.at = w; w.last = 0
    document.querySelector('#wide').hidden = phone; document.querySelector('#phone').hidden = !phone; await document.fonts.ready
  }
})
await page.addStyleTag({ content: '[hidden] { display: none !important }' })
fs.mkdirSync(out, { recursive: true })
const silent = `${out}/silent.mp4`, log = [], cuts = []
const video = stills ? null : spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=1920:1080:flags=lanczos', '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', silent], { stdio: ['pipe', 'inherit', 'inherit'] })
let n = 0, ahead = 0
for (const shot of SHOTS) {
  const frames = Math.round(shot.long * 60); cuts.push(n / 60)
  if (stills && !stills.some(s => s >= n && s < n + frames) && !SHOTS[SHOTS.indexOf(shot) + 1]?.on) { n += frames; continue }
  if (!shot.on) { await page.evaluate(([p, c, f, x]) => load(p, c, f, x), [!!shot.phone, POURS[shot.pour], shot.from, !!shot.clear]); ahead = 0 }
  for (let i = 0; i < frames; i++, n++) {
    const t = i / (frames - 1), s = i / 60; ahead += shot.speed(t) * 6; const steps = Math.floor(ahead); ahead -= steps
    const shown = !shot.text ? 0 : ease((t - (shot.show ?? 0)) * shot.long / .45) * (shot.stay || shot.show === undefined ? 1 : ease((1 - t) * shot.long / .3))
    const typed = shot.ask?.slice(0, Math.max(0, Math.floor((s - .45) / 1.5 * shot.ask.length)))
    log.push(await page.evaluate(async ({ steps, ahead, view, text, shown, typed, press, drink }) => {
      const m = at.mary, d = at.document
      if (drink) { m.drain() }
      for (let i = 0; i < steps; i++) m.creep()
      m.paint(view ? [...view, 16 / 9] : m.view, ahead)
      if (typed !== undefined) { const ask = d.querySelector('#ask'); if (!ask.open) ask.showModal(); d.querySelector('#words').value = typed; ask.querySelector('button').style.filter = press ? 'brightness(1.5)' : '' }
      const box = document.querySelector('#text'); box.className = text?.[0] ?? ''; box.style.opacity = shown
      if (text && box.dataset.is !== text[1]) { box.dataset.is = text[1]; box.innerHTML = `<b>${text[1]}</b><i>${text[2]}</i>` }
      await settle()
      const b = m.floats(m.bar, 16), u = new Uint32Array(b.buffer, m.bar, 16), g = m.floats(m.vessels, 19), e = u[3]; u[3] = 0
      return [Math.min((b[1] + b[2]) / 260, 1), Math.min(g[5] / .13, 1), e | (drink ? 4 : 0), g[3]]
    }, { steps, ahead, view: shot.view?.(t), text: shot.text, shown, typed, press: shot.ask && s > 2.35 && s < 2.6, drink: shot.drink && i === Math.round(shot.drink * frames) }).then(x => [...x, shot.pour === 'death' ? 1 : 0]))
    if (stills) { if (stills.includes(n)) await page.screenshot({ path: `${out}/still-${n}.png` }) }
    else if (!video.stdin.write(await page.screenshot({ type: 'jpeg', quality: 97 }))) await new Promise(r => video.stdin.once('drain', r))
  }
}
await browser.close()
if (stills) process.exit()
video.stdin.end(); await new Promise(r => video.on('close', r))

// ---- Sound: the game's own synth, fed what happened in each frame.
const b = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(new URL('../docs/mary.wasm', import.meta.url))), {}).exports; b.__wasm_call_ctors?.()
const state = b.blood_alloc(512, 16), tail = b.blood_alloc(16384 * 4, 16), buf = b.blood_alloc(1600 * 4, 16); b.mary_quiet(state)
const f = () => new Float32Array(b.memory.buffer, state, 8), u = () => new Uint32Array(b.memory.buffer, state, 8); new Float32Array(b.memory.buffer, tail, 16384).fill(0)
const foley = new Float32Array(log.length * 1600)
log.forEach(([flow, level, events, , fizz], i) => { f().set([flow, level, 0, 0, 0, fizz, 0]); u()[7] = events; b.mary_sound(state, tail, 16384, buf, 1600); foley.set(new Float32Array(b.memory.buffer, buf, 1600), i * 1600) })
fs.writeFileSync(`${out}/foley.f32`, foley); fs.writeFileSync(`${out}/cuts.json`, JSON.stringify({ cuts, long: log.length / 60 }))
spawnSync('python3', [new URL('film-music.py', import.meta.url).pathname, out], { stdio: 'inherit' })
spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', silent, '-i', `${out}/mix.wav`, '-c:v', 'copy', '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', `${out}/bloody-mary.mp4`], { stdio: 'inherit' })
