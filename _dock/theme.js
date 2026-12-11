import { sweepFrom, sweepPage } from './components/liquid-glass/glass-sweep'

export function initTheme(button) {
  const root = document.documentElement
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const themes = {
    dark: { title: 'Midnight', color: '#B8D4FC', paper: '#0C0C0D' },
    light: { title: 'Daylight', color: '#386BB2', paper: '#F5F6F8' },
  }
  const target = () => root.dataset.theme === 'dark' ? 'light' : 'dark'
  function label() {
    const name = themes[target()].title
    const text = window.SiteLanguage.pick('切换到 ' + name, 'Switch to ' + name)
    button.title = text
    button.setAttribute('aria-label', text)
  }
  label()
  window.SiteLanguage.onChange(label)

  function paint(next) {
    root.dataset.theme = next
    document.querySelector('meta[name=theme-color]').content = themes[next].paper
    try { localStorage.setItem('tin-site-theme', next) } catch {}
    label()
    window.dispatchEvent(new Event('tin-theme'))
  }

  // Keep the reference site's band timing and cosine palette, centered on the destination blue.
  const tune = {
    look: 'band', gather: 620, hold: 1, strike: 1, snap: 440, release: 220,
    run: 2700, tight: 28, curve: .12, alpha: 1.1, brightness: 1.15, dim: 1.15,
    swell: .15, tones: 0, soft: 1.2, dusk: .09, wake: 0,
  }
  function palette(hex) {
    const a = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255)
    return { a, b: a.map(v => Math.min(v, 1 - v) * .46), c: [1, 1, 1], d: [0, .025, .045] }
  }
  button.addEventListener('click', () => {
    if (root.hasAttribute('data-sweep') || button.inert) return
    const next = target()
    if (reduce.matches) return paint(next)
    const change = () => paint(next)
    const releases = []
    const release = () => {
      observer.disconnect()
      for (const resume of releases.splice(0)) resume()
    }
    const observer = new MutationObserver(() => {
      if (!button.inert && !root.hasAttribute('data-sweep')) release()
    })
    try {
      window.dispatchEvent(new CustomEvent('tin-sweep-capture', {detail:releases}))
      observer.observe(root, {attributes:true, attributeFilter:['data-sweep']})
      observer.observe(button, {attributes:true, attributeFilter:['inert']})
      const { at, keep, above } = sweepFrom(button, 'center')
      if (sweepPage({ at, keep, above, from:'top', colors:null, tune:{...tune, palette:palette(themes[next].color)},
        work:Promise.resolve(), change })) return
    } catch (error) { console.warn('Sweep unavailable', error) }
    release()
    if (document.startViewTransition) document.startViewTransition(change)
    else {
      root.classList.add('soft-change')
      change()
      setTimeout(() => root.classList.remove('soft-change'), 340)
    }
  })
}
