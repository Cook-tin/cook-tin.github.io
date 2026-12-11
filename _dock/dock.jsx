import { initTheme } from './theme'
import { useLayoutEffect, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { getGlassEngine } from './components/liquid-glass/engine'
import { GlassTabs } from './components/liquid-glass/glass-tabs'
import './dock.css'

// Keep the native controls as the source of labels, selection and navigation.
const language = window.SiteLanguage
const mount = document.querySelector('#language-tabs, #photo-tabs')
const isLanguage = mount.id === 'language-tabs'
if (isLanguage) initTheme(document.getElementById('theme-toggle'))
const container = mount.parentElement
const group = isLanguage ? container.querySelector('.language-switch') : container
const items = [...group.querySelectorAll(isLanguage ? '[data-select-language]' : '.tab[data-view]')]
const key = item => isLanguage ? item.dataset.selectLanguage : item.dataset.view
const selected = () => items.find(item => isLanguage
  ? item.getAttribute('aria-pressed') === 'true'
  : item.getAttribute('aria-current') === 'page')

// gallery.js updates aria-current before this listener reads the selection.
function subscribe(listener) {
  const unsubscribe = language.onChange(listener)
  if (!isLanguage) window.addEventListener('hashchange', listener)
  return () => {
    unsubscribe()
    window.removeEventListener('hashchange', listener)
  }
}

function snapshot() {
  return document.documentElement.lang + '/' + key(selected())
}

function SiteTabs() {
  useSyncExternalStore(subscribe, snapshot)
  useLayoutEffect(() => {
    container.classList.add('has-glass')
    mount.hidden = false
    return () => {
      container.classList.remove('has-glass')
      mount.hidden = true
    }
  }, [])

  return <GlassTabs size="lg" className="site-switch" highlightClassName="site-highlight"
    aria-label={group.getAttribute('aria-label')} value={key(selected())}
    onValueChange={next => items.find(item => key(item) === next)?.click()}
    options={items.map(item => ({
      value: key(item),
      label: item.lang ? <span lang={item.lang}>{item.textContent}</span> : item.textContent,
      'aria-label': item.getAttribute('aria-label'),
    }))} />
}

// The original controls remain visible until both WebGL2 and the React component are ready.
try {
  if (selected() && getGlassEngine()) createRoot(mount).render(<SiteTabs />)
} catch (error) {
  console.warn('Using native controls', error)
}
