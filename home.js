(() => {
  'use strict';

  window.SiteLanguage.apply();
  const portal = document.querySelector('#photography');
  const portalLink = document.querySelector('#open-portfolio');
  const controls = document.querySelector('.floating-controls');
  const { createCards, loadCards, enterFromHome, revealHome, sameTabClick, showCircle } = window.PhotoPassage;
  const cards = createCards(document.querySelector('#portal-orbit'), { deferred: 'IntersectionObserver' in window });
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const links = [...document.querySelectorAll('.site-nav a')];
  const sections = links.map(link => document.querySelector(link.hash));
  let frame = 0;
  let layoutDirty = true;
  let sectionTops = [];
  let maxScroll = 0;
  let activeSection = links.findIndex(link => link.hasAttribute('aria-current'));
  let opening = false;

  function updateNavigation() {
    const top = scrollY;
    if (layoutDirty) {
      sectionTops = sections.map(section => section.getBoundingClientRect().top + top);
      maxScroll = document.documentElement.scrollHeight - innerHeight;
      layoutDirty = false;
    }
    const readingLine = top + innerHeight * .43;
    let active = 0;
    for (const [index, sectionTop] of sectionTops.entries()) {
      if (sectionTop <= readingLine) active = index;
    }
    if (top >= maxScroll - 4) active = sections.length - 1;
    if (active === activeSection) return;
    links[activeSection]?.removeAttribute('aria-current');
    links[active].setAttribute('aria-current', 'location');
    controls.toggleAttribute('data-hero', active === 0);
    activeSection = active;
  }

  function queueNavigationUpdate() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      updateNavigation();
    });
  }

  function layoutChanged() {
    layoutDirty = true;
    queueNavigationUpdate();
  }

  window.addEventListener('scroll', queueNavigationUpdate, { passive: true });
  window.addEventListener('resize', layoutChanged, { passive: true });
  window.SiteLanguage.onChange(layoutChanged);
  if ('ResizeObserver' in window) {
    const resize = new ResizeObserver(layoutChanged);
    for (const section of sections) resize.observe(section);
    resize.observe(document.querySelector('.site-footer'));
  }
  updateNavigation();

  if ('IntersectionObserver' in window) {
    const preload = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      preload.disconnect();
      loadCards(cards);
    }, { rootMargin: '420px 0px' });
    preload.observe(portal);
  }

  portalLink.addEventListener('click', event => {
    if (!sameTabClick(event)) return;
    event.preventDefault();
    if (opening) return;
    opening = true;
    loadCards(cards);
    if (!motion.matches) portal.classList.add('is-passing');
    enterFromHome(cards, portalLink.href);
  });

  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    opening = false;
    portal.classList.remove('is-passing');
    layoutChanged();
  });

  async function restorePortal() {
    const returning = new URLSearchParams(location.search).get('return') === 'photography'
      && location.hash === '#photography';
    if (!returning) return;
    loadCards(cards);

    if (!motion.matches) {
      showCircle();
      portal.classList.add('is-passing');
    }
    portal.scrollIntoView({ behavior: 'instant', block: 'start' });
    portalLink.focus({ preventScroll: true });
    updateNavigation();

    if (!motion.matches) {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      await revealHome(cards);
      portal.classList.remove('is-passing');
    }

    const cleanUrl = new URL(location.href);
    cleanUrl.searchParams.delete('return');
    try { history.replaceState(history.state, '', cleanUrl); }
    catch { /* A local-file browser may keep the return query. */ }
  }

  restorePortal();
})();
