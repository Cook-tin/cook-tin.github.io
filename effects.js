(() => {
  'use strict';

  const shaders = window.TinShaders;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const daylight = () => document.documentElement.dataset.theme === 'light';
  const tau = Math.PI * 2;
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
  const rgb = hex => hex.match(/[\da-f]{2}/gi).map(channel => parseInt(channel, 16) / 255);

  function compile(gl, type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(message);
    }
    return shader;
  }

  function makeProgram(gl, vertexSource, fragmentSource) {
    const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.bindAttribLocation(program, 0, 'aPosition');
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const message = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error(message);
    }
    const uniforms = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const { name } = gl.getActiveUniform(program, i);
      uniforms[name.replace(/\[0\]$/, '')] = gl.getUniformLocation(program, name);
    }
    return { program, uniforms };
  }

  function webThreads(gl) {
    const { program, uniforms: u } = makeProgram(gl, shaders.threads.vertex, shaders.threads.fragment);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const count = 6;
    const spread = .18;
    const focus = new Float32Array(24);
    const colorData = new Float32Array(18);
    const surges = [];
    const surgeData = new Float32Array(12);
    let presence = 0;
    let settle = 0;
    let lightMode;
    colorData.set(rgb('#ffffff'));
    colorData.set(rgb('#b8d4fc'), 3);

    gl.useProgram(program);
    gl.uniform1i(u.uCount, count);
    gl.uniform1i(u.uColorCount, 2);
    gl.uniform3fv(u.uColors, colorData);
    gl.uniform3f(u.uCore, 1, 1, 1);
    gl.uniform1f(u.uFrequency, 5);
    gl.uniform1f(u.uSpread, spread);
    gl.uniform1f(u.uPosition, .5);
    gl.uniform1f(u.uPinch, .5);
    gl.uniform1f(u.uNodes, 1);
    gl.uniform2f(u.uAngle, 1, 0);
    gl.uniform1f(u.uTaper, 1);
    gl.uniform1f(u.uMirror, 1);
    gl.uniform1f(u.uGlow, .02);
    gl.uniform1f(u.uFalloff, .6);
    gl.uniform1f(u.uThickness, 1.1);
    gl.uniform1f(u.uBrightness, .6);
    gl.uniform1f(u.uOpacity, 1);
    gl.uniform1f(u.uGrain, .05);

    return ({ width, height, time, dt, reduced, pointer, presses }) => {
      const phase = time * .2;
      let target = -1;
      if (pointer.inside && !reduced) {
        const side = pointer.x < .5 ? 1 : -1;
        let nearest = .09;
        for (let i = 0; i < count; i++) {
          const angle = pointer.x * 5 + (phase + i * tau / count) * side;
          const y = .5 - spread * Math.abs(pointer.x - .5) * (1 + i) * Math.sin(angle);
          const distance = Math.abs(y - (1 - pointer.y));
          if (distance < nearest) {
            nearest = distance;
            target = i;
          }
        }
      }
      const ease = 1 - Math.exp(-dt / .22);
      for (let i = 0; i < count; i++) focus[i] += ((i === target ? 1 : 0) - focus[i]) * ease;
      presence += ((pointer.inside ? .7 : 0) - presence) * ease;
      settle += (.33 * Math.max(...focus) * presence - settle) * ease;

      for (const press of presses) surges.unshift({ x: press.x, start: time });
      while (surges.length > 3 || (surges.length && time - surges.at(-1).start > 1.9)) surges.pop();
      surgeData.fill(0);
      for (const [i, surge] of surges.entries()) {
        surgeData.set([surge.x, time - surge.start, surge.x <= .5 ? 1 : -1, 1], i * 4);
      }

      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.viewport(0, 0, width, height);
      gl.uniform2f(u.uResolution, width, height);
      if (lightMode !== daylight()) {
        lightMode = daylight();
        colorData.set(rgb(lightMode ? '#162E53' : '#FFFFFF'));
        colorData.set(rgb(lightMode ? '#386BB2' : '#B8D4FC'), 3);
        gl.uniform1f(u.uLight, lightMode ? 1 : 0);
        gl.uniform3fv(u.uColors, colorData);
        gl.uniform3fv(u.uCore, rgb(lightMode ? '#254E87' : '#FFFFFF'));
      }
      gl.uniform1f(u.uPhase, phase);
      gl.uniform1f(u.uClock, time);
      gl.uniform4f(u.uIntro, time, .12, 1.25, !reduced && time < 1.85 ? 1 : 0);
      gl.uniform1fv(u.uFocus, focus);
      gl.uniform2f(u.uFocusState, reduced ? 0 : presence, reduced ? 0 : settle);
      gl.uniform4fv(u.uSurges, surgeData);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  function sideRays(gl) {
    const { program, uniforms: u } = makeProgram(gl, shaders.rays.vertex, shaders.rays.fragment);
    const vao = gl.createVertexArray();
    let aim = 0;
    let strength = 0;
    let focus = 0;

    gl.useProgram(program);
    gl.uniform3fv(u.uColorA, rgb('#e7e7e7'));
    gl.uniform3fv(u.uColorB, rgb('#96c8ff'));
    gl.uniform1f(u.uBlend, .6);
    gl.uniform1f(u.uIntensity, 2 * .75);
    gl.uniform1f(u.uSpread, 2 * .225);
    gl.uniform1f(u.uDensity, 5);
    gl.uniform1f(u.uSharpness, .44);
    gl.uniform1f(u.uFalloff, 1.05);
    gl.uniform1f(u.uGlow, 1.65 * 1.2);
    gl.uniform1f(u.uSaturation, 1);
    gl.uniform1f(u.uOpacity, 1);
    gl.uniform3f(u.uFrame, 0, 0, 0);

    return ({ width, height, time, dt, reduced, pointer }) => {
      let target = 0;
      const tracking = pointer.inside && !reduced;
      if (tracking) {
        const aspect = width / height;
        const angle = Math.atan2(.5 - pointer.y - .62, (pointer.x - 1) * aspect - .1) + 2.48;
        target = clamp(angle, -.45, .45);
      }
      const ease = 1 - Math.exp(-dt * 5.5);
      aim += (target * .5 - aim) * ease;
      strength += ((tracking ? .7 : 0) - strength) * ease;
      focus += (clamp(target - aim, -.675, .675) - focus) * ease;

      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.viewport(0, 0, width, height);
      gl.uniform2f(u.uResolution, width, height);
      gl.uniform1f(u.uTime, time * 2.5 * .4);
      gl.uniform1f(u.uReveal, reduced ? 1 : 1 - (1 - Math.min(1, time / 1.6)) ** 3);
      gl.uniform1f(u.uLight, daylight() ? 1 : 0);
      gl.uniform1f(u.uAim, reduced ? 0 : aim);
      gl.uniform3f(u.uFocus, focus, .1125, reduced ? 0 : strength);
      gl.uniform1f(u.uSway, reduced ? 0 : 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  const characters = ' =+xX0S8#@';
  const atlasCellWidth = 60;
  const atlasCellHeight = 100;
  const toLinear = channel => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;

  function toLab(color) {
    const [r, g, b] = rgb(color).map(toLinear);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
    const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
    const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [
      .2104542553 * l + .793617785 * m - .0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + .4505937099 * s,
      .0259040371 * l + .7827717662 * m - .808675766 * s
    ];
  }

  function texture(gl) {
    const target = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, target);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return target;
  }

  function glyphAtlas(gl) {
    const canvas = document.createElement('canvas');
    canvas.width = atlasCellWidth * characters.length;
    canvas.height = atlasCellHeight;
    const ctx = canvas.getContext('2d');
    ctx.font = '300 78px ui-monospace, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    [...characters].forEach((char, i) => ctx.fillText(char, (i + .5) * atlasCellWidth, 53));
    const atlas = texture(gl);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return atlas;
  }

  function target(gl, count) {
    return { framebuffer: gl.createFramebuffer(), textures: Array.from({ length: count }, () => texture(gl)),
      width: 0, height: 0 };
  }

  function resizeTarget(gl, buffer, width, height) {
    if (buffer.width === width && buffer.height === height) return;
    buffer.width = width;
    buffer.height = height;
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer.framebuffer);
    buffer.textures.forEach((image, i) => {
      gl.bindTexture(gl.TEXTURE_2D, image);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, image, 0);
    });
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('Could not allocate the ASCII drawing buffer.');
    }
  }

  function gradientAscii(gl) {
    const { vertex, field, halo, blur, composite } = shaders.ascii;
    const fieldProgram = makeProgram(gl, vertex, field);
    const haloProgram = makeProgram(gl, vertex, halo);
    const blurProgram = makeProgram(gl, vertex, blur);
    const finalProgram = makeProgram(gl, vertex, composite);
    const vao = gl.createVertexArray();
    const source = target(gl, 2);
    const bloom = target(gl, 1);
    const scratch = target(gl, 1);
    const atlas = glyphAtlas(gl);
    const ramp = new Float32Array(24);
    const palette = ['#d5d5d5', '#b8d4fc', '#ffffff', '#666666'];
    const trails = [];
    const clicks = [];
    const trailData = new Float32Array(96);
    const clickData = new Float32Array(16);
    let lastPointer = -1;
    let lightMode;

    function bindTexture(index, image, location) {
      gl.activeTexture(gl.TEXTURE0 + index);
      gl.bindTexture(gl.TEXTURE_2D, image);
      gl.uniform1i(location, index);
    }

    function bindGlyphs(u, { width, height, ratio, time, reduced }) {
      gl.uniform1f(u.uLight, daylight() ? 1 : 0);
      const cellH = 18 * ratio;
      const cellW = cellH * atlasCellWidth / atlasCellHeight;
      bindTexture(0, source.textures[0], u.uField);
      bindTexture(1, source.textures[1], u.uAux);
      bindTexture(2, atlas, u.uAtlas);
      gl.uniform2f(u.uResolution, width, height);
      gl.uniform2f(u.uCell, cellW, cellH);
      gl.uniform2f(u.uOffset, (width - Math.ceil(width / cellW) * cellW) / 2, (height - Math.ceil(height / cellH) * cellH) / 2);
      gl.uniform2f(u.uAtlasGrid, characters.length, 1);
      gl.uniform1f(u.uCount, characters.length);
      gl.uniform1f(u.uDensity, .8);
      gl.uniform1f(u.uOpacity, .85);
      gl.uniform1f(u.uFlicker, reduced ? 0 : .2);
      gl.uniform1f(u.uGlyphTime, time);
    }

    function updateInput({ pointer, presses, time, width, height }) {
      const aspect = width / height;
      if (pointer.inside && pointer.serial !== lastPointer) {
        lastPointer = pointer.serial;
        const x = (pointer.x - .5) * aspect;
        const y = .5 - pointer.y;
        if (!trails.length || Math.hypot(x - trails[0].x, y - trails[0].y) > .015) trails.unshift({ x, y, time });
      }
      for (const press of presses) clicks.unshift({ x: (press.x - .5) * aspect, y: .5 - press.y, time });
      while (trails.length > 24 || (trails.length && time - trails.at(-1).time > .7)) trails.pop();
      while (clicks.length > 4 || (clicks.length && time - clicks.at(-1).time > 1.2)) clicks.pop();
      trailData.fill(0);
      clickData.fill(0);
      trails.forEach((point, i) => trailData.set([point.x, point.y, (1 - (time - point.time) / .7) ** 2, 0], i * 4));
      clicks.forEach((point, i) => {
        const age = time - point.time;
        clickData.set([point.x, point.y, age, Math.min(1, age / .08) * (1 - age / 1.2) ** 2], i * 4);
      });
    }

    return (view) => {
      const { width, height, time, reduced } = view;
      if (!reduced) updateInput(view);
      resizeTarget(gl, source, Math.max(1, width >> 1), Math.max(1, height >> 1));
      resizeTarget(gl, bloom, Math.max(1, width >> 2), Math.max(1, height >> 2));
      resizeTarget(gl, scratch, bloom.width, bloom.height);
      const seed = Math.floor(time * 24) % 97;
      gl.bindVertexArray(vao);
      gl.bindFramebuffer(gl.FRAMEBUFFER, source.framebuffer);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      gl.viewport(0, 0, source.width, source.height);
      gl.useProgram(fieldProgram.program);
      const fu = fieldProgram.uniforms;
      gl.uniform1f(fu.uAspect, width / height);
      gl.uniform1f(fu.uTime, time * .5);
      gl.uniform1i(fu.uShape, 0);
      if (lightMode !== daylight()) {
        lightMode = daylight();
        const colors = lightMode ? ['#536990', '#386BB2', '#17396A', '#BFCFE5'] : palette;
        colors.forEach((color, index) => ramp.set(toLab(color), index * 3));
      }
      gl.uniform3fv(fu.uRamp, ramp);
      gl.uniform1i(fu.uCount, palette.length);
      gl.uniform1f(fu.uScale, 1);
      gl.uniform1f(fu.uSoftness, .5);
      gl.uniform1f(fu.uFlow, .5);
      gl.uniform4fv(fu.uTrail, trailData);
      gl.uniform1f(fu.uRadius, .1);
      gl.uniform4fv(fu.uClicks, clickData);
      gl.uniform1i(fu.uClickEffect, reduced ? 0 : 1);
      gl.uniform1f(fu.uIntro, reduced ? 1 : Math.min(1, time / 2.4));
      gl.uniform1f(fu.uFrame, seed);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, bloom.framebuffer);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      gl.viewport(0, 0, bloom.width, bloom.height);
      gl.useProgram(haloProgram.program);
      bindGlyphs(haloProgram.uniforms, view);
      gl.uniform1f(haloProgram.uniforms.uDownscale, width / bloom.width);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.useProgram(blurProgram.program);
      const bu = blurProgram.uniforms;
      gl.bindFramebuffer(gl.FRAMEBUFFER, scratch.framebuffer);
      bindTexture(0, bloom.textures[0], bu.uSource);
      gl.uniform2f(bu.uStep, 1 / bloom.width, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, bloom.framebuffer);
      bindTexture(0, scratch.textures[0], bu.uSource);
      gl.uniform2f(bu.uStep, 0, 1 / bloom.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.useProgram(finalProgram.program);
      const cu = finalProgram.uniforms;
      bindGlyphs(cu, view);
      bindTexture(3, bloom.textures[0], cu.uHalo);
      gl.uniform1f(cu.uGlow, .2);
      gl.uniform1f(cu.uGradient, .72);
      gl.uniform1f(cu.uGrain, .08);
      gl.uniform1f(cu.uFrame, seed);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  function asciiFallback(host) {
    if (host.querySelector('.ascii-fallback')) return;
    const art = document.createElement('pre');
    art.className = 'ascii-fallback';
    const lines = [];
    for (let y = 0; y < 23; y++) {
      let line = '';
      for (let x = 0; x < 69; x++) {
        const offset = (x - 34) / 34;
        const edge = 12 - 5 * offset ** 2;
        const distance = Math.abs(y - edge);
        const grain = .78 + .22 * Math.sin(x * 11 + y * 7);
        const brightness = Math.exp(-((distance / 3.5) ** 2)) * grain;
        line += characters[Math.floor(brightness * (characters.length - 1))];
      }
      lines.push(line);
    }
    art.textContent = lines.join('\n');
    host.append(art);
  }

  function mount(host, create, { pixels, fps, startup } = {}) {
    const canvas = host.querySelector('canvas');
    const localInput = host.dataset.effect === 'halftone';
    const input = localInput ? host : host.closest('section');
    const pointer = { x: .5, y: .5, inside: false, serial: 0 };
    const presses = [];
    const pendingPresses = [];
    let pointerEvent;
    let gl;
    let draw;
    let visible = false;
    let failed = false;
    let raf = 0;
    let previous = 0;
    let nextFrame = 0;
    let time = 0;
    let metrics;
    let dpr;
    let warmed = false;
    let still = null;

    startup?.opening.then(() => {
      startup = null;
      wake();
    });

    function stop() {
      cancelAnimationFrame(raf);
      raf = 0;
      previous = nextFrame = 0;
    }

    function wake() {
      if (raf || still || failed || !visible || document.hidden || (startup && warmed)) return;
      raf = requestAnimationFrame(frame);
    }

    function frame(now) {
      raf = 0;
      if (!visible || document.hidden || failed) return;
      if (now + 1 < nextFrame && !reducedMotion.matches) {
        wake();
        return;
      }
      nextFrame = nextFrame ? Math.max(nextFrame + 1000 / fps, now) : now + 1000 / fps;
      try {
        if (!draw) {
          gl ??= canvas.getContext('webgl2', {
            alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true
          });
          if (!gl) throw new Error('WebGL 2 is unavailable');
          draw = create(gl);
        }
        const currentDpr = devicePixelRatio || 1;
        if (!metrics || dpr !== currentDpr) {
          dpr = currentDpr;
          const cssWidth = Math.max(1, host.clientWidth);
          const cssHeight = Math.max(1, host.clientHeight);
          const ratio = Math.min(dpr, 1.7, Math.sqrt(pixels / (cssWidth * cssHeight)));
          metrics = { cssWidth, cssHeight, ratio, width: Math.max(1, Math.round(cssWidth * ratio)),
            height: Math.max(1, Math.round(cssHeight * ratio)) };
        }
        if (canvas.width !== metrics.width) canvas.width = metrics.width;
        if (canvas.height !== metrics.height) canvas.height = metrics.height;
        const reduced = reducedMotion.matches;
        if (pointerEvent || pendingPresses.length) flushPointer();
        const dt = previous && !reduced ? clamp((now - previous) / 1000, 0, .05) : 0;
        previous = now;
        time += dt;
        const playing = draw({ ...metrics, time, dt, reduced, pointer, presses: presses.splice(0) });
        if (!warmed) host.classList.add('is-ready');
        if (!reduced && playing !== false && !startup) wake();
        else previous = nextFrame = 0;
      } catch (error) {
        failed = true;
        host.classList.remove('is-ready');
        if (host.dataset.effect === 'ascii') asciiFallback(host);
        console.warn('Could not render ' + host.dataset.effect + ':', error.message);
      }
      if (!warmed) {
        warmed = true;
        startup?.threadsReady();
      }
    }

    function flushPointer() {
      const bounds = host.getBoundingClientRect();
      const width = Math.max(1, bounds.width);
      const height = Math.max(1, bounds.height);
      function normalize(event) {
        const x = (event.clientX - bounds.left) / width;
        const y = (event.clientY - bounds.top) / height;
        return { x, y, inside: x >= 0 && x <= 1 && y >= 0 && y <= 1 };
      }
      if (pointerEvent) {
        Object.assign(pointer, normalize(pointerEvent));
        pointer.serial++;
        pointerEvent = null;
      }
      for (const event of pendingPresses) {
        const point = normalize(event);
        if (point.inside) presses.push(point);
      }
      pendingPresses.length = 0;
    }

    function clearPointer() {
      pointerEvent = null;
      pointer.inside = false;
    }

    input.addEventListener('pointermove', event => {
      if (!visible || reducedMotion.matches) return;
      pointerEvent = event;
      if (localInput) wake();
    }, { passive: true });
    input.addEventListener('pointerleave', clearPointer);
    input.addEventListener('pointercancel', clearPointer);
    if (localInput) {
      input.addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') clearPointer(); });
    }
    input.addEventListener('pointerdown', event => {
      if (!visible || reducedMotion.matches || event.button !== 0 || event.target.closest?.('a, button, input')) return;
      pointerEvent = event;
      if (pendingPresses.length < 4) pendingPresses.push(event);
      if (localInput) wake();
    }, { passive: true });
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      failed = true;
      host.classList.remove('is-ready');
      if (host.dataset.effect === 'ascii') asciiFallback(host);
      stop();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      failed = false;
      draw = null;
      warmed = false;
      host.querySelector('.ascii-fallback')?.remove();
      wake();
    });
    new ResizeObserver(() => {
      metrics = null;
      wake();
    }).observe(host);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
      else {
        clearPointer();
        pendingPresses.length = 0;
        stop();
      }
    }).observe(host);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else wake();
    });
    // A WebGL back buffer can be empty after compositing. Give Sweep a readable frame
    // for its DOM snapshot, without enabling preserveDrawingBuffer on every frame.
    function captureFrame() {
      stop();
      frame(performance.now());
      if (failed) return;
      still.width = canvas.width;
      still.height = canvas.height;
      still.getContext('2d').drawImage(canvas, 0, 0);
    }
    window.addEventListener('tin-sweep-capture', event => {
      if (!draw || !warmed || !visible || failed || still) return;
      still = document.createElement('canvas');
      still.className = 'effect-still';
      still.setAttribute('aria-hidden', 'true');
      captureFrame();
      host.append(still);
      canvas.style.visibility = 'hidden';
      event.detail.push(() => {
        canvas.style.removeProperty('visibility');
        still.remove();
        still = null;
        stop();
        frame(performance.now());
      });
    });
    window.addEventListener('tin-theme', () => still ? captureFrame() : wake());
    reducedMotion.addEventListener('change', wake);
  }

  async function preparePortrait(host) {
    const helpers = { vertex: shaders.ascii.vertex, makeProgram, texture, target, resizeTarget };
    let image = host.querySelector('img');
    try {
      if (location.protocol === 'file:') {
        // Local-file origins can't upload the adjacent PNG directly as a WebGL texture.
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = './effects/contact-image.js';
          script.onload = resolve;
          script.onerror = reject;
          document.head.append(script);
        });
        image = new Image();
        image.src = window.TinContactPortrait;
      } else {
        image.loading = 'eager';
      }
      await image.decode();
      mount(host, gl => window.TinHalftone(gl, image, helpers), { pixels: .72e6, fps: 45 });
    } catch { /* The original image remains available. */ }
  }

  const effects = {
    threads: { create: webThreads, pixels: 1.4e6, fps: 60, startup: window.HomeLoading },
    rays: { create: sideRays, pixels: 1.05e6, fps: 45 },
    ascii: { create: gradientAscii, pixels: .92e6, fps: 30 }
  };
  const supported = 'IntersectionObserver' in window && 'ResizeObserver' in window;
  for (const host of document.querySelectorAll('[data-effect]')) {
    const name = host.dataset.effect;
    if (!supported) {
      if (name === 'ascii') asciiFallback(host);
      if (name === 'threads') window.HomeLoading?.threadsReady();
    } else if (name === 'halftone') {
      const preload = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        preload.disconnect();
        preparePortrait(host);
      }, { rootMargin: '280px 0px' });
      preload.observe(host);
    } else {
      const effect = effects[name];
      mount(host, effect.create, effect);
    }
  }
})();

