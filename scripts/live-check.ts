import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { keys, worlds } from '../src/live/score'
import { frameBytes } from '../src/live/direction'
import assert from 'node:assert/strict'
import AxeBuilder from '@axe-core/playwright'

const base = process.env.SITE_URL ?? pathToFileURL(resolve('dist/LUMA.html')).href
const browser = await chromium.launch({ headless: true, channel: process.env.CHANNEL ?? 'chrome' })
const issues: string[] = []
mkdirSync('.work/live', { recursive: true })
declare global {
  interface Window {
    peak?: number
    submitted?: number
    cues: Record<number, { dark?: number; ignition?: number; lit?: number; age: number }>
    activeScene: number
  }
}

// Only the QA browser requests copy access to the canvas. Inspect actual presented
// RGBA16F codes before system compositing. No CSS media queries are mocked.
try {
  for (const backend of ['WebGPU', 'WebGL 2', 'Canvas 2D']) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      locale: 'zh-CN',
      hasTouch: true,
    })
    await context.addInitScript(
      ({ backend, frameBytes }) => {
        if (backend !== 'WebGPU') {
          Object.defineProperty(navigator, 'gpu', { value: undefined })
          if (backend === 'Canvas 2D') {
            const real = HTMLCanvasElement.prototype.getContext
            Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
              value: function (k: string, ...args: unknown[]) {
                return k === 'webgl2' ? null : Reflect.apply(real, this, [k, ...args])
              },
            })
          }
          return
        }
        const original = GPUCanvasContext.prototype.configure
        let ctx: GPUCanvasContext, device: GPUDevice
        GPUCanvasContext.prototype.configure = function (o) {
          ctx = this
          device = o.device
          original.call(this, { ...o, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC })
        }
        const write = GPUQueue.prototype.writeBuffer
        window.cues = {}
        let id = -1,
          age = 0
        GPUQueue.prototype.writeBuffer = function (buffer, offset, src, start, size) {
          Reflect.apply(write, this, [buffer, offset, src, start, size])
          if (src instanceof ArrayBuffer && src.byteLength === frameBytes) {
            const u = new Float32Array(src)
            window.activeScene = id = u[11]
            age = u[52]
            if (!window.cues[id] || age < window.cues[id].age - 0.1) window.cues[id] = { age }
            window.cues[id].age = age
          }
        }
        const submit = GPUQueue.prototype.submit
        GPUQueue.prototype.submit = function (buffers) {
          submit.call(this, buffers)
          window.submitted = (window.submitted ?? 0) + 1
          const cue = window.cues[id]
          const dark = age < 0 && cue?.dark === undefined
          const ignition = age >= 0.1 && age < 0.31 && cue?.ignition === undefined
          const requested = window.peak === -1
          if (!requested && !dark && !ignition) return
          if (requested) window.peak = -2
          if (dark) cue.dark = -1
          if (ignition) cue.ignition = -1
          const tex = ctx.getCurrentTexture()
          const bytesPerRow = Math.ceil((tex.width * 8) / 256) * 256
          const buffer = device.createBuffer({
            size: bytesPerRow * tex.height,
            usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
          })
          const encoder = device.createCommandEncoder()
          encoder.copyTextureToBuffer({ texture: tex }, { buffer, bytesPerRow }, [tex.width, tex.height])
          submit.call(this, [encoder.finish()])
          void buffer.mapAsync(GPUMapMode.READ).then(() => {
            const a = new Uint16Array(buffer.getMappedRange())
            let peak = 0,
              lit = 0
            for (let row = 0; row < tex.height; row++)
              for (let col = 0; col < tex.width; col++) {
                const i = (row * bytesPerRow) / 2 + col * 4
                const pixel = Math.max(a[i], a[i + 1], a[i + 2])
                if (pixel >= 0x7c00) throw Error('Invalid linear output')
                peak = Math.max(peak, pixel)
                if (pixel > 0x3c00) lit++
              }
            buffer.unmap()
            buffer.destroy()
            const value =
              peak < 1024 ? peak * 2 ** -24 : 2 ** ((peak >> 10) - 15) * (1 + (peak & 1023) / 1024)
            if (requested) window.peak = value
            if (dark) cue.dark = value
            if (ignition) {
              cue.ignition = value
              cue.lit = lit / (tex.width * tex.height)
            }
          })
        }
      },
      { backend, frameBytes },
    )
    const page = await context.newPage()
    page.setDefaultTimeout(15000)
    page.on('pageerror', (e) => issues.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error' || (m.type() === 'warning' && !m.text().includes('powerPreference')))
        issues.push(m.text().slice(0, 230))
    })
    let watching = true
    page.on('request', (req) => {
      if (watching && /\.(jpg|avif|webp|mp4|png)(\?|$)/i.test(req.url())) issues.push(req.url())
    })
    const peak = async () => {
      await page.evaluate(() => {
        window.peak = -1
      })
      await page.waitForFunction(() => window.peak! >= 0)
      return await page.evaluate(() => window.peak!)
    }
    const shot = async (name: string) => {
      await page.screenshot({ path: '.work/live/' + name + '.jpg', quality: 94 })
    }
    const key = (s: string) => page.keyboard.press(s)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const select = (id: string, value: string) => page.locator(id).selectOption(value)
    await page.goto(base)
    await page.waitForSelector('canvas')
    await page.waitForTimeout(1830)
    if (backend === 'WebGPU') {
      await shot('first')
      const issuesA11y = (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()).violations
      console.log(
        'Axe',
        issuesA11y.map((v) => v.id),
      )
      for (const v of issuesA11y) if (v.impact === 'critical' || v.impact === 'serious') issues.push(v.id)
    }
    await page.mouse.move(800, 450)
    await button('光影调节').click()
    const engine = await page.locator('.mix-engine').textContent()
    console.log(backend, engine)
    assert(engine?.includes(backend))
    if (backend === 'WebGPU') {
      await select('#dynamic-range', 'standard')
      const standard = await peak()
      await select('#dynamic-range', 'extended')
      const extended = await peak()
      console.log({ standard, extended })
      assert(standard < 1.01 && extended > 1.1)
      await select('#tour', '10')
    }
    await key('Escape')
    await page.locator('dialog').waitFor({ state: 'detached' })
    if (backend === 'WebGPU') {
      await button('开启音效').click()
      await key('r')
      await page.waitForFunction(() => window.cues[6]?.age < 0)
      await page.waitForFunction(() => window.cues[6]?.age > 1.2)
      assert.equal(await page.evaluate(() => window.cues[6].dark), 0)
      assert((await page.evaluate(() => window.cues[6].ignition!)) > 1.1)
      await page.mouse.move(635, 420)
      await page.mouse.down()
      await page.mouse.move(1090, 210, { steps: 12 })
      await page.waitForTimeout(780)
      await shot('drag')
      await page.mouse.up()
      await page.waitForTimeout(220)
      await shot('release')
      await button('静音').click()
      await key('h')
      await page.locator('.clean-view').waitFor()
      await key('h')
      await button('暂停').click()
      await page.waitForTimeout(310)
      const frames = await page.evaluate(() => window.submitted)
      await page.waitForTimeout(330)
      assert.equal(await page.evaluate(() => window.submitted), frames)
      await button('播放').click()
      await page.waitForSelector('.orbit-selector button:nth-child(2)[aria-pressed=true]', {
        state: 'attached',
        timeout: 16500,
      })
      console.log('autoplay changed worlds')
    }
    for (let i = 2; i <= worlds.length; i++) {
      if (backend !== 'WebGPU' || i !== 2) await key(keys[i - 1])
      await page.waitForSelector('.orbit-selector button:nth-child(' + i + ')[aria-pressed=true]', {
        state: 'attached',
      })
      if (backend === 'WebGPU') {
        await page.waitForFunction(
          (id) => window.activeScene === id && window.cues[id].age > 1.42,
          worlds[i - 1].id,
        )
      } else await page.waitForTimeout(920)
      if (i === 12 || i === 10 || i === 11) {
        await page.touchscreen.tap(670, 300)
        await page.waitForTimeout(400)
      }
      if (backend === 'WebGPU') {
        assert.equal(await page.locator('.caption h1').innerText(), worlds[i - 1].title)
        const value = await peak()
        const cue = await page.evaluate((id) => window.cues[id], worlds[i - 1].id)
        console.log(
          i,
          'black',
          cue.dark,
          'burst',
          cue.ignition,
          'settled',
          value,
          'HDR pixels %',
          Math.round(cue.lit! * 1000) / 10,
        )
        assert.equal(cue.dark, 0)
        assert(cue.ignition! > 1.1 && cue.lit! > 0 && cue.lit! < 0.55)
        assert(value > 0.1)
        await shot('world' + i)
      }
    }
    if (backend === 'WebGPU') {
      await page.setViewportSize({ width: 390, height: 844 })
      await key('1')
      await page.waitForTimeout(2130)
      await shot('phone')
      for (const width of [320, 390, 740, 768, 990, 1152, 1280, 1920]) {
        await page.setViewportSize({ width, height: width < 740 ? 780 : 800 })
        await page.mouse.move(width / 2, 310)
        const visible = await page.locator('.orbit-selector button').evaluateAll((elements) =>
          elements.every((button) => {
            const box = button.getBoundingClientRect()
            return box.x >= 0 && box.y >= 0 && box.right <= innerWidth && box.bottom <= innerHeight
          }),
        )
        assert(visible, 'clipped navigation at ' + width)
      }
      await page.setViewportSize({ width: 390, height: 844 })
      await page.touchscreen.tap(230, 310)
      await button('光影调节').click()
      await shot('control')
      watching = false
      await page.locator('.more a[href="#gallery"]').click()
      await page.waitForSelector('.gallery')
      await page.locator('.brand').click()
      await page.waitForSelector('.show canvas')
    }
    await context.close()
  }
  assert.deepEqual(issues, [])
  console.log('Live checks passed')
} finally {
  await browser.close()
}
