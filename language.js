(() => {
  'use strict';

  const storageKey = 'tin-site-language';
  const subscribers = new Set();
  const originals = new WeakMap();
  const attributes = ['aria-label', 'alt', 'content'];
  const valid = value => value === 'zh' || value === 'en';
  const fromAddress = () => new URLSearchParams(location.search).get('lang');
  const fromStorage = () => {
    try { return localStorage.getItem(storageKey); }
    catch { return null; }
  };
  function initialLanguage() {
    const requested = fromAddress();
    if (valid(requested)) return requested;
    const saved = fromStorage();
    return valid(saved) ? saved : 'en';
  }
  let language = initialLanguage();

  const pick = (chinese, english) => language === 'en' ? english : chinese;

  function setDocumentLanguage() {
    document.documentElement.lang = pick('zh-CN', 'en');
  }

  function original(element, key, value) {
    if (!originals.has(element)) originals.set(element, new Map());
    const values = originals.get(element);
    if (!values.has(key)) values.set(key, value);
    return values.get(key);
  }

  function localizeLink(link) {
    const url = new URL(link.getAttribute('href'), document.baseURI);
    url.searchParams.set('lang', language);
    link.href = url.href;
  }

  function apply(root = document) {
    for (const element of root.querySelectorAll('[data-zh], [data-en]')) {
      const start = original(element, 'text', element.textContent);
      const text = element.getAttribute('data-' + language) ?? start;
      if (element.textContent !== text) element.textContent = text;
    }
    for (const attribute of attributes) {
      const chinese = 'data-zh-' + attribute;
      const english = 'data-en-' + attribute;
      for (const element of root.querySelectorAll(`[${chinese}], [${english}]`)) {
        const start = original(element, attribute, element.getAttribute(attribute));
        const value = element.getAttribute('data-' + language + '-' + attribute) ?? start;
        if (value !== null) element.setAttribute(attribute, value);
      }
    }
    for (const link of root.querySelectorAll('[data-language-link]')) localizeLink(link);
    for (const control of root.querySelectorAll('[data-select-language]')) {
      control.setAttribute('aria-pressed', String(control.dataset.selectLanguage === language));
    }
  }

  function change(next, updateAddress) {
    if (!valid(next) || next === language) return;
    language = next;
    setDocumentLanguage();
    if (updateAddress) {
      try { localStorage.setItem(storageKey, language); } catch { /* The route still carries the choice. */ }
      const url = new URL(location.href);
      url.searchParams.set('lang', language);
      try { history.replaceState(history.state, '', url.href); } catch { /* Local files can restrict history. */ }
    }
    apply();
    for (const subscriber of subscribers) subscriber();
  }

  setDocumentLanguage();
  document.addEventListener('DOMContentLoaded', () => apply());
  document.addEventListener('click', event => {
    const control = event.target.closest?.('[data-select-language]');
    if (control) change(control.dataset.selectLanguage, true);
  });
  window.addEventListener('popstate', () => change(initialLanguage(), false));
  window.SiteLanguage = { pick, apply, onChange(subscriber) {
    subscribers.add(subscriber);
    return () => subscribers.delete(subscriber);
  } };
})();

