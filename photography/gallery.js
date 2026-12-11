(async () => {
'use strict';

const language = window.SiteLanguage;
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const lerp = (a, b, t) => a + (b - a) * t;
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const TOUCH = window.matchMedia('(pointer: coarse)').matches;


function plainClick(event) {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}



const scriptRequests = new Map();
const localFile = location.protocol === 'file:';
function loadScript(src) {
  if (!scriptRequests.has(src)) {
    const request = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = () => {
        script.remove();
        reject(new Error('Could not load ' + src));
      };
      document.head.append(script);
    });
    scriptRequests.set(src, request);
    request.catch(() => scriptRequests.delete(src));
  }
  return scriptRequests.get(src);
}

async function loadMotion() {
  if (REDUCED) return null;
  try {
    await loadScript('../assets/gsap.min.js');
    window.gsap.config({ autoSleep: 45 });
    return window.gsap;
  } catch { return null; }
}

async function loadThree() {
  await loadScript('../assets/three.min.js');
  return window.THREE;
}

async function loadOrbTextures() {
  if (!localFile) return null;
  await loadScript('./offline-orb.js');
  return window.VisionsOrbTextures;
}
function targetsFor(target) {
  if (typeof target === 'string') return $$(target);
  return Array.isArray(target) ? target : [target];
}

function setImmediately(target, values) {
  for (const item of targetsFor(target)) {
    if (!item) continue;
    if (!item.style) {
      for (const [key, value] of Object.entries(values)) {
        if (typeof item[key] === 'number' && typeof value === 'number') item[key] = value;
      }
      continue;
    }
    if (values.opacity !== undefined) item.style.opacity = values.opacity;
    if (values.x !== undefined || values.y !== undefined) {
      item.style.translate = `${values.x || 0}px ${values.y || 0}px`;
    }
    if (values.scale !== undefined) item.style.scale = values.scale;
  }
  values.onUpdate?.();
  values.onComplete?.();
}

const noMotion = {
  set: setImmediately,
  to: setImmediately,
  fromTo: (target, from, to) => setImmediately(target, to),
  killTweensOf() {}
};


const { localizePhoto } = window.PortfolioCopy;

const DATA = [
  { id:'p01', title:'Koi, Afternoon',    cat:'Stillness',    year:2026, aspect:0.9204, desc:'A pond surface turned to confetti. Every fish a separate weather.' },
  { id:'p02', title:'Golden Arches',     cat:'Street',       year:2025, aspect:0.7500, desc:'A familiar logo inside a quiet park, framed by wet leaves and a path nobody is on.' },
  { id:'p03', title:'Rockrose',          cat:'Stillness',    year:2026, aspect:0.9342, desc:'Small white flowers closing in on themselves, one gap of green in the middle.' },
  { id:'p04', title:'Tiled, Aerial',     cat:'Architecture', year:2025, aspect:0.7500, desc:'Grey tile roofs folding through a forest, seen from the height where buildings become pattern.' },
  { id:'p05', title:'Water Town',        cat:'Landscape',    year:2026, aspect:0.7500, desc:'A canal between white walls and deep green hills, holding the whole sky still.' },
  { id:'p06', title:'3:40 Departure',    cat:'Street',       year:2025, aspect:0.7488, desc:'Strangers on a platform, each one walking the same line, each one going somewhere else.' },
  { id:'p07', title:'Velocity',          cat:'Abstract',     year:2025, aspect:0.7494, desc:'The view from a moving train, where landscape stops being place and becomes speed.' },
  { id:'p08', title:'Amber Lens',        cat:'Abstract',     year:2026, aspect:0.7500, desc:'Sunlight through wet glass. A lens flare with no subject left to protect.' },
  { id:'p09', title:'Six O’Clock',       cat:'Street',       year:2025, aspect:1.4995, desc:'Three silhouettes leaning on a railing, looking at the last light over a campus.' },
  { id:'p10', title:'Arches, Red',       cat:'Architecture', year:2026, aspect:0.7500, desc:'Red arched frames stacked against pale slabs, an arcade turned flat and graphic.' },
  { id:'p11', title:'Alone',             cat:'Landscape',    year:2025, aspect:0.6594, desc:'One fir above the treeline, printed to pure black against an empty sky.' },
  { id:'p12', title:'Nanjing, Overcast', cat:'Landscape',    year:2026, aspect:0.7500, desc:'Xuanwu Lake under heavy cloud, the skyline standing in for a horizon.' },
  { id:'p13', title:'Wake',              cat:'Abstract',     year:2026, aspect:0.7500, desc:'Water pushed aside by a hull, turning into marble for exactly one second.' },
  { id:'p14', title:'Patchwork Hill',    cat:'Landscape',    year:2025, aspect:1.3367, desc:'Autumn arriving unevenly across a hillside, colour by colour.' },
  { id:'p15', title:'Atrium',            cat:'Architecture', year:2025, aspect:0.9794, desc:'A shopping mall shot with a slow shutter, so the architecture stays and the people smear.' },
  { id:'p16', title:'Uphill, 5pm',       cat:'Street',       year:2026, aspect:0.7500, desc:'One woman climbing a stone slope, the wall taking all the light and giving none back.' },
  { id:'p17', title:'Harbour',           cat:'Landscape',    year:2026, aspect:0.9012, desc:'A ferry crossing between the towers, a yellow buoy holding the foreground.' },
  { id:'p18', title:'Shadow Geometry',   cat:'Architecture', year:2026, aspect:0.7869, desc:'Late sun cutting a diagonal across stone panels, architecture doing its own drawing.' }
];
for (const photo of DATA) {
  photo.thumb = "./photos/preview/" + photo.id + ".jpg";
  photo.full = "./photos/full/" + photo.id + ".jpg";
}

