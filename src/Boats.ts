import { CREAM, DARK, GLASS, STEEL, YELLOW } from './models.ts'
import { shade } from './Shapes.ts'
import type { Batch, Colour } from './Shapes.ts'

type XZ = [number, number]
const WHITE = 0xf4f3ee, WOOD = 0xb98a57, DECK = 0xc79a62, LIT = 0xffe3a0, ORANGE = 0xe5772e
/** The outline of a hull seen from above, bow along +z: `w` wide and `l` long. blunt: how square the bow is, 0 to 1. */
const hull = (w: number, l: number, blunt: number): XZ[] => {
  const h = w / 2, half: XZ[] = [[h * 0.82, -l / 2], [h, -l * 0.2], [h, l * 0.12], [h * 0.8, l * 0.3], [h * (0.36 + blunt * 0.2), l * 0.44]]
  return [...half, [0, l / 2], ...half.map(([x, z]): XZ => [-x, z]).reverse()]
}
const scaled = (list: XZ[], x: number, z = x): XZ[] => list.map(([a, b]) => [a * x, b * z])
/** A hull with its deck let in below the rail: `deep` from the keel, at `y`, to the deck. From Tiny Tarmac: Down the Harbour. */
function body(b: Batch, w: number, l: number, deep: number, y: number, { side, stripe, rail, deck = DECK, blunt = 0, sunk = 0.16 }: { side: Colour; stripe: Colour; rail: Colour; deck?: Colour; blunt?: number; sunk?: number }) {
  const out = hull(w, l, blunt), inner = scaled(out, 0.84, 0.9)
  b.prism(stripe, scaled(out, 0.74, 0.8), deep * 0.45, { y }, 1.2).prism(side, scaled(out, 0.88, 0.89), deep * 0.55, { y: y + deep * 0.45 }, 1.1, deck)
  out.forEach(([ax, az], i) => {
    const j = (i + 1) % out.length, [bx, bz] = out[j], [cx, cz] = inner[i], [dx, dz] = inner[j]
    b.box(rail, w * 0.09, sunk, Math.hypot(bx - ax, bz - az) * 1.02, { x: (ax + bx + cx + dx) / 4, y: y + deep, z: (az + bz + cz + dz) / 4, ry: Math.atan2(bx - ax, bz - az) })
  })
}
const person = (b: Batch, coat: Colour, x: number, y: number, z: number, hat: Colour = DARK) => b.taper(coat, 0.42, 0.62, 0.36, 0.34, 0.28, { x, y, z }).blob(0xe0a988, 0.18, { x, y: y + 0.77, z }).cylinder(hat, 0.21, 0.1, { x, y: y + 0.85, z }, 10)
const lifebelt = (b: Batch, x: number, y: number, z: number) => b.cylinder(ORANGE, 0.34, 0.1, { x, y, z, rx: Math.PI / 2 }, 12).cylinder(WHITE, 0.17, 0.12, { x, y, z, rx: Math.PI / 2 }, 10)

/** A narrowboat, 8 m long with its bow towards -x. */
export function narrowboat(b: Batch, side: Colour, cabin: Colour, chimney: number) {
  b.prism(side, [[3.6, 1.1], [-3.4, 1.1], [-4.2, 0], [-3.4, -1.1], [3.6, -1.1]], 0.9, { y: -0.3 }, 1.04, WOOD)
  b.box(cabin, 5, 1.1, 1.7, { x: 0.3, y: 0.6 }).box(CREAM, 5.3, 0.14, 1.9, { x: 0.3, y: 1.7 }).cylinder(DARK, 0.14, chimney, { x: -1.6, y: 1.8 }, 8)
  for (const u of [-1.2, 0.3, 1.8]) for (const s of [-1, 1]) b.cylinder(LIT, 0.28, 0.06, { x: u, y: 1.15, z: s * 0.85 - 0.03, rx: Math.PI / 2 }, 12)
  // Doors and a lamp at the front, and somebody steering at the back.
  for (const s of [-1, 1]) b.box(shade(cabin, 0.65), 0.06, 0.85, 0.42, { x: -2.21, y: 0.68, z: s * 0.24 }).box(LIT, 0.07, 0.26, 0.26, { x: -2.22, y: 1.16, z: s * 0.24 })
  b.cylinder(0xfff2cf, 0.14, 0.12, { x: -2.3, y: 1.52, rz: Math.PI / 2 }, 10).box(CREAM, 6.8, 0.1, 2.32, { x: 0.1, y: 0.46 })
  person(b, 0x3a5a8c, 3.2, 0.6, 0)
}

