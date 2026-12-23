// The bar at 3am, in metres. Everything the player sees is one camera: x' and y' below are positions
// on its image plane, (X / depth, (Z - EYE) / depth). docs/main.js uses the same numbers.
import bpy from 'bpy'
import * as K from './kit.js'
import { head } from './face.js'
const D = bpy.data, C = bpy.context
const { mat, box, ball, tube, lathe, rod, rgb } = K

export const CAM = -0.62, EYE = 0.36, MIRROR = 0.75
// The inside of the glass: floor, depth, widest radius. src/drink.blood has the same shape.
export const FLOOR = 0.036, DEPTH = 0.134, WIDE = 0.0295
export const radius = s => {
  const q = 1 - Math.min(s / 0.35, 1), k = Math.max(0, (s - 0.35) / 0.65)
  return WIDE * Math.sqrt(1 - q * q) * (1 - 0.1 * k ** 1.5)
}

let seed = 5
export const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * seed / 2147483647 }
export const reseed = n => { seed = n }

export function shader(name, fn) {
  const m = D.materials.new(name); m.use_nodes = true
  const nt = m.node_tree, b = nt.nodes.get('Principled BSDF')
  const set = (k, v) => { b.inputs.get(k).default_value = v }
  const node = (t, ins = {}) => { const n = nt.nodes.new(t); for (const k in ins) n.inputs.get(k).default_value = ins[k]; return n }
  const link = (a, c) => nt.links.new(a, c)
  const ramp = stops => { const r = nt.nodes.new('ShaderNodeValToRGB'), e = r.color_ramp.elements; stops.forEach(([p, c], i) => { const s = i < 2 ? e[i] : e.new(p); s.position = p; s.color = typeof c === 'string' ? rgb(c) : [c, c, c, 1] }); return r }
  const noise = (scale, detail = 8, rough = 0.6, from = 'Object', stretch) => {
    const tc = nt.nodes.new('ShaderNodeTexCoord'), n = node('ShaderNodeTexNoise', { Scale: scale, Detail: detail, Roughness: rough })
    if (stretch) { const mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs.get('Scale').default_value = stretch; link(tc.outputs.get(from), mp.inputs.get('Vector')); link(mp.outputs.get('Vector'), n.inputs.get('Vector')) }
    else link(tc.outputs.get(from), n.inputs.get('Vector'))
    return n
  }
  const bump = (n, strength, distance) => { const bp = node('ShaderNodeBump', { Strength: strength, Distance: distance }); link(n.outputs[0], bp.inputs.get('Height')); link(bp.outputs[0], b.inputs.get('Normal')) }
  fn({ nt, b, set, node, link, ramp, noise, bump, to: (n, k) => link(n.outputs[0], b.inputs.get(k)) })
  return m
}

const wood = (lo, hi) => shader('wood', ({ set, link, ramp, noise, bump, to }) => {
  const n = noise(4, 12, 0.68, 'Object', [1.2, 16, 16]), c = ramp([[0.3, lo], [0.72, hi]])
  link(n.outputs[0], c.inputs[0]); to(c, 'Base Color')
  const w = noise(9, 8, 0.7), r = ramp([[0.35, 0.1], [0.75, 0.4]])
  link(w.outputs[0], r.inputs[0]); to(r, 'Roughness')
  bump(n, 0.12, 0.002)
  set('Coat Weight', 0.35); set('Coat Roughness', 0.12)
})
export const glass = (tint = '#ffffff', ior = 1.5, rough = 0) => shader('glass', ({ set }) => { set('Base Color', rgb(tint)); set('Transmission Weight', 1); set('IOR', ior); set('Roughness', rough) })

/** A lamp the mirror and the glass do not show as a white card. */
export function lamp(loc, target, size, watts, hex, sy, seen) {
  const o = K.area(loc, target, size, watts, hex, sy)
  o.visible_camera = false
  if (!seen) o.visible_glossy = false
  return o
}

