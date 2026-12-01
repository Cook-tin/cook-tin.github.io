(() => {
  'use strict';

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const navigationType = performance.getEntriesByType('navigation')[0]?.type;
  // A reload can restore a lower scroll position after the scripts first see the top.
  if (reducedMotion.matches || scrollY > 48 || (location.hash && location.hash !== '#home')
    || navigationType === 'reload' || navigationType === 'back_forward') return;

  const root = document.documentElement;
  let resolveOpening;
  const opening = new Promise(resolve => { resolveOpening = resolve; });
  let pageReady = false;
  let threadsReady = false;
  let finishing = false;
  let finished = false;
  let fillTimer;
  let closeTimer;
  const watchdog = setTimeout(fill, 4000);

  root.classList.add('is-site-loading');
  root.style.setProperty('--site-load-progress', '.08');
  window.HomeLoading = {
    opening,
    threadsReady() {
      threadsReady = true;
      update();
    }
  };

  function update() {
    if (finished || finishing) return;
    if (pageReady && threadsReady) {
      fill();
    } else {
      root.style.setProperty('--site-load-progress', pageReady ? '.62' : '.38');
    }
  }

  function fill() {
    if (finished || finishing) return;
    finishing = true;
    clearTimeout(watchdog);
    root.style.setProperty('--site-load-progress', '1');
    fillTimer = setTimeout(contract, 280);
  }

  function contract() {
    const loader = document.querySelector('.site-loading');
    if (!loader) {
      finish(true);
      return;
    }
    loader.addEventListener('animationend', event => {
      if (event.animationName === 'contract-loading-bar') finish(true);
    });
    loader.classList.add('is-contracting');
    closeTimer = setTimeout(() => finish(true), 1280);
  }

  function finish(shouldPlay) {
    if (finished) return;
    finished = true;
    clearTimeout(watchdog);
    clearTimeout(fillTimer);
    clearTimeout(closeTimer);
    root.classList.remove('is-site-loading');
    root.style.removeProperty('--site-load-progress');
    window.removeEventListener('keydown', skipOnTab, true);
    resolveOpening(shouldPlay);
  }

  function skipOnTab(event) {
    if (event.key === 'Tab') finish(false);
  }

  document.addEventListener('DOMContentLoaded', () => {
    pageReady = true;
    update();
  }, { once: true });
  window.addEventListener('keydown', skipOnTab, true);
  window.addEventListener('hashchange', () => {
    if (location.hash && location.hash !== '#home') finish(false);
  });
  window.addEventListener('pagehide', () => finish(false), { once: true });
  reducedMotion.addEventListener('change', event => {
    if (event.matches) finish(false);
  });
})();
