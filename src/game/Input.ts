export interface Controls {
  /** Places are in squares, not rounded. `erase` is the bin or the right button. */
  down(x: number, y: number, erase: boolean): void; move(x: number, y: number): void; up(moved: boolean): void; cancel(): void
  hover(x: number, y: number): void
  step(dx: number, dy: number): void; press(): void; remove(): void; undo(): void; choose(n: number): void; go(): void; pause(): void; mute(): void
}
const TAP = 9 // pixels a tap may wander
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }

/** Keys, and one finger or the mouse on the scene. `place` turns pixels into squares. */
export class Input {
  private finger?: { id: number; x: number; y: number; moved: boolean }
  private controller = new AbortController()
  private controls: Controls
  constructor(area: HTMLElement, controls: Controls, place: (x: number, y: number) => [number, number]) {
    this.controls = controls
    const options = { signal: this.controller.signal }
    addEventListener('keydown', e => {
      const { screen } = document.body.dataset, playing = screen === 'build' || screen === 'send', on = e.target instanceof HTMLButtonElement && (e.code === 'Space' || e.code === 'Enter')
      if (e.metaKey || e.ctrlKey || e.altKey) { if (e.code === 'KeyZ' && playing) { controls.undo(); e.preventDefault() } return }
      if (on && !(playing && e.code === 'Enter')) return
      if (e.code === 'KeyM') return controls.mute()
      if (e.code === 'KeyP' || e.code === 'Escape') { e.preventDefault(); return controls.pause() }
      if (!playing) return
      const way = ARROWS[e.code]
      if (way) controls.step(...way)
      else if (e.repeat) { if (e.code !== 'Space' && e.code !== 'Enter') return }
      else if (e.code === 'Space') controls.press()
      else if (e.code === 'Enter') controls.go()
      else if (e.code === 'KeyZ') controls.undo()
      else if (e.code === 'KeyX' || e.code === 'Delete' || e.code === 'Backspace') controls.remove()
      else if (/^Digit[1-5]$/.test(e.code)) controls.choose(Number(e.code.at(-1)) - 1)
      else return
      e.preventDefault()
    }, options)
    addEventListener('blur', () => this.clear(), options)
    area.addEventListener('pointerdown', e => {
      if (this.finger || e.button > 2) return
      try { area.setPointerCapture(e.pointerId) } catch { /* already lifted */ }
      this.finger = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }
      controls.down(...place(e.clientX, e.clientY), e.button === 2)
    }, options)
    area.addEventListener('pointermove', e => {
      const f = this.finger
      if (!f) { if (e.pointerType === 'mouse') controls.hover(...place(e.clientX, e.clientY)); return }
      if (e.pointerId !== f.id || !f.moved && Math.hypot(e.clientX - f.x, e.clientY - f.y) < TAP) return
      f.moved = true; controls.move(...place(e.clientX, e.clientY))
    }, options)
    area.addEventListener('pointerup', e => { const f = this.finger; if (e.pointerId === f?.id) { this.finger = undefined; controls.up(f.moved) } }, options)
    for (const type of ['pointercancel', 'lostpointercapture'] as const) area.addEventListener(type, e => { if (e.pointerId === this.finger?.id) this.clear() }, options)
  }
  clear() { if (this.finger) { this.finger = undefined; this.controls.cancel() } }
  dispose() { this.controller.abort() }
}