export function room({ dawn = false, up = false } = {}) {
  const top = wood('#140803', '#542713'), dark = shader('panel', ({ set, link, ramp, noise, to, bump }) => {
    const n = noise(3, 10, 0.65, 'Object', [6, 6, 1]), c = ramp([[0.3, '#1a110b'], [0.75, '#3b271a']]); link(n.outputs[0], c.inputs[0]); to(c, 'Base Color'); set('Roughness', 0.5); bump(n, 0.2, 0.004)
  })
  box(top, [0, -0.02, -0.03], [5, 0.66, 0.06], { bevel: 0.012 })
  box(top, [0, 0.6, -0.06], [5, 0.24, 0.05], { bevel: 0.008 })
  K.mesh('mirror', [[-1.3, MIRROR, 0.015], [1.3, MIRROR, 0.015], [1.3, MIRROR, 1.5], [-1.3, MIRROR, 1.5]], [[0, 1, 2, 3]], shader('silver', ({ set, link, ramp, noise, to }) => {
    // Old silvering: clear in the middle, foxed and cloudy in blotches.
    set('Metallic', 1)
    const n = noise(4.2, 14, 0.8), r = ramp([[0.58, 0.018], [0.76, 0.5]]), c = ramp([[0.6, '#d2d3c4'], [0.78, '#2a2013']])
    link(n.outputs[0], r.inputs[0]); to(r, 'Roughness'); link(n.outputs[0], c.inputs[0]); to(c, 'Base Color')
  }), false)
  box(top, [0, MIRROR - 0.01, 0.0], [2.7, 0.04, 0.04], { bevel: 0.01 })
  // Behind you.
  box(shader('floor', ({ set, noise, bump }) => { set('Base Color', rgb('#20150e')); set('Roughness', 0.26); bump(noise(3, 8, 0.6, 'Object', [1, 9, 1]), 0.15, 0.004) }), [0, -4, -1.1], [7, 9, 0.1], { bevel: 0.01 })
  box(dark, [0, -4, 1.95], [7, 9, 0.1], { bevel: 0.01 })
  for (const s of [-1, 1]) box(dark, [s * 2.4, -4, 0.4], [0.1, 9, 3.2], { bevel: 0.01 })
  for (const s of [-1, 1]) box(dark, [s * 1.72, -7.4, 0.4], [2.3, 0.1, 3.2], { bevel: 0.01 })
  box(dark, [0, -7.4, 1.65], [1.2, 0.1, 0.7], { bevel: 0.01 })
  // Double doors, frosted panes, the street outside.
  const lo = dawn ? '#b98a5c' : '#17393a', hi = dawn ? '#ffe9c4' : '#8fc4ba'
  box(shader('pane', ({ b, set, noise, ramp, link }) => { const n = noise(2.2, 6), r = ramp([[0.3, lo], [0.72, hi]]); link(n.outputs[0], r.inputs[0]); link(r.outputs[0], b.inputs.get('Emission Color')); set('Emission Strength', dawn ? 5 : 1.5); set('Base Color', rgb('#0a0f10')) }), [0, -7.42, 0.12], [1.14, 0.02, 2.3], { bevel: 0.001 })
  for (const x of [-0.57, 0, 0.57]) box(dark, [x, -7.36, 0.1], [x ? 0.06 : 0.09, 0.07, 2.4], { bevel: 0.006 })
  for (const z of [-0.95, -0.3, 0.45, 1.26]) box(dark, [0, -7.36, z], [1.2, 0.07, z < -0.8 ? 0.3 : 0.05], { bevel: 0.006 })
  // Tables with the chairs up.
  const iron = mat('#0c0a09', { metal: 1, rough: 0.4 })
  for (const [x, y] of [[-1.4, -2.7], [1.35, -3.5], [-1.45, -4.9], [1.45, -5.7]]) {
    rod(dark, [x, y, -0.36], 0.36, 0.035); rod(iron, [x, y, -0.7], 0.03, 0.7)
    for (const s of [-1, 1]) {
      rod(dark, [x + s * 0.17, y, -0.32], 0.16, 0.03)
      for (const a of [0.7, 2.3, 3.9, 5.5]) tube(dark, [[x + s * 0.17 + Math.cos(a) * 0.13, y + Math.sin(a) * 0.13, -0.3], [x + s * 0.17 + Math.cos(a) * 0.17, y + Math.sin(a) * 0.17, 0.12]], 0.012)
    }
  }
  for (const [x, y] of [[-1.35, -3.3], [1.35, -4.6]]) {
    lathe([[0.03, 0.17], [0.05, 0.16], [0.09, 0.08], [0.17, 0], [0.165, 0], [0.08, 0.075]], mat('#1c2a24', { rough: 0.3, coat: 0.5 })).location = [x, y, 1.0]
    ball(mat('#ffcf8a', { glow: dawn ? 1 : 12, glowColor: '#ffae55' }), [x, y, 1.01], 0.04)
    rod(iron, [x, y, 1.6], 0.006, 0.9)
    lamp([x, y, 0.96], [x, y, -1], 0.14, 9, '#ffab57')
  }
  // Back bar.
  const kinds = [['#6b3208', '#c9b486'], ['#1f3a1c', '#d8cba6'], ['#e8f2ec', '#efe7d2'], ['#7a1a08', '#2a211a'], ['#a86a12', '#e4d6b0'], ['#17301f', '#7d1b12']]
  let i = 0
  for (const x of [-0.98, -0.87, -0.77, -0.66, -0.56, -0.46, -0.355, 0.35, 0.45, 0.56, 0.665, 0.77, 0.88, 0.99]) {
    const [c, l] = kinds[(i++ * 5 + 2) % kinds.length], h = rnd(0.26, 0.33), r = rnd(0.033, 0.041), at = [x, 0.6 + rnd(-0.03, 0.03), -0.035], full = rnd(0.3, 0.6)
    lathe([[1e-5, 0], [r - 0.004, 0], [r, 0.004], [r, h * 0.56], [r * 0.85, h * 0.66], [0.0145, h * 0.78], [0.0135, h * 0.95], [0.016, h * 0.955], [0.016, h * 0.985], [0.011, h]], glass('#e6e2d6'), { seg: 64 }).location = at
    lathe([[1e-5, 0.004], [r * 0.93, 0.004], [r * 0.93, h * full], [1e-5, h * full]], glass(c, 1.36), { seg: 48, sub: 0 }).location = at
    const paper = lathe([[r + 0.0004, h * 0.14], [r + 0.0004, h * 0.46]], shader('paper', ({ set, link, ramp, noise, to }) => { const n = noise(22, 8, 0.7), q = ramp([[0.3, l], [0.8, '#6d5a3a']]); link(n.outputs[0], q.inputs[0]); to(q, 'Base Color'); set('Roughness', 0.8) }), { seg: 64, sub: 0 })
    paper.location = at
    ball(mat('#15100c', { rough: 0.4 }), [x, at[1], h * 0.99 - 0.035], [0.0165, 0.0165, 0.018])
  }
  K.world(dawn ? '#6d5a48' : '#05080a', dawn ? 0.35 : 0.3)
  lamp([-0.5, 0.05, 0.62], [0, 0, 0.08], 0.13, 5, '#ffbf78', undefined, !up)
  lamp([0.34, 0.36, 0.26], [0, 0, 0.1], 0.05, 2.2, '#ffd9ae', 0.34)
  lamp([-0.3, -0.58, 0.44], [0, 0, 0.08], 0.2, 1.7, '#ffd2a0')
  lamp([0, 0.5, 0.8], [0, 0.62, 0.1], 1.9, 5, '#ffb161', 0.05)
  lamp([0, -7.1, 0.7], [0, 0, 0], 1.0, dawn ? 420 : 85, dawn ? '#ffd7a4' : '#9fd6ce', 1.9)
  // The bar's own light, spilling onto whoever stands behind you.
  lamp([0.5, -0.3, 1.35], [0.0, -1.5, 0.3], 0.16, 5.5, '#ffe6cc')
  lamp([-1.1, -0.9, 0.9], [0, -1.8, 0.2], 0.5, 1.6, '#8fc7c0')
}

