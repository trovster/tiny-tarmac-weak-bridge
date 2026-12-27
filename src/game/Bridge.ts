import type { Level } from './Levels.ts'

/** A place on the grid, in squares of 2 m. The near bank's lip is 0,0. */
export type Point = readonly [number, number]
export type Material = 'road' | 'timber' | 'steel' | 'cable'
export interface Beam { a: Point; b: Point; m: Material }

export const SQUARE = 2
/** `reach` is the longest beam (m), `price` is £ for a metre, `strength` is what breaks it (kN), `give` how far it stretches by then, and `mass` is tonnes for a metre. */
export const MATERIALS: Record<Material, { name: string; reach: number; price: number; strength: number; give: number; mass: number }> = {
  road: { name: 'Road', reach: 4.5, price: 20, strength: 110, give: 0.02, mass: 0.11 },
  timber: { name: 'Timber', reach: 4.5, price: 10, strength: 90, give: 0.02, mass: 0.03 },
  steel: { name: 'Steel', reach: 6.4, price: 26, strength: 230, give: 0.016, mass: 0.06 },
  cable: { name: 'Cable', reach: 13, price: 6, strength: 130, give: 0.02, mass: 0.01 },
}
export const same = (p: Point, q: Point) => p[0] === q[0] && p[1] === q[1]
export const metres = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]) * SQUARE
export const costOf = (beams: readonly Beam[]) => Math.round(beams.reduce((sum, { a, b, m }) => sum + metres(a, b) * MATERIALS[m].price, 0))
/** "road 0,0 2,0 4,0; timber 0,-1 2,0" is two lengths of road and a prop. */
export const parse = (text: string): Beam[] => text.split(';').map(s => s.trim()).filter(Boolean).flatMap(line => {
  const [m, ...at] = line.split(/\s+/), points = at.map(p => p.split(',').map(Number) as unknown as Point)
  return points.slice(1).map((b, i) => ({ a: points[i], b, m: m as Material }))
})

export type Refusal = 'ground' | 'clear' | 'steep' | 'long' | 'loose' | 'money' | 'none'

/** What has been built so far, and what may be. */
export class Bridge {
  readonly level: Level
  beams: Beam[]
  private past: Beam[][] = []
  constructor(level: Level, beams: readonly Beam[] = []) { this.level = level; this.beams = beams.filter(b => !this.refuses(b.a, b.b, b.m, false)) }
  get cost() { return costOf(this.beams) }
  get canUndo() { return this.past.length > 0 }
  isBolt(p: Point) { return this.level.bolts.some(q => same(p, q)) }
  /** A beam has to start from a bolt or another beam. */
  isJoint(p: Point) { return this.isBolt(p) || this.beams.some(b => same(b.a, p) || same(b.b, p)) }
  get joints() {
    const all = new Map<string, Point>()
    for (const p of [...this.level.bolts, ...this.beams.flatMap(b => [b.a, b.b])]) all.set(String(p), p)
    return [...all.values()]
  }
  /** Whether a joint can go here: over the gap, and not in the ground or anywhere to be kept clear. */
  open(p: Point) {
    const { width, low, high } = this.level
    return this.isBolt(p) || p[0] > 0 && p[0] < width && p[1] >= low && p[1] <= high && !this.level.ground.some(([from, to, y]) => p[0] >= from && p[0] <= to && p[1] <= y) && !this.blocked(p[0], p[1])
  }
  private blocked(x: number, y: number) { const c = this.level.clear; return !!c && x > c[0] && x < c[2] && y > c[1] && y < c[3] }
  /** Why a beam can't go here, or undefined if it can. `buying` checks the budget too. */
  refuses(a: Point, b: Point, m: Material, buying = true): Refusal | undefined {
    if (same(a, b) || !this.level.materials.includes(m)) return 'none'
    if (metres(a, b) > MATERIALS[m].reach) return 'long'
    if (m === 'road' && Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]) / 2) return 'steep'
    if (!this.open(a) || !this.open(b)) return this.blocked(a[0], a[1]) || this.blocked(b[0], b[1]) ? 'clear' : 'ground'
    for (let i = 1; i < 20; i++) {
      const x = a[0] + (b[0] - a[0]) * i / 20, y = a[1] + (b[1] - a[1]) * i / 20
      if (this.level.ground.some(([from, to, top]) => x > from && x < to && y < top)) return 'ground'
      if (this.blocked(x, y)) return 'clear'
    }
    if (!buying) return
    if (!this.isJoint(a) && !this.isJoint(b)) return 'loose'
    const old = this.find(a, b)
    if (this.cost - (old ? costOf([old]) : 0) + costOf([{ a, b, m }]) > this.level.budget) return 'money'
  }
  find(a: Point, b: Point) { return this.beams.find(e => same(e.a, a) && same(e.b, b) || same(e.a, b) && same(e.b, a)) }
  private keep() { this.past.push([...this.beams]); if (this.past.length > 200) this.past.shift() }
  /** Puts a beam in, in place of one that is already there. */
  put(a: Point, b: Point, m: Material): Refusal | undefined {
    const why = this.refuses(a, b, m), old = this.find(a, b)
    if (why || old?.m === m) return why ?? 'none'
    this.keep(); this.beams = [...this.beams.filter(e => e !== old), { a, b, m }]
  }
  take(beam: Beam) { if (!this.beams.includes(beam)) return false; this.keep(); this.beams = this.beams.filter(e => e !== beam); return true }
  clear() { if (this.beams.length) { this.keep(); this.beams = [] } }
  undo() { const before = this.past.pop(); if (before) this.beams = before; return !!before }
  /** The nearest place to `to` that a beam from `from` can reach. */
  reach(from: Point, to: readonly [number, number], m: Material): Point | undefined {
    const far = Math.ceil(MATERIALS[m].reach / SQUARE)
    let best: Point | undefined, least = Infinity
    for (let x = from[0] - far; x <= from[0] + far; x++) for (let y = from[1] - far; y <= from[1] + far; y++) {
      const p: Point = [x, y], away = Math.hypot(x - to[0], y - to[1]), why = away < least ? this.refuses(from, p, m) : 'none'
      if (!why || why === 'money') { best = p; least = away }
    }
    return best
  }
  /** Whether there is road all the way over, however weak. */
  get joined() {
    const { crossings } = this.level
    return crossings.every(([from, to]) => {
      const seen = new Set([String(from)]), queue = [from]
      for (let p = queue.pop(); p; p = queue.pop()) for (const { a, b, m } of this.beams) if (m === 'road') {
        const next = same(a, p) ? b : same(b, p) ? a : undefined
        if (next && !seen.has(String(next))) { seen.add(String(next)); queue.push(next) }
      }
      return seen.has(String(to))
    })
  }
}
