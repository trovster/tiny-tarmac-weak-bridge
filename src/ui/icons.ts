import { ArrowRight01Icon, Delete02Icon, GridViewIcon, Hammer01Icon, PauseIcon, PlayIcon, SquareLock02Icon, Undo02Icon, VolumeHighIcon, VolumeMute02Icon } from '@hugeicons/core-free-icons'

type Icon = readonly (readonly [string, { readonly [key: string]: string | number }])[]
/** Hugeicons are `[tag, attributes][]` trees: render one to an inline SVG string that inherits `currentColor` and the font size. */
const svg = (icon: Icon) =>
  `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" aria-hidden="true" focusable="false">${icon
    .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([k]) => k !== 'key').map(([k, v]) => `${k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())}="${v}"`).join(' ')}/>`)
    .join('')}</svg>`

const drawn = (body: string, box = '0 0 40 24') => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`
export const icons = {
  pause: svg(PauseIcon), play: svg(PlayIcon), sound: svg(VolumeHighIcon), muted: svg(VolumeMute02Icon), undo: svg(Undo02Icon), bin: svg(Delete02Icon), jobs: svg(GridViewIcon), build: svg(Hammer01Icon), next: svg(ArrowRight01Icon), lock: svg(SquareLock02Icon),
  star: '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true"><path fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="m12 2.5 2.9 6.2 6.7.8-5 4.6 1.4 6.7L12 17.4l-6 3.4 1.4-6.7-5-4.6 6.7-.8z"/></svg>',
  // What each material looks like, on its button.
  road: drawn('<path fill="#7a5a3c" d="M0 15h40v5H0z"/><path fill="#6b6d78" d="M0 7h40v8H0z"/><path fill="#fff6e4" d="M3 10h9v2H3zM16 10h9v2h-9zM29 10h9v2h-9z"/>'),
  timber: drawn('<g transform="rotate(-18 20 12)"><path fill="#c48f52" d="M0 8h40v8H0z"/><path fill="#e9b878" d="M0 8h40v2H0z"/><path stroke="#8d6236" stroke-width="1.4" d="M5 13h12M22 12.4h13"/></g>'),
  steel: drawn('<g transform="rotate(-18 20 12)"><path fill="#7fa6d0" d="M0 6h40v3H0zM0 15h40v3H0z"/><path fill="#4d7198" d="M0 9h40v6H0z"/></g>'),
  cable: drawn('<path fill="none" stroke="#c9ccd6" stroke-width="3" d="M1 5q19 20 38 3"/><path fill="none" stroke="#5d616e" stroke-width="3" stroke-dasharray="2 3" d="M1 5q19 20 38 3"/>'),
}
