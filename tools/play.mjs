// Plays the game in a real browser and photographs it: node tools/play.mjs OUT [wide|tall]
// Needs `npm i playwright` somewhere on NODE_PATH and a Chromium.
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { readFile, mkdir } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)('playwright')
const [out = '/tmp/mary', shape = 'wide'] = process.argv.slice(2), docs = new URL('../docs/', import.meta.url).pathname
await mkdir(out, { recursive: true })
const type = { '.html': 'text/html', '.js': 'text/javascript', '.wasm': 'application/wasm', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2' }
const server = createServer(async (q, r) => {
  const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); const f = join(docs, p.endsWith('/') ? p + 'index.html' : p)
  try { const b = await readFile(f); r.writeHead(200, { 'content-type': type[extname(f)] ?? 'application/octet-stream' }).end(b) } catch { r.writeHead(404).end() }
}).listen(0)
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] })
const page = await browser.newPage({ viewport: shape === 'tall' ? { width: 390, height: 844 } : { width: 1440, height: 810 } })
const problems = []
page.on('pageerror', e => problems.push(String(e))); page.on('console', m => m.type() === 'error' && problems.push(m.text()))
await page.goto(`http://localhost:${server.address().port}/#test`)
await page.waitForFunction(() => document.body.dataset.ready !== undefined, null, { timeout: 60000 }).catch(() => {})
if (problems.length) { console.log(problems.join('\n')); process.exit(1) }
let k = 0
const shot = async name => { await page.evaluate(() => { frame() }); await page.waitForTimeout(80); await page.screenshot({ path: `${out}/${shape}-${String(k++).padStart(2, '0')}-${name}.png` }) }
/** Run the night for so many seconds, as fast as the machine allows. */
const run = s => page.evaluate(s => { for (let t = 0; t < s; t += 1 / 30) step(1 / 30); frame(); return { ...n } }, s)
/** Hold a bottle until the drink stands at a mark. */
const pour = (bottle, mark) => page.evaluate(([b, m]) => { hold(b); for (let i = 0; i < 3000 && n.level / .15 < m - .06 && n.phase === 1; i++) { if (n.head > .93) hold(0); else if (n.head - n.level < .06) hold(b); step(1 / 60) } hold(0); return { ...n } }, [bottle, mark])

await page.waitForTimeout(2700)
await page.evaluate(() => { paused = true })
await shot('title')
await page.evaluate(() => { paused = false }); await page.click('#say'); await page.waitForTimeout(500); await shot('called'); await page.click('#say'); await page.waitForTimeout(200); await page.click('#say')
await page.evaluate(() => { paused = true })
await run(3); await shot('order')
await page.evaluate(() => eyes(0)); await run(1.2); await shot('bar')
await page.evaluate(() => hold(1)); await run(.45); await shot('lifting'); await pour(1, 1.5); await page.evaluate(() => { hold(1); for (let i = 0; i < 30; i++) step(1 / 60) }); await shot('absinthe'); await pour(1, 2); await run(.8); await shot('two')
await page.evaluate(() => { hold(2); for (let i = 0; i < 90; i++) step(1 / 60) }); await shot('champagne'); await run(.5); await shot('foam')
await page.evaluate(() => eyes(1)); await run(.7); await shot('blind'); await page.evaluate(() => { hold(0); eyes(0) }); await run(1.6); await shot('clouding'); await pour(2, 5); await run(3); await shot('done')
await page.evaluate(() => { blood.mary_serve(night) }); await run(.8); await shot('dark'); await page.evaluate(() => eyes(1)); await run(3.2)
console.log(await page.evaluate(() => ({ verdict: n.verdict, order: n.order, near: n.near }))); await shot('verdict')
await page.evaluate(() => eyes(0)); for (let i = 0; i < 200; i++) { const s = await run(.25); if (s.near >= 8) break }
await page.evaluate(() => eyes(1)); await run(.7); await shot('behind')
await page.evaluate(() => eyes(0)); await run(3.6); await shot('caught'); await run(2.5); await page.waitForTimeout(900); await shot('end')
// How fast it runs for real.
await page.evaluate(() => { paused = false }); await page.click('#again'); await page.waitForTimeout(1500)
console.log('fps', await page.evaluate(() => new Promise(r => { let c = 0; const t = performance.now(); eyes(0); hold(2); requestAnimationFrame(function f() { c++; performance.now() - t > 3000 ? r(Math.round(c / 3)) : requestAnimationFrame(f) }) })))
if (problems.length) console.log(problems.join('\n'))
await browser.close(); server.close()
