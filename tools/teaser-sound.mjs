// The teaser's sound: the game's synth, fed what happened in each frame, then mixed in teaser-sound.py.
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
const out = process.argv[2], { log, cuts, fps } = JSON.parse(fs.readFileSync(`${out}/teaser.json`)), N = 48000 / fps
const b = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(new URL('../docs/mary.wasm', import.meta.url))), {}).exports; b.__wasm_call_ctors?.()
const state = b.blood_alloc(512, 16), tail = b.blood_alloc(16384 * 4, 16), buf = b.blood_alloc(N * 8, 16); b.mary_quiet(state)
new Float32Array(b.memory.buffer, tail, 16384).fill(0)
const all = new Float32Array(log.length * N * 2); let was = 0
log.forEach(([flow, level, events, lamp, her], i) => {
  const t = i / fps, room = t > cuts[2]
  if (her && !was) events |= 16
  was = her
  new Float32Array(b.memory.buffer, state, 7).set([flow, level, her === 2 ? 8 : her ? 6 : 3, 0, t < 4.5 || t > cuts[1] && !room ? 0 : lamp, 0, 2]); new Uint32Array(b.memory.buffer, state, 8)[7] = events
  b.mary_sound(state, tail, 16384, buf, N * 2); all.set(new Float32Array(b.memory.buffer, buf, N * 2), i * N * 2)
})
fs.writeFileSync(`${out}/teaser.f32`, all)
spawnSync('python3', [new URL('teaser-sound.py', import.meta.url).pathname, out], { stdio: 'inherit' })
spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${out}/teaser-silent.mp4`, '-i', `${out}/teaser.wav`, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', `${out}/teaser.mp4`], { stdio: 'inherit' })
