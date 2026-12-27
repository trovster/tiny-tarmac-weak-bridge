import { parse } from './Bridge.ts'
import type { Beam, Material, Point } from './Bridge.ts'

export type Load = 'none' | 'parcels' | 'logs' | 'pipes' | 'presents' | 'boulder'
/** Everything is in squares of 2 m, except `weight` (tonnes, for each truck). */
export interface Level {
  name: string; about: string
  /** How wide the gap is, from the near lip at x = 0. */
  width: number
  /** What there is to drive on: from, to and how high. The near bank, any islands, and the far bank. */
  ground: readonly (readonly [number, number, number])[]
  /** The surface of the river, and the bottom of it. */
  water: number; bed: number
  /** The lowest and highest rows that can be built on. */
  low: number; high: number
  /** Where beams can be fixed: in the banks, on `piers` in the river, and on `pylons` on the banks. */
  bolts: readonly Point[]
  piers: readonly Point[]; pylons: readonly Point[]
  /** Left, bottom, right and top of somewhere to keep clear. */
  clear?: readonly [number, number, number, number]
  /** The stretches that need road. */
  crossings: readonly (readonly [Point, Point])[]
  materials: readonly Material[]
  weight: number; trucks: number; load: Load; colour: number; mood: number
  budget: number; target: number
  /** One bridge that earns three stars: for the tests, and behind the title. */
  answer: readonly Beam[]
}
type Given = Pick<Level, 'name' | 'about' | 'width' | 'materials' | 'weight' | 'budget' | 'target' | 'mood'> & Partial<Omit<Level, 'answer'>> & { banks?: [Point[], Point[]]; far?: number; islands?: [number, number, number][]; answer: string }
const FAR = 200
function level({ banks = [[], []], far = 0, islands = [], ...l }: Given): Level {
  const ground = [[-FAR, 0, 0], ...islands, [l.width, FAR, far]] as [number, number, number][], piers = l.piers ?? [], pylons = l.pylons ?? []
  const lips = ground.flatMap(([from, to, y]) => [from, to].filter(x => Math.abs(x) < 100).map(x => [x, y] as const))
  return {
    water: -4, bed: -5.2, low: -3, high: 4, trucks: 1, load: 'parcels', colour: 0xdf3b30, ...l, ground, piers, pylons, answer: parse(l.answer), bolts: [...lips, ...banks.flat(), ...piers, ...pylons],
    crossings: ground.slice(1).map(([from, , y], i) => [[ground[i][1], ground[i][2]], [from, y]] as const),
  }
}