/** She has no face to show. `lean` tips the head, `reach` lifts the right arm. */
export function her(x, y, { turn = 0, lean = 0.1, reach = 0, part = [-0.12, 0.5], drop = 0, gape = 0.5, nod = -0.12, detail = 150, strands = 1100, thick = 0.0026 } = {}) {
  reseed(91)
  const parts = [], skin = shader('dead', ({ set, link, ramp, noise, to, bump }) => { const n = noise(18, 10, 0.7), c = ramp([[0.3, '#7d8078'], [0.75, '#cfcac0']]); link(n.outputs[0], c.inputs[0]); to(c, 'Base Color'); set('Roughness', 0.42); set('Subsurface Weight', 0.25); set('Subsurface Radius', [0.4, 0.3, 0.3]); set('Subsurface Scale', 0.02); bump(n, 0.15, 0.003) })
  const linen = shader('linen', ({ set, link, ramp, noise, to, bump }) => { const n = noise(5, 12, 0.72, 'Object', [1, 1, 0.45]), c = ramp([[0.3, '#55605f'], [0.62, '#c3cfcc']]); link(n.outputs[0], c.inputs[0]); to(c, 'Base Color'); set('Roughness', 0.95); set('Sheen Weight', 0.3); bump(noise(26, 8), 0.3, 0.004) })
  const prof = [[0.036, 0.05, 1.45], [0.062, 0.058, 1.425], [0.105, 0.072, 1.405], [0.15, 0.084, 1.375], [0.166, 0.094, 1.31], [0.156, 0.104, 1.22], [0.14, 0.1, 1.1], [0.15, 0.112, 0.98], [0.178, 0.135, 0.84], [0.196, 0.155, 0.6], [0.22, 0.18, 0.34], [0.245, 0.205, 0.08]]
  const v = [], f = [], seg = 360
  prof.forEach(([a, b, z], i) => { for (let j = 0; j < seg; j++) {
    const t = j / seg * K.TAU, d = i < 2 ? 0 : 0.012 + (i - 2) * 0.0075
    const fold = 1 + d * (Math.sin(t * 9 + i * 0.3) + 0.8 * Math.sin(t * 21 + 1 - i * 0.1) + 0.9 * Math.sin(t * 44))
    v.push([Math.cos(t) * a * fold, Math.sin(t) * b * fold, z])
  } })
  for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < seg; j++) { const k = (j + 1) % seg; f.push([i * seg + j, (i + 1) * seg + j, (i + 1) * seg + k, i * seg + k]) }
  const gown = K.mesh('gown', v, f, linen); K.mod(gown, 'SUBSURF', { levels: 1, render_levels: 2 }); parts.push(gown)
  // A nightgown a century out of fashion: high frilled collar, dark sash, gathered cuffs.
  const frill = (x, y, z, a, b, h, m) => { const q = [], g = [], n = 220; for (let i = 0; i <= 5; i++) for (let j = 0; j < n; j++) { const t = j / n * K.TAU, k = i / 5, w = 1 + k * 0.16 + k * 0.1 * Math.sin(t * 26); q.push([x + Math.cos(t) * a * w, y + Math.sin(t) * b * w, z + h * k + 0.004 * k * Math.sin(t * 26 + 1)]) } for (let i = 0; i < 5; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; g.push([i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j]) } const o = K.mesh('frill', q, g, m); K.mod(o, 'SOLIDIFY', { thickness: 0.0015 }); parts.push(o) }
  frill(0, 0.004, 1.405, 0.062, 0.062, 0.05, linen); frill(0, 0.002, 1.4, 0.075, 0.07, -0.05, linen)
  const sash = mat('#0d0b0c', { rough: 0.5, sheen: 0.4 })
  parts.push(lathe([[0.151, 1.05], [0.153, 1.075], [0.15, 1.1]], sash, { seg: 128, wob: (a, t, q) => q * (1 - 0.24 * Math.sin(a) ** 2) + 0.004 * Math.sin(a * 21 + 1) }))
  parts.push(tube(skin, [[0, 0, 1.36], [lean * 0.05, 0.006, 1.46], [lean * 0.12, 0.012, 1.54]], 0.045))
  for (const s of [-1, 1]) {
    const up = s > 0 ? reach : 0
    const elbow = [s * 0.2, 0.02 + up * 0.16, 1.1 + up * 0.07], wrist = [s * (0.215 - up * 0.07), 0.07 + up * 0.36, 0.86 + up * 0.42]
    parts.push(tube(linen, [[s * 0.135, 0, 1.36, 1.1], [s * 0.178, 0.008, 1.27, 1.05], [...elbow, 0.92], [(elbow[0] + wrist[0]) / 2, (elbow[1] + wrist[1]) / 2, (elbow[2] + wrist[2]) / 2, 1.0], [wrist[0], wrist[1], wrist[2] - 0.012, 1.25]], 0.037))
    frill(wrist[0], wrist[1], wrist[2] + 0.012, 0.04, 0.04, -0.05, linen)
    parts.push(tube(skin, [elbow, wrist], 0.024))
    for (let k = 0; k < 5; k++) {
      const q = k - 2, dx = q * 0.009, l = k === 0 ? 0.6 : 1
      const dirY = 0.35 + up * 0.5, dirZ = -1 + up * 1.15
      parts.push(tube(skin, [[wrist[0] + dx * 0.5, wrist[1], wrist[2]], [wrist[0] + dx * 1.2, wrist[1] + 0.05 * dirY, wrist[2] + 0.055 * dirZ, 0.9], [wrist[0] + dx * 1.7, wrist[1] + 0.085 * l * dirY, wrist[2] + 0.1 * l * dirZ, 0.75], [wrist[0] + dx * 1.7, wrist[1] + 0.1 * l * dirY, wrist[2] + 0.15 * l * dirZ - up * 0.02, 0.45]], 0.0085, { res: 3 }))
    }
  }
  const hx = lean * 0.17, hz = 1.6 - lean * 0.03
  const skull = D.objects.new('skull', null); C.scene.collection.objects.link(skull); parts.push(skull)
  for (const o of head(skin, mat('#0b0908', { rough: 0.03, coat: 1 }), { gape, n: detail })) o.parent = skull
  K.at(skull, [hx, 0.0, hz], [nod, lean, 0], [0.98, 0.98, 0.98])
  const hair = mat('#060404', { rough: 0.26, coat: 0.4 })
  for (let i = 0; i < strands; i++) {
    const a = rnd(0, K.TAU), cx = Math.cos(a), cy = Math.sin(a), q = Math.sqrt(rnd()), l = rnd(0.4, 0.68), w = rnd(-0.016, 0.016), w2 = rnd(-0.03, 0.03)
    // A narrow part in the curtain, a little right of centre.
    if (cy > 0.5 && cx > part[0] && cx < part[1] && rnd() < 0.93) continue
    const c = lean * 0.17
    parts.push(tube(hair, [[c + cx * 0.02 * q, cy * 0.03 * q, 1.712 - lean * 0.03], [c + cx * 0.072, cy * 0.092 + 0.004, 1.66 - rnd(0, 0.03)], [c + cx * 0.09 + w * 0.6, cy * 0.112 + 0.012, 1.56], [c * 0.7 + cx * 0.108 + w, cy * 0.118 + 0.014, 1.42], [c * 0.4 + cx * 0.118 + w2, cy * 0.12 + 0.016 + w, 1.3 - (0.68 - l) * 0.4], [c * 0.2 + cx * 0.12 + w2 * 1.4, cy * 0.12 + 0.02, 1.71 - l]], thick * rnd(0.6, 1.2), { taper: 0.75, res: 1 }))
  }
  const e = D.objects.new('her', null); C.scene.collection.objects.link(e)
  for (const o of parts) o.parent = e
  e.location = [x, y, -1.05 - drop]; e.rotation_euler = [0, 0, turn]
}

