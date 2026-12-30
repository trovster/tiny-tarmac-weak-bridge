![Tiny Tarmac: Weak Bridge. A loaded red truck on a home-made timber bridge over a river, its beams glowing amber under the weight.](public/assets/img/og-image.jpg)

# Tiny Tarmac: Weak Bridge

> **Are you sure it’ll hold?**

[![Play Tiny Tarmac: Weak Bridge](play-the-game.svg)](https://tiny-tarmac-weak-bridge.games.trovster.com)
<br>
[Find out more](https://games.trovster.com/tiny-tarmac/weak-bridge/)

There is a river in the way. Build a bridge with what the council can spare, send the truck, and watch the beams go from green to red. If one snaps, you'll know which. Then you're back at your bridge, just as you left it.

One of the Tiny Tarmac **Arcade** games: different games from the main series, set in the same small world as [Tiny Tarmac](https://games.trovster.com/tiny-tarmac/).

## How to play

Drag from a yellow bolt, or from the end of any beam, to put in another. The truck needs **road** all the way across, and won't set off without it. Everything else is there to hold the road up. When it looks about right, press **Send it**.

| | Longest | Costs | |
| --- | --- | --- | --- |
| **Road** | 4.5 m | £20 a metre | The only thing a truck can drive on, and not strong enough by itself |
| **Timber** | 4.5 m | £10 a metre | Cheap. Make triangles |
| **Steel** | 6.4 m | £26 a metre | More than twice as strong |
| **Cable** | 13 m | £6 a metre | Strong, but it only pulls |

There are three stars for each bridge: get across, for no more than the target price (the white mark on the budget), with nothing broken. The white sign beside the road says how heavy the truck is.

| Level | |
| --- | --- |
| 1. Mind the Gap | A ditch, and some timber |
| 2. Beck and Call | Nothing to prop it on |
| 3. Pier Pressure | A pier in the middle |
| 4. Mind the Boat | Keep clear below |
| 5. Split Decision | The river splits in two round an island: two bridges, one budget |
| 6. Uphill Struggle | The far side is higher |
| 7. Hang in There | Too deep to prop, so hang it |
| 8. Rush Hour | Three trucks, nose to tail |
| 9. Night Shift | A boulder, in the dark, and a pier in the wrong place |
| 10. Christmas Do | The heaviest truck, in the snow |

| | Keyboard | Mouse | Touch |
| --- | --- | --- | --- |
| Put in a beam | Arrows, and Space at each end | Drag, or click each end | Drag, or tap each end |
| Pick a material | 1 2 3 4 | Buttons | Buttons |
| Take a beam out | X | Right-click | The bin, then tap or drag |
| Undo | Z | Button | Button |
| Send the truck, or stop it | Enter | Button | Button |
| Pause / mute | P or Escape / M | Buttons | Buttons |

It runs offline once it has loaded, and can be added to a phone's home screen. Bridges are saved as you build them.

## Development

```bash
npm install
npm run dev          # http://localhost:5173/
npm test             # every level's bridge, the rules, and the brand files
npm run build
npm run artwork      # icons, logo, artwork, social card and launch images: see docs/artwork.md
```

`?level=5` starts a level straight away, and `?unlock` opens them all.

`src/game/Levels.ts` has the levels, each with one bridge that earns three stars, so **reading it gives the answers away**. `Bridge.ts` is what may be built and what it costs, and `Crossing.ts` is the physics: joints are weights, beams are springs, and it runs at a fixed 960 steps a second, so the same bridge always does the same thing. Neither draws anything. `Valley.ts` draws both. Three.js, TypeScript and Vite; every model and sound is made in code.
