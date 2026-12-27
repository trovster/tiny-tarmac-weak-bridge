import { MATERIALS, metres, SQUARE } from './Bridge.ts'
import type { Beam, Point } from './Bridge.ts'
import type { Level } from './Levels.ts'

/** Metres, tonnes, seconds and kilonewtons. The step is fixed, so the same bridge always does the same thing. */
export const STEP = 1 / 960, WHEELBASE = 4.6
/** How far a truck sinks on its springs, standing still (m). */
export const SAG = 9.81 / 90
/** How far back the first truck is when everything starts to move (m): long enough for the bridge to settle before it gets there. */
const RUN = 10
const G = 9.81, SPEED = 4.5, GRIP = 0.85, SPACING = 9.2, SPRING = 90
export interface Joint { at: Point; x: number; y: number; vx: number; vy: number; fx: number; fy: number; mass: number; fixed: boolean }
export interface Member { beam: Beam; a: Joint; b: Joint; length: number; k: number; c: number; strength: number; /** Pulling is above 0, pushing below. */ force: number; /** The most it has carried, as a share of its strength. */ worst: number; broken: boolean }
export interface Axle { x: number; y: number; vx: number; vy: number; fx: number; fy: number; mass: number; grounded: boolean; wet: boolean }
export interface Truck { rear: Axle; front: Axle; across: boolean }
export type CrossingEvent = { type: 'snap'; member: Member } | { type: 'splash'; x: number; y: number; big: boolean } | { type: 'across' } | { type: 'lost'; why: 'fell' | 'stuck' }

/** A bridge with a truck on it. Draws nothing. */
export class Crossing {
  readonly level: Level
  readonly joints: Joint[] = []
  readonly members: Member[] = []
  trucks: Truck[] = []
  events: CrossingEvent[] = []
  phase: 'crossing' | 'across' | 'lost' = 'crossing'
  time = 0
  /** How much further back the trucks are (m), to bring them in from off the screen. Nothing else moves until they have done this, so it can't change what happens. */
  away = 0
  private furthest = -Infinity
  private stuck = 0

  constructor(level: Level, beams: readonly Beam[]) {
    this.level = level
    const known = new Map<string, Joint>()
    const joint = (at: Point) => {
      let j = known.get(String(at))
      if (!j) { known.set(String(at), j = { at, x: at[0] * SQUARE, y: at[1] * SQUARE, vx: 0, vy: 0, fx: 0, fy: 0, mass: 0.15, fixed: level.bolts.some(b => b[0] === at[0] && b[1] === at[1]) }); this.joints.push(j) }
      return j
    }
    // Always in the same order, however it was built.
    for (const beam of [...beams].sort((p, q) => key(p) < key(q) ? -1 : 1)) {
      const { strength, give, mass } = MATERIALS[beam.m], length = metres(beam.a, beam.b), [a, b] = ends(beam).map(joint), k = strength / (give * length)
      a.mass += mass * length / 2; b.mass += mass * length / 2
      this.members.push({ beam, a, b, length, k, c: 0, strength, force: 0, worst: 0, broken: false })
    }
    for (const m of this.members) m.c = 0.4 * Math.sqrt(m.k * Math.min(m.a.mass, m.b.mass))
    this.again()
  }
  /** Puts the trucks back to the start, and leaves the bridge as it is. */
  again() {
    const { level } = this, axle = (x: number, mass: number): Axle => ({ x, y: level.ground[0][2] * SQUARE - SAG, vx: pace(-RUN), vy: 0, fx: 0, fy: 0, mass, grounded: true, wet: false })
    this.trucks = Array.from({ length: level.trucks }, (_, i) => ({ front: axle(-RUN - i * SPACING, level.weight * 0.45), rear: axle(-RUN - WHEELBASE - i * SPACING, level.weight * 0.55), across: false }))
    this.phase = 'crossing'; this.furthest = -Infinity; this.stuck = 0
  }
  get broken() { return this.members.filter(m => m.broken) }
  /** The beam nearest to breaking now, as a share of its strength. */
  get strain() { return this.members.reduce((most, m) => m.broken ? most : Math.max(most, Math.abs(m.force) / m.strength), 0) }

