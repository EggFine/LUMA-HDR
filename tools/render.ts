// bun tools/render.ts .work/lights.exe
import { mkdirSync } from 'node:fs'
const exe = process.argv[2] ?? '.work/lights.exe'
mkdirSync('.work', { recursive: true })
const segments = Array.from({ length: 8 }, (_, i) => {
  const f = '.work/' + i
  return Bun.spawn([exe, String(i * 45), String((i + 1) * 45)], {
    stdout: Bun.file(f + '.raw'),
    stderr: Bun.file(f + '.stats'),
  })
})
for (const task of segments) if (await task.exited) throw new Error('Render failed')
console.log('Rendered 360 frames.')
