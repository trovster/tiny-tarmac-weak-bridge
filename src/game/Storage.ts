import type { Beam } from './Bridge.ts'

const NS = 'tt-bridge'
/** `stars` is which of the three have been earned, and `cost` the cheapest bridge that got across. */
export interface Record { stars: [boolean, boolean, boolean]; cost: number }

function read<T>(key: string, fallback: T, valid: (v: T) => boolean): T {
  try {
    const v = localStorage.getItem(`${NS}:${key}`), value = v === null ? fallback : JSON.parse(v) as T
    return valid(value) ? value : fallback
  } catch { return fallback }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(`${NS}:${key}`, JSON.stringify(value)) } catch { /* private mode or full: nothing to save to */ }
}
const point = (p: unknown) => Array.isArray(p) && p.length === 2 && p.every(Number.isInteger)
export const loadRecord = (level: number) => read<Record | null>(`level:${level}`, null, v => v === null || Array.isArray(v?.stars) && v.stars.length === 3 && Number.isFinite(v.cost))
/** Keeps every star ever earned, not only those of the best try. */
export function saveRecord(level: number, stars: Record['stars'], cost: number) {
  const old = loadRecord(level)
  write(`level:${level}`, { stars: stars.map((s, i) => s || !!old?.stars[i]), cost: Math.min(cost, old?.cost ?? Infinity) })
  return { record: !!old && cost < old.cost }
}
/** The bridge as it was left. Bridge throws out anything that isn't allowed. */
export const loadBridge = (level: number) => read<Beam[]>(`bridge:${level}`, [], v => Array.isArray(v) && v.length < 400 && v.every(b => point(b?.a) && point(b.b) && typeof b.m === 'string'))
export const saveBridge = (level: number, beams: readonly Beam[]) => write(`bridge:${level}`, beams)
export const loadMuted = () => read('muted', false, v => typeof v === 'boolean')
export const saveMuted = (on: boolean) => write('muted', on)
