// Shoots the teaser: the game's own liquid, in the bar at 3am, through a slower, dirtier lens.
//   node tools/teaser.mjs out/            node tools/teaser.mjs out/ 10,90  (only these frames, as stills)
import { createRequire } from 'node:module'
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright')
const out = process.argv[2] || 'out/', stills = process.argv[3]?.split(',').map(Number), here = new URL('.', import.meta.url).pathname
const FPS = 24, SUB = 10, OPEN = 6 // the shutter is open for six tenths of each frame
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t
const ease = t => { t = clamp(t); return t * t * t * (t * (6 * t - 15) + 10) }, geo = (a, b, t) => Math.exp(mix(Math.log(a), Math.log(b), t))
const noise = (x, s) => { const f = i => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v) }, i = Math.floor(x), u = x - i, k = u * u * (3 - 2 * u); return mix(f(i), f(i + 1), k) * 2 - 1 }
// A lamp with a bad connection: [when it dips, for how long, how far].
const dips = (t, list) => list.reduce((l, [at, long, to]) => t >= at && t < at + long ? to * (1 + .5 * noise(t * 40, 9)) : l, 1) * (1 + .035 * noise(t * 9, 4))

// Seconds in, seconds of the whole film.
const SHOTS = [
  { // Blood, surely.
    long: 7.4, from: 413, speed: t => t < 4 ? mix(.075, .11, t / 4) : mix(.11, 1, ease((t - 4) / 2.0)),
    view: t => { const k = ease((t - 3.7) / 3.5); return [mix(mix(.002, .004, t / 4), .012, k), mix(mix(.0405, .0385, ease(t / 4.4)), .172, k), geo(mix(.027, .034, clamp(t / 4)), .42, k)] },
    bars: t => ease((t - 3.9) / 1.4), lamp: t => dips(t, [[5.72, .07, .25], [5.85, .05, .5]]) * mix(.62, 1, ease((t - 3.6) / 2)), haze: t => 1 - ease((t - 3.8) / 1.6),
    bg: t => { const k = ease((t - 3.7) / 3.5); return [.5, .56, mix(.30, .62, k), .35] }, plate: 'wide', fade: t => mix(.85, 1, ease(t / 1.1)), shake: t => mix(.35, 1, ease((t - 3.7) / 3)), soft: t => mix(.38, .55, ease((t - 4) / 2)),
  },
  { long: 2.35, insert: true, lamp: () => 1, shake: t => 1 + 9 * (t > .22 && t < .62 ? 1 : 0) * .5, buzz: t => t > .22 && t < .62 || t > .8 && t < 1.1, on: t => ease((t - .2) / .12) },
  { // She likes it.
    long: 4.55, from: 640, clear: true, drink: 1.0, speed: () => 1, view: t => [mix(.046, .040, t / 4.5), mix(.098, .093, t / 4.5), geo(.235, .205, ease(t / 4.5))],
    bars: () => 1, lamp: t => t > 4.05 ? .0 : dips(t, [[.72, .06, .3], [1.62, .09, .10], [1.80, .05, .3], [2.72, .05, .3], [2.84, .11, .06], [3.42, .05, .3], [3.55, .5, .05]]),
    her: t => t > 1.66 && t < 2.88 ? 1 : t >= 2.88 && t < 3.56 ? 2 : 0, bg: () => [.345, .342, .30, .30], plate: 'close', fade: t => 1 - ease((t - 4.0) / .1), shake: () => .9, soft: () => .75,
  },
  { long: 4.1, from: 640, empty: true, speed: () => 1, view: t => [0, .222, mix(.60, .575, t / 4)], bars: () => 1, lamp: t => t < .75 ? 0 : .42 * dips(t, [[.82, .05, .2]]), bg: () => [.5, .60, .78, .35], plate: 'wide', title: t => ease((t - .75) / .12), fade: t => 1 - ease((t - 3.55) / .5), shake: () => .5, soft: () => .5 },
]

