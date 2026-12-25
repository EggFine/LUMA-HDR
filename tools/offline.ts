// Vite's normal output is code split for HTTP. Produce a sibling entry usable
// over file:// without cross-origin module or font fetches.
import { build } from 'vite'
const result = await build({
  mode: 'offline',
  base: './',
  logLevel: 'error',
  build: { write: false, copyPublicDir: false, rolldownOptions: { output: { codeSplitting: false } } },
})
if (!('output' in result)) throw Error('Expected a single browser bundle')
const app = result.output.filter((f) => f.type === 'chunk')
const html = result.output.find((f) => f.type === 'asset' && f.fileName === 'index.html')
const style = result.output.find((f) => f.type === 'asset' && f.fileName.endsWith('.css'))
if (app.length !== 1 || !html || html.type !== 'asset' || !style || style.type !== 'asset')
  throw Error('Unexpected page output')
let css = String(style.source)
for (const f of result.output)
  if (f.type === 'asset' && f.fileName.endsWith('.woff2')) {
    const file = f.fileName.split('/').pop()!
    css = css.replaceAll('./' + file, 'data:font/woff2;base64,' + Buffer.from(f.source).toString('base64'))
  }
const page = String(html.source)
  .replace(/<script[^>]+src="[^"]+"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + css + '</style>')
  .replace(
    '</body>',
    () => '<script type="module">' + app[0].code.replace(/<\/script/gi, '<\\/script') + '</script></body>',
  )
await Bun.write('dist/LUMA.html', page)
console.log('Offline entry: dist/LUMA.html')
