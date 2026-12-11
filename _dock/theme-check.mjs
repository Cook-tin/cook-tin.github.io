import {chromium,webkit, devices} from 'playwright'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const url=process.env.SITE_URL || pathToFileURL('../index.html').href
const snapshots = process.env.SNAPSHOTS
if (snapshots) mkdirSync(snapshots,{recursive:true})
for(const mode of process.argv.slice(2)) {
  const mobile=mode==='mobile', fallback=mode==='fallback', reduce=mode==='reduce'
  const browser=await (mobile?webkit:chromium).launch(mobile?{}:{channel:'chromium',args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({...(mobile?{...devices['iPhone 13'],deviceScaleFactor:1}:{viewport:{width:1200,height:740}}),reducedMotion:reduce?'reduce':'no-preference'})
  page.setDefaultTimeout(30000)
  const errors=[]
  page.on('pageerror',e=>{console.log('ERROR',e.message);errors.push(e.message)})
  page.on('console',m=>{if(['warning','error'].includes(m.type())&&!m.text().includes('GPU stall'))console.log(m.text().slice(0,180))})
  await page.addInitScript(fallback=>{
    if(fallback) {
      const old=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(t,...a){return t==='webgl2'?null:old.call(this,t,...a)}
    }
    window.bands=0
    new MutationObserver(entries=>{for(const entry of entries)if(entry.attributeName==='data-sweep' && document.documentElement.hasAttribute('data-sweep')) window.bands++}).observe(document,{attributes:true,subtree:true,attributeFilter:['data-sweep']})
  },fallback)
  const shot=type=>snapshots && page.screenshot({path:snapshots+'/'+mode+'-'+type+'.jpg',quality:90,scale:'css'})
  const press=loc=>mobile?loc.tap():loc.click()
  const theme=page.locator('#theme-toggle')
  async function turn(t) {
    const count=await page.evaluate(()=>window.bands)
    await press(theme)
    await page.waitForFunction(next=>document.documentElement.dataset.theme===next,t)
    const sweeping=await page.evaluate(()=>!!document.querySelector('[data-sweep]'))
    if(sweeping){await page.waitForTimeout(750);if(count<2) await shot('to-'+t)}
    await page.waitForFunction(()=>!document.querySelector('[data-sweep]')&&!document.querySelector('#theme-toggle').inert)
    await page.waitForTimeout(450)
    console.log(mode,t,await page.evaluate(()=>[window.bands,getComputedStyle(document.body).backgroundColor,document.querySelector('#theme-toggle').title]))
    if(mode==='desktop')assert.ok((await page.evaluate(()=>window.bands))>count)
    if(fallback||reduce)assert.equal(await page.evaluate(()=>window.bands),0)
    await shot(count>1?'cn-'+t:t)
  }
  try{
    await page.goto(url)
    await page.locator('html:not(.is-site-loading) .hero-opening[hidden]').waitFor({state:'attached'})
    const lang=page.locator(fallback?'.language-switch button':'#language-tabs [role=radio]')
    await lang.first().waitFor()
    assert.deepEqual(await lang.allTextContents(),['CN','EN'])
    assert.equal(await page.locator('html').getAttribute('data-theme'),'dark')
    await turn('light')
    await turn('dark')
    await press(lang.first())
    await page.waitForFunction(()=>document.documentElement.lang==='zh-CN')
    await page.waitForFunction(()=>!document.querySelector('[data-glass-moving]'))
    await turn('light')
    if(!fallback) {
      await page.reload()
      assert.equal(await page.locator('html').getAttribute('data-theme'),'light')
      await page.locator('#photography').evaluate(el=>el.scrollIntoView({behavior:'instant'}))
      await page.waitForTimeout(2200)
      await shot('portal')
      await press(page.locator('#open-portfolio'))
      await page.waitForURL(u=>u.pathname.endsWith('/photography/index.html'))
      assert.equal(await page.locator('#theme-toggle').count(),0)
      assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(12, 12, 13)')
      await page.locator('#photo-passage[hidden]').waitFor({state:'attached'})
      await press(page.locator('#returnLink'))
      await page.waitForURL(u=>u.hash==='#photography')
      await page.locator('html[data-theme=light]:not(.returning-to-home) #photo-passage[hidden]').waitFor({state:'attached'})
      await shot('returned')
    }
    assert.deepEqual(errors,[])
    console.log(mode,'PASS')
  }catch(e){console.log(mode,e.message.slice(0,380));await shot('problem');process.exitCode=1}
  finally {await browser.close()}
}


