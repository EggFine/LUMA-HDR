import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import { keys, worlds } from '../src/live/score'
import { lightRise, frameBytes } from '../src/live/direction'
import { mkdirSync } from 'node:fs'
const browser = await chromium.launch({ channel: process.env.CHANNEL ?? 'chrome' })
const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1280, height: 768 } })
page.setDefaultTimeout(11000)
const errors: string[] = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text().slice(0, 200))
})
mkdirSync('.work/listen', { recursive: true })
type CueLog = {
  at: number
  now: number
  crest: number
  scene: number
  when: number
  frameError: number
  frameSpan: number
}
declare global {
  interface Window {
    audioCues: CueLog[]
    visualAge: number
    visualId: number
    playingAudio?: AudioContext
  }
}
try {
  await page.addInitScript((size) => {
    window.audioCues = []
    const play = AudioBufferSourceNode.prototype.start
    const write = GPUQueue.prototype.writeBuffer
    let lastFrame = 0
    let pending: CueLog | undefined
    AudioBufferSourceNode.prototype.start = function (...args) {
      const ctx = this.context as AudioContext
      window.playingAudio = ctx
      // Only the centred pressure wave on ignition is mono and at 1x in black.
      if (this.buffer?.numberOfChannels === 1 && this.playbackRate.value === 1) {
        const pcm = this.buffer.getChannelData(0)
        let peak = 0
        for (let i = 1; i < pcm.length; i++) if (Math.abs(pcm[i]) > Math.abs(pcm[peak])) peak = i
        pending = {
          at: args[0]!,
          now: ctx.currentTime,
          crest: peak / this.buffer.sampleRate,
          scene: -1,
          when: Infinity,
          frameError: Infinity,
          frameSpan: 0,
        }
      }
      Reflect.apply(play, this, args)
    }
    GPUQueue.prototype.writeBuffer = function (...args) {
      Reflect.apply(write, this, args)
      if (args[2].byteLength !== size) return
      const data = new Float32Array(args[2] as ArrayBuffer)
      const clock = performance.now(),
        dt = (clock - lastFrame) / 1000
      lastFrame = clock
      window.visualAge = data[52]
      window.visualId = data[11]
      if (pending && data[52] < 0) window.audioCues.push(pending)
      pending = undefined
      const last = window.audioCues.at(-1),
        ctx = window.playingAudio
      if (!ctx || !last || data[52] > 0.42) return
      if (last.scene === -1) last.scene = data[11]
      if (last.scene !== data[11] || Math.abs(data[52] - last.crest) >= Math.abs(last.frameError)) return
      last.frameError = data[52] - last.crest
      last.frameSpan = dt
      const stamp = ctx.getOutputTimestamp()
      const clockNow = stamp.performanceTime
        ? stamp.contextTime! + (clock - stamp.performanceTime) * 0.001
        : ctx.currentTime - ctx.baseLatency - ctx.outputLatency
      last.when = clockNow + Math.min(dt, 0.04)
    }
  }, frameBytes)
  await page.goto(process.env.SITE_URL ?? pathToFileURL(resolve('dist/LUMA.html')).href)
  await page.waitForFunction(() => window.visualAge > 1.5)
  assert.equal(await page.evaluate(() => window.playingAudio), undefined)
  await page.screenshot({ path: '.work/listen/start.jpg' })
  await page.keyboard.press('m')
  await page.waitForFunction(() => window.audioCues.length === 1)
  for (let n = 0; n < worlds.length; n++) {
    if (n) await page.keyboard.press(keys[n])
    await page.waitForFunction(
      ([number, id]) => window.audioCues.length >= number && window.visualAge > 0.5 && window.visualId === id,
      [n + 1, worlds[n].id],
    )
    const cue = await page.evaluate(() => window.audioCues.at(-1)!)
    const error = 1000 * (cue.when - cue.at - cue.crest)
    console.log(
      worlds[n].title,
      'lead',
      Math.round((cue.at - cue.now) * 1000),
      'ms, sample peak',
      Math.round(cue.crest * 1000),
      'ms, estimated A/V deviation',
      error.toFixed(1),
      'ms',
    )
    assert.equal(cue.scene, worlds[n].id)
    assert(cue.at > cue.now)
    assert(Math.abs(cue.crest - lightRise(cue.scene)) <= 1 / 32000)
    assert(Math.abs(error) < Math.max(0.035, cue.frameSpan * 1.6) * 1000)
  }
  await page.keyboard.press('m')
  await page.waitForFunction(() => window.playingAudio?.state === 'suspended')
  const before = await page.evaluate(() => window.audioCues.length)
  await page.keyboard.press('m')
  await page.waitForFunction(() => window.playingAudio?.state === 'running')
  await page.waitForTimeout(320)
  assert.equal(await page.evaluate(() => window.audioCues.length), before)
  await page.mouse.move(505, 425)
  await page.getByRole('button', { name: '光影调节' }).click()
  await page.getByRole('button', { name: '声音', exact: true }).click()
  await page.locator('.sound-options input').nth(1).fill('1.2')
  await page.locator('.sound-options input').nth(3).fill('40')
  await page.screenshot({ path: '.work/listen/panel.jpg' })
  await page.getByRole('button', { name: '重放本幕' }).click()
  await page.waitForFunction((n) => window.audioCues.length > n && window.visualAge > 0.5, before)
  const adjusted = await page.evaluate(() => window.audioCues.at(-1)!)
  assert(Math.abs(adjusted.when - adjusted.at - adjusted.crest + 0.04) < 0.045)
  await page.keyboard.press('Space')
  await page.waitForFunction(() => window.playingAudio?.state === 'suspended')
  await page.keyboard.press('Space')
  await page.waitForFunction(() => window.playingAudio?.state === 'running')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.mouse.move(150, 380)
  await page.getByRole('button', { name: '光影调节' }).click()
  await page.getByRole('button', { name: '声音', exact: true }).click()
  await page.screenshot({ path: '.work/listen/mobile.jpg' })
  assert.deepEqual(errors, [])
  console.log('Audio sync checks passed')
} catch (e) {
  console.log(
    errors,
    await page.evaluate(() => ({
      state: window.playingAudio?.state,
      age: window.visualAge,
      cues: window.audioCues,
    })),
  )
  await page.screenshot({ path: '.work/listen/fail.jpg' })
  throw e
} finally {
  await browser.close()
}