const wallR = s => radius(s) + 0.0014
export function flute() {
  const p = [[1e-5, 0], [0.0275, 0], [0.029, 0.0012], [0.026, 0.0028], [0.01, 0.0055], [0.0048, 0.01], [0.0042, 0.018], [0.0052, 0.027], [0.011, FLOOR - 0.003]]
  for (let i = 1; i <= 26; i++) { const s = 0.03 + 0.97 * (i / 26) ** 1.4; p.push([wallR(s), FLOOR + s * DEPTH]) }
  p.push([radius(1) + 0.0007, FLOOR + DEPTH + 0.0007])
  for (let i = 26; i >= 1; i--) { const s = (i / 26) ** 1.6; p.push([radius(s), FLOOR + s * DEPTH]) }
  p.push([1e-5, FLOOR])
  lathe(p, glass(), { seg: 192, sub: 1 })
}

const LIQUIDS = {
  absinthe: () => shader('absinthe', ({ set }) => { set('Base Color', rgb('#cdf08a')); set('Transmission Weight', 1); set('IOR', 1.36); set('Roughness', 0) }),
  champagne: () => shader('champagne', ({ set }) => { set('Base Color', rgb('#fff3cc')); set('Transmission Weight', 1); set('IOR', 1.34); set('Roughness', 0) }),
  opal: () => shader('opal', ({ set, noise, ramp, link, to }) => { const n = noise(26, 6), c = ramp([[0.3, '#c4d6a0'], [0.75, '#eef0d2']]); link(n.outputs[0], c.inputs[0]); to(c, 'Base Color'); set('Subsurface Weight', 1); set('Subsurface Radius', [1, 1, 0.7]); set('Subsurface Scale', 0.014); set('Roughness', 0.08); set('IOR', 1.34); set('Transmission Weight', 0.12) }),
  foam: () => shader('foam', ({ nt, b, set, node, link }) => {
    const tc = nt.nodes.new('ShaderNodeTexCoord'), v = node('ShaderNodeTexVoronoi', { Scale: 620 }), bp = node('ShaderNodeBump', { Strength: 0.9, Distance: 0.0009 })
    link(tc.outputs.get('Object'), v.inputs.get('Vector')); link(v.outputs.get('Distance'), bp.inputs.get('Height')); bp.invert = true; link(bp.outputs[0], b.inputs.get('Normal'))
    set('Base Color', rgb('#f6f0dc')); set('Subsurface Weight', 0.9); set('Subsurface Radius', [1, 1, 0.9]); set('Subsurface Scale', 0.006); set('Roughness', 0.25)
  }),
}
export function pour(kind, s1) {
  const p = [[1e-5, FLOOR + 0.0002]], n = 30
  for (let i = 1; i <= n; i++) { const s = s1 * (i / n) ** 1.6; p.push([radius(s) + 0.0002, FLOOR + s * DEPTH + 0.0002]) }
  const z = FLOOR + s1 * DEPTH, r = radius(s1)
  p.push([r + 0.0002, z + 0.0009], [r * 0.985, z + 0.0004], [r * 0.94, z], [r * 0.6, z - 0.0001], [1e-5, z - 0.0001])
  lathe(p, LIQUIDS[kind](), { seg: 160, sub: 0 })
}