const patch = s => { const R = (a, b) => { if (!s.includes(a)) throw new Error('stage.js has changed: ' + a); s = s.replace(a, () => b) }
  R('uniform float cloud;', 'uniform float cloud; uniform sampler2D plate, plate2; uniform vec4 bg; uniform float bars, lamp, her, haze;')
  s = s.replace(/vec3 backdrop\(vec2 p\)\{[\s\S]*?\n\}/, () => `vec3 backdrop(vec2 p){
    vec2 uv=bg.xy+(p-view.xy*(1.-bg.w))/(bg.z*vec2(1.68,1.)); vec3 t=mix(textureLod(plate,uv,0.).rgb,textureLod(plate2,uv,0.).rgb,her); t=pow(t,vec3(2.2));
    float moon=smoothstep(.0,.05,t.g-t.r*.9); vec3 c=min(t*(1.-moon)*.5,vec3(.17,.10,.05))+t*moon*.34/max(lamp,.05); float shaft=bell((p.x+.10-(p.y-.2)*.42)*6.)*smoothstep(-.06,.34,p.y); c+=vec3(.0042,.0066,.0066)*shaft+vec3(.0022,.0040,.0042)*exp(-dot((p-view.xy)/view.z,(p-view.xy)/view.z)*4.);
    vec2 g=(p-view.xy)/view.z; return mix(c+vec3(.0008,.0014,.0016),vec3(.0035,.0060,.0066)+vec3(.020,.030,.031)*exp(-dot(g-vec2(-.35,.25),g-vec2(-.35,.25))*5.),haze);
  }`)
  R('return vec3(.92,1.,.98)*tall*1.5+vec3(1.,.62,.36)*strip*.75', 'return bars*(vec3(.80,1.,1.)*tall*.85+vec3(1.,.58,.28)*strip*1.25)')
  R('smoothstep(.84,.87,d.x)*smoothstep(.96,.93,d.x)', 'smoothstep(.79,.90,d.x)*smoothstep(.985,.91,d.x)')
  R('smoothstep(.40,.47,-d.x)*smoothstep(.83,.74,-d.x)', 'smoothstep(.42,.60,-d.x)*smoothstep(.84,.66,-d.x)')
  R("color=vec4(max(c,0.),1);", "color=vec4(max(c,0.)*max(lamp,.045),1);")
  R("    gl.drawArrays(gl.TRIANGLES, 0, 3)\n    gl.activeTexture(gl.TEXTURE6)", `    const n = window.cine
    if (!n.made) { n.made = true; n.tex = {}; for (const k in n.plates) { const t = n.tex[k] = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, n.plates[k]); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b) } }
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, n.tex['none-' + n.plate]); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, n.tex[(n.her === 2 ? 'near-' : 'far-') + n.plate])
    gl.uniform1i(scene.at('plate'), 7); gl.uniform1i(scene.at('plate2'), 8); gl.uniform4fv(scene.at('bg'), n.bg); for (const k of ['bars', 'lamp', 'haze']) gl.uniform1f(scene.at(k), n[k]); gl.uniform1f(scene.at('her'), n.her ? 1 : 0)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.activeTexture(gl.TEXTURE6)`)
  return s }

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu'] })
const files = Object.fromEntries(fs.readdirSync(here + 'teaser').filter(f => f.endsWith('.jpg')).map(f => [f.replace('.jpg', ''), 'data:image/jpeg;base64,' + fs.readFileSync(here + 'teaser/' + f, 'base64')]))

// ---- The phone, face up on the bar: once asleep, once lit.
const still = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
await still.goto('http://localhost:8333/teaser-phone')
const phone = async on => {
  await still.evaluate(on => {
    document.head.innerHTML = `<style>@font-face { font-family: Fell; src: url(/fonts/IMFellEnglish.woff2) } * { box-sizing: border-box; margin: 0 } html, body { height: 100%; overflow: hidden; background: #000 }
      body { perspective: 1500px; perspective-origin: 50% 10%; font-family: Inter, "Helvetica Neue", Arial, sans-serif; color: #fff }
      #bar { position: absolute; inset: -60% -60%; transform: rotateX(38deg); background: radial-gradient(34% 26% at 32% 31%, #5a0a06, #2a0604 40%, #0000 72%), radial-gradient(40% 30% at 56% 50%, ${on ? '#16272c' : '#0a0d0d'}, #0000 75%), repeating-linear-gradient(91deg, #100806 0 5px, #130a07 7px 13px, #0d0605 16px 22px), #0c0605 }
      #phone { position: absolute; left: 50%; top: 50%; width: 760px; height: 1560px; margin: -500px 0 0 -350px; transform: rotateX(34deg) rotateZ(-9deg); border-radius: 84px; border: 13px solid #08090a; background: ${on ? 'linear-gradient(170deg, #35565f, #16282d 45%, #2a0a08)' : '#040506'}; box-shadow: 0 0 0 3px #30383a, ${on ? '0 0 190px 20px #9fd4e033, ' : ''}14px 34px 50px 10px #000; overflow: hidden }
      #phone > * { opacity: ${on ? 1 : 0} } #shine { position: absolute; inset: 0; opacity: 1 !important; background: linear-gradient(112deg, #fff0 30%, #ffffff0d 31%, #ffffff05 48%, #fff0 49%) }
      time { display: block; margin-top: 96px; text-align: center; font-size: 190px; font-weight: 300; letter-spacing: -.03em; line-height: 1 } small { display: block; text-align: center; font-size: 36px; opacity: .8; margin-top: 4px }
      #note { margin: 48px 28px 0; padding: 32px 40px 36px; border-radius: 48px; background: #e8f3f438; } #note p { font: 400 80px/1.05 Fell; color: #f6e8ca } #note span { display: block; font-size: 32px; opacity: .72; margin-bottom: 14px } #note i { display: block; font-style: normal; font-size: 34px; margin-top: 20px; color: #ffb3a8 }</style>`
    document.body.innerHTML = '<div id="bar"></div><div id="phone"><time>3:00</time><small>Thursday 24 December</small><div id="note"><span>Message &nbsp;·&nbsp; now</span><p>For Kit, who earned it</p><i>oorestisime.github.io/bloody-mary</i></div><div id="shine"></div></div>'
  }, on)
  await still.evaluate(() => document.fonts.load('54px Fell')); await still.waitForTimeout(150); return 'data:image/png;base64,' + (await still.screenshot()).toString('base64')
}
const asleep = await phone(false), lit = await phone(true); await still.close()