export const LEVELS: readonly Level[] = [
  level({
    name: 'Mind the Gap', about: 'Lay a road, then prop it up', width: 4, materials: ['road', 'timber'], weight: 4, load: 'none', budget: 420, target: 270, mood: 0,
    banks: [[[0, -1]], [[4, -1]]], answer: 'road 0,0 2,0 4,0; timber 0,-1 2,0 4,-1',
  }),
  level({
    name: 'Beck and Call', about: 'Triangles don’t fold. Squares do', width: 6, materials: ['road', 'timber'], weight: 5, budget: 750, target: 520, mood: 0,
    answer: 'road 0,0 2,0 4,0 6,0; timber 0,0 1,-1 2,0 3,-1 4,0 5,-1 6,0; timber 1,-1 3,-1 5,-1',
  }),
  level({
    name: 'Pier Pressure', about: 'There’s a pier. Lean on it', width: 8, materials: ['road', 'timber'], weight: 8, load: 'logs', budget: 1050, target: 740, mood: 1, piers: [[4, -2]],
    answer: 'road 0,0 2,0 4,0 6,0 8,0; timber 4,-2 4,0; timber 0,0 1,-1 2,0 3,-1 4,-2 5,-1 6,0 7,-1 8,0; timber 1,-1 3,-1 4,0 5,-1 7,-1',
  }),
  level({
    name: 'Mind the Boat', about: 'Keep clear below. Build above', width: 6, materials: ['road', 'timber', 'steel'], weight: 8, load: 'pipes', budget: 1100, target: 720, mood: 1, water: -2, bed: -3.2, low: -1, clear: [0, -4, 6, 0],
    answer: 'road 0,0 2,0 4,0 6,0; steel 0,0 2,1 4,1 6,0; timber 2,1 2,0; timber 4,1 4,0; timber 2,1 4,0',
  }),
  level({
    name: 'Split Decision', about: 'Two bridges. One budget', width: 14, materials: ['road', 'timber', 'steel'], weight: 8, load: 'parcels', budget: 1500, target: 1050, mood: 2, islands: [[6, 8, -1]], banks: [[[0, -2]], [[14, -2]]],
    answer: 'road 0,0 2,0 4,0 6,-1; road 8,-1 10,0 12,0 14,0; steel 0,-2 2,0; steel 14,-2 12,0; timber 0,-2 2,-1 4,0; timber 2,-1 2,0; timber 14,-2 12,-1 10,0; timber 12,-1 12,0',
  }),
  level({
    name: 'Uphill Struggle', about: 'The far side is higher up', width: 8, far: 2, materials: ['road', 'timber', 'steel'], weight: 9, load: 'logs', budget: 1500, target: 1050, mood: 1, banks: [[[0, -2]], [[8, 0]]],
    answer: 'road 0,0 2,0 4,1 6,2 8,2; steel 0,-2 2,0 5,0 8,0 6,2; timber 5,0 6,2; timber 4,1 5,0',
  }),
  level({
    name: 'Hang in There', about: 'Too deep to prop. Try cable', width: 10, materials: ['road', 'timber', 'cable'], weight: 9, load: 'pipes', budget: 1000, target: 680, mood: 0, water: -9, bed: -10, low: -2, pylons: [[0, 4], [10, 4]],
    answer: 'road 0,0 2,0 4,0 6,0 8,0 10,0; cable 0,4 2,0; cable 0,4 4,0; cable 10,4 8,0; cable 10,4 6,0',
  }),
  level({
    name: 'Rush Hour', about: 'Three trucks, nose to tail', width: 10, materials: ['road', 'timber', 'steel', 'cable'], weight: 7, trucks: 3, budget: 1600, target: 1120, mood: 2, banks: [[[0, -2]], [[10, -2]]],
    answer: 'road 0,0 2,0 4,0 6,0 8,0 10,0; steel 0,-2 2,0; steel 10,-2 8,0; cable 2,0 3,-1 5,-2 7,-1 8,0; steel 4,0 5,-2 6,0; timber 3,-1 4,0; timber 6,0 7,-1',
  }),
  level({
    name: 'Night Shift', about: 'Somebody put the pier in the wrong place', width: 11, materials: ['road', 'timber', 'steel', 'cable'], weight: 14, load: 'boulder', budget: 2000, target: 1380, mood: 3, piers: [[3, -2]],
    answer: 'road 0,0 2,0 4,0 5,0 7,0 9,0 11,0; steel 3,-2 2,0; steel 3,-2 4,0 5,2 8,2 9,2 11,0; timber 8,2 7,0; timber 8,2 9,0; cable 5,2 5,0; cable 5,2 7,0; cable 9,2 9,0',
  }),
  level({
    name: 'Christmas Do', about: 'The widest river, and the heaviest truck', width: 13, materials: ['road', 'timber', 'steel', 'cable'], weight: 18, load: 'presents', budget: 2600, target: 1750, mood: 4, pylons: [[0, 4], [13, 4]], banks: [[[0, -2]], [[13, -2]]],
    answer: 'road 0,0 2,0 4,0 5,0 7,0 9,0 11,0 13,0; cable 0,4 4,0; cable 0,4 5,2; cable 13,4 10,2; cable 13,4 9,0; cable 5,2 5,0; cable 7,0 10,2; cable 3,-2 2,0; cable 9,-1 11,0; cable 5,2 7,0; cable 5,0 9,-1; cable 10,2 11,0; steel 0,-2 2,0; steel 13,-2 11,0; steel 5,2 4,0; steel 0,-2 3,-2; timber 3,-2 4,0; timber 9,-1 9,0',
  }),
]
