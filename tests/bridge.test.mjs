// The rules, and whether every level can be done. Nothing here draws anything.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CLEAR, FLEET } from '../src/Boats.ts'
import { Bridge, costOf, MATERIALS, metres, parse, same, SQUARE } from '../src/game/Bridge.ts'
import { Crossing, send, STEP } from '../src/game/Crossing.ts'
import { LEVELS } from '../src/game/Levels.ts'
import { Batch } from '../src/Shapes.ts'

const roads = (beams) => beams.filter((b) => b.m === 'road')
LEVELS.forEach((level, i) => {
  const name = `${i + 1}. ${level.name}`
  test(`${name}: can be done for three stars, within the rules`, () => {
    const bridge = new Bridge(level, level.answer), end = send(level, level.answer)
    assert.equal(bridge.beams.length, level.answer.length, 'every beam is allowed'); assert.ok(bridge.joined)
    assert.ok(bridge.cost <= level.target && level.target < level.budget, `£${bridge.cost}`)
    assert.ok(end.across && !end.broken, JSON.stringify(end)); assert.ok(end.strain < 0.96, `strain ${end.strain}`)
  })
  test(`${name}: road alone isn't enough, and neither is nothing`, () => {
    assert.equal(send(level, roads(level.answer)).across, false)
    assert.equal(send(level, []).across, false)
  })
  test(`${name}: it can be built a beam at a time`, () => {
    const bridge = new Bridge(level), left = [...level.answer]
    for (let n = -1; left.length && n !== left.length;) { n = left.length; for (const b of [...left]) if (!bridge.put(b.a, b.b, b.m)) left.splice(left.indexOf(b), 1) }
    assert.deepEqual(left, []); assert.equal(bridge.cost, costOf(level.answer))
  })
})
test('one level is split in two, by an island, and needs a road over both halves', () => {
  const split = LEVELS.filter((l) => l.crossings.length === 2)
  assert.deepEqual(split.map((l) => l.name), ['Split Decision'])
  const [level] = split, half = level.answer.filter((b) => b.a[0] <= 6 && b.b[0] <= 6)
  assert.equal(new Bridge(level, half).joined, false); assert.equal(send(level, half).across, false)
})
test('the same bridge always does the same thing, however it was built', () => {
  const level = LEVELS[1], strain = send(level, level.answer).strain
  assert.equal(send(level, [...level.answer].reverse().map(({ a, b, m }) => ({ a: b, b: a, m }))).strain, strain)
})
test('trucks come in from off the screen at a steady pace, and how far off makes no difference', () => {
  const level = LEVELS[7], near = new Crossing(level, level.answer), far = new Crossing(level, level.answer)
  far.away = 30
  while (far.away) far.step()
  while (near.trucks[0].front.x < 0) { near.step(); far.step() }
  const [a, b] = near.trucks.map((t) => t.front)
  assert.ok(Math.abs(a.vx - 4.5) < 0.2, `${a.vx} m/s`); assert.ok(Math.abs(a.x - b.x - 9.2) < 0.1, `${a.x - b.x} m apart`)
  while (near.phase === 'crossing') { near.step(); far.step() }
  assert.equal(far.phase, 'across'); assert.deepEqual(far.members.map((m) => m.worst), near.members.map((m) => m.worst))
  near.again(); assert.equal(near.phase, 'crossing'); assert.ok(near.trucks[0].front.x < -9)
})
test('no boat is taller than it says, and there is always a choice of them that fit under the lowest beams', () => {
  for (const c of FLEET) {
    const b = new Batch(); c.build(b, 0xffffff); const g = b.geometry(); g.computeBoundingBox()
    assert.ok(g.boundingBox.max.y <= c.tall, `${g.boundingBox.max.y} > ${c.tall}`); assert.equal(b.offset, undefined)
  }
  for (const l of LEVELS) assert.ok(FLEET.filter((c) => c.tall < (l.low - l.water) * SQUARE - CLEAR).length > 1 || l.width < 10, l.name)
})
test('cable only pulls', () => {
  const level = LEVELS[6], c = new Crossing(level, level.answer)
  while (c.phase === 'crossing') { c.step(); for (const m of c.members) if (m.beam.m === 'cable') assert.ok(m.force >= 0) }
  assert.equal(send(LEVELS[0], parse('road 0,0 2,0 4,0; timber 0,-1 2,0 4,-1').map((b) => b.m === 'timber' ? { ...b, m: 'cable' } : b)).across, false, 'cable is no prop')
})
test('a bridge that nobody drives on settles, and carries only itself', () => {
  const level = LEVELS[1], c = new Crossing({ ...level, trucks: 0 }, level.answer)
  for (let t = 0; t < 4; t += STEP) c.step()
  assert.ok(c.strain < 0.25, String(c.strain)); assert.ok(c.joints.every((j) => Math.hypot(j.vx, j.vy) < 0.01))
})
test('refuses the ground, places to keep clear, steep road, long beams, loose ends and overspending', () => {
  const gap = new Bridge(LEVELS[0]), boat = new Bridge(LEVELS[3])
  assert.equal(gap.refuses([0, 0], [-1, -1], 'timber'), 'ground'); assert.equal(gap.refuses([0, 0], [0, -1], 'timber'), undefined) // down the face of the bank
  assert.equal(boat.refuses([0, 0], [1, -1], 'timber'), 'clear'); assert.equal(gap.refuses([0, 0], [1, 1], 'road'), 'steep')
  assert.equal(gap.refuses([0, 0], [3, 0], 'timber'), 'long'); assert.equal(gap.refuses([1, 1], [2, 1], 'timber'), 'loose')
  assert.equal(gap.refuses([0, 0], [1, 0], 'steel'), 'none', 'not on this level')
  let why
  for (let x = 0; x < 3 && !why; x++) for (const y of [0, 1, 2, 3]) for (const [u, v] of [[1, 0], [0, 1], [1, 1]]) why ??= [undefined, 'none', 'loose', 'ground', 'long'].includes(gap.put([x, y], [x + u, y + v], 'timber')) ? undefined : 'money'
  assert.equal(why, 'money'); assert.ok(gap.cost <= LEVELS[0].budget)
})
test('a beam is never longer than its material, wherever it is dragged', () => {
  const bridge = new Bridge({ ...LEVELS[9], budget: 1e9 })
  for (const m of LEVELS[9].materials) for (let i = 0; i < 300; i++) {
    const p = bridge.reach([0, 0], [Math.sin(i) * 14, Math.cos(i * 1.7) * 9], m)
    assert.ok(p && metres([0, 0], p) <= MATERIALS[m].reach && !same(p, [0, 0]))
  }
})
test('undo goes back, and a saved bridge that breaks the rules is thrown out', () => {
  const b = new Bridge(LEVELS[0])
  b.put([0, 0], [2, 0], 'road'); b.put([0, 0], [2, 0], 'timber'); assert.deepEqual(b.beams.map((e) => e.m), ['timber'])
  b.undo(); assert.deepEqual(b.beams.map((e) => e.m), ['road']); b.undo(); assert.equal(b.beams.length, 0); assert.equal(b.undo(), false)
  assert.equal(new Bridge(LEVELS[0], parse('road 0,0 4,0; steel 0,0 2,0; timber 0,-1 2,0')).beams.length, 1)
})
