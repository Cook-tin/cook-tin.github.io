(() => {
  'use strict';

  const list = document.querySelector('#project-list');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const rows = [...list.querySelectorAll('.project-row')].map(element => {
    const title = element.querySelector('.project-title');
    if (!title) return null;
    const band = document.createElement('div');
    band.className = 'project-band';
    band.setAttribute('aria-hidden', 'true');
    const track = document.createElement('div');
    track.className = 'project-marquee';
    band.append(track);
    element.append(band);
    return { element, title, band, track, start: 0, height: 0, width: 0, offset: 0, covered: false };
  }).filter(Boolean);
  if (!rows.length) return;

  const rowByElement = new Map(rows.map(row => [row.element, row]));
  let active = null;
  let top = 0;
  let bottom = 0;
  let destinationTop = 0;
  let destinationBottom = 0;
  let raf = 0;
  let previous = 0;
  let lastPointer = null;
  let velocity = 0;
  let tap = null;
  let visible = true;

  function paint() {
    for (const row of rows) {
      const first = clamp(Math.min(top, bottom) - row.start, 0, row.height);
      const last = clamp(Math.max(top, bottom) - row.start, 0, row.height);
      const covered = last - first > .35;
      if (row.covered !== covered) row.band.style.visibility = covered ? 'visible' : 'hidden';
      row.covered = covered;
      if (!covered) continue;
      row.band.style.clipPath = `inset(${first.toFixed(2)}px 0 ${(row.height - last).toFixed(2)}px)`;
      row.track.style.transform = `translate3d(${reduced.matches ? 0 : -row.offset}px, 0, 0)`;
    }
  }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    const dt = clamp((now - previous) / 1000, 0, .05);
    previous = now;
    if (reduced.matches) {
      top = destinationTop;
      bottom = destinationBottom;
    } else {
      const down = destinationTop + destinationBottom >= top + bottom;
      const leading = 1 - Math.exp(-dt / .065);
      const trailing = 1 - Math.exp(-dt / .12);
      top += (destinationTop - top) * (down ? trailing : leading);
      bottom += (destinationBottom - bottom) * (down ? leading : trailing);
      if (Math.abs(top - destinationTop) < .25) top = destinationTop;
      if (Math.abs(bottom - destinationBottom) < .25) bottom = destinationBottom;
      velocity *= Math.exp(-dt / .27);
      for (const row of rows) {
        if (!row.covered || !row.width) continue;
        const distance = row.offset + (60 - clamp(velocity * .14, -180, 180)) * dt;
        row.offset = ((distance % row.width) + row.width) % row.width;
      }
    }
    paint();
    if (!reduced.matches && (active || top !== destinationTop || bottom !== destinationBottom)) {
      raf = requestAnimationFrame(frame);
    }
  }

  function wake() {
    if (raf || !visible || document.hidden) return;
    previous = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function measure() {
    for (const row of rows) {
      row.start = row.element.offsetTop + row.element.clientTop;
      row.height = row.element.clientHeight;
      const word = document.createElement('span');
      word.textContent = row.title.textContent.trim();
      row.track.replaceChildren(word);
      row.width = word.getBoundingClientRect().width;
      if (!row.width) continue;
      const count = Math.ceil(row.element.clientWidth / row.width) + 2;
      for (let i = 1; i < count; i++) row.track.append(word.cloneNode(true));
      row.offset %= row.width;
    }
    if (active) {
      destinationTop = active.start;
      destinationBottom = active.start + active.height;
    }
    if (active || top !== bottom) wake();
  }

  function rowFor(element) {
    return rowByElement.get(element?.closest?.('.project-row'));
  }

  function select(row, clientY) {
    if (!row || active === row) return;
    if (!active && Math.abs(bottom - top) < .35) {
      const bounds = row.element.getBoundingClientRect();
      top = bottom = clientY > bounds.top + bounds.height / 2 ? row.start + row.height : row.start;
    }
    active = row;
    destinationTop = row.start;
    destinationBottom = row.start + row.height;
    wake();
  }

  function release(clientY) {
    if (!active) return;
    const bounds = active.element.getBoundingClientRect();
    const end = clientY > bounds.top + bounds.height / 2 ? destinationBottom : destinationTop;
    destinationTop = destinationBottom = end;
    active = null;
    velocity = 0;
    lastPointer = null;
    wake();
  }

  list.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    const row = rowFor(event.target);
    if (!row) return;
    if (lastPointer) {
      const dt = (event.timeStamp - lastPointer.time) / 1000;
      if (dt > 0 && dt < .12) velocity += (clamp((event.clientX - lastPointer.x) / dt, -1500, 1500) - velocity) * .34;
    }
    lastPointer = { x: event.clientX, time: event.timeStamp };
    select(row, event.clientY);
  }, { passive: true });
  list.addEventListener('pointerleave', event => {
    if (event.pointerType === 'touch') return;
    const focused = rowFor(list.querySelector(':focus-visible'));
    if (focused) select(focused);
    else release(event.clientY);
  });
  list.addEventListener('focusin', event => {
    if (event.target.matches(':focus-visible')) select(rowFor(event.target));
  });
  list.addEventListener('focusout', event => {
    if (!rowFor(event.relatedTarget)) release(Infinity);
  });
  list.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || event.target.closest('a[href]')) return;
    tap = { row: rowFor(event.target), x: event.clientX, y: event.clientY };
  }, { passive: true });
  list.addEventListener('pointerup', event => {
    if (!tap || event.pointerType !== 'touch') return;
    const { row, x, y } = tap;
    tap = null;
    if (!row || Math.hypot(event.clientX - x, event.clientY - y) > 10) return;
    if (active === row) release(y);
    else select(row, y);
  }, { passive: true });
  list.addEventListener('pointercancel', () => { tap = null; });

  const resize = new ResizeObserver(measure);
  resize.observe(list);
  for (const row of rows) resize.observe(row.element);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) return;
    cancelAnimationFrame(raf);
    raf = 0;
    active = null;
    lastPointer = null;
    velocity = 0;
    top = bottom = destinationTop = destinationBottom = 0;
    paint();
  }).observe(list);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && (active || top !== destinationTop || bottom !== destinationBottom)) wake();
  });
  reduced.addEventListener('change', wake);
  window.SiteLanguage.onChange(measure);
  measure();
})();
