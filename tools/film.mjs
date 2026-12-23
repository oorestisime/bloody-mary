// Films the house pour tick by tick, for sharing: node tools/film.mjs out.mp4 [width height]
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright')
const [out, w = 1280, h = 720] = process.argv.slice(2)
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu'] })
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1.5 })
page.on('pageerror', e => console.log('ERROR', e.message))
await page.goto('http://localhost:8333/#test=1'); await page.waitForFunction(() => window.mary)
await page.addStyleTag({ content: 'nav, #acts { visibility: hidden } * { animation: none !important }' })
await page.evaluate(() => { mary.still = true; mary.skip = 0 })
const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '16', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] })
const frame = async () => {
  await page.evaluate(() => new Promise(r => { mary.skip = 1; const look = () => mary.skip ? requestAnimationFrame(look) : requestAnimationFrame(r); look() }))
  if (!ffmpeg.stdin.write(await page.screenshot({ type: 'jpeg', quality: 96 }))) await new Promise(r => ffmpeg.stdin.once('drain', r))
}
while (await page.evaluate(() => mary.mode) === 'pouring') await frame()
for (let i = 0; i < 100; i++) await frame()
await page.evaluate(() => document.querySelector('#drink').click())
for (let i = 0; i < 200; i++) await frame()
ffmpeg.stdin.end(); await new Promise(r => ffmpeg.on('close', r)); await browser.close()
