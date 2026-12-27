import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import type { Material } from 'three'
import { Batch, flat, shade } from './Shapes.ts'
import type { Colour } from './Shapes.ts'

export const RED = 0xdf3b30, DARK = 0x26272d, STEEL = 0x8f949c, CREAM = 0xf3ead6, GLASS = 0x2c3f4d, YELLOW = 0xffbe3d, CARD = 0xb98a57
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
/** Lettering `width` metres wide, standing up and facing +z. It isn't lit, so darken the colour to suit the light. */
export function words(text: string, colour: string, width: number, opacity = 1) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!, font = 'italic 900 150px Barlow, sans-serif'
  ctx.font = font
  canvas.width = Math.ceil(ctx.measureText(text).width) + 30; canvas.height = 150
  ctx.font = font; ctx.fillStyle = colour; ctx.textBaseline = 'middle'; ctx.fillText(text, 15, 80)
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.anisotropy = 8
  return new Mesh(new PlaneGeometry(width, width * canvas.height / canvas.width), new MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity }))
}