/** What comes down the river. The bow is towards +z and the water is at y = 0. `long`, and `tall` above the water, are in metres, and `speed` in m/s. */
export interface Craft { long: number; tall: number; speed: number; build(b: Batch, colour: Colour): void }
/** How much to leave between a boat and the line a beam is drawn along (m): half a beam, and a bit. */
export const CLEAR = 0.3
export const COLOURS = [0x3f8f86, 0xd8452f, 0x3f7fc1, 0xe9b43a, 0x4f8250, 0x2b3f63, 0x8a4fa0]
export const FLEET: readonly Craft[] = [
  { long: 8, tall: 1.6, speed: 2.6, build(b, colour) { b.offset = { y: -0.3, ry: Math.PI / 2 }; narrowboat(b, shade(colour, 0.6), colour, 0.05); b.offset = undefined } }, // the chimney comes down for bridges
  { // Two of them, and one doing all the work.
    long: 4.4, tall: 1.55, speed: 2, build(b, colour) {
      body(b, 1.8, 4.4, 0.8, -0.35, { side: colour, stripe: shade(colour, 0.7), rail: WOOD, deck: 0x8a6a48 })
      for (const z of [-1.3, 0, 1]) b.box(0xd9b98a, 1.4, 0.08, 0.36, { y: 0.52, z })
      for (const s of [-1, 1]) b.box(0xd9b98a, 2.1, 0.07, 0.08, { x: s * 1.5, y: 0.62, z: 0.35, rz: -s * 0.22, ry: s * 0.15 }).box(colour, 0.6, 0.04, 0.24, { x: s * 2.6, y: 0.36, z: 0.18, rz: -s * 0.22, ry: s * 0.15 })
      person(b, 0xf4f3ee, 0, 0.56, 0, YELLOW); person(b, 0xb93a32, 0, 0.56, -1.3, 0xe9dfc6)
    },
  },
  { // A cruiser, in a hurry.
    long: 6, tall: 1.65, speed: 4, build(b, colour) {
      body(b, 2.4, 6, 1.05, -0.4, { side: WHITE, stripe: colour, rail: colour, deck: 0xd9b98a })
      b.poly(shade(colour, 1.1), scaled(hull(2, 5.4, 0), 1).filter(([, z]) => z > 0.4), { y: 0.72 }).box(CREAM, 0.14, 0.03, 1.5, { y: 0.73, z: 1.3 })
      b.taper(GLASS, 1.8, 0.62, 1.5, 1.5, 1, { y: 0.65, z: 0.2 }).box(0x8fb9c6, 1.36, 0.36, 0.05, { y: 0.8, z: 0.9, rx: -0.38 }).box(WHITE, 1.66, 0.1, 1.3, { y: 1.27, z: 0.1 })
      person(b, 0xe9b43a, -0.4, 0.62, -0.95, 0xf4f3ee); lifebelt(b, 0.45, 1, -0.6)
      b.box(DARK, 0.5, 0.6, 0.5, { y: 0.55, z: -2.8 }).box(colour, 0.52, 0.12, 0.52, { y: 0.9, z: -2.8 })
    },
  },
  { // A barge, down in the water with a load of gravel.
    long: 13, tall: 1.6, speed: 2, build(b, colour) {
      body(b, 3.8, 13, 1.3, -0.8, { side: 0x34353d, stripe: 0x8a3b30, rail: colour, blunt: 1, sunk: 0.3 })
      b.box(shade(STEEL, 0.7), 3, 0.5, 7.6, { y: 0.5, z: 0.6 }).box(DARK, 2.7, 0.04, 7.3, { y: 0.99, z: 0.6 })
      for (let i = 0; i < 5; i++) b.blob(shade(0xc2a878, 0.9 + (i % 3) * 0.1), 1.2, { x: (i % 2 - 0.5) * 0.3, y: 0.85, z: -2 + i * 1.3, sy: 0.55 })
      b.box(WHITE, 2.3, 0.95, 1.8, { y: 0.5, z: -4.6 }).box(GLASS, 2.34, 0.38, 1.84, { y: 0.9, z: -4.6 }).box(colour, 2.6, 0.12, 2.1, { y: 1.42, z: -4.6 })
      for (const s of [-1, 1]) b.cylinder(DARK, 0.16, 0.35, { x: s * 0.6, y: 0.5, z: 5 }, 8)
      lifebelt(b, 0.8, 0.86, -3.68)
    },
  },
  { // A yacht with its mast down, to get under things.
    long: 7.4, tall: 1.6, speed: 2.4, build(b, colour) {
      body(b, 2.5, 7.4, 1.05, -0.4, { side: colour, stripe: 0x9b3b30, rail: WHITE })
      b.taper(WHITE, 1.5, 0.45, 2.8, 1.25, 2.4, { y: 0.65, z: 0.5 }).box(GLASS, 1.42, 0.17, 2.1, { y: 0.8, z: 0.5 }).box(GLASS, 0.9, 0.17, 2.68, { y: 0.8, z: 0.5 })
      b.box(WOOD, 0.1, 0.42, 0.1, { y: 0.65, z: 2.7 }).box(WOOD, 0.1, 0.5, 0.1, { y: 0.65, z: -2.6 }).cylinder(0xe9e4d8, 0.09, 8.4, { y: 1.17, z: -4.1, rx: Math.PI / 2 }, 7).box(shade(colour, 1.15), 0.3, 0.26, 3.2, { y: 1.22, z: -0.2 })
      person(b, 0xb93a32, 0.45, 0.62, -2, 0xf4f3ee)
    },
  },
  { // A tug: all wheelhouse, and tyres down both sides.
    long: 8.6, tall: 3.8, speed: 2.8, build(b, colour) {
      body(b, 3.7, 8.6, 1.9, -0.9, { side: 0x2f3138, stripe: 0xa3392e, rail: colour, blunt: 1, sunk: 0.4 })
      b.box(WHITE, 2.2, 1.1, 3.4, { y: 1, z: -0.2 }).box(colour, 2.36, 0.14, 3.6, { y: 2.05, z: -0.2 }).box(WHITE, 1.9, 1.2, 1.8, { y: 2.15, z: 0.5 }).box(GLASS, 1.94, 0.55, 1.84, { y: 2.6, z: 0.5 }).box(colour, 2.2, 0.16, 2.1, { y: 3.32, z: 0.5 })
      for (const x of [-0.32, 0.32]) b.box(WHITE, 0.1, 0.56, 0.06, { x, y: 2.6, z: 1.41 })
      b.cylinder(colour, 0.42, 1.5, { y: 2.15, z: -1.2 }, 12).cylinder(DARK, 0.44, 0.3, { y: 3.4, z: -1.2 }, 12).cylinder(YELLOW, 0.12, 0.14, { y: 3.48, z: 1.1 }, 8)
      for (const x of [-0.6, 0.6]) b.cylinder(LIT, 0.22, 0.06, { x, y: 1.6, z: 1.48, rx: Math.PI / 2 }, 12)
      for (const s of [-1, 1]) for (const z of [-2.4, -0.8, 0.8]) b.cylinder(DARK, 0.42, 0.24, { x: s * 1.85 - 0.12, y: 0.5, z, rz: -Math.PI / 2 }, 12)
      b.cylinder(DARK, 0.5, 0.4, { y: 0.55, z: 3.7, rx: Math.PI / 2 }, 12).cylinder(DARK, 0.18, 0.5, { y: 1, z: 2.9 }, 8)
    },
  },
  { // A trawler on its way home, with its mast down and a deck full of crates.
    long: 12, tall: 4.3, speed: 2.4, build(b, colour) {
      const y = 1.2
      body(b, 3.9, 12, 2.2, -1, { side: colour, stripe: 0xa3392e, rail: WHITE, deck: 0x9a7550, blunt: 0.6, sunk: 0.45 })
      b.box(WHITE, 2.6, 1.8, 2.6, { y, z: -3.2 }).box(GLASS, 2.64, 0.65, 2.64, { y: y + 0.95, z: -3.2 }).box(shade(colour, 0.85), 2.9, 0.18, 3, { y: y + 1.8, z: -3.2 })
      for (const x of [-0.45, 0.45]) b.box(WHITE, 0.12, 0.66, 0.06, { x, y: y + 0.95, z: -1.87 })
      b.cylinder(ORANGE, 0.34, 0.9, { x: -0.7, y: y + 1.98, z: -4 }, 10).cylinder(DARK, 0.36, 0.2, { x: -0.7, y: y + 2.8, z: -4 }, 10).box(WHITE, 1.2, 0.12, 0.26, { x: 0.4, y: y + 2.4, z: -3, ry: 0.5 }).cylinder(STEEL, 0.07, 0.42, { x: 0.4, y: y + 1.98, z: -3 }, 6)
      ;[[-0.9, 0, 0], [0.2, -0.3, 1], [1.05, 0.2, 2], [-0.6, 1.5, 3], [0.5, 1.4, 0], [-0.4, 0, 4]].forEach(([x, z, up], i) => b.box([0x3f7fc1, ORANGE, 0x4f9f7a, 0xe9b43a][i % 4], 0.95, 0.55, 0.95, { x, y: y + (up === 4 ? 0.55 : 0), z, ry: (i - 2) * 0.06 }))
      b.cylinder(0xe9dfc6, 0.42, 0.18, { y, z: 3.6 }, 10); lifebelt(b, 0.95, y + 0.55, -1.86); person(b, 0xe9b43a, 0.9, y, 2.7, 0xe9b43a)
      for (const s of [-1, 1]) for (const z of [-3, -0.6, 1.8]) b.cylinder(DARK, 0.36, 0.22, { x: s * 1.95 - 0.11, y: 0.45, z, rz: -Math.PI / 2 }, 10)
    },
  },
]
