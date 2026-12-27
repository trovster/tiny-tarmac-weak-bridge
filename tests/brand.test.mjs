// The title card's brand files exist and agree with each other.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { LOGO } from '../src/ui/logo.ts'

const url = (f) => new URL('../' + f, import.meta.url), read = (f) => readFileSync(url(f), 'utf8')
test('icons, logo and social card exist', () => {
  for (const f of ['ui/favicon-32.png', 'ui/apple-touch-icon.png', 'ui/icon-192.png', 'ui/icon-512.png', 'ui/logo.webp', 'img/og-image.jpg']) assert.ok(existsSync(url('public/assets/' + f)), f)
})
test('one background colour everywhere', () => {
  for (const f of ['index.html', 'public/site.webmanifest', 'scripts/artwork.mjs', 'src/style.css']) assert.ok(read(f).includes('#2a2350'), f)
  assert.ok(read('scripts/startup-images.py').includes('0x2A, 0x23, 0x50'))
})
test('one tagline everywhere', () => {
  const tagline = JSON.parse(read('package.json')).description
  assert.equal(JSON.parse(read('public/site.webmanifest')).description, tagline)
  assert.ok(LOGO.includes(`>${tagline}<`) && read('README.md').includes(`**${tagline}**`) && read('index.html').includes(tagline.slice(0, -1)))
})
