import { AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, Plane, Points, PointsMaterial, Vector3 } from 'three'
import type { Material as Surface, Scene } from 'three'
import { CLEAR, COLOURS, FLEET, narrowboat } from '../Boats.ts'
import { CREAM, DARK, FLOOR, house, STEEL, STONE, truck, words, YELLOW } from '../models.ts'
import { Batch, flat, seeded, shade, snow, snowy } from '../Shapes.ts'
import type { Colour } from '../Shapes.ts'
import { Bridge, same, SQUARE } from './Bridge.ts'
import type { Beam, Material, Point } from './Bridge.ts'
import { SAG } from './Crossing.ts'
import type { Crossing, Member } from './Crossing.ts'
import type { Level, Load } from './Levels.ts'
import type { Light } from './Mood.ts'
import { Puffs } from './Puffs.ts'

/** The two sides of a bridge stand this far from the middle of the road (m). The grid is drawn on the nearer one. */
export const SIDE = 1.95
const CUT = 4.2, BACK = -46, BEND = 14, DEEP = 60, ROAD = 0x50525c, TIMBER = 0xc48f52, IRON = 0x5b7fa6
const OK = new Color(0x3fbf5f), WARN = new Color(0xffb020), DANGER = new Color(0xff2f22), GHOST = new Color(0xffffff)

/** A beam 1 m long, from x = 0. Its length is stretched to fit, so nothing on it may depend on that. */
const SHAPES: Record<Material, () => BufferGeometry> = {
  road: () => {
    const b = new Batch()
    b.box(ROAD, 1, 0.16, SIDE * 2 - 0.1, { x: 0.5, y: -0.16 }).box(0x7a5a3c, 1, 0.16, SIDE * 2 + 0.24, { x: 0.5, y: -0.34 })
    for (const s of [-1, 1]) b.box(CREAM, 1, 0.12, 0.12, { x: 0.5, y: -0.06, z: s * (SIDE + 0.02) })
    return b.box(CREAM, 0.4, 0.012, 0.16, { x: 0.5 }).geometry()
  },
  timber: () => pair(b => b.box(TIMBER, 1, 0.3, 0.24, { x: 0.5, y: -0.15 }).box(shade(TIMBER, 1.3), 1, 0.07, 0.26, { x: 0.5, y: 0.05 }).box(shade(TIMBER, 0.72), 1, 0.03, 0.26, { x: 0.5, y: -0.06 })),
  steel: () => pair(b => b.box(IRON, 1, 0.1, 0.34, { x: 0.5, y: 0.1 }).box(IRON, 1, 0.1, 0.34, { x: 0.5, y: -0.2 }).box(shade(IRON, 0.7), 1, 0.3, 0.1, { x: 0.5, y: -0.12 })),
  cable: () => pair(b => b.box(0x33353e, 1, 0.12, 0.12, { x: 0.5, y: -0.06 }).box(0x8b8f9b, 1, 0.03, 0.13, { x: 0.5, y: 0.01 })),
}
function pair(add: (b: Batch) => void) { const b = new Batch(); for (const z of [-SIDE, SIDE]) { b.offset = { z }; add(b) } return b.geometry() }
const known = new Map<Material, BufferGeometry>()
const shapeOf = (m: Material) => { let g = known.get(m); if (!g) known.set(m, g = SHAPES[m]()); return g }

/** One beam. Its colour can be pushed towards green, amber or red by the load on it. */
class Stick {
  readonly mesh: Mesh<BufferGeometry, MeshLambertMaterial>
  constructor(m: Material, clear = 1) {
    this.mesh = new Mesh(shapeOf(m), new MeshLambertMaterial({ vertexColors: true, transparent: clear < 1, opacity: clear }))
    this.mesh.castShadow = clear === 1; this.mesh.receiveShadow = true
  }
  lie(ax: number, ay: number, bx: number, by: number) {
    if (bx < ax) [ax, ay, bx, by] = [bx, by, ax, ay]
    const { mesh } = this
    mesh.position.set(ax, ay, 0); mesh.rotation.z = Math.atan2(by - ay, bx - ax); mesh.scale.x = Math.max(0.01, Math.hypot(bx - ax, by - ay))
    return this
  }
  tint(colour: Color, by: number) { this.mesh.material.color.setScalar(1 - by * 0.75); this.mesh.material.emissive.copy(colour).multiplyScalar(by * 0.8) }
  /** `load` is a share of what would break it. */
  strain(load: number, time: number) {
    if (load < 0.45) shading.copy(OK).lerp(WARN, load / 0.45); else shading.copy(WARN).lerp(DANGER, Math.min(1, (load - 0.45) / 0.35))
    this.tint(shading, Math.min(1, 0.25 + load * 0.9) * (load > 0.85 ? 0.8 + Math.sin(time * 26) * 0.2 : 1))
  }
  remove() { this.mesh.removeFromParent(); this.mesh.material.dispose() }
}
const shading = new Color()