const Gallery = (() => {
  const el = $('#view-gallery');
  const canvas = $('#galleryCanvas');
  const status = $('#galleryStatus');
  const passage = window.PhotoPassage;
  const cursorLabel = $('#cursorLabel');
  const mark = $('#gMark');
  const countEl = $('#gCount');
  const capEl = $('#gCaption');
  const capTitle = $('#capTitle');
  const capCat = $('#capCat');
  const hintEl = $('#gHint');
  const ovEl = $('#gOverview');
  const ovTitle = $('#ovTitle');
  const ovMeta = $('#ovMeta');
  const ovDesc = $('#ovDesc');

  let THREE = null, renderer = null, scene = null, camera = null, group = null, raycaster = null;
  let textureLoader;
  const planes = [], meshes = [];
  let buildRequest, running = false, raf = 0, last = 0, nextFrame = 0, movingUntil = 0;
  let gsap = noMotion;
  let W = 0, H = 0, k = 1, planePx = 104;
  let entryTextures = 0;
  let revealAfterRender = false;
  let loaded = 0, phase = 'idle', introPlayed = false, circleSpeed = 0;
  const zoomState = { i: null, t: 0, ov: 0 };
  let hovered = null, capAnim = 0;
  const pointer = { x: 0, y: 0, inside: false };
  const drag = { active: false, lx: 0, ly: 0, moved: 0, path: 0 };
  const vel = { x: 0, y: 0 }, acc = { x: 0, y: 0 }, cur = { x: 0, y: 0 }, prevQ = { x: 0, y: 0 };
  let autoSpin = !REDUCED;

  /* ---------- build ---------- */
  async function build() {
    try {
      const [three, motion, sources] = await Promise.all([loadThree(), loadMotion(), loadOrbTextures()]);
      if (!el.classList.contains('is-active')) return;
      THREE = three;
      gsap = motion || noMotion;
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(60, 1, .1, 120);
      camera.position.z = 12;
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !TOUCH });
      group = new THREE.Group();
      scene.add(group);
      raycaster = new THREE.Raycaster();
      initGallery(sources);
    } catch (error) {
      fallback(error);
    }
  }

  function initGallery(sources) {
    textureLoader = new THREE.TextureLoader();
    const geometry = new THREE.PlaneGeometry(1, 1);
    DATA.forEach((d, i) => {
      const material = new THREE.MeshBasicMaterial({
        transparent: true, side: THREE.DoubleSide, depthWrite: false, color: 0x1b1b1d
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.visible = false;
      mesh.userData.i = i;
      group.add(mesh);
      meshes.push(mesh);
      const p = {
        i, mesh, aspect: d.aspect,
        base: new THREE.Vector3(), bw: 100, bh: 100,
        tf: { x: 0, y: 0, z: 0, sx: .001, sy: .001, op: 0 }
      };
      planes.push(p);
      const source = sources?.[d.id] || './ring/' + d.id + '.jpg';
      textureLoader.load(source, tex => {
        if (!renderer || p.detailed) tex.dispose();
        else setTexture(material, tex);
        loaded++;
        if (phase === 'intro') setCount(Math.min(99, loaded / DATA.length * 100));
        if (i < 10) entryTextures++;
        if (phase === 'intro') {
          if (passage?.incoming && entryTextures === 10) {
            if (gsap === noMotion) {
              finishInstantly();
              revealAfterRender = true;
            } else startCircle(true);
          }
          if (!passage?.incoming && loaded >= 8) startCircle();
        }
        wake();
      }, undefined, () => {
        if (passage?.incoming && i < 10 && phase === 'intro') {
          fallback(new Error('Could not load gallery entry photo ' + d.id));
        }
      });
    });

    computeLayout();
    bindEvents();
    status.hidden = true;
    beginIntro();
  }

  function setTexture(material, image) {
    material.map?.dispose();
    image.colorSpace = THREE.SRGBColorSpace;
    material.map = image;
    material.color.set(0xffffff);
    material.needsUpdate = true;
  }

  async function sharpenPhoto(plane, photo) {
    if (plane.detailRequested) return;
    plane.detailRequested = true;
    try {
      if (localFile) await loadScript('./offline-preview.js');
      const source = localFile ? window.VisionsPreviewTextures[photo.id] : photo.thumb;
      const texture = await textureLoader.loadAsync(source);
      if (!renderer) {
        texture.dispose();
        return;
      }
      plane.detailed = true;
      setTexture(plane.mesh.material, texture);
      wake();
    } catch { plane.detailRequested = false; }
  }

  function computeLayout() {
    if (!renderer) return;
    W = el.clientWidth || window.innerWidth;
    H = el.clientHeight || window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65, Math.sqrt(2.15e6 / (W * H))));
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    const worldH = 2 * Math.tan(THREE.MathUtils.degToRad(30)) * 12;
    k = worldH / H;
    planePx = W <= 640 ? 72 : (W <= 1440 ? 104 * .8 : 104);
    const radPx = W <= 640 ? (W / 2 - 24 - planePx / 2) : (W <= 1440 ? 250 * .8 : 250);
    const N = planes.length || 1;
    planes.forEach((p, i) => {
      const y = i * (2 / N) - 1 + (1 / N);
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const a = Math.PI * (3 - Math.sqrt(5)) * i;
      p.base.set(Math.cos(a) * r * radPx * k, y * radPx * k, Math.sin(a) * r * radPx * k);
      p.bw = p.aspect >= 1 ? planePx : planePx * p.aspect;
      p.bh = p.aspect >= 1 ? planePx / p.aspect : planePx;
      if (phase === 'idle' && zoomState.i === null) {
        p.tf.x = p.base.x; p.tf.y = p.base.y; p.tf.z = p.base.z;
        p.tf.sx = p.bw * k; p.tf.sy = p.bh * k;
      }
    });
  }

  /* ---------- intro ---------- */
  function setCount(v) { countEl.textContent = String(Math.round(v)).padStart(3, '0'); }

  function beginIntro() {
    phase = 'intro';
    setCount(0);
    if (passage?.incoming && !introPlayed) {
      gsap.set(mark, { opacity: 1 });
      return;
    }
    if (REDUCED || gsap === noMotion || introPlayed) {
      finishInstantly();
      revealAfterRender = Boolean(passage?.incoming);
      return;
    }

    gsap.set(mark, { opacity: 0 });
    gsap.to(mark, { opacity: 1, duration: .6, delay: .2, ease: 'power2.out' });
    gsap.fromTo($('#sideL'), { yPercent: 100 }, { yPercent: 0, duration: .9, delay: .5, ease: 'expo.out' });
    gsap.fromTo($('#sideR'), { yPercent: 100 }, { yPercent: 0, duration: .9, delay: .57, ease: 'expo.out' });
    gsap.fromTo(countEl, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: .75, delay: .5, ease: 'power4.out' });

    gsap.delayedCall(3.0, () => { if (phase === 'intro') startCircle(); });
  }

  function startCircle(fromHome = false) {
    if (phase !== 'intro') return;
    phase = 'circle';
    setCount(100);
    setTimeout(() => { countEl.classList.add('is-out'); gsap.set(countEl, { opacity: 0 }); }, 420);

    const n = Math.min(10, planes.length);
    const radius = fromHome ? passage.circleRadius(W, H) : (W <= 640 ? 180 : 240);
    const radC = radius * k;
    const target = (W <= 640 ? 60 : 70) * k;
    circleSpeed = fromHome ? 0 : .5 * Math.PI / 180;

    planes.forEach((p, i) => {
      if (i >= n) return;
      const a = -Math.PI / 2 + (i * 36) * Math.PI / 180;
      p.tf.x = Math.cos(a) * radC;
      p.tf.y = Math.sin(a) * radC;
      p.tf.z = 0;
      p.tf.sx = .01; p.tf.sy = .01; p.tf.op = 0;
      p.mesh.visible = true;
      const tw = p.aspect >= 1 ? target : target * p.aspect;
      const th = p.aspect >= 1 ? target / p.aspect : target;
      if (fromHome) {
        Object.assign(p.tf, { sx: tw, sy: th, op: 1 });
        return;
      }
      gsap.to(p.tf, { op: 1, duration: 1, delay: i * .1, ease: 'power3.out' });
      gsap.to(p.tf, { sx: tw, sy: th, duration: 1, delay: i * .1, ease: 'back.out(1.7)' });
    });

    if (fromHome) {
      revealAfterRender = true;
      gsap.delayedCall(.32, () => { circleSpeed = .5 * Math.PI / 180; });
      gsap.delayedCall(1.68, collapse);
      return;
    }

    gsap.delayedCall(1.3, () => {
      const spd = { v: circleSpeed };
      gsap.to(spd, { v: circleSpeed * 7.3, duration: 1, ease: 'power2.in', onUpdate: () => { circleSpeed = spd.v; } });
    });

    gsap.delayedCall(3.1, collapse);
  }

  function collapse() {
    if (phase !== 'circle') return;
    phase = 'collapse';
    gsap.set(countEl, { opacity: 0 });
    const n = Math.min(10, planes.length);
    const center = (W <= 640 ? 72 : planePx) * (120 / 82) * k;
    gsap.to(mark, { opacity: 0, duration: .75, ease: 'power2.inOut' });
    gsap.to([$('#sideL'), $('#sideR')], { yPercent: -110, duration: .7, ease: 'power2.inOut' });
    planes.forEach((p, i) => {
      if (i >= n) return;
      const tw = p.aspect >= 1 ? center : center * p.aspect;
      const th = p.aspect >= 1 ? center / p.aspect : center;
      const d = i * .05;
      gsap.to(p.tf, { x: 0, y: 0, z: i * 1.5 * k, duration: 1.25, delay: d, ease: 'power2.inOut' });
      gsap.to(p.tf, { sx: tw, sy: th, duration: 1.25, delay: d, ease: 'power2.inOut' });
    });
    gsap.delayedCall(1.6, explode);
  }

  function explode() {
    phase = 'idle';
    animateFor(1200);
    gsap.set([countEl, mark], { opacity: 0 });
    group.quaternion.identity();
    planes.forEach((p, i) => {
      p.mesh.visible = true;
      p.tf.x = 0; p.tf.y = 0; p.tf.z = 0;
      const proxy = { t: 0 };
      const d = i * .006;
      gsap.to(proxy, {
        t: 1, duration: 1, delay: d, ease: 'power3.out',
        onUpdate() {
          const e = proxy.t;
          const over = 1 + .1 * Math.sin(Math.PI * e);
          p.tf.x = p.base.x * e * over;
          p.tf.y = p.base.y * e * over;
          p.tf.z = p.base.z * e * over;
        }
      });
      gsap.to(p.tf, { sx: p.bw * k, sy: p.bh * k, duration: 1, delay: d, ease: 'power3.out' });
      gsap.to(p.tf, { op: 1, duration: .7, delay: d, ease: 'power2.out' });
    });
    introPlayed = true;
    gsap.fromTo([$('#sideL'), $('#sideR')], { yPercent: -110 }, { yPercent: 0, duration: .9, delay: .35, ease: 'expo.out' });
    gsap.to(hintEl, { opacity: 1, duration: .8, delay: .8, ease: 'power2.out' });
  }

  function finishInstantly() {
    phase = 'idle';
    introPlayed = true;
    gsap.set(mark, { opacity: 0 });
    gsap.set(countEl, { opacity: 0 });
    gsap.set(hintEl, { opacity: 1 });
    computeLayout();
    planes.forEach(p => {
      p.mesh.visible = true;
      p.tf.x = p.base.x; p.tf.y = p.base.y; p.tf.z = p.base.z;
      p.tf.sx = p.bw * k; p.tf.sy = p.bh * k; p.tf.op = 1;
    });
  }

  /* ---------- interaction ---------- */
  function bindEvents() {
    canvas.style.cursor = 'grab';
    canvas.addEventListener('webglcontextlost', () => fallback(new Error('WebGL context lost')));

    canvas.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) { }
      drag.active = true;
      drag.lx = e.clientX; drag.ly = e.clientY;
      drag.moved = 0; drag.path = 0;
      autoSpin = false;
      canvas.style.cursor = zoomState.i === null ? 'grabbing' : 'pointer';
      wake();
    });

    canvas.addEventListener('pointermove', e => {
      if (!e.isPrimary) return;
      pointer.x = e.clientX; pointer.y = e.clientY; pointer.inside = true;
      wake();
      if (zoomState.i !== null) placeCursor(e.clientX, e.clientY);
      if (!drag.active) return;
      const dx = e.clientX - drag.lx, dy = e.clientY - drag.ly;
      drag.lx = e.clientX; drag.ly = e.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      drag.path += Math.hypot(dx, dy);
      if (zoomState.i === null) { vel.x += dx * .001; vel.y += dy * .001; }
    });

    canvas.addEventListener('pointerup', e => {
      if (!drag.active || !e.isPrimary) return;
      drag.active = false;
      if (drag.moved < 6 && drag.path < 10) handleClick(e.clientX, e.clientY);
      canvas.style.cursor = zoomState.i === null ? 'grab' : 'pointer';
    });
    canvas.addEventListener('pointercancel', () => { drag.active = false; });

    canvas.addEventListener('wheel', e => {
      if (zoomState.i !== null) return;
      e.preventDefault();
      vel.x += e.deltaY * .0002;
      autoSpin = false;
      wake();
    }, { passive: false });

    canvas.addEventListener('pointerleave', () => {
      pointer.inside = false;
      if (hovered !== null) {
        hovered = null;
        setCaption(null);
        canvas.style.cursor = zoomState.i === null ? 'grab' : 'pointer';
      }
    });
    canvas.addEventListener('dblclick', e => e.preventDefault());

    window.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !el.classList.contains('is-active') || !renderer) return;
      if (zoomState.ov > .01) hideOverview();
      else if (zoomState.i !== null) closeZoom();
    });

    $('#ovClose').addEventListener('click', e => { e.stopPropagation(); hideOverview(); });

    window.addEventListener('resize', () => {
      if (!renderer || !running) return;
      computeLayout();
      if (phase === 'idle' && zoomState.i === null) {
        planes.forEach(p => { p.tf.x = p.base.x; p.tf.y = p.base.y; p.tf.z = p.base.z; });
      }
      wake();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) suspend();
      else if (running) resume();
    });
  }

  function raycastHit(cx, cy) {
    if (!raycaster) return null;
    const r = canvas.getBoundingClientRect();
    raycaster.setFromCamera({
      x: ((cx - r.left) / r.width) * 2 - 1,
      y: -((cy - r.top) / r.height) * 2 + 1
    }, camera);
    const hits = zoomState.i === null
      ? raycaster.intersectObjects(meshes, false)
      : raycaster.intersectObject(planes[zoomState.i].mesh, false);
    return hits.find(hit => hit.object.visible)?.object.userData.i ?? null;
  }

  function handleClick(cx, cy) {
    if (phase !== 'idle') return;
    const hit = raycastHit(cx, cy);
    if (hit !== null) {
      if (zoomState.i === null) openZoom(hit, cx, cy);
      else if (hit === zoomState.i) {
        if (zoomState.ov > .5) hideOverview();
        else showOverview(hit);
      }
      return;
    }
    if (zoomState.i !== null) {
      if (zoomState.ov > .5) hideOverview();
      else closeZoom();
    }
  }

  function placeCursor(x, y) {
    cursorLabel.style.left = Math.min(Math.max(0, x + 14), W - cursorLabel.offsetWidth - 8) + 'px';
    cursorLabel.style.top = Math.min(Math.max(0, y + 14), H - cursorLabel.offsetHeight - 8) + 'px';
  }

  function openZoom(i, x, y) {
    zoomState.i = i;
    sharpenPhoto(planes[i], DATA[i]);
    animateFor(900);
    autoSpin = false; vel.x = 0; vel.y = 0;
    gsap.to(zoomState, { t: 1, duration: .8, ease: 'power4.out' });
    paintCursor();
    placeCursor(x, y);
    gsap.to(cursorLabel, { opacity: 1, scale: 1, duration: .6, ease: 'power4.out' });
    gsap.to(capEl, { opacity: 0, duration: .25 });
    gsap.to([$('#sideL').parentNode, $('#sideR').parentNode, hintEl], { opacity: 0, duration: .4 });
    hovered = null;
    canvas.style.cursor = 'pointer';
  }

  function closeZoom() {
    animateFor(850);
    hideOverview();
    gsap.to(cursorLabel, { opacity: 0, scale: .6, duration: .4, ease: 'power2.out' });
    gsap.to([$('#sideL').parentNode, $('#sideR').parentNode], { opacity: 1, duration: .6 });
    gsap.to(hintEl, { opacity: 1, duration: .6, delay: .3 });
    gsap.to(zoomState, {
      t: 0, duration: .75, ease: 'power3.inOut',
      onComplete() { zoomState.i = null; zoomState.ov = 0; }
    });
    canvas.style.cursor = 'grab';
  }

  function paintCaption(photo) {
    const text = localizePhoto(photo);
    capTitle.textContent = text.title;
    capCat.textContent = text.category + ' · ' + photo.year;
  }

  function paintOverview(photo) {
    const text = localizePhoto(photo);
    ovTitle.textContent = text.title;
    ovMeta.textContent = text.category + ' · ' + photo.year;
    ovDesc.textContent = text.desc;
  }

  function paintCursor() {
    cursorLabel.textContent = ovEl.classList.contains('is-open')
      ? language.pick('关闭', 'Close')
      : language.pick('查看介绍', 'Overview');
  }

  function localize() {
    if (hovered !== null) paintCaption(DATA[hovered]);
    if (zoomState.i !== null) paintOverview(DATA[zoomState.i]);
    paintCursor();
  }

  function showOverview(i) {
    animateFor(900);
    paintOverview(DATA[i]);
    ovEl.inert = false;
    ovEl.classList.add('is-open');
    gsap.to(zoomState, { ov: 1, duration: .8, ease: 'power4.out' });
    gsap.to(ovEl, { opacity: 1, y: 0, duration: .7, delay: .12, ease: 'expo.out' });
    paintCursor();
  }

  function hideOverview() {
    animateFor(700);
    ovEl.inert = true;
    ovEl.classList.remove('is-open');
    gsap.to(ovEl, { opacity: 0, y: 16, duration: .35, ease: 'power2.in' });
    gsap.to(zoomState, { ov: 0, duration: .6, ease: 'power3.inOut' });
    paintCursor();
  }

  /* ---------- caption ---------- */
  function setCaption(i) {
    capAnim++;
    const mine = capAnim;
    if (i === null) {
      gsap.to(capEl, { opacity: 0, duration: .3, ease: 'power2.in' });
      return;
    }
    const d = DATA[i];
    gsap.to([capTitle, capCat], {
      opacity: 0, y: -8, duration: .18, ease: 'power2.in',
      onComplete() {
        if (mine !== capAnim) return;
        paintCaption(d);
        gsap.to(capEl, { opacity: 1, duration: .2 });
        gsap.fromTo([capTitle, capCat], { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: .6, ease: 'expo.out', stagger: .04 });
      }
    });
  }

  /* ---------- frame ---------- */
  let axes;
  let rotations;
  let zoomPosition;
  function update(dt) {
    if (!renderer) return;
    axes ??= [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)];
    rotations ??= [new THREE.Quaternion(), new THREE.Quaternion()];
    zoomPosition ??= new THREE.Vector3();

    if (phase === 'circle' || phase === 'collapse') {
      const q = rotations[0].setFromAxisAngle(axes[0], circleSpeed * dt * 60);
      group.quaternion.premultiply(q);
    } else if (zoomState.i === null) {
      if (!drag.active) { vel.x *= .94; vel.y *= .94; }
      acc.x += vel.x; acc.y += vel.y;
      if (autoSpin && phase === 'idle') acc.x += .001 * dt * 60;
      cur.x += (acc.x - cur.x) * .11;
      cur.y += (acc.y - cur.y) * .11;
      const dx = cur.x - prevQ.x, dy = cur.y - prevQ.y;
      prevQ.x = cur.x; prevQ.y = cur.y;
      if (dx || dy) {
        const qa = rotations[0].setFromAxisAngle(axes[1], dx);
        const qb = rotations[1].setFromAxisAngle(axes[2], dy);
        group.quaternion.premultiply(qa).premultiply(qb);
      }
    }

    group.updateMatrixWorld(true);
    const t = zoomState.t, ov = zoomState.ov;
    const bandPx = Math.min(290, H * .34) * ov;

    for (const p of planes) {
      const m = p.mesh;
      m.quaternion.copy(group.quaternion).invert();
      if (zoomState.i === p.i) {
        let hPx = (H - bandPx) * .7;
        let wPx = hPx * p.aspect;
        if (wPx > W - 16) { wPx = W - 16; hPx = wPx / p.aspect; }
        const local = group.worldToLocal(zoomPosition.set(0, bandPx * .5 * k, 0));
        m.position.lerpVectors(p.base, local, t);
        m.scale.set(lerp(p.bw * k, wPx * k, t), lerp(p.bh * k, hPx * k, t), 1);
        m.material.opacity = 1;
      } else if (zoomState.i !== null) {
        m.position.copy(p.base).multiplyScalar(1 + .8 * t);
        m.scale.set(p.bw * k, p.bh * k, 1);
        m.material.opacity = 1 - .9 * t;
      } else {
        m.position.set(p.tf.x, p.tf.y, p.tf.z);
        m.scale.set(Math.max(p.tf.sx, .0001), Math.max(p.tf.sy, .0001), 1);
        m.material.opacity = p.tf.op;
      }
      m.visible = m.material.opacity > .002;
    }

    if (phase === 'idle' && zoomState.i === null && pointer.inside && !drag.active && !TOUCH) {
      const hit = raycastHit(pointer.x, pointer.y);
      if (hit !== hovered) {
        hovered = hit;
        setCaption(hit);
        canvas.style.cursor = hit !== null ? 'pointer' : 'grab';
      }
    }

    renderer.render(scene, camera);
    if (revealAfterRender) {
      revealAfterRender = false;
      passage.finishGalleryArrival();
    }
  }

  function animateFor(duration) {
    movingUntil = Math.max(movingUntil, performance.now() + duration);
    wake();
  }

  function wake() {
    if (!running || raf || document.hidden) return;
    raf = requestAnimationFrame(frame);
  }

  function frame(now) {
    raf = 0;
    if (!running || document.hidden) return;
    if (now + 1 < nextFrame) {
      wake();
      return;
    }
    nextFrame = nextFrame ? Math.max(nextFrame + 1000 / 60, now) : now + 1000 / 60;
    const dt = last ? Math.min(.05, (now - last) / 1000) : .016;
    last = now;
    update(dt);
    const rotating = zoomState.i === null && (autoSpin || drag.active
      || Math.abs(vel.x) + Math.abs(vel.y) > .0002
      || Math.abs(acc.x - cur.x) + Math.abs(acc.y - cur.y) > .0002);
    if (phase !== 'idle' || rotating || now < movingUntil) wake();
    else last = nextFrame = 0;
  }

  function suspend() {
    cancelAnimationFrame(raf);
    raf = last = nextFrame = 0;
    if (gsap !== noMotion) gsap.globalTimeline.pause();
  }

  function resume() {
    if (document.hidden) {
      suspend();
      return;
    }
    if (gsap !== noMotion) gsap.globalTimeline.resume();
    animateFor(1600);
  }

  function stop() {
    running = false;
    drag.active = false;
    pointer.inside = false;
    suspend();
    gsap.killTweensOf(cursorLabel);
    cursorLabel.style.opacity = '0';
  }

  function fallback(error) {
    if (el.classList.contains('is-fallback')) return;
    console.warn('Photo sphere unavailable:', error);
    stop();
    if (renderer) {
      for (const mesh of meshes) {
        mesh.material.map?.dispose();
        mesh.material.dispose();
      }
      meshes[0]?.geometry.dispose();
      renderer.dispose();
    }
    renderer = null;
    el.classList.add('is-fallback');
    status.hidden = true;
    $('#galleryFallback').hidden = false;
    passage?.finishGalleryArrival();
  }

  return {
    el, localize,
    async start() {
      if (!renderer && !el.classList.contains('is-fallback')) {
        const request = buildRequest ||= build();
        await request;
        if (buildRequest === request) buildRequest = null;
      }
      if (!renderer || running || !el.classList.contains('is-active')) return;
      canvas.style.cursor = zoomState.i === null ? 'grab' : 'pointer';
      running = true;
      computeLayout();
      resume();
    },
    stop
  };
})();