/** A bottle built around its own origin, standing. Returns its handle. */
export function bottle(kind, fonts) {
  const parts = []
  const wrap = (m, s, f, size, r, z) => parts.push(K.wrap(m, s, f, size, [0, r, z]))
  if (kind === 'absinthe') {
    const r = 0.036, h = 0.285
    parts.push(lathe([[1e-5, 0.006], [r * 0.6, 0.003], [r - 0.004, 0], [r, 0.004], [r, 0.165], [r * 0.9, 0.185], [r * 0.5, 0.21], [0.0145, 0.225], [0.0135, 0.262], [0.0165, 0.264], [0.0165, 0.274], [0.0145, 0.276], [0.014, h], [0.0095, h], [0.0095, 0.225], [r * 0.45, 0.206], [r * 0.85, 0.183], [r - 0.003, 0.163], [r - 0.003, 0.008], [1e-5, 0.01]], glass('#dfeee0'), { seg: 128 }))
    parts.push(lathe([[1e-5, 0.0105], [r - 0.0033, 0.0085], [r - 0.0033, 0.15], [1e-5, 0.15]], glass('#8fc23f', 1.36), { seg: 96, sub: 0 }))
    const L = r + 0.0004
    parts.push(lathe([[L, 0.04], [L, 0.128]], shader('label', ({ set, link, ramp, noise, to }) => { const n = noise(60, 8, 0.7), c = ramp([[0.25, '#b7a06b'], [0.6, '#e6d9b4']]); link(n.outputs[0], c.inputs[0]); to(c, 'Base Color'); set('Roughness', 0.8) }), { seg: 128, sub: 0 }))
    const ink = mat('#1d3a22', { rough: 0.7 }), red = mat('#7d1b12', { rough: 0.7 })
    for (const z of [0.0445, 0.1235]) parts.push(lathe([[L + 0.0002, z - 0.0007], [L + 0.0002, z + 0.0007]], ink, { seg: 128, sub: 0 }))
    wrap(ink, 'ABSINTHE', `${fonts}/IMFeENrm28P.ttf`, 0.0165, L + 0.0002, 0.098)
    wrap(red, 'Verte Supérieure', `${fonts}/IMFeENit28P.ttf`, 0.0092, L + 0.0002, 0.08)
    wrap(ink, 'Pontarlier', `${fonts}/IMFeENrm28P.ttf`, 0.0085, L + 0.0002, 0.058)
  } else {
    const r = 0.0435, h = 0.3
    parts.push(lathe([[1e-5, 0.018], [r * 0.5, 0.01], [r - 0.006, 0], [r, 0.004], [r, 0.13], [r * 0.93, 0.158], [r * 0.7, 0.19], [r * 0.45, 0.22], [0.0155, 0.25], [0.0145, 0.275], [0.0175, 0.277], [0.0175, 0.286], [0.0145, 0.288], [0.0142, h], [0.0092, h], [0.0092, 0.25], [r * 0.38, 0.216], [r * 0.62, 0.188], [r * 0.86, 0.156], [r - 0.004, 0.128], [r - 0.004, 0.012], [1e-5, 0.024]], glass('#4b6a34'), { seg: 128 }))
    parts.push(lathe([[1e-5, 0.0245], [r - 0.0043, 0.0125], [r - 0.0043, 0.126], [1e-5, 0.126]], glass('#e8c26a', 1.34), { seg: 96, sub: 0 }))
    const L = r + 0.0004
    parts.push(lathe([[L, 0.03], [L, 0.106]], shader('label', ({ set, link, ramp, noise, to }) => { const n = noise(50, 8, 0.7), c = ramp([[0.22, '#a89a72'], [0.55, '#efe6cc']]); link(n.outputs[0], c.inputs[0]); to(c, 'Base Color'); set('Roughness', 0.75) }), { seg: 128, sub: 0 }))
    const gold = mat('#a07b30', { metal: 1, rough: 0.35 }), ink = mat('#1a1512', { rough: 0.7 })
    for (const z of [0.034, 0.102]) parts.push(lathe([[L + 0.0002, z - 0.0009], [L + 0.0002, z + 0.0009]], gold, { seg: 128, sub: 0 }))
    wrap(ink, 'Champagne', `${fonts}/IMFeENit28P.ttf`, 0.0165, L + 0.0002, 0.077)
    wrap(ink, 'EXTRA BRUT', `${fonts}/IMFeENrm28P.ttf`, 0.0088, L + 0.0002, 0.056)
    // Torn foil at the neck.
    const foil = lathe([[r * 0.47, 0.222], [0.0166, 0.25], [0.0156, 0.272]], shader('foil', ({ set, noise, bump }) => { set('Base Color', rgb('#8d6a2a')); set('Metallic', 1); set('Roughness', 0.34); bump(noise(90, 6), 0.5, 0.002) }), { seg: 128, sub: 0, wob: (a, t, q) => q + 0.0004 * Math.sin(a * 13 + t * 9) })
    parts.push(foil)
  }
  const e = D.objects.new(kind, null); C.scene.collection.objects.link(e)
  for (const o of parts) o.parent = e
  return e
}
export const BOTTLES = { absinthe: { x: -0.088, y: 0.02, top: 0.285, side: -1 }, champagne: { x: 0.094, y: 0.025, top: 0.3, side: 1 } }
/** Put the bottle `t` of the way from standing on the bar to pouring into the glass. */
export function pose(e, kind, t) {
  const b = BOTTLES[kind], q = t * t * (3 - 2 * t)
  const tilt = 1.92 * Math.max(0, (t - 0.12) / 0.88) ** 1.25 * -b.side
  // Follow the mouth, not the base: that is what the hand aims.
  const m0 = [b.x, b.y, b.top], m1 = [b.side * 0.0125, 0, 0.226]
  const m = [m0[0] + (m1[0] - m0[0]) * q, m0[1] + (m1[1] - m0[1]) * q, m0[2] + (m1[2] - m0[2]) * q + 0.075 * Math.sin(Math.PI * Math.min(1, t * 1.05))]
  e.rotation_euler = [0, tilt, 0]
  e.location = [m[0] - Math.sin(tilt) * b.top, m[1], m[2] - Math.cos(tilt) * b.top]
}

