import { CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import type { Material } from 'three'
import { Batch, flat, shade } from './Shapes.ts'
import type { Colour, Place } from './Shapes.ts'

export const RED = 0xdf3b30, DARK = 0x26272d, STEEL = 0x8f949c, CREAM = 0xf3ead6, GLASS = 0x2c3f4d, YELLOW = 0xffbe3d, CARD = 0xb98a57, STONE = 0xa79f94
/** How far the bed and cab stand above the chassis (m), and the top of the bed's floor above the ground. */
const RAISE = 0.4
export const FLOOR = 1.52
/** The headboard, where the bed starts. It runs back from here, towards -z. */
export const FRONT = 1.5

/**
 * Tiny Tarmac's truck, standing still: wheels on y = 0, facing +z, 3 m wide. The original's shapes, without its suspension.
 * `bed` is how long the bed is (m), 5.3 on the original. `cut` leaves off the right-hand side of the bed, so the load can be seen.
 * The first child is what stands on the road, and the second is the body, which can move on its springs.
 */
export function truck({ colour = RED as Colour, bed = 5.3, material = flat() as Material, cut = false } = {}) {
  const root = new Group(), base = new Batch(), b = new Batch(), mid = FRONT - bed / 2, tail = FRONT - bed, y = RAISE
  base.box(DARK, 1.5, 0.3, bed + 1.7, { y: 0.45, z: 3.4 - (bed + 1.7) / 2 }).box(DARK, 2.7, 0.34, 0.3, { y: 0.4, z: 3.55 })
  for (const s of [-1, 1]) base.box(STEEL, 0.5, 0.45, 1.2, { x: s * 1.1, y: 0.35, z: 0.2 })
  // Bed: planks, side rails and a headboard.
  b.box(shade(colour, 0.7), 2.9, 0.22, bed, { y: 0.85 + y, z: mid })
  for (let i = 0; i < 9; i++) b.box(shade(0x9a7550, 0.9 + (i % 3) * 0.08), 0.29, 0.06, bed - 0.2, { x: -1.24 + i * 0.31, y: 1.06 + y, z: mid })
  for (const s of cut ? [1] : [-1, 1]) {
    b.box(colour, 0.12, 0.5, bed, { x: s * 1.44, y: 1.05 + y, z: mid }).box(shade(colour, 0.72), 0.16, 0.08, bed, { x: s * 1.44, y: 1.55 + y, z: mid })
    for (let z = tail + 0.2; z < FRONT; z += 1.25) b.box(shade(colour, 0.72), 0.17, 0.5, 0.14, { x: s * 1.45, y: 1.05 + y, z })
  }
  b.box(colour, 2.9, 0.5, 0.12, { y: 1.05 + y, z: tail + 0.05 }).box(CREAM, 1.6, 0.26, 0.06, { y: 1.16 + y, z: tail - 0.03 })
  b.box(shade(colour, 0.8), 2.9, 1.5, 0.14, { y: 1.05 + y, z: FRONT })
  // Cab: a fat, round-shouldered box with a big windscreen.
  b.taper(colour, 2.94, 1.15, 2.1, 2.94, 2.1, { y: 0.7 + y, z: 2.68 }).taper(GLASS, 2.84, 0.78, 2.1, 2.5, 1.0, { y: 1.85 + y, z: 2.58 })
  b.taper(0x7fa3b0, 2.3, 0.64, 2.14, 2.06, 1.16, { y: 1.93 + y, z: 2.62 })
  b.taper(colour, 2.58, 0.24, 1.24, 2.4, 1.02, { y: 2.6 + y, z: 2.42 }).box(CREAM, 0.5, 0.03, 0.96, { y: 2.83 + y, z: 2.42 }).box(CREAM, 2.96, 0.16, 2.12, { y: 1.5 + y, z: 2.68 })
  for (const s of [-1, 1]) {
    b.box(colour, 0.12, 0.85, 0.12, { x: s * 1.32, y: 1.84 + y, z: 3.52, rx: -0.6 }).box(colour, 0.12, 0.85, 0.12, { x: s * 1.3, y: 1.84 + y, z: 1.75 })
    b.box(DARK, 0.4, 0.07, 0.07, { x: s * 1.62, y: 2.1 + y, z: 3.3 }).box(DARK, 0.1, 0.5, 0.34, { x: s * 1.78, y: 1.8 + y, z: 3.3 })
    b.box(0xfff2cf, 0.5, 0.3, 0.1, { x: s * 1.02, y: 0.98 + y, z: 3.72 }).box(0xff4a3a, 0.42, 0.18, 0.08, { x: s * 1.15, y: 0.88 + y, z: tail - 0.03 })
    b.cylinder(0xff9d2e, 0.17, 0.2, { x: s * 0.55, y: 2.92 + y, z: 2.08 }, 8)
  }
  b.box(DARK, 1.3, 0.42, 0.08, { y: 0.88 + y, z: 3.73 }).cylinder(STEEL, 0.13, 2.1, { x: -1.22, y: 1.1 + y, z: 1.68 }, 8).cylinder(DARK, 0.16, 0.2, { x: -1.22, y: 3.2 + y, z: 1.68 }, 8)
  b.box(DARK, 1.5, 0.08, 0.34, { y: 2.84 + y, z: 2.08 }).box(DARK, 2, RAISE, bed + 1.3, { y: 0.45 + y, z: 3.1 - (bed + 1.3) / 2 })
  for (const s of [-1, 1]) for (const z of [tail + 1.5, 2.3]) {
    const w = 0.44, place = { x: s * 1.25 - w / 2, y: 0.52, z, rz: -Math.PI / 2 }
    base.cylinder(DARK, 0.52, w, place, 18).cylinder(CREAM, 0.29, w + 0.05, { ...place, x: place.x - 0.025 }, 10)
  }
  root.add(base.mesh(material), b.mesh(material))
  root.traverse(o => { if ((o as Mesh).isMesh) o.castShadow = o.receiveShadow = true })
  return root
}
const WALLS = [0xf0e4cc, 0xe5b98f, 0xd9d3c4, 0xb8695a, 0xc3d3cf], ROOFS = [0xb5533f, 0x5a6478, 0x8f5a44], DOORS = [0x2f6f73, 0xb93a32, 0x3f6f4a, 0x3a5a8c], AIR = new Color(0xd9c9b2)
/**
 * A house with its front to +z and its doorstep at y = 0, about 6 m wide and 4.4 m deep. No two are alike. What is lit at night goes in `lit`.
 * `far` is for the ones on the hills: they aren't lit by the sun, so their sides are painted darker, and the air makes them paler.
 */
export function house(b: Batch, lit: Batch, place: Place, rand: () => number, far = false, white = false) {
  const pick = (of: number[]) => of[Math.floor(rand() * of.length)], paint = (c: Colour, by = 1) => shade(c, by).lerp(AIR, far ? 0.3 : 0)
  const wall = pick(WALLS), roof = white ? 0xf6f8ff : pick(ROOFS), door = pick(DOORS), brick = shade(0x9c5f4c, 0.9 + rand() * 0.2), floors = rand() < 0.55 ? 2 : 1, framed = floors > 1 && rand() < 0.45, wing = rand() < 0.5 ? -1 : 1, at = Math.floor(rand() * 3)
  const w = 5.6 + rand(), d = 4.4, front = d / 2, top = 0.3 + floors * 2.45, rise = 2.2, eaves = front + 0.35
  b.offset = lit.offset = place
  /** Tiles, a ridge, a gutter and bargeboards, on walls that stop at `y`. */
  const cover = (x: number, y: number, w: number, rise: number, eaves: number, rows: number) => {
    b.gable(paint(roof), paint(wall, far ? 0.8 : 0.95), w, rise, eaves * 2, { x, y }).box(paint(roof, 0.75), w + 0.06, 0.16, 0.26, { x, y: y + rise - 0.08 }).box(paint(CREAM), w + 0.04, 0.13, 0.1, { x, y: y - 0.08, z: eaves })
    const lean = -Math.atan2(eaves, rise), slope = Math.hypot(eaves, rise)
    for (let i = 1; i < rows; i++) b.box(paint(roof, 0.8), w + 0.03, 0.05, 0.1, { x, y: y + rise * i / rows, z: eaves * (1 - i / rows) })
    for (let i = 0; i < w * 1.6; i++) { const row = i * 7 % rows; b.box(paint(roof, i % 2 ? 1.12 : 0.88), 0.5, slope / rows - 0.06, 0.05, { x: x + ((i * 0.618) % 1 - 0.5) * (w - 0.7), y: y + rise * row / rows + 0.04, z: eaves * (1 - row / rows), rx: lean }) }
    for (const s of [-1, 1]) b.box(paint(CREAM), 0.1, slope, 0.12, { x: x + s * w / 2, y, z: eaves, rx: lean })
  }
  const glass = (x: number, y: number, wide = 1.05, high = 1.2, z = front) => {
    b.box(paint(CREAM), wide + 0.22, high + 0.22, 0.12, { x, y: y - 0.11, z }).box(paint(0x34505f), wide, high, 0.12, { x, y, z: z + 0.02 }).box(paint(0x6d93a4), wide, high * 0.42, 0.12, { x, y: y + high * 0.58, z: z + 0.025 })
    lit.box(0xffd27a, wide, high, 0.12, { x, y, z: z + 0.05 })
    b.box(paint(CREAM), 0.07, high, 0.12, { x, y, z: z + 0.08 }).box(paint(CREAM), wide, 0.07, 0.12, { x, y: y + high * 0.55, z: z + 0.08 }).box(paint(STONE), wide + 0.4, 0.1, 0.26, { x, y: y - 0.2, z: z + 0.08 })
  }
  // The walls. Slightly wider and shallower ones, in the shade, show only at the sides.
  b.box(paint(wall), w, top, d).box(paint(STONE, 0.85), w + 0.12, 0.3, d + 0.12)
  if (far) b.box(paint(wall, 0.8), w + 0.03, top, d - 0.03)
  if (framed) {
    const half = top / 2 + 0.1
    for (const y of [half, top - 0.2]) b.box(paint(0x4f3b30), w + 0.04, 0.18, 0.08, { y, z: front })
    for (let i = 0; i < 7; i++) b.box(paint(0x4f3b30), 0.15, top - half, 0.08, { x: (i / 6 - 0.5) * (w - 0.15), y: half, z: front })
  } else for (let i = 0; i < 9; i++) b.box(paint(wall, i % 2 ? 0.9 : 1.08), 0.42, 0.16, 0.05, { x: ((i * 0.618) % 1 - 0.5) * (w - 0.6), y: 0.5 + (i * 0.38) % 1 * (top - 0.9), z: front })
  cover(0, top, w + 0.5, rise, eaves, 6)
  const stack = (at ? -1 : 1) * w * 0.3
  b.box(paint(brick), 0.85, 1.9, 0.75, { x: stack, y: top + rise - 1.1, z: -0.1 }).box(paint(brick, 0.75), 1, 0.16, 0.9, { x: stack, y: top + rise + 0.62, z: -0.1 })
  for (const s of [-1, 1]) b.cylinder(paint(0xc9805e), 0.14, 0.45, { x: stack + s * 0.22, y: top + rise + 0.78, z: -0.1 }, 8, 0.11)
  // Windows, and the door in place of one of them.
  for (const [i, x] of [-0.32, 0, 0.32].map(k => k * w).entries()) {
    if (floors > 1) glass(x, 3.45, 0.95, 1.05)
    if (i !== at) {
      glass(x, 1.05)
      for (const s of floors > 1 ? [] : [-1, 1]) b.box(paint(door), 0.3, 1.36, 0.1, { x: x + s * 0.8, y: 0.97, z: front + 0.03 })
      if (!far) { b.box(0x7a5a3c, 1.2, 0.2, 0.26, { x, y: 0.86, z: front + 0.2 }); for (let k = 0; k < 5; k++) b.blob([0xe8506a, 0xffd34d, 0xfff6e4][(k + i) % 3], 0.13, { x: x - 0.46 + k * 0.23, y: 1.1, z: front + 0.22 }) }
      continue
    }
    b.box(paint(CREAM), 1.3, 2.3, 0.12, { x, z: front }).box(paint(door), 1, 2.1, 0.12, { x, y: 0.05, z: front + 0.03 }).box(paint(0x34505f), 0.6, 0.5, 0.12, { x, y: 1.4, z: front + 0.05 }).box(paint(YELLOW), 0.1, 0.1, 0.1, { x: x + 0.34, y: 1, z: front + 0.11 })
    lit.box(0xffd27a, 0.6, 0.5, 0.12, { x, y: 1.4, z: front + 0.07 })
    b.box(paint(STONE), 1.6, 0.16, 0.7, { x, z: front + 0.35 }).gable(paint(roof, 0.9), paint(CREAM), 1.9, 0.5, 1.3, { x, y: 2.45, z: front + 0.4 })
    for (const s of [-1, 1]) b.box(paint(CREAM), 0.1, 2.4, 0.1, { x: x + s * 0.78, z: front + 0.85 })
    if (!far) for (let k = 0; k < 6; k++) b.quad(shade(0xcfc4b0, k % 2 ? 0.92 : 1), 0.95, 0.52, x + (k % 3 - 1) * 0.07, front + 1.05 + k * 0.62, 0.03)
  }
  // A lower part at one side.
  const side = wing * (w / 2 + 1.3)
  b.box(paint(wall, 0.95), 2.6, 2.1, d - 1, { x: side })
  if (far) b.box(paint(wall, 0.76), 2.63, 2.1, d - 1.03, { x: side })
  cover(side + wing * 0.1, 2.1, 2.8, 1.2, front - 0.25, 4); glass(side, 0.95, 0.9, 0.85, front - 0.5)
  for (let i = 0; i < (far ? 5 : 9); i++) b.blob(paint([0x5f9145, 0x76a24c, 0x4f8250][i % 3]), 0.35 + rand() * 0.35, { x: (rand() - 0.5) * (w + 5), z: front + (far ? 0.4 : 0.2) + rand() * 0.3, sy: 0.9 })
  if (!far) for (const s of [-1, 1]) for (let k = 0; k < 9; k++) { // a picket fence, with a gap for the path
    const x = (at - 1) * 0.32 * w + s * (1 + k * 0.42)
    if (Math.abs(x) < w / 2 + 2) b.box(CREAM, 0.16, 0.85, 0.07, { x, z: front + 4 }).box(CREAM, 0.42, 0.08, 0.05, { x, y: 0.5, z: front + 3.95 })
  }
  b.offset = lit.offset = undefined
}
/** Lettering `width` metres wide, standing up and facing +z. It isn't lit, so darken the colour to suit the light. */
export function words(text: string, colour: string, width: number, opacity = 1) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!, font = 'italic 900 150px Barlow, sans-serif'
  ctx.font = font
  canvas.width = Math.ceil(ctx.measureText(text).width) + 30; canvas.height = 150
  ctx.font = font; ctx.fillStyle = colour; ctx.textBaseline = 'middle'; ctx.fillText(text, 15, 80)
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.anisotropy = 8
  return new Mesh(new PlaneGeometry(width, width * canvas.height / canvas.width), new MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity }))
}