const IndexView = (() => {
  const el = $('#view-projects');
  const grid = $('#projGrid');
  const bubble = $('#viewBubble');
  const dialog = $('#lightbox');
  const image = $('#lbImg');
  let built = false;
  let trigger;
  let openedPhoto;
  const tiles = [];

  function paintLightbox(photo) {
    const text = localizePhoto(photo);
    image.alt = text.title;
    $('#lbTitle').textContent = text.title;
    $('#lbMeta').textContent = text.category + ' · ' + photo.year;
    $('#lbDesc').textContent = text.desc;
  }

  function paintTile({ link, photo, number }) {
    const text = localizePhoto(photo);
    link.setAttribute('aria-label', text.title);
    $('.chip', link).textContent = number + '  ' + text.category;
    $('h2', link).textContent = text.title;
    $('p', link).textContent = text.category + ' · ' + photo.year;
  }

  function localize() {
    for (const tile of tiles) paintTile(tile);
    if (dialog.open && openedPhoto) paintLightbox(openedPhoto);
  }

  function open(photo, link) {
    trigger = link;
    openedPhoto = photo;
    image.src = photo.full;
    paintLightbox(photo);
    dialog.showModal();
  }

  function build() {
    const template = $('#tileTemplate');
    const fragment = document.createDocumentFragment();
    for (const [i, photo] of DATA.entries()) {
      const tile = template.content.cloneNode(true);
      const link = $('.tile', tile);
      const cover = $('img', tile);
      link.href = photo.full;
      cover.src = photo.thumb;
      const entry = { link, photo, number: String(i + 1).padStart(2, '0') };
      paintTile(entry);
      tiles.push(entry);
      link.addEventListener('click', event => {
        if (!plainClick(event)) return;
        event.preventDefault();
        open(photo, link);
      });
      fragment.append(tile);
    }
    grid.append(fragment);

    grid.addEventListener('pointermove', event => {
      const visible = event.pointerType === 'mouse' && window.innerWidth > 1024
        && event.target.closest('.tile');
      bubble.classList.toggle('is-visible', Boolean(visible));
      if (visible) bubble.style.translate = `${event.clientX - 32}px ${event.clientY - 32}px`;
    });
    grid.addEventListener('pointerleave', () => bubble.classList.remove('is-visible'));
    $('#projScroll').addEventListener('scroll', () => {
      if (bubble.classList.contains('is-visible')) bubble.classList.remove('is-visible');
    }, { passive: true });
    $('#lbClose').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      image.removeAttribute('src');
      if (el.classList.contains('is-active')) trigger?.focus();
      trigger = null;
      openedPhoto = null;
    });
  }

  return {
    el, localize,
    start() {
      if (built) return;
      build();
      built = true;
    },
    stop() {
      if (dialog.open) dialog.close();
      bubble.classList.remove('is-visible');
    }
  };
})();

const views = { gallery: Gallery, projects: IndexView };
const tabs = $$('.tab');
let currentView;

function showView() {
  const name = location.hash === '#projects' ? 'projects' : 'gallery';
  if (name === currentView) return;
  if (currentView) {
    const previous = views[currentView];
    previous.el.classList.remove('is-active');
    previous.el.inert = true;
    previous.stop();
  }
  currentView = name;
  const view = views[name];
  view.el.inert = false;
  view.el.classList.add('is-active');
  view.start();
  for (const tab of tabs) {
    if (tab.dataset.view === name) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
}

language.apply();
language.onChange(() => {
  Gallery.localize();
  IndexView.localize();
});
Gallery.localize();
for (const link of [...tabs, $('#indexFallbackLink')]) {
  link.addEventListener('click', event => {
    if (!plainClick(event)) return;
    event.preventDefault();
    location.hash = link.hash;
  });
}
showView();
window.addEventListener('hashchange', showView);


})().catch(error => console.error(error));