// ---- The stage and the lens.
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1.5 })
page.on('pageerror', e => console.log('ERROR', e.message)); page.on('console', m => m.type() === 'error' && !m.text().includes('404') && console.log(m.text()))
await page.route('**/stage.js', r => r.fulfill({ body: patch(fs.readFileSync(here + '../docs/stage.js', 'utf8')), contentType: 'text/javascript' }))
await page.goto('http://localhost:8333/teaser-stage')
await page.evaluate(async ({ files, asleep, lit }) => {
  document.head.innerHTML = '<style>@font-face { font-family: Fell; src: url(/fonts/IMFellEnglish.woff2) } @font-face { font-family: Fell; font-style: italic; src: url(/fonts/IMFellEnglish-Italic.woff2) } body { margin: 0 } iframe { position: fixed; inset: 0; width: 1920px; height: 1080px; border: 0 } #film { position: fixed; inset: 0 }</style>'
  document.body.innerHTML = '<iframe></iframe><canvas id="film" width="1920" height="1080"></canvas>'
  const image = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
  window.plates = {}; for (const k in files) plates[k] = await image(files[k])
  await document.fonts.load('100px Fell'); await document.fonts.load('italic 100px Fell')
  const words = document.createElement('canvas'); words.width = 1920; words.height = 1080
  const w = words.getContext('2d'); w.textAlign = 'center'; w.fillStyle = '#fff'; w.letterSpacing = '-2px'; w.font = '136px Fell'; w.fillText('Send someone a Bloody Mary', 960, 190); w.letterSpacing = '0px'; w.font = 'italic 60px Fell'; w.fillText('Made in Blood', 960, 280); w.font = '40px Fell'; w.globalAlpha = .85; w.fillText('oorestisime.github.io/bloody-mary', 960, 1022)

  const gl = document.querySelector('#film').getContext('webgl2', { preserveDrawingBuffer: true, alpha: false }); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend'); gl.getExtension('OES_texture_float_linear')
  const program = f => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(q*2.-1.,0,1); }'], [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; out vec4 o;\n' + f]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h) } gl.linkProgram(p); return p }
  const texture = (src, flip = true) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip); if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t }
  // One exposure: many moments added up, in linear light.
  const add = program('uniform sampler2D a, b; uniform float on, part, insert; uniform vec3 turn; void main(){ vec2 r=vec2(1920.,1080.), p=gl_FragCoord.xy-r*.5; float c=cos(turn.z), s=sin(turn.z); p=mat2(c,s,-s,c)*p/(insert>.5?1.05:1.012)+turn.xy; vec3 x=texture(a,p/r+.5).rgb; if(insert>.5) x=mix(x,texture(b,p/r+.5).rgb,on); o=vec4(pow(x,vec3(2.2))*part,1.); }')
  const develop = program(`uniform sampler2D light, words; uniform float soft, fade, title, seed, insert; uniform vec2 focus; const vec2 R=vec2(1920.,1080.);
    float rnd(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031+seed*.37); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    void main(){ vec2 uv=gl_FragCoord.xy/R, d=(uv-focus)*vec2(1.78,1.);
      float away=insert>.5?smoothstep(.26,.62,abs(d.y))*20.:smoothstep(.30,1.02,length(d*vec2(1.,.92)))*22.*soft;
      vec3 c=vec3(0.); float turn=rnd(gl_FragCoord.xy)*6.28;
      for(int i=0;i<40;i++){ float a=float(i)*2.39996+turn*.25, r=sqrt((float(i)+.5)/40.)*away; vec2 q=vec2(cos(a),sin(a))*r/R; vec2 k=(uv-.5)*dot(uv-.5,uv-.5)*.0045;
        c+=vec3(textureLod(light,uv+q+k,0.).r,textureLod(light,uv+q,0.).g,textureLod(light,uv+q-k,0.).b); }
      c/=40.; vec3 halo=textureLod(light,uv,4.).rgb*.35+textureLod(light,uv,5.5).rgb*.4+textureLod(light,uv,7.).rgb*.35; c+=max(halo-.012,0.)*vec3(.34,.13,.10);
      // Shadows go cold, highlights warm; then the edges fall away.
      float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,1.10); c=c*mix(vec3(.90,1.02,1.08),vec3(1.06,1.,.93),smoothstep(0.,.35,l)); float red=max(c.r-max(c.g,c.b),0.), pure=smoothstep(.55,.92,red/max(c.r,.0001)); c.r-=red*pure*(.38+.22*smoothstep(.1,.6,red)); c.g*=1.-.45*pure; c=max(c-.0008,0.)*1.16;
      c*=mix(1.,.20,smoothstep(.35,1.18,length((uv-.5)*vec2(1.7,1.15)))); c*=fade;
      float w=texture(words,uv).a*title*fade; c=mix(c,vec3(.86,.74,.54),w);
      c=pow(c,vec3(1./2.2)); float g=(rnd(gl_FragCoord.xy)+rnd(gl_FragCoord.yx+71.)-1.); c+=g*(.052*(1.-.55*c)+.004)*(.35+.65*fade); o=vec4(clamp(c,0.,1.),1.); }`)
  const live = texture(null), T = { asleep: texture(await image(asleep)), lit: texture(await image(lit)), words: texture(words) }
  const light = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, light); gl.texStorage2D(gl.TEXTURE_2D, 9, gl.RGBA16F, 1920, 1080); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, light, 0)
  const set = (p, o) => { for (const k in o) { const at = gl.getUniformLocation(p, k), v = o[k]; Array.isArray(v) ? v.length === 3 ? gl.uniform3fv(at, v) : gl.uniform2fv(at, v) : gl.uniform1f(at, v) } }
  const bind = (p, name, unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(gl.getUniformLocation(p, name), unit) }
  window.shutter = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, 1920, 1080); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT) }
  window.expose = (canvas, o) => {
    gl.useProgram(add); if (canvas) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, live); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas) }
    bind(add, 'a', 0, canvas ? live : T.asleep); bind(add, 'b', 1, T.lit); set(add, { ...o, insert: canvas ? 0 : 1 })
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND)
  }
  window.finish = o => { gl.bindTexture(gl.TEXTURE_2D, light); gl.generateMipmap(gl.TEXTURE_2D); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(develop); bind(develop, 'light', 0, light); bind(develop, 'words', 1, T.words); set(develop, o); gl.drawArrays(gl.TRIANGLES, 0, 3); return document.querySelector('#film').toDataURL('image/jpeg', .98) }
  window.load = async ({ from, clear, empty }) => {
    const i = document.querySelector('iframe'); await new Promise(r => { i.onload = r; i.src = `/index.html?${Math.random()}#test=1` })
    const w = i.contentWindow; w.cine = { plates, plate: 'wide', bg: [.5, .5, 1, 0], bars: 1, lamp: 1, haze: 0, her: 0 }
    for (let k = 0; !w.mary; k++) { if (k > 300) throw new Error('The page did not start.'); await new Promise(r => setTimeout(r, 30)) }
    const m = w.mary; m.film = true; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); for (let k = 0; k < from; k++) m.step()
    if (empty) { m.drain(); for (let k = 0; k < 220; k++) m.step() }
    if (clear) m.blood.mary_place(m.vessels, 3, m.drops, 7000, m.floats(m.vessels, 57)[0], -.42, .42)
    new Uint32Array(m.floats(m.bar, 16).buffer, m.bar, 16)[3] = 0; window.at = w
  }
}, { files, asleep, lit })