/** What a truck carries. In the truck's own directions: z is forwards, and the bed is 5.3 m long. */
function cargo(load: Load) {
  const b = new Batch(), y = FLOOR
  if (load === 'parcels' || load === 'presents') {
    const paint = load === 'presents' ? [0xd8372f, 0x2f8f56, 0xf3ead6, 0xf0b52f] : [0xd29a5b, 0x3fae9a, 0xe8743b, 0x8a6fd6, 0xf0b52f, 0x4f9fd8]
    ;[[-0.7, -2.8, 0, 1.3], [0.7, -2.8, 0, 1.2], [-0.7, -1.4, 0, 1.3], [0.7, -1.3, 0, 1.4], [-0.65, 0.2, 0, 1.5], [0.75, 0.3, 0, 1.2], [0, -2.1, 1.3, 1.3], [0.1, -0.5, 1.4, 1.5], [-0.3, -1.3, 2.8, 1]].forEach(([x, z, up, s], i) => {
      const c = paint[i % paint.length]
      b.box(c, s, s, s, { x, y: y + up, z }).box(load === 'presents' ? YELLOW : shade(c, 1.4), s + 0.03, s + 0.02, 0.2, { x, y: y + up, z })
      if (load === 'presents') b.box(YELLOW, 0.2, s + 0.02, s + 0.03, { x, y: y + up, z })
    })
  } else if (load === 'logs' || load === 'pipes') {
    const r = load === 'logs' ? 0.42 : 0.62, rows = load === 'logs' ? [3, 2, 1] : [2, 1]
    rows.forEach((n, up) => { for (let i = 0; i < n; i++) {
      const at = { x: (i - (n - 1) / 2) * r * 2.02, y: y + r + up * r * 1.74, z: -3.6, rx: Math.PI / 2 }, c = load === 'logs' ? shade(0x7d5736, 0.9 + (i + up) % 3 * 0.1) : shade(0xb9b4aa, 0.95 + (i + up) % 2 * 0.1)
      b.cylinder(c, r, 4.9, at, 12).cylinder(load === 'logs' ? 0xe2bd85 : 0x3b3c44, r * 0.8, 4.94, { ...at, z: -3.62 }, 12)
    } })
    for (const z of [-2.6, -0.2]) for (const s of [-1, 1]) b.box(DARK, 0.1, 1.9, 0.14, { x: s * 1.36, y, z })
  } else if (load === 'boulder') {
    b.blob(0x8d8a94, 1.5, { x: 0, y: y + 1.35, z: -1.2, sx: 0.92, sz: 1.35, ry: 0.4 }).blob(0x9c99a4, 0.6, { x: 0.5, y: y + 0.5, z: -3.1 })
    b.box(YELLOW, 2.7, 0.08, 0.2, { y: y + 2.72, z: -1.4 }).box(YELLOW, 0.08, 2.4, 0.2, { x: -1.4, y: y + 0.3, z: -1.4 }).box(YELLOW, 0.08, 2.4, 0.2, { x: 1.4, y: y + 0.3, z: -1.4 })
  }
  return b.geometry()
}

