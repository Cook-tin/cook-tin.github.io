(() => {
  'use strict';

  const gsap = window.gsap;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!gsap || reducedMotion.matches) return;
  gsap.config({ autoSleep: 45 });

  const openMask = 'inset(0% 0% 0% 0%)';
  const sceneByTrigger = new Map();
  const observer = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      const scene = sceneByTrigger.get(target);
      if (scene) scene.visible = isIntersecting;
    }
    for (const { target } of entries) {
      const scene = sceneByTrigger.get(target);
      if (scene) start(scene);
    }
  }, { rootMargin: '0px 0px -64px 0px' });

  function maskedType(timeline, lines, at, { y = 141, scaleY = .72, skewX = -5, duration = 1.35 } = {}) {
    const words = lines.map(line => line.firstElementChild);
    gsap.set(words, { yPercent: y, scaleY, skewX, transformOrigin: 'left bottom' });
    timeline.to(words, { yPercent: 0, scaleY: 1, skewX: 0, duration, stagger: .14 }, at);
  }

  function wipe(timeline, items, at, { horizontal = false, distance = 24, duration = .92, stagger = .12 } = {}) {
    if (!items.length) return;
    const axis = horizontal ? 'x' : 'y';
    const travel = distance ? { [axis]: horizontal ? -distance : distance } : {};
    gsap.set(items, {
      clipPath: horizontal ? 'inset(0% 100% 0% 0%)' : 'inset(100% 0% 0% 0%)',
      ...travel
    });
    timeline.to(items, { clipPath: openMask, ...(distance && { [axis]: 0 }), duration, stagger }, at);
  }

  function watch(trigger, build, { lines = [], after } = {}) {
    const scene = { trigger, after, following: [], visible: false };
    const scope = gsap.context(() => {
      scene.timeline = gsap.timeline({ paused: true, defaults: { ease: 'power4.out' } });
      build(scene.timeline);
    });
    for (const line of lines) line.classList.add('is-masked');

    scene.finish = () => {
      sceneByTrigger.delete(trigger);
      scene.timeline.eventCallback('onComplete', null);
      scope.revert();
      for (const line of lines) line.classList.remove('is-masked');
      observer.unobserve(trigger);
    };
    scene.timeline.eventCallback('onComplete', scene.finish);
    after?.following.push(scene);
    sceneByTrigger.set(trigger, scene);
    observer.observe(trigger);
    return scene;
  }

  function start(scene) {
    const { after } = scene;
    if (!scene.visible || scene.startAt !== undefined || (after && after.startAt === undefined)) return;

    const now = performance.now();
    scene.startAt = now;
    if (after) {
      scene.startAt = Math.max(now, after.startAt + 590, after.nextChildAt ?? 0);
      after.nextChildAt = scene.startAt + 115;
    }
    observer.unobserve(scene.trigger);
    scene.timeline.delay((scene.startAt - now) / 1000).play();
    scene.following.forEach(start);
  }

  function playOpening() {
    const navigation = performance.getEntriesByType('navigation')[0];
    if (scrollY > 48 || (location.hash && location.hash !== '#home') || navigation?.type === 'back_forward') return null;

    const curtain = document.querySelector('.hero-opening');
    const top = curtain.querySelector('.hero-opening-top');
    const bottom = curtain.querySelector('.hero-opening-bottom');
    const seam = curtain.querySelector('.hero-opening-seam');
    const title = document.querySelector('.hero-title');
    const name = document.querySelector('.hero-name');
    const lines = [title, name];
    let timeline;

    const scope = gsap.context(() => {
      timeline = gsap.timeline({ paused: true, defaults: { ease: 'power4.out' } });
      gsap.set(seam, { scaleX: .002, opacity: 0, filter: 'blur(5px)' });
      timeline.to(seam, { opacity: 1, filter: 'blur(0px)', duration: .46, ease: 'power2.out' }, 0)
        .to(seam, { scaleX: 1, duration: .62, ease: 'power3.inOut' }, .05)
        .to(top, { yPercent: -101, duration: 1.14, ease: 'power3.inOut' }, .43)
        .to(bottom, { yPercent: 101, duration: 1.14, ease: 'power3.inOut' }, .43)
        .to(seam, { opacity: 0, duration: .3, ease: 'power2.in' }, .59);
      maskedType(timeline, [title], .76, { y: 147, scaleY: .56, skewX: -7, duration: 1.45 });
      maskedType(timeline, [name], 1.24, { y: 125, scaleY: .88, skewX: 0, duration: .96 });
    });

    const finish = () => {
      if (curtain.hidden) return;
      curtain.hidden = true;
      timeline.eventCallback('onComplete', null);
      scope.revert();
      for (const line of lines) line.classList.remove('is-masked');
    };

    for (const line of lines) line.classList.add('is-masked');
    curtain.hidden = false;
    timeline.eventCallback('onComplete', finish).play();
    window.addEventListener('hashchange', () => {
      if (location.hash && location.hash !== '#home') finish();
    });
    return finish;
  }

  let finishOpening;
  if (window.HomeLoading) {
    window.HomeLoading.opening.then(shouldPlay => {
      if (shouldPlay && !reducedMotion.matches) finishOpening = playOpening();
    });
  } else {
    finishOpening = playOpening();
  }
  if (observer) {
    const about = document.querySelector('#about-title');
    const biography = [...document.querySelectorAll('.about-copy > *')];
    watch(about, timeline => {
      maskedType(timeline, [about], 0);
      wipe(timeline, biography, .58);
    }, { lines: [about] });

    const portal = document.querySelector('#photography');
    const portalTitle = document.querySelector('#photography-title');
    if (new URLSearchParams(location.search).get('return') !== 'photography') {
      const lines = [...portalTitle.children];
      const cards = [...portal.querySelectorAll('.ring-photo')];
      const link = portal.querySelector('.primary-link');
      const portalScene = watch(portalTitle, timeline => {
        maskedType(timeline, lines, 0);
        wipe(timeline, cards, .59, { horizontal: true, distance: 0, duration: .86, stagger: .063 });
        wipe(timeline, [link], .88, { horizontal: true, distance: 0, duration: .85 });
      }, { lines });
      portal.addEventListener('click', event => {
        if (link.contains(event.target) && sceneByTrigger.has(portalTitle)) portalScene.finish();
      }, { capture: true });
    }

    const projects = document.querySelector('#projects-title');
    const projectHeading = watch(projects, timeline => maskedType(timeline, [projects], 0), { lines: [projects] });
    for (const row of document.querySelectorAll('.project-row')) {
      watch(row, timeline => wipe(timeline, [row], 0, { horizontal: true, distance: 28 }), { after: projectHeading });
    }

    const contact = document.querySelector('#contact-title');
    const contactRows = [...document.querySelectorAll('.contact-row')];
    const portrait = document.querySelector('.contact-portrait');
    const contactHeading = watch(contact, timeline => {
      maskedType(timeline, [contact], 0);
      wipe(timeline, contactRows, .58);
    }, { lines: [contact] });
    watch(portrait, timeline => wipe(timeline, [portrait], .15, { horizontal: true, duration: 1.24 }), { after: contactHeading });

    document.querySelector('main').addEventListener('focusin', event => {
      if (!event.target.matches('a, button')) return;
      const section = event.target.closest('main > section');
      if (!section) return;
      for (const scene of sceneByTrigger.values()) {
        if (section.contains(scene.trigger)) scene.finish();
      }
    });
  }

  reducedMotion.addEventListener('change', event => {
    if (!event.matches) return;
    finishOpening?.();
    for (const scene of sceneByTrigger.values()) scene.finish();
  });

  window.addEventListener('pagehide', () => {
    finishOpening?.();
    for (const scene of sceneByTrigger.values()) {
      if (scene.startAt !== undefined) scene.finish();
    }
  });
})();
