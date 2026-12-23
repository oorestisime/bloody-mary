// A pour is what a hand did: which thing it took hold of, and the path it took. That is all a link
// carries. The drink is poured again, for real, on the other side.
const LONGEST = 40 // ticks of doing nothing worth keeping between one hold and the next

export function recorder() {
  let drink = 0, start = [0, -.17, .17], strokes = [], now = null, idle = 0
  return {
    get empty() { return !strokes.length },
    begin(xs, which = drink) { drink = which; start = xs; strokes = []; now = null; idle = 0 },
    grab(which, at) { now = { which, gap: Math.min(idle, LONGEST), path: [[...at]] }; strokes.push(now) },
    // Once for every tick of the physics.
    tick(at) { if (now) now.path.push([...at]); else idle++ },
    drop() { now = null; idle = 0 },
    code: () => encode({ drink, start, strokes }),
  }
}

// Keep only the moments a straight line between their neighbours would miss by over 1 mm.
function thin(path) {
  const keep = new Set([0, path.length - 1])
  const split = (a, b) => {
    let worst = .0009, at = 0
    for (let i = a + 1; i < b; i++) {
      const t = (i - a) / (b - a), d = Math.hypot(path[i][0] - path[a][0] - (path[b][0] - path[a][0]) * t, path[i][1] - path[a][1] - (path[b][1] - path[a][1]) * t)
      if (d > worst) { worst = d; at = i }
    }
    if (at) { keep.add(at); split(a, at); split(at, b) }
  }
  split(0, path.length - 1)
  return [...keep].sort((a, b) => a - b)
}

const fit = x => Math.max(0, Math.min(4095, Math.round((x + .5) * 4095))), back = n => n / 4095 - .5
function encode({ drink, start, strokes }) {
  const out = [2, drink], spot = ([x, z]) => { const a = fit(x), b = fit(z); out.push(a >> 4, (a & 15) << 4 | b >> 8, b & 255) }
  spot(start); spot([start[2], 0])
  for (const s of strokes) {
    out.push(s.which, s.gap); spot(s.path[0])
    let was = 0, [x, z] = s.path[0].map(fit)
    // Each step: how long, and how far in quarter millimetres, or the whole place if that is too far.
    const step = (dt, to) => { const [a, b] = to.map(fit), dx = a - x, dz = b - z; out.push(dt); if (Math.max(Math.abs(dx), Math.abs(dz)) < 128) out.push(dx & 255, dz & 255); else { out.push(128); spot(to) } x = a; z = b }
    for (const i of thin(s.path).slice(1)) { while (i - was > 254) step(254, s.path[was += 254]); if (i > was) step(i - was, s.path[i]); was = i }
    out.push(0)
  }
  return btoa(String.fromCharCode(...out)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}

// A list with one entry for each tick: what the hand holds (-1 nothing) and where it is.
export function decode(code) {
  const b = Uint8Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0))
  if (b[0] !== 2) throw new Error('This pour was made by a different version.')
  let i = 2
  const byte = () => { if (i >= b.length) throw new Error('This link is cut short.'); return b[i++] }
  const spot = () => { const a = byte(), m = byte(), c = byte(); return [back(a << 4 | m >> 4), back((m & 15) << 8 | c)] }
  const start = [...spot(), spot()[0]].map(x => Math.max(-.3, Math.min(.3, x))), ticks = []
  while (i < b.length && ticks.length < 60 * 120) {
    const which = Math.min(byte(), 3)
    for (let k = Math.max(byte(), 6); k--;) ticks.push([-1, 0, 0])
    let at = spot()
    ticks.push([which, ...at])
    for (let dt; (dt = byte());) {
      const dx = byte() << 24 >> 24, to = dx === -128 ? spot() : [at[0] + dx / 4095, at[1] + (byte() << 24 >> 24) / 4095]
      for (let k = 1; k <= dt; k++) ticks.push([which, at[0] + (to[0] - at[0]) * k / dt, at[1] + (to[1] - at[1]) * k / dt])
      at = to
    }
  }
  return { drink: b[1], start, ticks }
}
