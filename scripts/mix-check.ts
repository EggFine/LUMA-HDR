import { build } from 'vite'
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { worlds } from '../src/live/score'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
const built = await build({
  mode: 'offline',
  logLevel: 'error',
  build: {
    write: false,
    copyPublicDir: false,
    lib: { entry: resolve('scripts/mix-fixture.ts'), name: 'Fixture', formats: ['iife'] },
    rolldownOptions: { output: { codeSplitting: false } },
  },
})
const bundle = Array.isArray(built) ? built[0] : built
if (!('output' in bundle) || bundle.output[0].type !== 'chunk') throw Error('Cannot bundle audio test')
const browser = await chromium.launch({ channel: process.env.CHANNEL ?? 'chrome' })
const page = await browser.newPage()
page.on('pageerror', (e) => console.error(e))
mkdirSync('.work/listen', { recursive: true })
try {
  await page.addScriptTag({ content: bundle.output[0].code })
  for (const [i, world] of worlds.entries()) {
    const { stats, pcm } = await page.evaluate(async (id) => {
      const lib = (window as unknown as { Fixture: typeof import('./mix-fixture') }).Fixture
      return lib.mixdown(id)
    }, world.id)
    const samples = Buffer.from(pcm, 'base64')
    const path = '.work/listen/' + (i + 1) + '.wav'
    const r = Bun.spawnSync(
      ['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', 'pipe:0', path],
      { stdin: samples },
    )
    if (r.exitCode !== 0) throw Error(r.stderr.toString())
    const db = (n: number) => Math.round(20 * Math.log10(n) * 10) / 10
    console.log(
      world.title,
      'peak',
      db(stats.peak),
      'black',
      db(stats.silence),
      'attack',
      db(stats.attack),
      'bed',
      db(stats.body),
      'side',
      db(stats.stereo),
      'offset',
      stats.offset,
    )
    assert(stats.silence < 0.00001 && stats.peak < 0.96 && stats.peak > 0.21)
    assert(stats.attack > 0.07 && stats.body > 0.002 && stats.stereo > 0.0006)
  }
} finally {
  await browser.close()
}
