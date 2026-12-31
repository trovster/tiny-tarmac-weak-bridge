/** The truck's load: beams for a bridge, and the sign that says how much it will carry. */
const plank = (y: number, x: number, w: number, colour: string, top: string) => `<path fill="${colour}" stroke-width="6" d="M${x} ${y}h${w}v22H${x}z"/><path fill="none" stroke="${top}" stroke-width="5" d="M${x + 5} ${y + 7}h${w - 10}"/>`
const SIGN = '<circle cx="80" cy="18" r="50" fill="#fff"/><circle cx="80" cy="18" r="37" fill="#fff" stroke="#e5372e" stroke-width="15"/><path fill="none" stroke-width="8.5" stroke-linecap="butt" stroke-linejoin="miter" d="M77 5H61v11q15-4 15 7t-17 8M84 5h23M95.5 5v29"/>'
const LOAD = SIGN + plank(74, 6, 146, '#c48f52', '#efc083') + plank(96, -14, 166, '#7fa6d0', '#c3dcf5')
const EXTRA = ''
const FONT = 'font-family="Barlow, sans-serif" font-weight="900" font-style="italic"'
/** The truck seen from the side, about 250 × 175, wheels on y = 175. The same one as on every Tiny Tarmac. */
const truck = (load: string) => `
  <g stroke="#1d1e23" stroke-width="7" stroke-linejoin="round">
    ${load}
    <path fill="#df3b30" d="M4 118h148V52q0-12 12-12h38q12 0 18 10l22 40q4 7 4 16v38H4z"/>
    <path fill="#9fd0d8" d="M174 58h24q7 0 10 6l14 26h-48z"/>
    <path fill="#fff" stroke-width="5" d="M234 108h12v16h-12z"/><path fill="none" stroke-width="5" d="M8 131h142"/>
    <circle cx="48" cy="148" r="24" fill="#2f3138"/><circle cx="196" cy="148" r="24" fill="#2f3138"/><circle cx="48" cy="148" r="8" fill="#f3ead6"/><circle cx="196" cy="148" r="8" fill="#f3ead6"/>
  </g>`
/** The app icons: the truck, its load and the weight limit, about 260 × 212 from x = -14 and y = -36. */
export const ICON = truck(LOAD) + EXTRA
/** The Arcade badge, a joystick beside the truck, and the white border that goes behind it. The same on every Arcade game. */
const STICK = 'M832 126h118l18 74H814z'
const BADGE = `<g stroke="#1d1e23" stroke-width="7" stroke-linejoin="round"><path fill="#8f949c" d="M882 70h18v58h-18z"/><circle cx="891" cy="52" r="30" fill="#5fe3b5"/><path fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" d="M874 48q3-12 14-14"/><path fill="#7a4fd0" d="${STICK}"/></g>
    <text x="891" y="181" text-anchor="middle" ${FONT} font-size="42" fill="#fff" textLength="122" lengthAdjust="spacingAndGlyphs">ARCADE</text>`
/** The tagline, and again with a narrower outline: the wide one alone leaves see-through specks inside letters like o. The words are a little closer together than usual, or there would be more between them. */
const outlined = (text: string) => text + text.replace('stroke-width="14"', 'stroke-width="7"')
/** The title lockup: Tiny Tarmac's road-sign slabs and truck, with the Arcade badge and a plate for the game's name. */
export const LOGO = `<svg class="logo-art" viewBox="0 -20 1000 640" role="img" aria-label="Tiny Tarmac: Weak Bridge">
  <g transform="rotate(-3 500 300)">
    <g fill="#fff" stroke="#fff" stroke-width="34" stroke-linejoin="round"><path d="M78 66h432l-22 146H56zM52 200h922l-34 224H18z"/><g transform="translate(560 27)"><path d="M2 40 30-12h70l54 50 50-2 46 66v60H4z"/></g><path d="${STICK}M882 70h18v58h-18z"/><circle cx="891" cy="52" r="30"/><path d="M130 414h772l-14 102H114z"/></g>
    <path fill="#26272d" d="M78 66h432l-22 146H56zM52 200h922l-34 224H18z"/>
    <path fill="#34353d" d="M66 372h880l-8 52H18l4-24z"/>
    <g fill="#f3ead6"><path d="M66 387h70l-2 12H64zM186 387h70l-2 12h-70zM306 387h70l-2 12h-70zM426 387h70l-2 12h-70zM546 387h70l-2 12h-70zM666 387h70l-2 12h-70zM786 387h70l-2 12h-70z"/></g>
    <g ${FONT}>
      <text x="92" y="190" font-size="156" fill="#ffbe3d" textLength="372" lengthAdjust="spacingAndGlyphs">TINY</text>
      <text x="58" y="364" font-size="216" fill="#fff" textLength="872" lengthAdjust="spacingAndGlyphs">TARMAC</text>
    </g>
    <g transform="translate(562 26)">${truck(LOAD)}</g>
    ${BADGE}
    <path fill="#5fe3b5" stroke="#26272d" stroke-width="8" stroke-linejoin="round" d="M130 414h772l-14 102H114z"/>
    <text x="500" y="499" text-anchor="middle" ${FONT} font-size="96" fill="#26272d" textLength="700" lengthAdjust="spacingAndGlyphs">WEAK BRIDGE</text>
    ${outlined(`<text x="500" y="588" text-anchor="middle" ${FONT} font-size="42" fill="#fff" stroke="#26272d" stroke-width="14" word-spacing="-3" stroke-linejoin="round" paint-order="stroke">Are you sure it’ll hold?</text>`)}
  </g></svg>`
