import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
import AxeBuilder from '@axe-core/playwright'
const host = process.env.SITE_URL ?? pathToFileURL(resolve('dist/LUMA.html')).href
mkdirSync('.work/qa', { recursive: true })
const browser = await chromium.launch({ headless: true, channel: process.env.CHANNEL ?? 'chrome' })
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  locale: 'zh-CN',
  reducedMotion: 'reduce',
})
const page = await context.newPage()
const errors: string[] = []
page.setDefaultTimeout(7000)
page.on('pageerror', (err) => errors.push(err.message))
let simulatedFailure = false
page.on('console', (msg) => {
  if (msg.type() === 'error' && !simulatedFailure) errors.push(msg.text().slice(0, 200))
})
const css = (s: string) => page.locator(s)
const click = async (s: string) => css(s).first().click()
const key = async (k: string) => page.keyboard.press(k)
const shot = async (name: string) => {
  await page.waitForTimeout(150)
  await page.screenshot({ path: '.work/qa/' + name + '.jpg', quality: 90 })
}
const audit = async (label: string) => {
  const issues = (
    await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  ).violations
  console.log(
    'Axe',
    label,
    issues.map((v) => v.id + ' ' + v.nodes.map((n) => n.target).join(', ')),
  )
  for (const v of issues)
    if (v.impact === 'critical' || v.impact === 'serious') errors.push(label + ' ' + v.id)
}
async function verifyImages() {
  await page.evaluate(async () => {
    await Promise.all([...document.querySelectorAll<HTMLImageElement>('main img')].map((i) => i.decode()))
  })
}
try {
  await page.goto(host + '#gallery', { waitUntil: 'networkidle' })
  await verifyImages()
  console.log('Initial signal:', await css('.status').textContent())
  await audit('gallery')
  await click('.status')
  await shot('status')
  await audit('dialog')
  await click('dialog .wide-btn')
  await css('.modes button').nth(1).click()
  await page.selectOption('#delay', '5')
  await key('Escape')
  await css('dialog').waitFor({ state: 'detached' })
  await verifyImages()
  assert.match((await css('.panorama img').getAttribute('src'))!, /avif$/)
  await shot('pq')
  await click('.actions .secondary')
  await css('.scrub').waitFor()
  await verifyImages()
  await page.mouse.move(773, 450)
  await page.mouse.down()
  await page.mouse.move(960, 450, { steps: 12 })
  await page.mouse.up()
  assert(Math.abs(Number(await css('.scrub').inputValue()) - 66) < 2)
  await shot('compare')
  await click('.hud-bottom .text-icon')
  await click('[aria-label="下一场景"]')
  await verifyImages()
  await shot('view')
  await key('h')
  await css('.viewer.clean').waitFor()
  await key('h')
  await click('.hud-top button')
  await css('.viewer').waitFor({ state: 'detached' })
  await click('.actions .primary')
  const current = await css('.hud-top h1').textContent()
  await page.waitForFunction((v) => document.querySelector('.hud-top h1')?.textContent !== v, current)
  await key('Space')
  await css('[aria-label="继续播放"]').waitFor()
  await key('Escape')
  await css('.viewer').waitFor({ state: 'detached' })
  await click('[href="#patterns"]')
  await audit('cards')
  await click('.card-grid button')
  for (let i = 0; i < 9; i++) {
    await verifyImages()
    await shot('pattern' + i)
    if (i === 0) {
      await click('.pattern-tools .switch')
      await css('.pattern-tools select').selectOption('800')
      await click('.record button')
      await shot('reference')
      await audit('pattern')
    }
    if (i === 4) {
      await css('.pattern-tools select').nth(1).selectOption('25')
      const box = await css('.test-art .patch').boundingBox()
      assert(box && Math.abs((box.width * box.height) / 1440 / 900 - 0.25) < 0.001)
    }
    if (i < 8) await click('.hud [aria-label="下一个"]')
  }
  await click('[aria-label="退出专项测试"]')
  const download = page.waitForEvent('download')
  await click('.lab-heading .secondary')
  assert((await download).suggestedFilename().endsWith('.json'))
  await click('[href="#dolby"]')
  await css('video').waitFor()
  await audit('dolby')
  for (let i = 0; i < 3; i++) {
    if (i) await css('.sources button').nth(i).click()
    await page.waitForFunction(() => {
      const v = document.querySelector('video')
      return v && (v.readyState >= 1 || v.error)
    })
    if (await css('.movie-start').isVisible()) await click('.movie-start')
    else
      await page.evaluate(() =>
        document
          .querySelector('video')!
          .play()
          .catch(() => {}),
      )
    await page.waitForFunction(() => {
      const v = document.querySelector('video')
      return v && (v.currentTime > 0.35 || v.error)
    })
    await shot('movie' + i)
    const info = await page.evaluate(() => {
      const v = document.querySelector('video')!
      return {
        url: v.src,
        width: v.videoWidth,
        frames: v.getVideoPlaybackQuality().totalVideoFrames,
        time: v.currentTime,
        error: v.error?.message,
      }
    })
    console.log(info)
    if (i === 2) assert(!info.error)
    if (info.error) await css('.error').waitFor()
  }
  await css('input[type=file]').setInputFiles('public/media/luma-dv81.mp4')
  await page.getByText(/Dolby Vision P8\.1 L6/).waitFor()
  await shot('local')
  simulatedFailure = true
  if (host.startsWith('file:')) {
    await css('input[type=file]').setInputFiles({
      name: 'broken.mp4',
      mimeType: 'video/mp4',
      buffer: Buffer.from('invalid movie'),
    })
  } else {
    await page.route('**/luma-dv81.mp4', (route) => route.abort())
    await click('.sources button')
  }
  await css('.error').waitFor()
  simulatedFailure = false
  await click('.error button')
  await page.waitForFunction(() => document.querySelector('video')!.currentTime > 0)
  await page.unroute('**/luma-dv81.mp4')
  await click('[href="#gallery"]')
  for (const [width, height] of [
    [320, 640],
    [375, 667],
    [390, 844],
    [844, 390],
    [820, 1180],
    [1024, 768],
    [1280, 720],
    [1366, 768],
    [1536, 864],
    [1920, 1080],
    [2560, 1080],
  ]) {
    await page.setViewportSize({ width, height })
    const size = await page.evaluate(() => ({
      x: document.documentElement.scrollWidth - innerWidth,
      y: document.documentElement.scrollHeight - innerHeight,
    }))
    if (size.x || size.y) console.log('Scroll', width, height, size)
    assert(size.x <= 1 && size.y <= 1)
    if (width <= 390 || width === 1024 || width === 2560) await shot('viewport' + width)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await click('.actions .secondary')
  await shot('phonecompare')
  await click('.fit-button')
  await shot('phonefit')
  await click('.hud-top button')
  await click('[href="#patterns"]')
  await click('.card-grid button')
  await page.waitForSelector('.pattern-tools select')
  assert.equal(await css('.pattern-tools select').inputValue(), '800')
  await shot('phonepattern')
  assert.deepEqual(errors, [])
  console.log('Browser checks passed')
} catch (err) {
  console.error(errors)
  await shot('failure')
  throw err
} finally {
  await browser.close()
}
