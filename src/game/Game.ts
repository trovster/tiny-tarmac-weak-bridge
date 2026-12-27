import { PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { Haptics } from '../Haptics'
import { UI } from '../ui/UI'
import { Bridge, MATERIALS, SQUARE } from './Bridge'
import type { Beam, Material, Point, Refusal } from './Bridge'
import { Crossing, STEP } from './Crossing'
import type { CrossingEvent } from './Crossing'
import { Input } from './Input'
import { LEVELS } from './Levels'
import { Light } from './Mood'
import { Sound } from './Sound'
import { loadBridge, loadMuted, loadRecord, saveBridge, saveMuted, saveRecord } from './Storage'
import { SIDE, Valley } from './Valley'

const FOV = 18, MARGIN = 5.5
/** The level behind the title. */
const TITLE = 3
const NO: Partial<Record<Refusal, string>> = { money: 'That’s over the budget', steep: 'Too steep for a road', clear: 'Keep that clear', ground: 'You can’t build through that' }
const FELL = ['It didn’t hold', 'That’s going in the report', 'It was fine this morning', 'Technically, it’s a boat now', 'The sign did say']
export type Tool = Material | 'bin'
type Screen = 'title' | 'build' | 'send' | 'results'

export class Game {
  readonly renderer: WebGLRenderer
  readonly ui: UI
  mode: Screen = 'title'
  index = 0
  bridge = new Bridge(LEVELS[0])
  run?: Crossing
  private paused = false
  private scene = new Scene()
  private camera = new PerspectiveCamera(FOV, 1, 1, 900)
  private light: Light
  private valley: Valley
  private input: Input
  private haptics: Haptics
  private sound?: Sound
  private muted = loadMuted()
  private tool: Tool = 'road'
  /** The joint that the next beam starts from, where it would end, and whether it stays after a tap. */
  private from?: Point
  private to?: Point
  private held = false
  private erasing = false
  private cursor?: Point
  private snapped: Beam[] = []
  private slowmo = 0
  private wait = 0
  private creak = 0
  private shake = 0
  private last = 0
  private time = 0
  private accumulator = 0
  private view = { x: 0, y: 0, unit: 0.05 }
  private ratio = Math.min(devicePixelRatio, 2)
  private slow = 0
  private controller = new AbortController()
  private canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement, parent: HTMLElement) {
    this.canvas = canvas
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.renderer.localClippingEnabled = true
    this.light = new Light(this.scene, this.renderer); this.valley = new Valley(this.scene, this.light)
    this.ui = new UI(parent, {
      start: n => this.start(n), next: () => this.start(this.next), go: () => this.go(), tool: t => this.choose(t), undo: () => this.undo(), clear: () => this.wipe(), rebuild: () => this.build(),
      pause: () => this.pause(), menu: () => this.title(), mute: () => this.mute(), tap: () => { this.wake(); this.sound?.play('tap') },
    })
    this.ui.muted(this.muted)
    this.haptics = new Haptics(this.ui.field)
    const building = (f: () => void) => { if (this.mode === 'build' && !this.paused) f() }
    this.input = new Input(this.ui.field, {
      down: (x, y, erase) => { if (this.mode === 'send') { if (this.run?.phase === 'lost' && this.wait < 0) this.build() } else building(() => this.down(x, y, erase)) },
      move: (x, y) => building(() => this.drag(x, y)), up: moved => building(() => this.up(moved)), cancel: () => this.drop(),
      hover: (x, y) => building(() => this.hover(x, y)),
      step: (dx, dy) => building(() => this.step(dx, dy)), press: () => building(() => this.press()), remove: () => building(() => { if (this.cursor && this.erase(...this.cursor)) this.changed('take') }),
      undo: () => building(() => this.undo()), choose: n => building(() => this.choose([...this.level.materials, 'bin' as const][n])), go: () => { if (!this.paused) this.go() },
      pause: () => { if (this.mode === 'build' || this.mode === 'send') this.pause() }, mute: () => this.mute(),
    }, (x, y) => this.place(x, y))
    const { signal } = this.controller, sizer = new ResizeObserver(() => this.resize())
    sizer.observe(canvas); signal.addEventListener('abort', () => sizer.disconnect())
    const away = () => { if ((this.mode === 'build' || this.mode === 'send') && !this.paused) this.pause() }
    addEventListener('blur', away, { signal }); document.addEventListener('visibilitychange', () => { if (document.hidden) away() }, { signal })
    const wake = () => { if (this.mode !== 'title') this.wake() }
    addEventListener('pointerdown', wake, { signal }); addEventListener('keydown', wake, { signal })
    this.title(); this.resize()
    this.renderer.setAnimationLoop(() => this.frame())
  }
  get level() { return LEVELS[this.index] }
  /** The first level that hasn't been finished, or the last. */
  get next() { const n = LEVELS.findIndex((_, i) => !loadRecord(i)); return n < 0 ? LEVELS.length - 1 : n }

  private resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight
    if (!w || !h) return
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h; this.look(1); this.draw()
  }
  /** Fits the gap into the room that the buttons leave. `k` is how far to go: 1 is straight there. */
  private look(k: number) {
    const { level, view } = this, w = this.canvas.clientWidth, h = this.canvas.clientHeight, [top, right, bottom, left] = this.ui.room, title = this.mode === 'title'
    const tall = h > w, wide = level.width * SQUARE + (tall ? 3 : MARGIN * 2), low = Math.max(level.low * SQUARE, level.water * SQUARE) - 1.2, high = level.high * SQUARE + (title ? -1 : 0.8)
    const unit = Math.max(wide / Math.max(80, w - left - right), (high - low) / Math.max(80, h - top - bottom))
    const x = level.width + (right - left) / 2 * unit, y = (high + low) / 2 + (top - bottom) / 2 * unit
    view.unit += (unit - view.unit) * k; view.x += (x - view.x) * k; view.y += (y - view.y) * k
    const far = view.unit * h / 2 / Math.tan(FOV * Math.PI / 360), jolt = this.shake * 0.25
    this.camera.position.set(view.x + (Math.random() - 0.5) * jolt, view.y + far * 0.07 + (Math.random() - 0.5) * jolt, far + SIDE); this.camera.lookAt(view.x, view.y, SIDE)
    this.camera.updateProjectionMatrix(); this.camera.updateMatrixWorld()
  }
  /** Pixels to squares, on the near side of the bridge. */
  private place(x: number, y: number): [number, number] {
    const box = this.canvas.getBoundingClientRect(), from = this.camera.position
    ray.set((x - box.left) / box.width * 2 - 1, 1 - (y - box.top) / box.height * 2, 0.5).unproject(this.camera).sub(from)
    const k = (SIDE - from.z) / ray.z
    return [(from.x + ray.x * k) / SQUARE, (from.y + ray.y * k) / SQUARE]
  }
  private wake() { try { this.sound ??= new Sound(this.muted); this.sound.wake() } catch { /* sound is optional */ } }
  private mute() { this.muted = !this.muted; saveMuted(this.muted); this.sound?.setMuted(this.muted); this.ui.muted(this.muted) }

  /** A truck crosses behind the title, over and over. */
  title() {
    this.mode = 'title'; this.paused = false; this.haptics.stop(); this.sound?.engine(0); this.index = TITLE
    this.ui.title(this.next); this.valley.open(this.level, TITLE); this.look(1); this.cross(this.level.answer)
  }
  start(index: number) {
    this.index = index; this.wake(); this.sound?.play('tap')
    this.bridge = new Bridge(this.level, loadBridge(index)); this.tool = 'road'; this.cursor = undefined; this.snapped = []
    this.valley.open(this.level, index); this.build(); this.look(1); this.ui.toast(this.level.about)
  }
  /** Back to building, with the bridge as it was. */
  build() {
    this.mode = 'build'; this.paused = false; this.run = undefined; this.from = this.to = undefined; this.shake = this.slowmo = 0; this.sound?.engine(0); this.haptics.stop()
    this.valley.build(this.bridge, this.snapped); this.ui.build(this.index); this.refresh()
  }
  private refresh() { this.ui.update(this.bridge, this.tool); this.ui.hint(this.lesson()) }
  /** Level 1 explains itself, one thing at a time. */
  private lesson() {
    if (this.index || loadRecord(0)) return ''
    const touch = document.body.classList.contains('touch'), { bridge } = this
    if (!bridge.joined) return bridge.beams.length ? 'Carry on to the other side' : 'Drag from the yellow bolt at the edge to lay some road'
    if (bridge.beams.every(b => b.m === 'road')) return this.tool === 'timber' ? 'Drag up from the bolt in the bank to the middle of the road' : 'Road alone won’t hold. Pick timber'
    return bridge.beams.filter(b => b.m === 'timber').length < 2 ? 'And one from the other side' : touch ? 'Looks all right. Send it' : 'Looks all right. Press Enter to send it'
  }
  private changed(sound: 'place' | 'take') {
    this.snapped = []; this.sound?.play(sound); this.haptics.play(sound === 'place' ? [22] : [12])
    saveBridge(this.index, this.bridge.beams); this.valley.build(this.bridge); this.refresh()
  }
  private choose(tool: Tool | undefined) {
    if (!tool || this.mode !== 'build') return
    this.tool = tool; this.drop(); this.sound?.play('tap'); this.refresh()
  }
  private undo() { if (this.mode === 'build' && this.bridge.undo()) { this.drop(); this.changed('take') } }
  private wipe() { if (this.mode === 'build' && this.bridge.beams.length) { this.bridge.clear(); this.drop(); this.changed('take') } }

  // Building -------------------------------------------------------------------------------------------------------------------------
  private jointNear(x: number, y: number) {
    // At least 26 pixels round each joint, for fingers.
    const most = Math.max(0.6, Math.min(0.95, 26 * this.view.unit / SQUARE))
    let best: Point | undefined, least = most
    for (const p of this.bridge.joints) { const d = Math.hypot(p[0] - x, p[1] - y); if (d < least) { best = p; least = d } }
    return best
  }
  private down(x: number, y: number, erase: boolean) {
    this.erasing = erase || this.tool === 'bin'; this.cursor = undefined
    if (this.erasing) { this.from = undefined; if (this.erase(x, y)) this.changed('take'); return }
    if (this.from && this.held) { // the second tap of two
      const p = this.bridge.reach(this.from, [x, y], this.tool as Material)
      if (p && Math.hypot(p[0] - x, p[1] - y) < 0.95) { this.to = p; this.aim(); return }
    }
    this.from = this.jointNear(x, y); this.to = undefined; this.held = false
    if (this.from) this.aim()
    else { this.valley.aim(); this.ui.toast('Start from a bolt, or a beam that’s already there') }
  }
  private drag(x: number, y: number) {
    if (this.erasing) { if (this.erase(x, y)) this.changed('take'); return }
    if (!this.from) return
    const m = this.tool as Material
    this.held = false
    let p = this.bridge.reach(this.from, [x, y], m)
    // Road goes on for as long as you do.
    while (m === 'road' && p && Math.hypot(p[0] - x, p[1] - y) > 0.8 && Math.abs(x - this.from[0]) > 2.6 && Math.abs(p[0] - this.from[0]) === 2 && !this.bridge.refuses(this.from, p, m)) {
      if (!this.bridge.put(this.from, p, m)) this.changed('place')
      this.from = p; p = this.bridge.reach(p, [x, y], m)
    }
    const near = Math.hypot(x - this.from[0], y - this.from[1]) < 0.5
    this.to = near ? undefined : p; this.aim()
  }
  private up(moved: boolean) {
    if (this.erasing) { this.erasing = false; return }
    if (!this.from) return
    if (this.to) { const end = this.to; if (this.lay() && !moved) { this.from = end; this.held = true; this.aim() } else this.drop(); return }
    // A tap on a joint picks it up, for a second tap to finish. Another tap on it puts it down.
    if (!moved && !this.held) { this.held = true; this.aim() } else this.drop()
  }
  private lay() {
    const why = this.bridge.put(this.from!, this.to!, this.tool as Material)
    if (!why) { this.changed('place'); return true }
    if (NO[why]) { this.sound?.play('no'); this.ui.toast(NO[why]!, true) }
    return false
  }
  private aim() {
    const { bridge, from, to } = this, m = this.tool as Material
    if (!from) return
    const far = Math.ceil(MATERIALS[m].reach / SQUARE), could: Point[] = []
    for (let x = from[0] - far; x <= from[0] + far; x++) for (let y = from[1] - far; y <= from[1] + far; y++) if (!bridge.refuses(from, [x, y], m)) could.push([x, y])
    this.valley.aim(from, to, m, could, !!to && !!bridge.refuses(from, to, m)); this.ui.price(bridge, to ? { a: from, b: to, m } : undefined)
  }
  private drop() { this.from = this.to = undefined; this.held = this.erasing = false; this.valley.aim(); this.ui.price(this.bridge); if (this.cursor) this.valley.point(this.cursor) }
  private hover(x: number, y: number) {
    if (this.cursor) this.cursor = undefined
    if (this.from && this.held) { this.to = this.bridge.reach(this.from, [x, y], this.tool as Material); if (this.to && Math.hypot(this.to[0] - x, this.to[1] - y) > 1) this.to = undefined; this.aim() }
    else this.valley.point(this.tool === 'bin' ? undefined : this.jointNear(x, y))
  }
  /** Takes out the beam nearest to here. */
  private erase(x: number, y: number) {
    let best: Beam | undefined, least = Math.max(0.28, Math.min(0.5, 14 * this.view.unit / SQUARE))
    for (const e of this.bridge.beams) {
      const dx = e.b[0] - e.a[0], dy = e.b[1] - e.a[1], t = Math.max(0.1, Math.min(0.9, ((x - e.a[0]) * dx + (y - e.a[1]) * dy) / (dx * dx + dy * dy))), d = Math.hypot(e.a[0] + dx * t - x, e.a[1] + dy * t - y)
      if (d < least) { best = e; least = d }
    }
    return !!best && this.bridge.take(best)
  }
  // With the keyboard: move the ring, Space to start a beam, Space again to finish it.
  private step(dx: number, dy: number) {
    const { level } = this, c = this.cursor ?? this.to ?? this.from ?? [0, 0] as Point
    const p: Point = this.cursor || this.from ? [Math.max(0, Math.min(level.width, c[0] + dx)), Math.max(level.low, Math.min(level.high, c[1] + dy))] : c
    this.cursor = p
    if (this.from) { this.to = p[0] === this.from[0] && p[1] === this.from[1] ? undefined : p; this.aim() }
    this.valley.point(p)
  }
  private press() {
    if (!this.cursor) return this.step(0, 0)
    if (this.tool === 'bin') { if (this.erase(...this.cursor)) this.changed('take'); return }
    if (this.from && this.to) {
      const why = this.bridge.refuses(this.from, this.to, this.tool as Material)
      if (why === 'long') { this.sound?.play('no'); this.ui.toast('Too far for one piece', true); return }
      if (this.lay()) { this.from = this.cursor; this.to = undefined; this.held = true; this.aim() }
    } else if (this.from) this.drop()
    else if (this.bridge.isJoint(this.cursor)) { this.from = this.cursor; this.held = true; this.aim() }
    else { this.sound?.play('no'); this.ui.toast('Start from a bolt, or a beam that’s already there') }
  }

  // Crossing --------------------------------------------------------------------------------------------------------------------------
  /** Sends the truck, or goes back to building if it has gone. */
  private go() {
    if (this.mode === 'send') { if (this.run?.phase !== 'across') this.build(); return }
    if (this.mode !== 'build') return
    if (!this.bridge.joined) { this.sound?.play('no'); this.ui.toast('There’s a bit of road missing', true); return }
    this.drop(); this.mode = 'send'; this.snapped = []; this.wait = 0
    this.sound?.play('horn'); this.haptics.play([40, 50, 90]); this.ui.send(); this.ui.hint(''); this.ui.toast('')
    this.cross(this.bridge.beams)
  }
  private cross(beams: readonly Beam[]) { this.run = new Crossing(this.level, beams); this.bring(this.run); this.accumulator = this.slowmo = 0; this.wait = 0; this.last = performance.now(); this.valley.send(this.run) }
  /** Starts the trucks from just off the left of the screen. */
  private bring(run: Crossing) { run.away = Math.max(0, run.trucks[0].front.x + this.valley.nose - this.edge(-1)) }
  /** Where the road leaves the screen (m): -1 is on the left, and 1 on the right. The far side of it is a little further off, hence more than half. */
  private edge(side: -1 | 1) { return this.view.x + side * this.view.unit * this.canvas.clientWidth * 0.55 }
  private react(e: CrossingEvent) {
    const live = this.mode === 'send', { valley, run } = this
    switch (e.type) {
      case 'snap':
        valley.snap(e.member); this.snapped.push(e.member.beam); this.shake = Math.max(this.shake, 0.7)
        if (live) { this.sound?.play('snap'); this.haptics.play([90, 40, 60]); if (this.snapped.length === 1 && run!.phase === 'crossing' && !still.matches) this.slowmo = 0.9 }
        break
      case 'splash': valley.splash(e.x, e.y); this.shake = 1.1; if (live) { this.sound?.play('splash'); this.haptics.play([220, 60, 120]) } break
      case 'lost':
        this.wait = 1.1
        if (live) { this.sound?.engine(0); this.ui.lost(e.why === 'stuck' ? 'It’s stuck' : this.snapped.length ? FELL[Math.floor(Math.random() * FELL.length)] : 'It folded. Triangles don’t') }
        break
      case 'across': this.wait = 0.9; if (live) this.sound?.play('horn'); break
    }
  }
  private finish() {
    const { bridge, level, run } = this, broken = run!.broken.length, stars: [boolean, boolean, boolean] = [true, bridge.cost <= level.target, !broken]
    const { record } = saveRecord(this.index, stars, bridge.cost)
    this.mode = 'results'; this.sound?.engine(0); this.sound?.play('win'); stars.filter(Boolean).forEach((_, i) => setTimeout(() => { if (this.mode === 'results') this.sound?.play('star', 1 + i * 0.19) }, 520 + i * 230))
    this.ui.results({ index: this.index, stars, cost: bridge.cost, broken, record, strain: Math.max(0, ...run!.members.map(m => m.worst)), last: this.index === LEVELS.length - 1 })
  }
  pause() {
    this.paused = !this.paused; this.input.clear()
    if (this.paused) { this.ui.pause(); this.haptics.stop(); this.sound?.engine(0) } else { this.ui.resume(this.mode === 'send'); this.last = performance.now() }
  }

  private frame() {
    const now = performance.now(), raw = (now - this.last) / 1000, dt = Math.min(0.05, raw), { run } = this
    this.last = now
    if (this.paused || document.hidden) return
    this.time += dt
    let pace = 1
    if (this.slowmo > 0) { this.slowmo -= dt; pace = 0.3 }
    if (run && this.mode !== 'results') this.advance(run, dt * pace)
    this.light.update(dt); this.valley.update(dt * pace, this.time, run)
    this.shake *= Math.exp(-dt * 7)
    this.look(1 - Math.exp(-dt * 6)); this.draw(); this.adapt(raw)
  }
  private advance(run: Crossing, dt: number) {
    this.accumulator += dt
    while (this.accumulator >= STEP) { run.step(); this.accumulator -= STEP }
    for (const e of run.events.splice(0)) this.react(e)
    if (this.mode === 'send') {
      const { strain } = run
      this.ui.strain(strain); this.sound?.engine(run.phase !== 'lost' ? 0.45 + Math.min(0.55, this.level.weight / 30) : 0)
      if ((this.creak -= dt) < 0 && strain > 0.5 && run.phase === 'crossing') { this.sound?.play('creak', strain); this.creak = 0.75 - strain * 0.5 + Math.random() * 0.3; if (strain > 0.8) this.haptics.play([14]) }
    }
    if (this.mode === 'title') { if (run.trucks.at(-1)!.rear.x - 2 > this.edge(1)) { run.again(); this.bring(run) } return }
    if (run.phase === 'crossing') return
    const before = this.wait; this.wait -= dt
    if (before > 0 && this.wait <= 0 && run.phase === 'across') this.finish()
  }
  private draw() { this.renderer.render(this.scene, this.camera) }
  /** Lowers the resolution, a step at a time, if the device can't keep up. */
  private adapt(raw: number) {
    this.slow = raw > 0.2 ? this.slow : this.slow * 0.98 + raw * 0.02
    if (this.slow > 1 / 45 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.25); this.slow = 1 / 60; this.resize() }
  }
  /** For artwork and screenshots: a bridge on a level, with the truck so many seconds over it. */
  pose(index: number, beams: readonly Beam[], seconds: number) {
    this.start(index); this.bridge = new Bridge(this.level, beams); this.refresh(); this.mode = 'send'; this.ui.send(); this.ui.toast(''); this.ui.hint(''); this.cross(this.bridge.beams); this.run!.away = 0
    for (let t = 0; t < seconds; t += 1 / 60) { for (let i = 0; i < 16; i++) this.run!.step(); for (const e of this.run!.events.splice(0)) { this.snapped = []; this.react(e) } this.valley.update(1 / 60, t, this.run) }
    this.shake = this.slowmo = 0; this.ui.strain(this.run!.strain)
  }
  dispose() { this.controller.abort(); this.renderer.setAnimationLoop(null); this.input.dispose(); this.sound?.dispose(); this.renderer.dispose(); this.ui.root.remove() }
}
const ray = new Vector3(), still = matchMedia('(prefers-reduced-motion: reduce)')