interface Loose { mesh: Mesh; vx: number; vy: number; spin: number; age: number; wet: boolean }
/** Everything that is drawn. It follows the bridge and the crossing, and never changes them. */
export class Valley {
  readonly puffs = new Puffs()
  private light: Light
  private level!: Level
  private land = new Group()
  private bridge = new Group()
  private plan = new Group()
  private grid = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, depthTest: false }))
  private reach = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false }))
  private joints = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false }))
  private ring = new Mesh(new Batch().disc(DARK, 0.62, 0, 0, 0, 20).disc(0xffffff, 0.5, 0, 0, 0.01, 20).disc(DARK, 0.3, 0, 0, 0.02, 20).geometry().rotateX(Math.PI / 2), new MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false }))
  private ghost?: Stick
  private ghostKind?: Material
  private sticks = new Map<Beam | Member, Stick>()
  private trucks: Group[] = []
  private loose: Loose[] = []
  private streaks?: Mesh
  /** On the wide rivers, whatever is coming down it: which of the fleet, the way it goes, how far along it is (m), and how long until the next (s). */
  private boat?: Group
  private craft = FLEET[0]
  private course = new CatmullRomCurve3()
  private sailed = 0
  private next = 0
  private town = new MeshBasicMaterial({ vertexColors: true })
  private lamps = new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0 })
  private beams = new MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending })
  private flakes: Points<BufferGeometry, PointsMaterial>
  private ground = snowy()
  private metal = flat()
  /** The front of the valley is cut away, so it cuts off a boat that sails through it too. */
  private front = [new Plane(new Vector3(0, 0, -1), CUT - 0.6)]
  private hull = Object.assign(snowy(), { side: DoubleSide, clippingPlanes: this.front })
  private foam = new MeshBasicMaterial({ color: 0xe6f7f5, transparent: true, opacity: 0.38, depthWrite: false, clippingPlanes: this.front })

  constructor(scene: Scene, light: Light) {
    this.light = light
    const g = new BufferGeometry(), rand = seeded(4), n = 700, at = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) at.set([(rand() - 0.5) * 90, rand() * 50 - 22, -16 + rand() * 24], i * 3)
    g.setAttribute('position', new BufferAttribute(at, 3))
    this.flakes = new Points(g, new PointsMaterial({ color: 0xffffff, size: 0.24, transparent: true, opacity: 0 })); this.flakes.frustumCulled = false
    for (const [i, m] of [this.grid, this.reach, this.joints, this.ring].entries()) { m.position.z = SIDE + 0.3; m.renderOrder = 5 + i; m.frustumCulled = false }
    this.plan.add(this.grid, this.reach, this.joints, this.ring); this.ring.visible = false
    scene.add(this.land, this.bridge, this.plan, this.flakes, this.puffs.mesh)
  }

  /** Draws a level, with nothing built. */
  open(level: Level, index: number) {
    this.level = level
    for (const m of [...this.land.children]) { m.removeFromParent(); m.traverse(o => { if (o instanceof Mesh) o.geometry.dispose() }) }
    this.clear()
    const b = new Batch(), sky = new Batch(), lit = new Batch(), rand = seeded(31 + index * 7), W = level.width * SQUARE, water = level.water * SQUARE, bed = level.bed * SQUARE
    const place = (m: Mesh) => { this.land.add(m); return m }
    // Hills, each row paler than the one in front, and a village along the top of one.
    const white = level.mood === 4
    for (const [z, green, base, tall] of [[-110, 0xd9c9a6, 10, 7], [-84, 0xb9bd8c, 4, 6], [-62, 0x97ad74, -0.5, 4]] as const) {
      const colour = white ? shade(0xf4f6fb, 1 - (z + 110) * 0.003) : green
      const step = 3, phase = rand() * 9, h = (x: number) => base + (Math.sin(x * 0.06 + phase) + Math.sin(x * 0.023 + phase * 2) * 1.4 + 1.6) * tall / 3
      const top: [number, number][] = []
      for (let x = -150; x <= 180; x += step) top.push([x, -h(x)])
      sky.add(new Batch().poly(colour, [[-150, 90], ...top, [180, 90]]).geometry().rotateX(Math.PI / 2), colour, { z })
      // Just behind the hill, so that it hides where they stand.
      if (z === -84) for (let x = -60; x < W + 60; x += 11 + rand() * 12) house(sky, lit, { x, y: Math.min(h(x - 3.5), h(x + 3.5)) - 0.2, z: z - 4 }, rand, true, white)
    }
    for (const [from, to, y] of level.ground) this.bank(b, lit, from, to, y * SQUARE, rand)
    this.signs(level)
    // The river, and what is under it. The front is cut away.
    b.box(0x5d6f68, W + 2, DEEP, CUT - BACK - 0.4, { x: W / 2, y: bed - DEEP, z: (CUT + BACK) / 2 - 0.2 })
    for (let i = 0; i < level.width * 1.6; i++) b.blob(shade(0x7b8580, 0.8 + rand() * 0.4), 0.3 + rand() * 0.8, { x: rand() * W, y: bed, z: CUT - 0.8 - rand() * 3, sy: 0.6 })
    const river = place(new Batch().box(0x3f93a8, W + 0.1, water - bed, CUT - BACK - 0.6, { x: W / 2, y: bed, z: (CUT + BACK) / 2 - 0.3 }).mesh(new MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false }), false))
    river.renderOrder = 1
    const s = new Batch()
    for (let i = 0; i < level.width * 7; i++) { const w = 0.8 + rand() * 2.6; s.quad(i % 3 ? 0x8fd0d8 : 0xe6f7f5, w, 0.12, w / 2 + rand() * (W - w), BACK + rand() * (CUT - BACK - 1), 0) }
    this.streaks = place(s.mesh(new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false }), false)); this.streaks.position.y = water + 0.03; this.streaks.renderOrder = 2; this.streaks.castShadow = this.streaks.receiveShadow = false
    for (const [x, y] of level.piers) {
      const top = y * SQUARE - 0.3, h = top - bed
      b.taper(STONE, 2, h, 5.4, 1.3, 4.7, { x: x * SQUARE, y: bed }).box(shade(STONE, 1.12), 1.6, 0.3, 5, { x: x * SQUARE, y: top })
      for (let k = 1; k < h; k += 1) b.box(shade(STONE, 0.82), 1.98 - k / h * 0.6, 0.06, 5.44 - k / h * 0.66, { x: x * SQUARE, y: bed + k })
    }
    for (const [x, y] of level.pylons) {
      const foot = level.ground.find(([from, to]) => from === x || to === x)![2] * SQUARE, h = y * SQUARE - foot + 0.4
      for (const z of [-SIDE - 0.25, SIDE + 0.05]) for (let k = 0; k < h; k += 1) b.box(Math.floor(k) % 2 ? 0xe9e2d2 : 0xd8433a, 0.55, Math.min(1, h - k), 0.4, { x: x * SQUARE + (x ? 0.3 : -0.3), y: foot + k, z })
      b.box(0xd8433a, 0.5, 0.45, SIDE * 2 + 0.7, { x: x * SQUARE + (x ? 0.3 : -0.3), y: foot + h, z: -0.1 })
    }
    this.boat = undefined
    if (level.clear) { b.offset = { x: W / 2, y: water, z: -1.5, ry: 0.35 }; narrowboat(b, 0x2f5d50, 0xb93a32, 0.8); b.offset = undefined }
    else if (level.width >= 10) {
      // Round the bend at the back, from behind the bank, then between whatever is in the river and the far side.
      place(new Batch().quad(0x4a8b99, W + 40, BEND, W / 2, BACK - BEND / 2 + 0.4, water - 0.02).mesh(this.metal, false))
      const x = (Math.max(0, ...level.piers.map(p => p[0] + 1), ...level.ground.slice(1, -1).map(g => g[1])) * SQUARE + W) / 2, way = [[W + 12, BACK - 8], [W + 2, BACK - 7.5], [x + 3, BACK - 1], [x, BACK + 16], [x, CUT - 8], [x, CUT + 16]]
      this.course = new CatmullRomCurve3(way.map(([x, z]) => new Vector3(x, water, z)))
      this.boat = new Group(); this.land.add(this.boat); this.sailed = 0; this.next = 4 + Math.random() * 8
    }
    place(b.mesh(this.ground)); place(sky.mesh(this.town, false)); place(lit.mesh(this.lamps, false))
    for (const m of this.land.children) if (m instanceof Mesh && (m.material === this.town || m.material === this.lamps)) m.castShadow = m.receiveShadow = false
    // The grid.
    const dots = new Batch(), bridge = new Bridge(level)
    for (let x = 0; x <= level.width; x++) for (let y = level.low; y <= level.high; y++) if (bridge.open([x, y])) dots.box(0xffffff, 0.34, 0.07, 0.01, { x: x * SQUARE, y: y * SQUARE - 0.035 }).box(0xffffff, 0.07, 0.34, 0.01, { x: x * SQUARE, y: y * SQUARE - 0.17 })
    if (level.clear) {
      const [l, d, r, t] = level.clear.map(n => n * SQUARE), low = Math.max(d, water)
      for (let x = l + 0.6; x < r - 0.4; x += 1.2) dots.box(YELLOW, 0.7, 0.13, 0.01, { x, y: t - 0.75 })
      for (let y = low + 0.3; y < t - 1; y += 1.2) for (const x of [l + 0.35, r - 0.35]) dots.box(YELLOW, 0.13, 0.7, 0.01, { x, y })
    }
    this.swap(this.grid, dots)
    this.light.set(level.mood, W / 2, true)
  }
  private swap(m: Mesh, b: Batch) { m.geometry.dispose(); m.geometry = b.geometry() }

  /** A piece of land with its front cut away, a road over the top, and trees behind. */
  private bank(b: Batch, lit: Batch, from: number, to: number, y: number, rand: () => number) {
    const l = Math.max(-70, from * SQUARE), r = Math.min(this.level.width * SQUARE + 70, to * SQUARE), w = r - l, x = (l + r) / 2, z = (CUT + BACK) / 2, d = CUT - BACK, small = w < 20
    b.box(0x9a6f4e, w, DEEP, d, { x, y: y - DEEP - 0.5, z }).box(0x7fa650, w + 0.1, 0.5, d + 0.1, { x, y: y - 0.5, z })
    let down = 1.7
    for (const c of [0x86603f, 0xa87d58, 0x7c5a44, 0x93705a, 0x6f5342]) { const h = 0.7 + rand() * 1.4; b.box(c, w + 0.06, h, d + 0.06, { x, y: y - down - h, z }); down += h + 0.8 + rand() * 1.6 }
    for (let i = 0; i < w * 0.6; i++) b.box(shade(0xb99372, 0.8 + rand() * 0.4), 0.3 + rand() * 0.6, 0.2 + rand() * 0.3, 0.1, { x: l + 0.5 + rand() * (w - 1), y: y - 1 - rand() * 12, z: CUT })
    // Stone where the bridge sits, then the road.
    for (const s of [from * SQUARE, to * SQUARE]) if (Math.abs(s) < 300) {
      const e = s === l ? 1 : -1
      b.box(STONE, 1.5, 1.1, SIDE * 2 + 0.9, { x: s + e * 0.73, y: y - 1.12 }).box(shade(STONE, 0.85), 1.1, 5, SIDE * 2 + 0.5, { x: s + e * 0.52, y: y - 6 })
    }
    b.box(ROAD, w, 0.06, SIDE * 2 - 0.1, { x, y: y - 0.05 })
    for (const s of [-1, 1]) b.box(0xcfc4b0, w, 0.14, 0.24, { x, y: y - 0.06, z: s * (SIDE + 0.05) })
    for (let u = l + 1.6; u < r - 1; u += 3.2) b.box(CREAM, 1.5, 0.012, 0.16, { x: u, y: y + 0.01 })
    const homes = small ? [] : [0, 1].map(k => [l > 0 ? l + 8 + k * 13 + rand() * 3 : r - 10 - k * 13 - rand() * 3, -12 - rand() * 4])
    for (const [u, v] of homes) house(b, lit, { x: u, y, z: v }, rand)
    for (let i = 0; i < (small ? 3 : w * 0.34); i++) {
      const u = l + 1.4 + rand() * (w - 2.8), v = small ? -4.5 - rand() * 3 : -5 - rand() * 34, s = 0.8 + rand() * 0.7, c = [0x5f9145, 0x76a24c, 0x4f8250][Math.floor(rand() * 3)]
      if (homes.some(([x, z]) => Math.abs(u - x) < 6.5 && v > z - 4)) continue // not in a house, or in front of one
      if (rand() < 0.3) { b.cylinder(0x6b5140, 0.2 * s, 1.2 * s, { x: u, y, z: v }, 6).cone(shade(c, 0.8), 1.5 * s, 2.6 * s, { x: u, y: y + s, z: v }, 8).cone(shade(c, 0.95), 1.1 * s, 2.2 * s, { x: u, y: y + 2.6 * s, z: v }, 8); continue }
      b.cylinder(0x6b5140, 0.22 * s, 2.2 * s, { x: u, y, z: v }, 6).blob(c, 1.5 * s, { x: u, y: y + 3 * s, z: v }).blob(shade(c, 1.15), 1 * s, { x: u - 0.6 * s, y: y + 3.9 * s, z: v + 0.4 }).blob(shade(c, 1.25), 0.7 * s, { x: u + 0.8 * s, y: y + 3.6 * s, z: v + 0.6 })
    }
    for (let i = 0; i < w * 0.5; i++) b.blob(shade(0x86ad55, 0.85 + rand() * 0.4), 0.18 + rand() * 0.3, { x: l + rand() * w, y, z: rand() < 0.5 ? CUT - 0.5 - rand() : -3 - rand() * 3 })
  }
  /** The sign that the game is named after, with the weight of this level's truck. */
  private signs({ weight, ground }: Level) {
    const g = new Group(), b = new Batch(), y = 0; g.name = 'sign'
    b.cylinder(0x9aa0a8, 0.09, 4.4, { y }, 8).box(0xffffff, 3, 1.3, 0.1, { y: y + 2, z: 0.1 }).box(DARK, 2.84, 1.14, 0.1, { y: y + 2.08, z: 0.12 }).box(0xffffff, 2.72, 1.02, 0.1, { y: y + 2.14, z: 0.14 })
    const disc = (c: Colour, r: number, z: number) => b.add(new Batch().disc(c, r, 0, 0, 0, 28).geometry(), c, { y: y + 4.4, z, rx: Math.PI / 2 })
    disc(0xffffff, 1.12, 0.12); disc(0xd8261c, 1.05, 0.14); disc(0xffffff, 0.76, 0.16)
    const name = words('WEAK BRIDGE', '#1d1e23', 2.6); name.position.set(0, y + 2.65, 0.26)
    const tons = words(`${weight}T`, '#1d1e23', weight > 9 ? 1.3 : 1); tons.position.set(0, y + 4.4, 0.2)
    g.add(b.mesh(this.metal), name, tons); g.position.set(-5.2, ground[0][2] * SQUARE, -3.4); this.land.add(g)
  }
  private sail(dt: number, time: number) {
    const { boat, course } = this
    if (!boat || (this.next -= dt) > 0) return
    if (!boat.children.length) this.launch(boat)
    const u = (this.sailed += dt * this.craft.speed) / course.getLength()
    if (u >= 1) { for (const m of [...boat.children]) { m.removeFromParent(); (m as Mesh).geometry.dispose() } this.sailed = 0; this.next = 20 + Math.random() * 25; return }
    const to = course.getTangentAt(u)
    course.getPointAt(u, boat.position); boat.position.y += Math.sin(time * 1.7) * 0.04; boat.rotation.y = Math.atan2(to.x, to.z); boat.rotation.z = Math.sin(time * 1.1) * 0.02
  }
  /** Picks one that isn't the same as the last, and that will go under what has been built. */
  private launch(boat: Group) {
    const { x, y } = this.course.points.at(-1)!, over = [...this.sticks.keys()].map(k => 'beam' in k ? k.beam : k).filter(({ a, b }) => Math.min(a[0], b[0]) * SQUARE < x + 2.5 && Math.max(a[0], b[0]) * SQUARE > x - 2.5)
    // ponytail: only looks as it sets off, so a beam put in low after that can still clip a tall one
    const room = Math.min(0, ...over.flatMap(({ a, b }) => [a[1], b[1]])) * SQUARE - CLEAR - y, fits = FLEET.filter(c => c !== this.craft && c.tall < room), b = new Batch(), wake = new Batch()
    this.craft = fits[Math.floor(Math.random() * fits.length)]
    const { long } = this.craft; this.craft.build(b, COLOURS[Math.floor(Math.random() * COLOURS.length)])
    for (const s of [-1, 1]) wake.poly(0xffffff, [[0, long / 2], [s * 3.2, -long / 2 - 3], [s * 3.05, -long / 2 - 3], [s * 0.7, long / 2 - 0.9]], { y: 0.06 })
    const trail = wake.mesh(this.foam, false); trail.renderOrder = 2; trail.receiveShadow = false
    boat.add(b.mesh(this.hull), trail)
  }

  private clear() {
    for (const s of this.sticks.values()) s.remove()
    for (const t of this.trucks) t.removeFromParent()
    for (const l of this.loose) this.drop(l)
    this.sticks.clear(); this.trucks = []; this.loose = []; this.aim()
  }
  private drop(l: Loose) { l.mesh.removeFromParent(); (l.mesh.material as Surface).dispose() }

  /** Draws the design, ready to be changed. `snapped` are the beams that broke last time. */
  build(bridge: Bridge, snapped: readonly Beam[] = []) {
    this.clear(); this.plan.visible = true
    for (const beam of bridge.beams) {
      const s = new Stick(beam.m).lie(beam.a[0] * SQUARE, beam.a[1] * SQUARE, beam.b[0] * SQUARE, beam.b[1] * SQUARE)
      if (snapped.some(b => b.m === beam.m && same(b.a, beam.a) && same(b.b, beam.b))) s.tint(DANGER, 0.85)
      this.sticks.set(beam, s); this.bridge.add(s.mesh)
    }
    const b = new Batch(), dot = (p: Point, c: Colour, r: number, z: number) => b.add(new Batch().disc(c, r, 0, 0, 0, 16).geometry(), c, { x: p[0] * SQUARE, y: p[1] * SQUARE, z, rx: Math.PI / 2 })
    for (const p of bridge.joints) { const bolt = bridge.isBolt(p); dot(p, DARK, bolt ? 0.5 : 0.34, 0); dot(p, bolt ? YELLOW : CREAM, bolt ? 0.36 : 0.22, 0.01); if (bolt) dot(p, DARK, 0.13, 0.02) }
    this.swap(this.joints, b)
  }
  /** Shows the beam that is being drawn, and where else it could go. Nothing hides it. */
  aim(from?: Point, to?: Point, m: Material = 'road', could: readonly Point[] = [], bad = false) {
    if (!from) { this.ghost?.remove(); this.ghost = undefined; this.swap(this.reach, new Batch()); this.ring.visible = false; return }
    const b = new Batch()
    for (const p of could) b.add(new Batch().disc(0xffffff, 0.2, 0, 0, 0, 12).geometry(), 0xffffff, { x: p[0] * SQUARE, y: p[1] * SQUARE, rx: Math.PI / 2 })
    this.swap(this.reach, b)
    if (this.ghostKind !== m) { this.ghost?.remove(); this.ghost = undefined }
    if (!this.ghost) { this.ghost = new Stick(m, 0.78); this.ghostKind = m; this.bridge.add(this.ghost.mesh) }
    this.ghost.mesh.visible = !!to
    if (to) this.ghost.lie(from[0] * SQUARE, from[1] * SQUARE, to[0] * SQUARE, to[1] * SQUARE).tint(bad ? DANGER : GHOST, bad ? 0.9 : 0.25)
    this.point(to ?? from)
  }
  /** Rings a place on the grid. */
  point(p?: Point) { this.ring.visible = !!p; if (p) this.ring.position.set(p[0] * SQUARE, p[1] * SQUARE, SIDE + 0.3) }

  /** Takes the plan away and brings the trucks on. */
  send(run: Crossing) {
    this.clear(); this.plan.visible = false
    for (const m of run.members) { const s = new Stick(m.beam.m); this.sticks.set(m, s); this.bridge.add(s.mesh) }
    run.trucks.forEach((_, i) => {
      const colours = [this.level.colour, 0x3a78c2, 0xf0a92c], g = truck({ colour: colours[i % 3], material: this.metal }), box = new Mesh(cargo(this.level.load), this.metal), t = new Group()
      box.castShadow = box.receiveShadow = true; g.children[1].add(box); g.rotation.y = Math.PI / 2
      const cone = new Mesh(new Batch().taper(0xffffff, 0.3, 11, 0.3, 3.2, 3.4).geometry(), this.beams); cone.rotation.z = -Math.PI / 2 - 0.05; cone.position.set(3.8, 1.5, 0); cone.userData.lamp = true
      t.add(g, cone); this.trucks.push(t); this.bridge.add(t)
    })
    this.follow(run, 0, 0)
  }
  snap(m: Member) {
    const s = this.sticks.get(m)
    if (!s) return
    s.mesh.visible = false
    const { a, b } = m, [l, r] = a.x < b.x ? [a, b] : [b, a], x = (l.x + r.x) / 2, y = (l.y + r.y) / 2
    for (const [p, q, o, way] of [[l.x, l.y, l, -1], [x, y, r, 1]] as const) {
      const half = new Stick(m.beam.m); half.lie(p, q, way < 0 ? x : r.x, way < 0 ? y : r.y); half.tint(DANGER, 0.5); this.bridge.add(half.mesh)
      this.loose.push({ mesh: half.mesh, vx: o.vx * 0.5 + way * (0.6 + Math.random()), vy: o.vy * 0.5 + 1 + Math.random() * 1.5, spin: way * -(0.8 + Math.random() * 1.6), age: 0, wet: false })
    }
    for (const z of [-SIDE, SIDE]) this.puffs.burst(x, y, z, m.beam.m === 'steel' ? [0xffe08a, 0xffffff, STEEL] : [TIMBER, 0xf0d3a0, DARK], 12, 0.13, 5)
  }
  splash(x: number, y: number, size = 1) { this.puffs.burst(x, y, 0.5, [0xffffff, 0xbfe9ee, 0x7cc4d2], Math.round(42 * size), 0.34 * size, 7 * size, 14) }

  /** How far in front of its front axle a truck can be seen (m): in the dark, by its lights. */
  get nose() { return this.light.glow.value > 0.4 ? 14 : 2 }
  /** Moves everything to where the crossing says it is. */
  private follow(run: Crossing, dt: number, time: number) {
    for (const m of run.members) if (!m.broken) { const s = this.sticks.get(m)!; s.lie(m.a.x, m.a.y, m.b.x, m.b.y); s.strain(Math.abs(m.force) / m.strength, time) }
    run.trucks.forEach(({ rear, front }, i) => {
      const t = this.trucks[i], x = (rear.x + front.x) / 2 - run.away
      t.position.set(x, (rear.y + front.y) / 2 + SAG, 0); t.rotation.z = Math.atan2(front.y - rear.y, front.x - rear.x)
      if (dt && rear.grounded && rear.vx > 1 && Math.random() < dt * 7) this.puffs.add(rear.x - run.away - 1.8, rear.y + 0.4, 0.8, 0xb8b2aa, 0.16 + Math.random() * 0.2, 0.6, -1, 0.7)
    })
  }
  update(dt: number, time: number, run?: Crossing) {
    if (run) this.follow(run, dt, time)
    const water = this.level.water * SQUARE, bed = this.level.bed * SQUARE
    for (const l of this.loose) {
      l.age += dt; l.vy -= (l.wet ? 1.5 : 9.8) * dt
      if (l.wet) { l.vx *= 1 - 2 * dt; l.vy *= 1 - 3 * dt; l.spin *= 1 - 2 * dt }
      l.mesh.position.x += l.vx * dt; l.mesh.position.y = Math.max(bed + 0.2, l.mesh.position.y + l.vy * dt); if (l.mesh.position.y > bed + 0.3) l.mesh.rotation.z += l.spin * dt
      if (!l.wet && l.mesh.position.y < water) { l.wet = true; this.splash(l.mesh.position.x + 0.5, water, 0.4) }
    }
    this.puffs.update(dt)
    const { light } = this, flakes = this.flakes.geometry.attributes.position
    this.town.color.copy(light.town); this.lamps.opacity = light.glow.value; this.beams.opacity = Math.max(0, light.glow.value - 0.4) * 0.4
    for (const t of this.trucks) for (const c of t.children) if (c.userData.lamp) c.visible = this.beams.opacity > 0.02
    this.sail(dt, time)
    if (this.streaks) this.streaks.position.x = Math.sin(time * 0.5) * 0.35
    this.ring.scale.setScalar(1 + Math.sin(time * 7) * 0.09)
    this.flakes.material.opacity = snow.value * 0.9; this.flakes.visible = this.flakes.material.opacity > 0.02
    if (this.flakes.visible) {
      this.flakes.position.x = this.level.width
      for (let i = 0; i < flakes.count; i++) { const y = flakes.getY(i) - dt * (1.6 + i % 5 * 0.3); flakes.setXYZ(i, flakes.getX(i) + Math.sin(time + i) * dt * 0.5, y < -22 ? 28 : y, flakes.getZ(i)) }
      flakes.needsUpdate = true
    }
  }
  /** Where to put words about a truck. */
  over(run: Crossing) { const t = run.trucks[0]; return new Vector3((t.rear.x + t.front.x) / 2, Math.max(t.rear.y, t.front.y) + 5, SIDE) }
}
