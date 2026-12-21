import { chromium } from 'playwright-core'
import { AxeBuilder } from '@axe-core/playwright'
const b = await chromium.launch({ channel: 'chrome' })
try {
  for (const scheme of ['dark', 'light']) {
    const ctx = await b.newContext({
      viewport: { width: 390, height: 850 },
      colorScheme: scheme,
      serviceWorkers: 'block',
    })
    const p = await ctx.newPage()
    await p.goto('http://127.0.0.1:4175/')
    await p.waitForSelector('textarea')
    if (scheme === 'light') {
      await p.getByRole('button', { name: 'Appearance' }).click()
      await p.getByRole('button', { name: 'Light', exact: true }).click()
      await p.waitForSelector('html[data-theme="Light"]')
    }

    for (const view of ['Check', 'Guard', 'History', 'Safety guide', 'Account and family']) {
      if (view !== 'Account and family') await p.getByRole('button', { name:'Open navigation' }).click()
      await p.getByRole('button', { name: view, exact: true }).first().click()
      await p.locator('dialog[open]').waitFor({state:'hidden'})
      await p.evaluate(() => document.fonts.ready)
      const r = await new AxeBuilder({ page: p })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze()
      const selectors = r.incomplete
        .filter((i) => i.id === 'color-contrast')
        .flatMap((i) => i.nodes.map((n) => n.target[0]))
        .filter((s) => typeof s === 'string')
      const shot = await p.screenshot({
        fullPage: true,
        animations: 'disabled',
        style: 'body * {-webkit-text-fill-color:transparent !important; text-shadow:none !important}',
      })
      const checks = await p.evaluate(
        async ({ encoded, selectors }) => {
          const img = new Image()
          img.src = 'data:image/png;base64,' + encoded
          await img.decode()
          const c = document.createElement('canvas')
          c.width = img.width
          c.height = img.height
          const ctx = c.getContext('2d', { willReadFrequently: true })
          ctx.drawImage(img, 0, 0)
          const light = (rgb) =>
            rgb
              .map((i) => i / 255)
              .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4))
              .reduce((s, n, i) => s + n * [0.2126, 0.7152, 0.0722][i], 0)
          const data = []
          for (const sel of selectors) {
            const el = document.querySelector(sel)
            if (!el) continue
            const cs = getComputedStyle(el),
              fg = light(
                cs.color
                  .match(/[\d.]+/g)
                  .slice(0, 3)
                  .map(Number),
              )
            const threshold =
              parseFloat(cs.fontSize) >= (parseInt(cs.fontWeight) >= 700 ? 18.67 : 24) ? 3 : 4.5
            let min = 99
            for (const node of el.childNodes) {
              if (node.nodeType !== 3 || !node.textContent.trim()) continue
              const range = document.createRange()
              range.selectNodeContents(node)
              for (const rect of range.getClientRects()) {
                for (let x = rect.left + 1; x < rect.right; x += 5) {
                  const px = ctx.getImageData(
                    Math.floor(x),
                    Math.floor(rect.top + scrollY + rect.height / 2),
                    1,
                    1,
                  ).data
                  const bg = light([...px].slice(0, 3))
                  min = Math.min(min, (Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05))
                }
              }
            }
            if (min < 99) data.push({ sel, ratio: min.toFixed(2), ok: min >= threshold })
          }
          return data
        },
        { encoded: shot.toString('base64'), selectors },
      )
      console.log(
        scheme,
        view,
        checks.length,
        'sampled, minimum',
        checks.length ? Math.min(...checks.map((i) => +i.ratio)) : 'n/a',
        checks.filter((i) => !i.ok),
        r.violations.map((i) => i.id),
      )
      if (!checks.every((item) => item.ok) || r.violations.length) process.exitCode = 1
    }
    await ctx.close()
  }
} finally {
  await b.close()
}
