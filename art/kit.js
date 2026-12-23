// Modelling helpers. One unit is one unit of the fluid simulation (the glass is 1.1 deep).
import bpy from 'bpy'
import { Vector } from 'mathutils'
const D = bpy.data, C = bpy.context

export const scene = () => C.scene
export const TAU = Math.PI * 2
const mats = new Map()

export function clear() {
  for (const o of Array.from(D.objects)) D.objects.remove(o)
  for (const m of Array.from(D.meshes)) D.meshes.remove(m)
  for (const m of Array.from(D.curves)) D.curves.remove(m)
  for (const m of Array.from(D.materials)) D.materials.remove(m)
  mats.clear()
}

const lin = c => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
export function rgb(hex) {
  const n = parseInt(hex.slice(1), 16)
  return [lin((n >> 16 & 255) / 255), lin((n >> 8 & 255) / 255), lin((n & 255) / 255), 1]
}

/** A principled material. `o` keys are short names for the sockets used here. */
export function mat(hex, o = {}) {
  const key = hex + JSON.stringify(o)
  if (mats.has(key)) return mats.get(key)
  const m = D.materials.new('m' + mats.size)
  m.use_nodes = true
  const b = m.node_tree.nodes.get('Principled BSDF')
  const set = (n, v) => { b.inputs.get(n).default_value = v }
  set('Base Color', rgb(hex))
  set('Roughness', o.rough ?? 0.45)
  set('Metallic', o.metal ?? 0)
  if (o.trans) { set('Transmission Weight', o.trans); set('IOR', o.ior ?? 1.45) }
  if (o.sss) { set('Subsurface Weight', o.sss); set('Subsurface Radius', [0.12, 0.05, 0.03]); set('Subsurface Scale', 0.5) }
  if (o.coat) { set('Coat Weight', o.coat); set('Coat Roughness', 0.08) }
  if (o.glow) { set('Emission Color', rgb(o.glowColor ?? hex)); set('Emission Strength', o.glow) }
  if (o.sheen) set('Sheen Weight', o.sheen)
  if (o.bump) {
    const nt = m.node_tree
    const n = nt.nodes.new('ShaderNodeTexNoise'), bp = nt.nodes.new('ShaderNodeBump')
    n.inputs.get('Scale').default_value = o.bumpScale ?? 18
    n.inputs.get('Detail').default_value = 6
    bp.inputs.get('Strength').default_value = o.bump
    bp.inputs.get('Distance').default_value = 0.05
    nt.links.new(n.outputs.get('Factor') ?? n.outputs[0], bp.inputs.get('Height'))
    nt.links.new(bp.outputs.get('Normal'), b.inputs.get('Normal'))
  }
  mats.set(key, m)
  return m
}

export function mesh(name, verts, faces, material, smooth = true) {
  const me = D.meshes.new(name)
  me.from_pydata(verts, [], faces)
  me.update()
  if (smooth) me.shade_smooth()
  const ob = D.objects.new(name, me)
  C.scene.collection.objects.link(ob)
  if (material) me.materials.append(material)
  return ob
}

export function mod(ob, type, o = {}) {
  const m = ob.modifiers.new(type, type)
  for (const k of Object.keys(o)) m[k] = o[k]
  return m
}

export function at(ob, loc, rot, scale) {
  if (loc) ob.location = loc
  if (rot) ob.rotation_euler = rot
  if (scale) ob.scale = scale
  return ob
}

/** Spin a [radius, z] profile. `wob(angle, t, r)` may return a new radius. */
export function lathe(profile, material, { seg = 72, wob, sub = 2 } = {}) {
  const v = [], f = [], n = profile.length
  for (let j = 0; j < seg; j++) {
    const a = j / seg * TAU
    for (let i = 0; i < n; i++) {
      let [r, z] = profile[i]
      if (wob) r = wob(a, i / (n - 1), r)
      v.push([Math.cos(a) * r, Math.sin(a) * r, z])
    }
  }
  for (let j = 0; j < seg; j++) for (let i = 0; i < n - 1; i++) {
    const k = (j + 1) % seg
    f.push([j * n + i, k * n + i, k * n + i + 1, j * n + i + 1])
  }
  const ob = mesh('lathe', v, f, material)
  if (sub) mod(ob, 'SUBSURF', { levels: sub, render_levels: sub })
  return ob
}

export function ball(material, loc, scale, rot) {
  bpy.ops.mesh.primitive_uv_sphere_add({ segments: 48, ring_count: 24, radius: 1 })
  const ob = C.active_object
  ob.data.shade_smooth()
  if (material) ob.data.materials.append(material)
  return at(ob, loc, rot, typeof scale === 'number' ? [scale, scale, scale] : scale)
}

export function box(material, loc, size, { bevel = 0.05, rot, seg = 5 } = {}) {
  bpy.ops.mesh.primitive_cube_add({ size: 1 })
  const ob = C.active_object
  const me = ob.data
  for (const p of Array.from(me.vertices)) p.co = [p.co.x * size[0], p.co.y * size[1], p.co.z * size[2]]
  mod(ob, 'BEVEL', { width: bevel, segments: seg })
  me.shade_smooth()
  me.materials.append(material)
  return at(ob, loc, rot)
}

export function rod(material, loc, r, h, rot, r2 = r) {
  bpy.ops.mesh.primitive_cone_add({ vertices: 48, radius1: r, radius2: r2, depth: h })
  const ob = C.active_object
  mod(ob, 'BEVEL', { width: Math.min(r, h) * 0.12, segments: 3 })
  ob.data.shade_smooth()
  ob.data.materials.append(material)
  return at(ob, loc, rot)
}

