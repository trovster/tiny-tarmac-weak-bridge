import { icons } from './icons'
import { LOGO } from './logo'
import { costOf, MATERIALS } from '../game/Bridge'
import type { Beam, Bridge, Material } from '../game/Bridge'
import type { Tool } from '../game/Game'
import { LEVELS } from '../game/Levels'
import { loadRecord } from '../game/Storage'

export const pounds = (n: number) => `£${n.toLocaleString('en-GB')}`
export interface Actions { start(level: number): void; next(): void; go(): void; tool(t: Tool): void; undo(): void; clear(): void; rebuild(): void; pause(): void; menu(): void; mute(): void; tap(): void }
export interface Result { index: number; stars: [boolean, boolean, boolean]; cost: number; broken: number; record: boolean; strain: number; last: boolean }
const WHY = (r: Result) => ['Across', `${pounds(LEVELS[r.index].target)} or less`, 'Nothing broken']
const PRAISE = ['It held. Mostly', 'It held', 'It held', 'Safe as houses']
const everything = new URLSearchParams(location.search).has('unlock')
/** A level opens once the one before it has been finished. */
export const isOpen = (i: number) => everything || !i || !!loadRecord(i - 1)

export class UI {
  readonly root = document.createElement('div')
  readonly field: HTMLElement
  private $ = <T extends HTMLElement>(s: string) => this.root.querySelector<T>(s)!
  private seen: Record<string, string> = {}
  private toastTimer = 0
  private actions: Actions
  constructor(parent: HTMLElement, actions: Actions) {
    this.actions = actions
    this.root.className = 'ui'
    const tool = (m: Material) => `<button class="tool ${m}" data-tool="${m}" aria-pressed="false">${icons[m]}<b>${MATERIALS[m].name}</b><small>£${MATERIALS[m].price}/m</small></button>`
    this.root.innerHTML = `
      <div class="field" aria-label="The gap. Arrows move, Space starts and finishes a beam, 1 to 4 pick a material, X takes a beam out, Enter sends the truck."></div>
      <section class="title" aria-label="Title screen">
        <h1 class="lockup">${LOGO}</h1>
        <div class="modes">
          <button class="mode start"><b></b><small></small></button>
          <button class="mode jobs-open"><b>All jobs</b><small></small></button>
        </div>
      </section>
      <section class="hud" aria-label="The bridge">
        <div class="score">
          <div class="card name"><b></b></div>
          <div class="card money"><b>£0</b><span></span><i><u></u><em></em></i></div>
        </div>
        <div class="card load" hidden><span>Load</span><b>0%</b><i><u></u></i></div>
        <div class="toast" role="status" aria-live="polite"></div>
        <div class="hint" role="status"></div>
        <div class="bar">
          <div class="tools-row" role="toolbar" aria-label="Materials">${(['road', 'timber', 'steel', 'cable'] as const).map(tool).join('')}
            <button class="tool bin" data-tool="bin" aria-pressed="false" aria-label="Take beams out">${icons.bin}</button>
            <button class="tool undo" aria-label="Undo">${icons.undo}</button></div>
          <button class="go"><b></b></button>
        </div>
      </section>
      <nav class="tools" aria-label="Game controls"><button class="mute"></button><button class="pause" aria-label="Pause">${icons.pause}</button></nav>
      <section class="sheet paused" aria-label="Paused" hidden><div>
        <h2>Tea break</h2>
        <button class="big resume">${icons.play} Carry on</button>
        <button class="big plain rebuild">${icons.build} <span>Back to building</span></button>
        <button class="big plain jobs-open">${icons.jobs} All jobs</button>
        <button class="link menu">Clock off</button>
      </div></section>
      <section class="sheet results" aria-label="Results" hidden><div>
        <h2></h2>
        <ol class="stars"></ol>
        <dl></dl>
        <button class="big onward"><span>Next job</span> ${icons.next}</button>
        <button class="big plain rebuild">${icons.build} Improve it</button>
        <button class="link jobs-open">All jobs</button>
      </div></section>
      <section class="sheet jobs" aria-label="All jobs" hidden><div>
        <h2>All jobs</h2>
        <ol class="list"></ol>
        <button class="link back">Back</button>
      </div></section>`
    parent.append(this.root)
    this.field = this.$('.field')
    const on = (s: string, f: () => void) => this.root.querySelectorAll(s).forEach(el => el.addEventListener('click', f))
    on('.start', actions.next); on('.resume, .pause', actions.pause); on('.menu', actions.menu); on('.mute', actions.mute); on('.undo', actions.undo)
    on('.paused .rebuild', () => { if (this.$('.paused .rebuild').dataset.clear) { actions.pause(); actions.clear() } else actions.rebuild() }); on('.results .rebuild', actions.rebuild)
    on('.go', () => { this.$('.go').blur(); actions.go() })
    on('.jobs-open', () => { actions.tap(); this.jobs() }); on('.back', () => { this.$('.jobs').hidden = true; actions.tap() })
    this.root.querySelectorAll<HTMLElement>('[data-tool]').forEach(el => el.addEventListener('click', () => { el.blur(); actions.tool(el.dataset.tool as Tool) }))
    const touch = () => document.body.classList.add('touch')
    if (matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).get('touch') === '1') touch()
    addEventListener('touchstart', touch, { once: true, passive: true })
    this.root.addEventListener('contextmenu', e => e.preventDefault())
  }
  private screen(name: 'title' | 'build' | 'send' | 'paused' | 'results') {
    document.body.dataset.screen = name
    this.$('.paused').hidden = name !== 'paused'; this.$('.results').hidden = name !== 'results'; this.$('.jobs').hidden = true
    this.$('.title').inert = name !== 'title'; this.$('.hud').inert = name !== 'build' && name !== 'send'
  }
  /** Room to leave round the bridge, in pixels: top, right, bottom and left. */
  get room() {
    const w = this.root.clientWidth, h = this.root.clientHeight, tall = h > w, box = (s: string) => this.$(s).getBoundingClientRect()
    if (document.body.dataset.screen === 'title') return tall ? [box('.lockup').bottom + 6, 0, h - box('.modes').top + 6, 0] : [h * 0.12, 0, h * 0.08, w * 0.5]
    return [box('.score').bottom + (tall ? 50 : 4), 0, h - box('.bar').top + 4, 0]
  }
  title(next: number) {
    this.screen('title')
    const done = LEVELS.map((_, i) => loadRecord(i)), stars = done.reduce((n, r) => n + (r?.stars.filter(Boolean).length ?? 0), 0)
    this.$('.start b').textContent = done[0] ? 'Carry on' : 'Start building'; this.$('.start small').textContent = `${next + 1}. ${LEVELS[next].name}`
    this.$('.title .jobs-open small').textContent = stars ? `${stars} of ${LEVELS.length * 3} stars` : `${LEVELS.length} bridges to build`
  }
  jobs() {
    const list = this.$('.list')
    list.innerHTML = LEVELS.map((l, i) => {
      const r = loadRecord(i), open = isOpen(i)
      return `<li><button ${open ? '' : 'disabled'} class="${r ? 'done' : ''}" aria-label="${i + 1}. ${l.name}${open ? r ? `, ${r.stars.filter(Boolean).length} stars` : '' : ', locked'}"><i>${i + 1}</i><b>${l.name}</b><span>${open ? [0, 1, 2].map(s => `<em class="${r?.stars[s] ? 'on' : ''}">${icons.star}</em>`).join('') : icons.lock}</span></button></li>`
    }).join('')
    list.querySelectorAll('button').forEach((el, i) => el.addEventListener('click', () => this.actions.start(i)))
    this.$('.jobs').hidden = false; list.querySelector<HTMLElement>('button:not(.done):not([disabled]), button')?.focus({ preventScroll: true })
  }
  build(index: number) {
    const l = LEVELS[index]
    this.screen('build'); this.set('.name b', `${index + 1}. ${l.name}`); this.go('Send it'); this.toast('')
    this.root.querySelectorAll<HTMLElement>('.tool[data-tool]').forEach(el => { const t = el.dataset.tool as Tool; el.hidden = t !== 'bin' && !l.materials.includes(t) })
    this.$('.money').hidden = false; this.$('.load').hidden = true; this.$('.tools-row').style.visibility = ''
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }
  private go(text: string, again = false) { this.set('.go b', text); this.$('.go').classList.toggle('again', again) }
  send() { this.screen('send'); this.go('Stop'); this.$('.load').hidden = false; this.$('.tools-row').style.visibility = 'hidden' }
  lost(text: string) { this.toast(text, true, 6000); this.go('Try again', true) }
  resume(sending: boolean) { this.screen(sending ? 'send' : 'build'); if (document.activeElement instanceof HTMLElement) document.activeElement.blur() }
  pause() {
    const building = document.body.dataset.screen === 'build', el = this.$('.paused .rebuild')
    this.screen('paused'); el.dataset.clear = building ? '1' : ''; el.querySelector('span')!.textContent = building ? 'Take it all down' : 'Back to building'
    this.$('.resume').focus({ preventScroll: true })
  }
  results(r: Result) {
    this.screen('results'); this.toast(''); this.hint('')
    const el = this.$('.results'), n = r.stars.filter(Boolean).length, why = WHY(r)
    el.querySelector('h2')!.textContent = r.broken ? PRAISE[0] : PRAISE[n]
    el.querySelector('.stars')!.innerHTML = r.stars.map((s, i) => `<li class="${s ? 'on' : ''}" style="--i:${i}"><i>${icons.star}</i>${why[i]}</li>`).join('')
    const spare = Math.round((1 - r.strain) * 100)
    el.querySelector('dl')!.innerHTML = [
      ['Cost', pounds(r.cost) + (r.record ? ' – your cheapest' : '')], r.broken ? ['Lost on the way', `${r.broken} ${r.broken === 1 ? 'beam' : 'beams'}`] : ['Closest to breaking', `${100 - spare}%`],
    ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')
    const next = this.$<HTMLButtonElement>('.onward')
    next.querySelector('span')!.textContent = r.last ? 'Clock off' : 'Next job'; next.onclick = () => r.last ? this.actions.menu() : this.actions.start(r.index + 1)
    next.focus({ preventScroll: true })
  }
  muted(on: boolean) { const b = this.$('.mute'); b.innerHTML = on ? icons.muted : icons.sound; b.setAttribute('aria-label', on ? 'Unmute' : 'Mute') }
  toast(text: string, warn = false, length = 2300) {
    const el = this.$('.toast')
    clearTimeout(this.toastTimer)
    el.className = 'toast'; void el.offsetWidth
    el.textContent = text; if (!text) return
    el.classList.add('show'); el.classList.toggle('warn', warn)
    this.toastTimer = window.setTimeout(() => el.classList.remove('show'), length)
  }
  /** Stays until it is done, or there is another. */
  hint(text: string) { this.set('.hint', text) }
  private set(s: string, text: string) { if (this.seen[s] !== text) this.$(s).textContent = this.seen[s] = text }
  /** What it has cost, with the beam that is being drawn. */
  price(bridge: Bridge, extra?: Beam) {
    const { budget, target } = bridge.level, old = extra && bridge.find(extra.a, extra.b), cost = bridge.cost + (extra ? costOf([extra]) - (old ? costOf([old]) : 0) : 0), el = this.$('.money')
    this.set('.money b', pounds(cost)); this.set('.money span', `of ${pounds(budget)}`)
    el.style.setProperty('--spent', String(Math.min(1, cost / budget))); el.style.setProperty('--target', String(target / budget))
    el.classList.toggle('dear', cost > target); el.classList.toggle('over', cost > budget)
    el.setAttribute('aria-label', `${pounds(cost)} spent of ${pounds(budget)}. ${pounds(target)} or less earns a star`)
  }
  update(bridge: Bridge, tool: Tool) {
    this.price(bridge)
    this.root.querySelectorAll<HTMLElement>('.tool[data-tool]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.tool === tool)))
    this.$<HTMLButtonElement>('.undo').disabled = !bridge.canUndo
    this.field.classList.toggle('erasing', tool === 'bin'); this.$('.go').setAttribute('aria-disabled', String(!bridge.joined)) // still pressed, to be told why
  }
  /** Called every frame while the truck crosses: how near the worst beam is to breaking. */
  strain(share: number) {
    const n = `${Math.min(100, Math.round(share * 100))}%`
    if (this.seen['.load b'] === n) return
    this.set('.load b', n); const el = this.$('.load'); el.style.setProperty('--load', String(Math.min(1, share))); el.classList.toggle('worry', share > 0.45); el.classList.toggle('danger', share > 0.8)
  }
}
