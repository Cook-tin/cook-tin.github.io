(() => {
  'use strict';

  const dialog = document.querySelector('#site-navigation');
  const openButton = document.querySelector('#open-navigation');
  const closeButton = document.querySelector('#close-navigation');
  const panel = dialog.querySelector('.wheel-panel');
  const wheel = dialog.querySelector('.option-wheel');
  const links = [...wheel.querySelectorAll('a')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = value => Math.min(links.length - 1, Math.max(0, value));
  let position = 0;
  let target = 0;
  let row = 60;
  let inset = 26;
  let frame = 0;
  let previous = 0;
  let wheelTimer;
  let drag = null;
  let ignoreClick = false;
  let closing = false;

  function measure() {
    row = Math.min(84, Math.max(25, wheel.clientHeight / 9.4));
    inset = Number.parseFloat(getComputedStyle(links[0]).right) || 26;
  }

  function insideWheel(event) {
    if (event.target.closest?.('.wheel-link')) return true;
    const { left, top, width, height } = wheel.getBoundingClientRect();
    const x = ((event.clientX - left) / width - 1.03) / .47;
    const y = ((event.clientY - top) / height - .5) / .45;
    return x * x + y * y <= 1;
  }

  function render() {
    const tilt = .145;
    const radius = row / tilt;
    const selected = Math.round(target);
    for (const [index, link] of links.entries()) {
      const offset = index - position;
      const distance = Math.abs(offset);
      const angle = offset * tilt;
      const x = Math.min(inset - 9, radius * (1 - Math.cos(angle)) * .9);
      const y = radius * Math.sin(angle);
      link.style.transform =
        `translate(${x.toFixed(2)}px, calc(${y.toFixed(2)}px - 50%)) rotate(${(-angle * 180 / Math.PI).toFixed(2)}deg)`;
      link.style.opacity = String(Math.max(.52, 1 - distance * .17));
      link.style.filter = distance <= .5 ? 'none' : `blur(${Math.min(1.5, distance * .36).toFixed(2)}px)`;
      link.toggleAttribute('data-selected', index === selected);
    }
  }

  function tick(now) {
    const dt = Math.min((now - previous) / 1000, .05);
    previous = now;
    position += (target - position) * (1 - Math.exp(-dt / .115));
    const settled = Math.abs(target - position) < .002;
    if (settled) position = target;
    render();
    frame = settled ? 0 : requestAnimationFrame(tick);
  }

  function select(next, focus = false) {
    target = clamp(next);
    if (reduced.matches) {
      position = target;
      render();
    } else if (!frame) {
      previous = performance.now();
      frame = requestAnimationFrame(tick);
    }
    if (focus) links[Math.round(target)].focus({ preventScroll: true });
  }

  function open() {
    if (dialog.open) return;
    closing = false;
    ignoreClick = false;
    const current = links.findIndex(link => link.hasAttribute('aria-current'));
    position = target = Math.max(current, 0);
    document.documentElement.classList.add('navigation-open');
    dialog.showModal();
    openButton.setAttribute('aria-expanded', 'true');
    measure();
    render();
    links[target].focus({ preventScroll: true });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (dialog.open && !closing) dialog.setAttribute('data-expanded', '');
    }));
  }

  function close(destination) {
    if (!dialog.open || closing) return;
    closing = true;
    const hadFade = dialog.hasAttribute('data-expanded');
    dialog.removeAttribute('data-expanded');
    let timeout = 0;
    const onFade = event => {
      if (event.target === panel && event.propertyName === 'opacity') finish();
    };
    const finish = () => {
      clearTimeout(timeout);
      panel.removeEventListener('transitionend', onFade);
      dialog.close();
      document.documentElement.classList.remove('navigation-open');
      openButton.setAttribute('aria-expanded', 'false');
      cancelAnimationFrame(frame);
      frame = 0;
      clearTimeout(wheelTimer);
      drag = null;
      wheel.removeAttribute('data-dragging');
      if (!destination) {
        openButton.focus({ preventScroll: true });
        return;
      }
      const section = document.querySelector(destination);
      if (location.hash !== destination) location.hash = destination;
      else section.scrollIntoView({ block: 'start' });
      section.setAttribute('tabindex', '-1');
      section.focus({ preventScroll: true });
    };
    if (reduced.matches || !hadFade) {
      finish();
    } else {
      const duration = Number.parseFloat(getComputedStyle(dialog).getPropertyValue('--menu-fade-duration')) || 300;
      panel.addEventListener('transitionend', onFade);
      timeout = setTimeout(finish, duration + 50);
    }
  }

  openButton.addEventListener('click', open);
  closeButton.addEventListener('click', () => close());
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('click', event => {
    if (event.defaultPrevented) return;
    if (!wheel.contains(event.target) || !insideWheel(event)) close();
  });
  dialog.addEventListener('keydown', event => {
    if (!wheel.contains(event.target)) return;
    const index = Math.round(target);
    const next = {
      ArrowUp: index - 1, ArrowLeft: index - 1,
      ArrowDown: index + 1, ArrowRight: index + 1,
      Home: 0, End: links.length - 1
    }[event.key];
    if (typeof next !== 'number') return;
    event.preventDefault();
    select(next, true);
  });
  wheel.addEventListener('focusin', event => {
    const index = links.indexOf(event.target);
    if (index >= 0 && Math.round(target) !== index) select(index);
  });
  wheel.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (ignoreClick && event.detail !== 0) {
      event.preventDefault();
      ignoreClick = false;
      return;
    }
    ignoreClick = false;
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    close(link.hash);
  });
  wheel.addEventListener('wheel', event => {
    if (!insideWheel(event)) return;
    event.preventDefault();
    const delta = event.deltaY * (event.deltaMode === 1 ? 22 : event.deltaMode === 2 ? row : 1);
    select(target + Math.max(-1, Math.min(1, delta / row)));
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => select(Math.round(target), true), 140);
  }, { passive: false });
  wheel.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary || !insideWheel(event)) return;
    ignoreClick = false;
    drag = { id: event.pointerId, y: event.clientY, start: target, moved: false };
  });
  wheel.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const delta = event.clientY - drag.y;
    if (!drag.moved && Math.abs(delta) > 6) {
      drag.moved = true;
      wheel.setPointerCapture(drag.id);
      wheel.setAttribute('data-dragging', '');
    }
    if (drag.moved) select(drag.start - delta / row);
  });
  function release(event) {
    if (!drag || event.pointerId !== drag.id) return;
    ignoreClick = drag.moved;
    drag = null;
    wheel.removeAttribute('data-dragging');
    if (ignoreClick) select(Math.round(target), true);
  }
  wheel.addEventListener('pointerup', release);
  wheel.addEventListener('pointercancel', release);
  wheel.addEventListener('pointerleave', event => {
    if (drag && !drag.moved) release(event);
  });
  window.addEventListener('resize', () => {
    if (dialog.open) {
      measure();
      render();
    }
  });
})();
