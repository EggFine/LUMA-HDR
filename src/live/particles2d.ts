import type { Renderer } from './renderer'

// Last resort for locked-down browsers with both GPU APIs disabled.
export function particles2D(): Renderer {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { alpha: false })!
  const count = 4600
  const seeds = Float32Array.from({ length: count * 3 }, () => Math.random())
  return {
    canvas,
    backend: 'Canvas 2D',
    hdr: false,
    resize(w, h) {
      canvas.width = w
      canvas.height = h
    },
    draw(data) {
      const [w, h, t, , ox, oy, , , charge, age, power, scene, exposure] = data
      ctx.globalCompositeOperation = 'source-over'
      const [ageFromCue, exit, front, light, strength] = data.subarray(52, 57)
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, w, h)
      if (ageFromCue <= 0) return
      ctx.save()
      ctx.translate(w / 2, h / 2)
      ctx.globalCompositeOperation = 'lighter'
      const scale = Math.min(h, w * 1.28)
      const focusX = [-0.18, -0.27, 0, -0.04, 0, 0, 0.23, 0, 0, 0, 0, 0.22][scene]
      const focusY = [0.02, 0.02, 0, 0.1, 0.11, 0, 0.07, -0.12, -0.06, 0.12, 0, 0.17][scene]
      const iris = Math.min(1, Math.max(0, front * 1.24)) * (1 - exit * exit)
      if (light > 0.001) {
        const cx = focusX * scale,
          cy = -focusY * scale
        const hue = [34, 160, 220, 286, 35, 340, 21, 222, 315, 188, 162, 40][scene]
        const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, scale * 0.3)
        gradient.addColorStop(0, 'white')
        gradient.addColorStop(0.067, 'hsl(' + hue + ' 100% 72%)')
        gradient.addColorStop(0.28, 'hsl(' + hue + ' 100% 46% / 50%)')
        gradient.addColorStop(1, 'transparent')
        ctx.globalAlpha = Math.min(1, light)
        ctx.fillStyle = gradient
        ctx.fillRect(-w / 2, -h / 2, w, h)
      }
      const wave = power * Math.exp(-age * 1.7)
      if (scene === 0) ctx.rotate(-0.23 + ox * 0.44)
      for (let i = 0; i < count; i++) {
        const a = seeds[3 * i],
          b = seeds[3 * i + 1],
          c = seeds[3 * i + 2]
        let x,
          y,
          alpha = 0.55,
          hue = 0
        const phi = b * 6.283
        if (scene === 0) {
          const r = 0.162 + 0.94 * a ** 3
          const angle = phi + (t * 0.36) / (0.06 + r)
          x = Math.cos(angle) * r
          y = Math.sin(angle) * r * (0.145 + 0.06 * oy) + (c - 0.5) * 0.032
          if (b < 0.21) {
            x = r * Math.cos(phi * 6.1)
            y = r * Math.sin(phi * 6.1)
          }
          hue = 16 + 26 * c
          alpha = (1 - a) * 0.88
        } else if (scene === 1) {
          x = ((a - 0.5) * w) / scale
          y = 0.05 + Math.sin(x * 6 + t * 0.5 + ox) * 0.12 + 0.055 * Math.sin(x * 13 + t) + 0.28 * b * b
          hue = 162 + b * 80
          alpha = 0.58 - c * 0.4
        } else if (scene === 2) {
          const z = (a + data[19] * 0.28) % 1
          const r = 0.09 / (1.02 - z)
          x = r * Math.cos(phi + t + z) + ox * 0.22
          y = r * Math.sin(phi + t + z) + oy * 0.2
          hue = 186 + 150 * b
        } else if (scene === 3) {
          const angle = phi + t * 0.42 + ox
          const r = 0.275 + 0.098 * Math.sin(3 * angle + t) + 0.03 * (a - 0.5)
          x = r * Math.cos(angle)
          y = r * Math.sin(angle + oy) + Math.cos(angle * 2) * 0.12
          hue = b * 360 + t * 10
        } else if (scene === 5) {
          const depth = 0.04 + 0.42 * a
          const q = t + phi + depth * 14
          x = (data[6] * h) / scale + depth * Math.cos(q)
          y = (data[7] * h) / scale + depth * Math.sin(q + t * 0.45)
          hue = phi * 49 + t * 48
        } else if (scene === 6) {
          const angle = (b - 0.5) * 2.94 + 0.23 + ox * 0.39
          const r = 0.705 + 0.24 * Math.sin(a * 3.14 + t) * Math.pow(c, 6)
          x = r * Math.sin(angle) - 0.26
          y = r * Math.cos(angle) - 0.56 + 0.024 * Math.sin(109 * angle + t)
          hue = 15 + 26 * a
          alpha = 0.39 + c * 0.5
        } else if (scene === 7) {
          x =
            0.16 * ox +
            0.23 * charge * data[6] +
            0.07 * Math.sin(14 * a + t) +
            0.033 * Math.cos(61 * a - t) +
            0.009 * Math.sin(337 * a + t)
          y = 0.6 * a - 0.12
          x += (b - 0.5) * 0.013
          if (c > 0.62) {
            x += (b - 0.5) * 0.27
            y = -0.12 - 0.39 * a
          }
          hue = 194 + b * 64
        } else if (scene === 8) {
          const z = 0.24 + ((data[19] * 1.9 + a * 13) % 13)
          const sign = b > 0.5 ? 1 : -1
          x = (sign * (1.45 + Math.floor(a * 15) * 0.1) + ox) / z
          y = (c * 4.2 - 0.69) / z
          if (b < 0.23) {
            x = (Math.floor(c * 3) - 1 + ox) / z
            y = -0.69 / z
          }
          hue = sign === 1 ? 329 : 184
        } else if (scene === 9) {
          const beat = Math.sin(t * 1.71)
          x = 0.21 * Math.sin(phi) * Math.cos(a * 1.57) * (1 - beat * 0.17)
          y = 0.11 + Math.sin(a * 1.57) * (0.15 + beat * 0.02)
          if (c < 0.54) {
            x = 0.027 * ((i % 11) - 5) + a * Math.sin(7 * a - t + Math.floor(b * 4)) * 0.114
            y = 0.11 - a * 0.54
          }
          x += ox * 0.13
          y += oy * 0.14
          hue = 186 + b * 89
        } else if (scene === 10) {
          const d = 0.4 + ((Math.floor(a * 20) - (data[19] % 1) + 1) % 20)
          const angle = Math.floor(b * 20) * Math.PI * 0.1 + t * 0.51 + 2 * ox + c * 0.11
          const r = (1.26 + 0.19 * Math.cos(6 * angle - t)) / d
          x = Math.cos(angle) * r
          y = Math.sin(angle) * r
          hue = 36 + 165 * Math.round(a)
        } else if (scene === 11) {
          x = ((b - 0.5) * w) / scale + 0.029 * (Math.sin(t + b * 9) - ox)
          y = 0.087 - 0.53 * a * a + 0.035 * Math.sin(t + x * 7 + a * 5) + c * 0.013
          hue = 32 + 18 * c + wave * 96
          alpha = 0.28 + 0.27 * Math.sin(14 * x + t + 5 * a) + 0.34 * c
        } else {
          const group = i % 9,
            phase = (t + group * 0.4) % 3.6
          const index = 20 + 4 * (i % 6)
          const manual = data[index + 2] < 2.1 && i % 3 !== 2
          const u = manual ? data[index + 2] : phase
          const r = u * (0.35 - 0.079 * u) * (0.28 + 0.72 * c)
          x = (manual ? (data[index] * h) / scale : Math.sin(group * 73) * 0.51) + r * Math.cos(phi)
          y =
            (manual ? (data[index + 1] * h) / scale : Math.sin(group * 61) * 0.17 + 0.16) +
            r * Math.sin(phi) -
            u * u * 0.097
          hue = group * 51
          alpha = Math.max(0, 1 - u * 0.57)
        }
        const k = scale * (1 + wave + charge * 0.26 + data[18])
        const r = Math.hypot(x - focusX, y - focusY)
        const opening = Math.max(0, Math.min(1, ((0.86 + w / h) * iris - r) * 16))
        ctx.globalAlpha = Math.min(1, iris * 5) * (iris * (1 - strength) + opening * strength)
        const s = (0.0007 + 0.0021 * c ** 3) * scale
        ctx.fillStyle = 'hsla(' + hue + ',99%,' + (49 + c * 32) + '%,' + Math.min(1, alpha * exposure) + ')'
        ctx.fillRect(x * k, -y * k, s, scene === 1 ? s * 10 : s)
      }
      ctx.restore()
    },
    dispose() {
      canvas.width = 0
    },
  }
}