/** Render the window [x0, x1] by [y0, y1] of the image plane, `ppu` pixels to the unit. */
/** Everything around the glass, for it to reflect: a whole sphere seen from just above the bar. */
export async function sphere(path, width, samples) {
  const cd = D.cameras.new('orb'), cam = D.objects.new('orb', cd)
  C.scene.collection.objects.link(cam)
  cam.location = [0, 0, 0.16]; cam.rotation_euler = [Math.PI / 2, 0, 0]
  cd.type = 'PANO'; cd.panorama_type = 'EQUIRECTANGULAR'; cd.clip_start = 0.02
  C.scene.camera = cam
  const r = C.scene.render
  r.resolution_x = width; r.resolution_y = width / 2; r.resolution_percentage = 100
  r.film_transparent = false; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGB'
  K.engine(samples); C.scene.view_settings.exposure = 0.8
  const s = (await ba.render.frame({ path, attach: 'none' })).stats
  D.objects.remove(cam)
  return s.mean_luma
}

export async function plate(path, [x0, x1, y0, y1], ppu, { focus, blur = 0.0045, samples = 96, alpha = false, exposure = 0.45 }) {
  const cd = D.cameras.new('eye'), cam = D.objects.new('eye', cd), w = x1 - x0, h = y1 - y0, big = Math.max(w, h)
  C.scene.collection.objects.link(cam)
  cam.location = [0, CAM, EYE]; cam.rotation_euler = [Math.PI / 2, 0, 0]
  cd.sensor_width = 36; cd.lens = 36 / big; cd.shift_x = (x0 + x1) / 2 / big; cd.shift_y = (y0 + y1) / 2 / big
  cd.clip_start = 0.02
  cd.dof.use_dof = true; cd.dof.focus_distance = focus; cd.dof.aperture_fstop = cd.lens / 1000 / (2 * blur)
  C.scene.camera = cam
  const r = C.scene.render
  r.resolution_x = Math.round(w * ppu); r.resolution_y = Math.round(h * ppu); r.resolution_percentage = 100
  r.film_transparent = alpha; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = alpha ? 'RGBA' : 'RGB'
  K.engine(samples)
  C.scene.cycles.max_bounces = 16; C.scene.cycles.transmission_bounces = 14
  C.scene.view_settings.exposure = exposure
  const s = (await ba.render.frame({ path, attach: 'none' })).stats
  D.objects.remove(cam)
  return Math.round(s.mean_luma * 1000) / 1000
}
