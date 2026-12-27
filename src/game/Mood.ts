import { Color, DirectionalLight, HemisphereLight, Mesh, PCFShadowMap, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import type { Scene, WebGLRenderer } from 'three'
import { snow } from '../Shapes'

interface Mood { sun: number; power: number; from: [number, number, number]; sky: number; earth: number; fill: number; top: number; low: number; town: number; orb: number; glow: number; snow: number }
/** Morning, noon, sunset, night and snow: each level has one. `town` tints what stands in front of the sky, and `glow` is how lit the windows are. */
const MOODS: Mood[] = [
  { sun: 0xffe2b8, power: 3.1, from: [-0.5, 0.95, 0.75], sky: 0xc4cbea, earth: 0x9a7f86, fill: 1.35, top: 0x6fb3c4, low: 0xffdf9e, town: 0xffffff, orb: 0xfff1c4, glow: 0, snow: 0 },
  { sun: 0xfff6e2, power: 3.3, from: [0.3, 1.2, 0.7], sky: 0xcfe2f4, earth: 0x8f8f98, fill: 1.5, top: 0x4c9fd6, low: 0xcdeaf2, town: 0xcfdcf0, orb: 0xfffbe6, glow: 0, snow: 0 },
  { sun: 0xffb37a, power: 3, from: [0.9, 0.6, 0.7], sky: 0xc7b2dc, earth: 0x86666e, fill: 1.45, top: 0x6b5aa8, low: 0xffa36b, town: 0xd9a0a8, orb: 0xffd9a0, glow: 0.35, snow: 0 },
  { sun: 0x9db4ea, power: 2, from: [-0.4, 1.1, 0.8], sky: 0x93a4d4, earth: 0x4a4f68, fill: 1.9, top: 0x141a3c, low: 0x3c4a86, town: 0x5a659c, orb: 0xe8edff, glow: 1, snow: 0 },
  { sun: 0xdfe6ff, power: 2.1, from: [-0.6, 1.0, 0.8], sky: 0xb3c2ee, earth: 0x6c7398, fill: 1.75, top: 0x6f83b8, low: 0xd9e2f6, town: 0xa9b6dc, orb: 0xffffff, glow: 0.7, snow: 1 },
]
const COLOURS = ['sun', 'sky', 'earth', 'top', 'low', 'town', 'orb'] as const, NUMBERS = ['power', 'fill', 'glow', 'snow'] as const

/** The sun and the sky. It drifts from one time of day to the next. */
export class Light {
  readonly glow = { value: 0 }
  readonly town = new Color()
  readonly orb = new Color()
  private sun = new DirectionalLight()
  private sky = new HemisphereLight()
  private top = new Color()
  private low = new Color()
  private from = new Vector3()
  private now = { power: 0, fill: 0, glow: 0, snow: 0 }
  private to = MOODS[0]
  constructor(scene: Scene, renderer: WebGLRenderer) {
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap
    const { sun } = this, c = sun.shadow.camera
    sun.castShadow = true; sun.shadow.mapSize.setScalar(2048); sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0004
    c.left = c.bottom = -34; c.right = c.top = 34; c.near = 1; c.far = 170
    // The sky fills the screen, whatever the camera does: on a phone held upright there is a lot of it.
    const back = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      uniforms: { top: { value: this.top }, low: { value: this.low } }, depthWrite: false, depthTest: false,
      vertexShader: 'varying float h; void main() { h = position.y; gl_Position = vec4(position.xy, 1.0, 1.0); }',
      fragmentShader: 'uniform vec3 top, low; varying float h; void main() { gl_FragColor = vec4(mix(low, top, clamp(floor((h + 0.15) * 11.0) / 11.0, 0.0, 1.0)), 1.0);\n#include <colorspace_fragment>\n}',
    }))
    back.frustumCulled = false; back.renderOrder = -1
    scene.add(sun, sun.target, this.sky, back)
    this.set(0, 0, true)
  }
  /** `x` is the middle of what has to be lit (m). */
  set(mood: number, x: number, now = false) { this.to = MOODS[mood]; this.sun.target.position.set(x, -2, 0); if (now) this.update(1e3) }
  update(dt: number) {
    const k = 1 - Math.exp(-dt * 0.9), { to, now } = this, targets = { sun: this.sun.color, sky: this.sky.color, earth: this.sky.groundColor, top: this.top, low: this.low, town: this.town, orb: this.orb }
    for (const c of COLOURS) targets[c].lerp(tint.set(to[c]), k)
    for (const n of NUMBERS) now[n] += (to[n] - now[n]) * k
    this.from.lerp(way.set(...to.from).normalize(), k)
    this.sun.intensity = now.power; this.sky.intensity = now.fill; this.glow.value = now.glow; snow.value = now.snow
    this.sun.position.copy(this.from).normalize().multiplyScalar(80).add(this.sun.target.position)
  }
}
const tint = new Color(), way = new Vector3()