fs.mkdirSync(out, { recursive: true })
const silent = `${out}/teaser-silent.mp4`, log = [], cuts = []
const video = stills ? null : spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', `${FPS}`, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '20', '-maxrate', '16M', '-bufsize', '24M', '-preset', 'slow', '-vf', 'scale=in_range=pc:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', silent], { stdio: ['pipe', 'inherit', 'inherit'] })
let n = 0
for (const shot of SHOTS) {
  const frames = Math.round(shot.long * FPS); cuts.push(n / FPS)
  if (stills && !stills.some(s => s >= n && s < n + frames)) { n += frames; continue }
  if (!shot.insert) await page.evaluate(s => load(s), { from: shot.from, clear: shot.clear, empty: shot.empty })
  let ahead = 0, drunk = false
  for (let i = 0; i < frames; i++, n++) {
    const moments = []
    for (let j = 0; j < SUB; j++) {
      const t = (i + j / SUB) / FPS, all = (n + j / SUB) / FPS, k = shot.shake(t), g = shot.insert ? .8 : 1
      ahead += (shot.speed?.(t) ?? 0) * 360 / FPS / SUB; const steps = Math.floor(ahead); ahead -= steps
      const drink = shot.drink !== undefined && !drunk && t >= shot.drink; drunk ||= drink
      const jitter = shot.buzz?.(t) ? [6 * Math.sin(all * 390), 4 * Math.cos(all * 433), .0016 * Math.sin(all * 377)] : [0, 0, 0]
      moments.push({ steps, ahead, drink, open: j < OPEN, view: shot.view && [...shot.view(t), 16 / 9], lamp: shot.lamp(t), bars: shot.bars?.(t) ?? 1, haze: shot.haze?.(t) ?? 0, her: shot.her?.(t) ?? 0, bg: shot.bg?.(t), on: shot.on?.(t) ?? 0,
        turn: [g * k * (5.5 * noise(all * .55, 1) + 1.6 * noise(all * 1.9, 2)) + jitter[0], g * k * (4.5 * noise(all * .5, 3) + 1.4 * noise(all * 2.1, 5)) + jitter[1], k * .0042 * noise(all * .42, 7) + jitter[2]] })
    }
    const t = i / FPS
    const [shotFrame, heard] = await page.evaluate(({ moments, plate, part, end }) => {
      const m = window.at?.mary; shutter(); let e = 0, h = [0, 0, 0, 0]
      for (const x of moments) {
        if (x.view) { if (x.drink) m.drain(); for (let i = 0; i < x.steps; i++) m.creep() }
        if (x.open) { if (x.view) { Object.assign(at.cine, { plate, bg: x.bg, bars: x.bars, lamp: x.lamp, haze: x.haze, her: x.her }); m.paint(x.view, x.ahead); expose(at.document.querySelector('canvas'), { on: 0, part, turn: x.turn }) } else expose(null, { on: x.on, part, turn: x.turn }) }
        if (x.drink) e |= 4
      }
      if (moments[0].view) { const b = m.floats(m.bar, 16), u = new Uint32Array(b.buffer, m.bar, 16), g = m.floats(m.vessels, 19); e |= u[3]; u[3] = 0; h = [Math.min((b[1] + b[2]) / 260, 1), Math.min(g[5] / .13, 1), e, moments[0].lamp] }
      return [finish(end), h]
    }, { moments, plate: shot.plate, part: 1 / OPEN, end: { soft: shot.soft?.(t) ?? 1, fade: shot.fade?.(t) ?? 1, title: shot.title?.(t) ?? 0, seed: n % 97, insert: shot.insert ? 1 : 0, focus: shot.insert ? [.5, .50] : [.5, .5] } })
    log.push([...heard, shot.her?.(t) ?? 0]); const jpeg = Buffer.from(shotFrame.split(',')[1], 'base64')
    if (stills) { if (stills.includes(n)) fs.writeFileSync(`${out}/still-${n}.jpg`, jpeg) }
    else if (!video.stdin.write(jpeg)) await new Promise(r => video.stdin.once('drain', r))
  }
}
await browser.close()
console.log(n, 'frames', n / FPS, 'seconds, cuts', cuts)
if (stills) process.exit()
video.stdin.end(); await new Promise(r => video.on('close', r))
fs.writeFileSync(`${out}/teaser.json`, JSON.stringify({ log, cuts, long: n / FPS, fps: FPS }))
spawnSync(process.execPath, [here + 'teaser-sound.mjs', out], { stdio: 'inherit' })
