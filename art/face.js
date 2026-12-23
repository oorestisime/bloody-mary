// Her head, sculpted as a distance field and shrink-wrapped by marching rays inwards. Centimetres:
// x to her left, y out through the nose, z up, origin at the middle of the skull.
import * as K from './kit.js'

const len = (x, y, z) => Math.sqrt(x * x + y * y + z * z)
const ell = (x, y, z, cx, cy, cz, a, b, c) => { const X = (x - cx) / a, Y = (y - cy) / b, Z = (z - cz) / c, k0 = len(X, Y, Z), k1 = len(X / a, Y / b, Z / c); return k1 < 1e-6 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1 }
const cap = (x, y, z, a, b, r0, r1) => { const d = b.map((v, i) => v - a[i]), p = [x - a[0], y - a[1], z - a[2]], h = Math.max(0, Math.min(1, (p[0] * d[0] + p[1] * d[1] + p[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2))); return len(p[0] - d[0] * h, p[1] - d[1] * h, p[2] - d[2] * h) - (r0 + (r1 - r0) * h) }
const join = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4 }
const cut = (a, b, k) => -join(-a, b, k)

/** Skin only; the mouth hangs open by `gape`. */
export function skull(x0, y, z, gape) {
  const x = Math.abs(x0)
  let d = ell(x, y, z, 0, -1.2, 3, 7.1, 8.9, 7.8)                      // cranium
  d = join(d, ell(x, y, z, 0, 2.6, 0.2, 5.7, 5.2, 7.2), 3)             // the mask of the face
  d = join(d, ell(x, y, z, 0, 3.6, -7.4 - gape, 3.0, 3.6, 2.6), 3.4)   // jaw
  d = join(d, cap(x, y, z, [5.2, -0.5, -3.2 - gape * 0.4], [2.2, 4.8, -8.4 - gape], 1.1, 1.0), 2.6)
  d = join(d, ell(x, y, z, 0, 6.4, -9.0 - gape, 1.5, 1.3, 1.2), 1.6)   // chin
  d = join(d, cap(x, y, z, [4.7, 5.1, -0.7], [5.5, 2.2, 0.3], 0.9, 0.6), 2.2) // cheekbones, high and sharp
  d = join(d, cap(x, y, z, [1.4, 7.5, 3.5], [4.9, 5.9, 3.7], 0.75, 0.6), 1.5) // brow
  d = cut(d, ell(x, y, z, 5.9, 6.0, -4.2 - gape * 0.4, 1.7, 2.4, 2.8), 3.6) // hollow cheeks
  d = cut(d, ell(x, y, z, 6.6, 3.8, 3.4, 1.0, 2.2, 1.8), 1.8)          // temples
  d = cut(d, ell(x, y, z, 3.1, 8.3, 1.7, 1.85, 2.0, 1.35), 1.1)        // sockets
  d = join(d, ell(x, y, z, 3.1, 5.6, 1.6, 1.5, 1.35, 1.3), 0.5)        // lids over the eyeball
  d = cut(d, ell(x, y, z, 3.1, 7.05, 1.55, 1.2, 1.1, 0.44), 0.18)      // the opening between them
  d = join(d, cap(x, y, z, [0, 7.4, 2.6], [0, 9.5, -1.7], 0.52, 0.72), 0.9) // nose
  d = join(d, ell(x, y, z, 0.85, 8.3, -2.0, 0.72, 0.85, 0.6), 0.6)
  d = cut(d, ell(x, y, z, 0.5, 9.0, -2.75, 0.32, 0.5, 0.42), 0.25)
  d = join(d, ell(x, y, z, 0, 7.0, -4.9 - gape * 0.4, 2.4, 1.3, 2.3 + gape * 0.5), 1.8) // muzzle
  d = join(d, cap(x, y, z, [0.4, 8.2, -4.05], [2.1, 7.2, -4.7 - gape * 0.4], 0.38, 0.2), 0.5) // lips
  d = join(d, cap(x, y, z, [0, 7.9, -5.5 - gape], [2.0, 7.1, -4.9 - gape * 0.5], 0.46, 0.2), 0.5)
  d = cut(d, ell(x, y, z, 0, 8.3, -4.78 - gape * 0.5, 1.75 - gape * 0.1, 2.9, 0.16 + gape * 0.52), 0.3) // mouth
  return d
}

export function head(skin, wet, { gape = 0.9, n = 420 } = {}) {
  const v = [], f = [], m = Math.round(n * 0.75), dir = (i, j) => { const t = Math.PI * i / m, a = j / n * K.TAU; return [Math.sin(t) * Math.sin(a), Math.sin(t) * Math.cos(a), Math.cos(t)] }
  for (let i = 0; i <= m; i++) for (let j = 0; j < n; j++) {
    const [x, y, z] = dir(i, j)
    let r = 15, q = 0
    for (let k = 0; k < 90; k++) { q = skull(x * r, y * r, z * r, gape); if (q < 0.002 || r < 3.4) break; r -= q * 0.55 }
    // Fine creases, deepest where skin is thinnest.
    const w = 0.02 * Math.sin(z * r * 7 + 2 * Math.sin(x * r * 1.7)) * Math.exp(-((x * r) ** 2) / 14) * (y > 0 ? 1 : 0)
    r = Math.max(r + w, 3.4)
    v.push([x * r / 100, y * r / 100, z * r / 100])
  }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; f.push([i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j]) }
  // Inside the mouth is just dark.
  const o = K.mesh('head', v, f, skin), hole = p => ell(Math.abs(p[0]) * 100, p[1] * 100, p[2] * 100, 0, 8.3, -4.78 - gape * 0.5, 1.75 - gape * 0.1, 2.9, 0.16 + gape * 0.52) < 0.1
  o.data.materials.append(K.mat('#050202', { rough: 0.5 }))
  f.forEach((q, i) => { if (hole(v[q[0]])) o.data.polygons[i].material_index = 1 })
  const parts = [o]
  for (const s of [-1, 1]) parts.push(K.ball(wet, [s * 0.031, 0.0555, 0.0155], 0.0122))
  return parts
}
