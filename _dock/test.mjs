import { chromium, webkit, devices } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const site = process.env.SITE_URL || pathToFileURL('../index.html').href
const portfolio = new URL('photography/index.html', site)
const snapshots = process.env.SNAPSHOTS
if (snapshots) mkdirSync(snapshots, { recursive: true })

async function run(browser, mobile, fallback) {
  const mode = (mobile ? 'webkit' : 'chrome') + (fallback ? '-fallback' : '')
  const page = await browser.newPage({
    ...(mobile ? devices['iPhone 13'] : { viewport: { width: 1366, height: 768 } }),
    reducedMotion: fallback ? 'reduce' : 'no-preference', locale: 'zh-CN',
  })
  page.setDefaultTimeout(18000)
  const errors = []
  page.on('pageerror', e => { errors.push(e.message); console.error(mode, e.message) })
  if (fallback) await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function(type, ...args) {
      return type === 'webgl2' ? null : original.call(this, type, ...args)
    }
  })
  const shoot = async suffix => {
    if (snapshots) await page.screenshot({path:snapshots+'/'+mode+suffix+'.jpg',quality:88,scale:'css'})
  }
  const press = el => mobile ? el.tap() : el.click()
  const tabs = page.locator(fallback ? '.dock .tab' : '.dock [role=radio]')
  async function watchLens() {
    await page.evaluate(() => {
      const host = document.querySelector('[data-glass-host]')
      window.lensPixels = false
      function tick() {
        if (host.hasAttribute('data-glass-moving')) {
          const c = host.querySelector('canvas')
          if (c.width && c.height && c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0)) window.lensPixels=true
        }
        if (!window.lensPixels) requestAnimationFrame(tick)
      }
      tick()
    })
  }
  async function checkView(view) {
    await page.locator('#view-'+view+'.is-active').waitFor()
    await page.locator('.tab[data-view="'+view+'"][aria-current=page]').waitFor({state:'attached'})
    if (!fallback) {
      await page.waitForFunction(i => document.querySelectorAll('.dock [role=radio]')[i]?.getAttribute('aria-checked') === 'true' &&
        !document.querySelector('[data-glass-moving]'), view === 'gallery' ? 0 : 1)
    }
    assert.equal(await tabs.count(), 2)
    assert.equal(await page.locator('.dock .tab').first().isVisible(), fallback)
    assert.equal(await page.locator('#photo-tabs').isVisible(), !fallback)
    assert.ok(await page.locator('.dock').evaluate(el => {
      const r = el.getBoundingClientRect()
      return r.left >= 0 && r.right <= innerWidth
    }))
  }
  try {
    await page.goto(site)
    await page.waitForSelector('html:not(.is-site-loading)')
    await page.waitForSelector('.hero-opening[hidden]', {state:'attached'})
    assert.equal(await page.locator('html').getAttribute('lang'), 'en')
    assert.equal(await page.locator('[data-select-language=en]').getAttribute('aria-pressed'), 'true')
    const languages = page.locator(fallback ? '.language-switch button' : '#language-tabs [role=radio]')
    await languages.last().waitFor()
    assert.equal(await languages.count(), 2)
    assert.equal(await page.locator('.language-switch').isVisible(), fallback)
    assert.equal(await page.locator('#language-tabs').isVisible(), !fallback)
    assert.equal(await page.locator('[data-glass-host]').count(), fallback ? 0 : 1)
    assert.ok(await page.evaluate(() => [...document.querySelectorAll('.language-switch,.site-switch,#open-navigation')].every(el => {
      const s = getComputedStyle(el)
      return s.borderTopWidth === '0px' && s.boxShadow !== 'none' && parseFloat(s.borderRadius) >= 24
    })))
    if (!fallback) {
      assert.equal(await languages.last().getAttribute('aria-checked'), 'true')
      await watchLens()
    }
    await shoot('-home')
    const viewport = page.viewportSize()
    if (!mobile && !fallback) await page.setViewportSize({width:475, height:796})
    await page.locator('#projects').evaluate(el => el.scrollIntoView({behavior:'instant'}))
    await page.waitForFunction(() => {
      const links = [...document.querySelectorAll('#project-list a.project-entry')]
      return links.length > 0 && links.every(link => {
        const rect = link.getBoundingClientRect()
        const hit = document.elementFromPoint(rect.left + 30, rect.top + rect.height / 2)
        return getComputedStyle(link.closest('.project-row')).clipPath === 'none' && link.contains(hit)
      })
    })
    await shoot('-projects')
    if (!mobile && !fallback) await page.setViewportSize(viewport)
    await press(page.locator('#open-navigation'))
    await press(page.locator('.wheel-link[href="#photography"]'))
    await page.locator('.wheel-link[href="#photography"][aria-current]').waitFor({state:'attached'})
    assert.ok(await page.locator('.floating-controls').evaluate(el => el.clientWidth < 210))
    await press(languages.first())
    assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN')
    assert.equal(await page.locator('#about-title').textContent(), '关于我')
    assert.equal(await page.evaluate(() => localStorage.getItem('tin-site-language')), 'zh')
    assert.equal(new URL(page.url()).hash, '#photography')
    if (!fallback) {
      await page.waitForFunction(() => window.lensPixels && !document.querySelector('[data-glass-moving]'))
      assert.equal(await languages.first().getAttribute('aria-checked'), 'true')
      assert.equal(await page.getByRole('radiogroup', {name:'网站语言'}).count(), 1)
    }
    await shoot('-zh')
    await page.goto(site+'#photography')
    await languages.first().waitFor()
    assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN')
    if (!mobile && !fallback) {
      await languages.first().focus()
      await page.keyboard.press('ArrowRight')
      await page.waitForFunction(() => document.documentElement.lang === 'en')
      await page.keyboard.press('ArrowLeft')
      await page.waitForFunction(() => document.documentElement.lang === 'zh-CN')
    }
    assert.match(await page.locator('#open-portfolio').getAttribute('href'), /lang=zh/)
    await press(page.locator('#open-portfolio'))
    await page.waitForURL(url => url.pathname === portfolio.pathname && url.hash === '#gallery')
    assert.equal(await page.locator('#returnLink').innerText(), '返回')
    await checkView('gallery')
    if (!fallback) {
      await page.waitForFunction(()=>getComputedStyle(document.querySelector('#gHint')).opacity === '1' && document.querySelector('#photo-passage').hidden)
      await watchLens()
    }
    await shoot('-orb')
    await press(tabs.last())
    await checkView('projects')
    if (!fallback) await page.waitForFunction(() => window.lensPixels && !document.querySelector('[data-glass-moving]'))
    assert.equal(new URL(page.url()).hash, '#projects')
    await page.locator('.tile img').first().evaluate(img => img.decode())
    await shoot('-all')
    await press(page.locator('.tile').first())
    await page.locator('#lightbox[open]').waitFor()
    await press(page.locator('#lbClose'))
    await page.locator('#lightbox[open]').waitFor({state:'hidden'})
    await page.goBack()
    await checkView('gallery')
    await page.goForward()
    await checkView('projects')
    if (!mobile && !fallback) {
      await tabs.last().focus()
      await page.keyboard.press('ArrowLeft')
    } else await press(tabs.first())
    await checkView('gallery')
    await page.goto(portfolio.href+'?lang=en#projects')
    await checkView('projects')
    assert.equal(await page.locator('#returnLink').innerText(),'Back')
    if (mobile) {
      await page.setViewportSize({width:320,height:640})
      await checkView('projects')
    }
    await press(page.locator('#returnLink'))
    await page.waitForURL(url => url.pathname === new URL(site).pathname && url.hash === '#photography')
    assert.equal(await page.locator('html').getAttribute('lang'), 'en')
    await languages.last().waitFor()
    assert.equal(await languages.last().getAttribute(fallback ? 'aria-pressed' : 'aria-checked'), 'true')
    assert.deepEqual(errors, [])
    console.log('PASS', mode, browser.version())
  } catch (e) {
    console.error(mode, e.message, page.url(), await page.locator('.dock').ariaSnapshot({timeout:1000}).catch(()=>''))
    process.exitCode=1
    await shoot('-error').catch(()=>{})
  } finally { await page.close() }
}
for (const mobile of [false,true]) {
  const browser = await (mobile?webkit:chromium).launch(mobile?{}:{channel:'chromium',args:['--enable-unsafe-swiftshader']})
  try { for (const fallback of [false,true]) await run(browser,mobile,fallback) }
  finally { await browser.close() }
}


