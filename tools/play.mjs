// Plays with a real mouse and takes pictures: node tools/play.mjs OUT [width height density]
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright')
const [out, w = 2400, h = 1350, d = 1.6] = process.argv.slice(2)
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu'] })
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +d })
page.on('pageerror', e => console.log('ERROR', e.message)); page.on('console', m => m.type() === 'error' && console.log(m.text()))
await page.goto('http://localhost:8333/#test=1'); await page.waitForFunction(() => window.mary, null, { timeout: 15000 }); await page.evaluate(() => mary.fresh())
const wait = ms => page.waitForTimeout(ms)
let at = [0, 0]
const go = async (x, z, ms = 300) => {
  const from = at, n = Math.max(1, Math.round(ms / 16)); at = [x, z]
  for (let i = 1; i <= n; i++) {
    const t = i / n, e = t * t * (3 - 2 * t), [px, py] = await page.evaluate(([x, z]) => { const v = mary.view; return [((x - v[0]) / (v[2] * v[3]) + .5) * innerWidth, (.5 - (z - v[1]) / v[2]) * innerHeight] }, [from[0] + (x - from[0]) * e, from[1] + (z - from[1]) * e])
    await page.mouse.move(px, py)
  }
}
const say = async name => {
  await page.screenshot({ path: `${out}/${name}.png` })
  console.log(name, await page.evaluate(() => { const v = mary.floats(mary.vessels, 54); return `glass ${v[3]} red ${v[4].toFixed(2)} vodka ${v[21]} tomato ${v[39]} canvas ${mary.canvas.width}x${mary.canvas.height}` }))
}
console.log('tick ms', await page.evaluate(() => { const t = performance.now(); for (let i = 0; i < 60; i++) mary.tick(); return ((performance.now() - t) / 60).toFixed(2) }))
await wait(600); await say('1-still')
await go(-.17, .1); await page.mouse.down(); await go(-.115, .25, 500); await wait(700); await say('2-vodka'); await wait(700); await go(-.2, .1, 350); await page.mouse.up(); await wait(500)
await go(.17, .1); await page.mouse.down(); await go(.115, .25, 500); await wait(500); await say('3-tomato'); await wait(900); await say('4-tomato'); await go(.2, .1, 350); await page.mouse.up(); await wait(400); await say('5-mixed')
await go(0, .19); await page.mouse.down(); await wait(500); await say('6-pull'); await go(-.06, .24, 300); await go(.05, .25, 300); await say('7-swing'); await page.mouse.up(); await wait(200); await say('8-drop')
await go(0, .08); await page.mouse.down(); for (let i = 0; i < 4; i++) await go(i % 2 ? -.05 : .05, .1, 160); await say('9-shake'); await go(.05, .3, 400); await wait(450); await say('10-tip'); await page.mouse.up()
console.log('fps', await page.evaluate(() => new Promise(r => { let n = 0; const t = performance.now(); const f = () => ++n < 90 ? requestAnimationFrame(f) : r((90000 / (performance.now() - t)).toFixed(0)); requestAnimationFrame(f) })))
await browser.close()