export function ring(material, loc, R, r, rot, scale) {
  bpy.ops.mesh.primitive_torus_add({ major_radius: R, minor_radius: r, major_segments: 64, minor_segments: 16 })
  const ob = C.active_object
  ob.data.shade_smooth()
  ob.data.materials.append(material)
  return at(ob, loc, rot, scale)
}

/** A tube through points. Each point is [x, y, z, radiusFactor?]. */
export function tube(material, pts, r, { taper, res = 6 } = {}) {
  const cu = D.curves.new('tube', 'CURVE')
  cu.dimensions = '3D'
  cu.bevel_depth = r
  cu.bevel_resolution = res
  cu.use_fill_caps = true
  const s = cu.splines.new('BEZIER')
  s.bezier_points.add(pts.length - 1)
  pts.forEach((p, i) => {
    const b = s.bezier_points[i]
    b.co = [p[0], p[1], p[2]]
    b.handle_left_type = 'AUTO'
    b.handle_right_type = 'AUTO'
    b.radius = p[3] ?? (taper ? 1 - taper * i / (pts.length - 1) : 1)
  })
  const ob = D.objects.new('tube', cu)
  C.scene.collection.objects.link(ob)
  cu.materials.append(material)
  return ob
}

export function text(material, str, font, size, loc, { rot = [Math.PI / 2, 0, 0], extrude = 0.004 } = {}) {
  const cu = D.curves.new('text', 'FONT')
  cu.body = str
  cu.font = D.fonts.load(font, { check_existing: true })
  cu.size = size
  cu.align_x = 'CENTER'
  cu.align_y = 'CENTER'
  cu.extrude = extrude
  const ob = D.objects.new('text', cu)
  C.scene.collection.objects.link(ob)
  cu.materials.append(material)
  return at(ob, loc, rot)
}

/** Print text around a cylinder of radius loc[1], facing the camera. */
export function wrap(material, str, font, size, loc) {
  const ob = text(material, str, font, size, [0, 0, 0], { rot: [0, 0, 0], extrude: 0 })
  const e = ob.evaluated_get(C.evaluated_depsgraph_get()).to_mesh()
  const v = [], f = []
  for (const p of Array.from(e.vertices)) {
    const a = p.co.x / loc[1]
    v.push([Math.sin(a) * loc[1], -Math.cos(a) * loc[1], p.co.y])
  }
  for (const p of Array.from(e.polygons)) f.push(Array.from(p.vertices))
  D.objects.remove(ob)
  return at(mesh('label', v, f, material, false), [loc[0], 0, loc[2]])
}

export function area(loc, target, size, power, hex, sizeY) {
  const l = D.lights.new('area', 'AREA')
  l.energy = power
  l.size = size
  if (sizeY) { l.shape = 'RECTANGLE'; l.size_y = sizeY }
  l.color = rgb(hex).slice(0, 3)
  const ob = D.objects.new('area', l)
  C.scene.collection.objects.link(ob)
  ob.location = loc
  ob.rotation_euler = Vector(target).sub(Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
  return ob
}

export function world(hex, strength) {
  const w = C.scene.world ?? D.worlds.new('w')
  C.scene.world = w
  w.use_nodes = true
  const b = w.node_tree.nodes.get('Background')
  b.inputs.get('Color').default_value = rgb(hex)
  b.inputs.get('Strength').default_value = strength
}

export const TILT = 7 * Math.PI / 180
/** Orthographic sprite camera: frame is centred on (cx, cz) and `w` by `h` units. */
export function sprite(cx, cz, w, h, px, samples = 96) {
  const cd = D.cameras.new('cam')
  cd.type = 'ORTHO'
  cd.ortho_scale = Math.max(w, h)
  const cam = D.objects.new('cam', cd)
  C.scene.collection.objects.link(cam)
  cam.location = [cx, -12 * Math.cos(TILT), cz + 12 * Math.sin(TILT)]
  cam.rotation_euler = [Math.PI / 2 - TILT, 0, 0]
  const r = C.scene.render
  C.scene.camera = cam
  r.resolution_x = Math.round(w * px / 2) * 2
  r.resolution_y = Math.round(h * px / 2) * 2
  r.resolution_percentage = 100
  r.film_transparent = true
  r.image_settings.file_format = 'PNG'
  r.image_settings.color_mode = 'RGBA'
  engine(samples)
}

export function engine(samples) {
  const r = C.scene.render
  r.engine = 'CYCLES'
  C.scene.cycles.device = 'GPU'
  C.scene.cycles.samples = samples
  C.scene.cycles.use_denoising = true
  C.scene.cycles.film_transparent_glass = true
  C.scene.view_settings.view_transform = 'AgX'
  C.scene.view_settings.look = 'AgX - Medium High Contrast'
}

/** Warm lamp key, cool fill, hot rim: the same bar light on every sprite. */
export function barLight(k = 1) {
  world('#1b2f2a', 0.55)
  area([-2.6, -3.6, 4.2], [0, 0, 0.7], 2.2, 300 * k, '#ffd9a0')
  area([3.6, -3.0, 1.4], [0, 0, 0.7], 2.6, 70 * k, '#9fd8d0')
  area([2.6, 2.6, 3.0], [0, 0, 0.8], 1.4, 260 * k, '#ff7a4d')
  area([-2.8, 2.4, 2.4], [0, 0, 0.8], 1.2, 160 * k, '#ffc27a')
}
