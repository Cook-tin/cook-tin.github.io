(() => {
  'use strict';

  // The first ten works match the order and aspect ratios in the gallery.
  const photos = [
    ['p01', .9204, 117, 48, 85],
    ['p02', .7500, 115, 69, 79],
    ['p03', .9342, 134, 84, 68],
    ['p04', .7500, 124, 87, 43],
    ['p05', .7500, 123, 78, 22],
    ['p06', .7488, 112, 58, 13],
    ['p07', .7494,  96, 39, 16],
    ['p08', .7500, 120, 21, 24],
    ['p09', 1.4995, 170, 12, 46],
    ['p10', .7500, 140, 25, 70]
  ];
  const stage = document.querySelector('#photo-passage');
  const wordmark = stage.querySelector('.passage-wordmark');
  const portfolioPage = stage.hasAttribute('data-portfolio');
  const imagePath = portfolioPage ? './ring/' : './photography/ring/';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const background = '#0c0c0d';
  const themeColor = document.querySelector('meta[name=theme-color]');
  const ease = 'cubic-bezier(.22,.75,.24,1)';
  const animations = new Set();
  let passagePhotos = [];
  let generation = 0;
  const entry = new URLSearchParams(location.search).get('entry');
  const incoming = stage.hasAttribute('data-gallery') && entry === 'home'
    && (!location.hash || location.hash === '#gallery') && !motion.matches;

  function dimensions(edge, aspect) {
    return {
      width: edge * Math.min(1, aspect),
      height: edge / Math.max(1, aspect)
    };
  }

  function createCards(parent, { deferred = false } = {}) {
    const cards = photos.map(([, aspect, edge, x, y]) => {
      const card = new Image();
      const { width, height } = dimensions(edge, aspect);
      card.className = 'ring-photo';
      card.alt = '';
      card.decoding = 'async';
      card.style.setProperty('--x', x + '%');
      card.style.setProperty('--y', y + '%');
      card.style.setProperty('--card-width', width.toFixed(2));
      card.style.setProperty('--card-height', height.toFixed(2));
      parent.append(card);
      return card;
    });
    if (!deferred) loadCards(cards);
    return cards;
  }

  function loadCards(cards) {
    for (const [index, card] of cards.entries()) {
      if (!card.hasAttribute('src')) card.src = imagePath + photos[index][0] + '.jpg';
    }
  }

  function circleRadius(width, height) {
    return Math.min(width <= 640 ? 180 : 240, width / 2 - 36, height / 2 - 48);
  }

  function circlePose() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    const radius = circleRadius(width, height);
    const edge = width <= 640 ? 60 : 70;

    return photos.map(([, aspect], i) => {
      const angle = -Math.PI / 2 + i * Math.PI / 5;
      return {
        ...dimensions(edge, aspect),
        x: width / 2 + Math.cos(angle) * radius,
        y: height / 2 - Math.sin(angle) * radius
      };
    });
  }

  function portalPose(cards) {
    return cards.map(card => {
      const rect = card.getBoundingClientRect();
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2,
        width: rect.width, height: rect.height, filter: getComputedStyle(card).filter };
    });
  }

  function position({ x, y, width, height, filter = 'none' }) {
    return { left: x + 'px', top: y + 'px', width: width + 'px', height: height + 'px', filter };
  }

  function preparePhotos() {
    if (!passagePhotos.length) passagePhotos = createCards(stage);
    return Promise.allSettled(passagePhotos.map(photo => photo.decode()));
  }

  function open() {
    if (!passagePhotos.length) passagePhotos = createCards(stage);
    stage.hidden = false;
    return ++generation;
  }

  function setPose(poses) {
    for (const [i, img] of passagePhotos.entries()) Object.assign(img.style, position(poses[i]));
  }

  function play(element, frames, duration) {
    const animation = element.animate(frames, { duration, easing: ease, fill: 'both' });
    animations.add(animation);
    return animation.finished.catch(() => {});
  }

  function reset() {
    generation++;
    stage.hidden = true;
    for (const animation of animations) animation.cancel();
    animations.clear();
  }

  function animateBetween(from, to, duration) {
    setPose(to);
    return passagePhotos.map((img, i) => play(img, [position(from[i]), position(to[i])], duration));
  }

  async function enterFromHome(cards, url) {
    if (motion.matches || !stage.animate || cards.length !== photos.length) {
      location.assign(url);
      return;
    }
    await preparePhotos();
    const from = portalPose(cards);
    const token = open();
    cards[0].closest('.portal').classList.add('is-passing');
    const duration = 710;
    await Promise.all([
      ...animateBetween(from, circlePose(), duration),
      play(stage, [{ backgroundColor: 'transparent' }, { backgroundColor: background }], duration),
      play(wordmark, [{ opacity: 0 }, { opacity: 0, offset: .48 }, { opacity: 1 }], duration)
    ]);
    if (token === generation) {
      themeColor.content = background;
      location.assign(url);
    }
  }

  async function returnToHome(url) {
    if (motion.matches || !stage.animate) {
      location.assign(url);
      return;
    }
    await preparePhotos();
    if (!stage.hidden) return;
    const token = open();
    setPose(circlePose());
    await play(stage, [{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'scale(1)' }], 360);
    if (token === generation) location.assign(url);
  }

  async function revealHome(cards) {
    if (motion.matches || !stage.animate || cards.length !== photos.length) {
      reset();
      return;
    }
    const token = open();
    // Keep the dark ring in place until its equivalents on the light page can be painted.
    await Promise.allSettled([...cards, ...passagePhotos].map(img => img.decode()));
    if (token !== generation) return;
    const duration = 650;
    await Promise.all([
      ...animateBetween(circlePose(), portalPose(cards), duration),
      play(stage, [{ backgroundColor: background }, { backgroundColor: 'transparent' }], duration),
      play(wordmark, [{ opacity: 1 }, { opacity: 0, offset: .65 }, { opacity: 0 }], duration)
    ]);
    if (token === generation) reset();
  }

  function showCircle() {
    open();
    setPose(circlePose());
  }

  async function finishGalleryArrival() {
    if (!incoming || stage.hidden) return;
    const token = ++generation;
    if (stage.animate) await play(stage, [{ opacity: 1 }, { opacity: 0 }], 220);
    if (token === generation) reset();
  }

  function sameTabClick(event) {
    return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
  }

  if (incoming || (!motion.matches && document.documentElement.classList.contains('returning-to-home'))) {
    showCircle();
  }
  if (portfolioPage) document.addEventListener('DOMContentLoaded', () => {
    const back = document.querySelector('#returnLink');
    back.addEventListener('click', event => {
      if (!sameTabClick(event)) return;
      event.preventDefault();
      if (stage.hidden) returnToHome(back.href);
    });
  }, { once: true });
  window.addEventListener('pageshow', event => {
    if (event.persisted) {
      reset();
      if (!portfolioPage && document.documentElement.dataset.theme === 'light') themeColor.content = '#F5F6F8';
    }
  });

  window.PhotoPassage = { createCards, loadCards, enterFromHome, revealHome, sameTabClick,
    showCircle, incoming, circleRadius, finishGalleryArrival };
})();