  step() {
    if (this.away > 0) { this.away = Math.max(0, this.away - pace(-RUN - this.away) * STEP); return }
    const { level, joints } = this, settled = Math.min(1, this.time / 0.7)
    this.time += STEP
    for (const j of joints) { j.fx = -j.vx * j.mass * 0.4; j.fy = -j.mass * G * settled - j.vy * j.mass * 0.4 }
    for (const m of this.members) if (!m.broken) this.pull(m)
    for (const t of this.trucks) this.drive(t)
    for (const j of joints) if (!j.fixed) this.move(j, 1)
    for (const t of this.trucks) for (const e of [t.rear, t.front]) {
      this.move(e, 3)
      if (!e.wet && e.y < level.water * SQUARE) { e.wet = true; this.events.push({ type: 'splash', x: e.x, y: level.water * SQUARE, big: true }) }
    }
    if (this.phase === 'crossing') this.judge()
  }
  private pull(m: Member) {
    const { a, b } = m, dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1e-6, ux = dx / l, uy = dy / l
    let f = m.k * (l - m.length) + m.c * ((b.vx - a.vx) * ux + (b.vy - a.vy) * uy)
    if (m.beam.m === 'cable' && (l < m.length || f < 0)) f = 0
    m.force += (f - m.force) * 0.06 // smoothed over about 20 steps, so a rattle breaks nothing
    a.fx += f * ux; a.fy += f * uy; b.fx -= f * ux; b.fy -= f * uy
    const load = Math.abs(m.force) / m.strength
    if (load > m.worst) m.worst = load
    if (load > 1) { m.broken = true; m.force = 0; this.events.push({ type: 'snap', member: m }) }
  }
  private drive({ rear, front }: Truck) {
    const dx = front.x - rear.x, dy = front.y - rear.y, l = Math.hypot(dx, dy) || 1e-6, ux = dx / l, uy = dy / l
    const k = 900 * rear.mass, f = k * (l - WHEELBASE) + 14 * rear.mass * ((front.vx - rear.vx) * ux + (front.vy - rear.vy) * uy)
    rear.fx = f * ux; rear.fy = f * uy - rear.mass * G; front.fx = -f * ux; front.fy = -f * uy - front.mass * G
    for (const e of [rear, front]) this.roll(e)
  }
  /** What an axle is standing on pushes it up, and is pushed down and back by it. */
  private roll(e: Axle) {
    let top = -Infinity, on: Member | undefined, slope = 0, t = 0
    for (const [from, to, y] of this.level.ground) if (e.x >= from * SQUARE - 0.01 && e.x <= to * SQUARE + 0.01 && e.y > y * SQUARE - 0.9) top = y * SQUARE
    for (const m of this.members) {
      if (m.broken || m.beam.m !== 'road') continue
      const [l, r] = m.a.x < m.b.x ? [m.a, m.b] : [m.b, m.a]
      if (e.x < l.x || e.x > r.x || r.x - l.x < 0.2) continue
      const s = (e.x - l.x) / (r.x - l.x), y = l.y + (r.y - l.y) * s
      if (y > top && e.y > y - 0.9) { top = y; on = m; t = m.a === l ? s : 1 - s; slope = (r.y - l.y) / (r.x - l.x) }
    }
    e.grounded = e.y <= top + 0.05
    if (e.y >= top) return
    const n = Math.hypot(1, slope), nx = -slope / n, ny = 1 / n, a = on?.a, b = on?.b
    const sx = a && b ? a.vx + (b.vx - a.vx) * t : 0, sy = a && b ? a.vy + (b.vy - a.vy) * t : 0, rx = e.vx - sx, ry = e.vy - sy
    const push = Math.max(0, e.mass * (SPRING * (top - e.y) * ny - 11 * (rx * nx + ry * ny)))
    const want = this.phase !== 'lost' ? pace(this.trucks[0].front.x) : 0, most = Math.min(push * GRIP, e.mass * 6), grip = Math.max(-most, Math.min(most, (want - (rx * ny - ry * nx)) * e.mass * 5))
    const fx = push * nx + grip * ny, fy = push * ny - grip * nx
    e.fx += fx; e.fy += fy
    if (a && b) { a.fx -= fx * (1 - t); a.fy -= fy * (1 - t); b.fx -= fx * t; b.fy -= fy * t }
  }
  private move(o: Joint | Axle, float: number) {
    const { ground, water, bed } = this.level
    o.vx += o.fx / o.mass * STEP; o.vy += o.fy / o.mass * STEP
    if (o.y < water * SQUARE) { const k = 1 - float * STEP; o.vx *= k; o.vy *= k; o.vy += G * 0.35 * STEP }
    o.x += o.vx * STEP; o.y += o.vy * STEP
    for (const [from, to, y] of ground) if (o.y < y * SQUARE - 0.9 && o.x > from * SQUARE && o.x < to * SQUARE) { // it has gone into the side of a bank
      const left = o.x - from * SQUARE, right = to * SQUARE - o.x
      o.x = left < right ? from * SQUARE : to * SQUARE; o.vx = 0
    }
    if (o.y < bed * SQUARE) { o.y = bed * SQUARE; o.vy = Math.abs(o.vy) * 0.1; o.vx *= 0.99 }
  }
  private judge() {
    const { level, trucks } = this, low = Math.min(...level.ground.map(g => g[2])) * SQUARE - 3, far = level.width * SQUARE + 1
    const lose = (why: 'fell' | 'stuck') => { this.phase = 'lost'; this.events.push({ type: 'lost', why }) }
    for (const t of trucks) {
      if (Math.min(t.rear.y, t.front.y) < low) return lose('fell')
      t.across ||= t.rear.x > far && t.rear.y > level.ground.at(-1)![2] * SQUARE - 0.5
    }
    if (trucks.every(t => t.across)) { this.phase = 'across'; this.events.push({ type: 'across' }); return }
    const got = trucks.reduce((sum, t) => sum + t.rear.x, 0)
    if (got > this.furthest + 0.3) { this.furthest = got; this.stuck = 0 } else if ((this.stuck += STEP) > 3) lose('stuck')
  }
}
/** How fast they all go when the first is at `x`: quicker down the road, and steady before the bridge. */
const pace = (x: number) => Math.min(10, Math.sqrt(SPEED ** 2 + 5 * Math.max(0, -x - 6)))
/** Left to right, whichever way it was dragged. */
const ends = ({ a, b }: Beam) => a[0] < b[0] || a[0] === b[0] && a[1] < b[1] ? [a, b] : [b, a]
const key = (beam: Beam) => `${ends(beam).flat().map(n => 100 + n)},${beam.m}`

export interface Outcome { across: boolean; why?: 'fell' | 'stuck'; broken: number; strain: number }
/** Sends the trucks without drawing anything. */
export function send(level: Level, beams: readonly Beam[], most = 60): Outcome {
  const c = new Crossing(level, beams)
  let why: Outcome['why']
  while (c.phase === 'crossing' && c.time < most) { c.step(); for (const e of c.events.splice(0)) if (e.type === 'lost') why = e.why }
  return { across: c.phase === 'across', why, broken: c.broken.length, strain: Math.max(0, ...c.members.map(m => m.worst)) }
}
