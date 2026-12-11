(() => {
  'use strict';

  // Halftone Reveal 的网点、指针拖尾和点击波纹，适配本站的透明 PNG。
  const MASK = `#version 300 es
precision highp float;
uniform sampler2D uPrevious;
uniform vec2 uSize;
uniform vec2 uView;
uniform vec2 uFrom;
uniform vec2 uTo;
uniform float uRadius;
uniform float uStrength;
uniform float uFade;
out vec4 outColor;

void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec2 point = vec2(uv.x, 1.0 - uv.y) * uView;
  vec2 span = uTo - uFrom;
  vec2 delta = point - uFrom;
  float fraction = clamp(dot(delta, span) / max(dot(span, span), 0.0001), 0.0, 1.0);
  float distanceToBrush = length(delta - span * fraction);
  float brush = 1.0 - smoothstep(uRadius * 0.4, uRadius, distanceToBrush);
  float trail = max(texture(uPrevious, uv).r - uFade, 0.0);
  outColor = vec4(max(trail, brush * uStrength), 0.0, 0.0, 1.0);
}`;

  const VIEW = `#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform sampler2D uMask;
uniform vec2 uView;
uniform vec2 uResolution;
uniform vec4 uFrame;
uniform float uCell;
uniform float uTexels;
uniform float uIntro;
uniform float uStill;
uniform vec4 uBursts[4];
out vec4 outColor;

uniform vec3 uInk;
const mat2 TURN = mat2(0.70710678, -0.70710678, 0.70710678, 0.70710678);

vec4 photo(vec2 point, float lod) {
  vec2 uv = (point - uFrame.xy) / uFrame.zw;
  vec4 color = textureLod(uImage, clamp(uv, 0.0, 1.0), lod);
  vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  color.a *= inside.x * inside.y;
  return color;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 point = vec2(uv.x, 1.0 - uv.y) * uView;
  vec2 grid = TURN * point / uCell;
  vec2 gridCenter = transpose(TURN) * (floor(grid) + 0.5) * uCell;
  float lod = log2(max(uCell * uTexels, 1.0));
  vec4 sampleColor = photo(gridCenter, lod);
  float luma = dot(sampleColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  float tone = clamp((luma - 0.5) * 1.1 + 0.5, 0.0, 1.0);
  float coverage = sampleColor.a * (0.05 + 0.87 * pow(tone, 1.25));
  float radius = coverage < 0.785 ? sqrt(coverage / 3.14159) : mix(0.5, 0.72, (coverage - 0.785) / 0.215);
  float grow = smoothstep(0.0, 0.62, uIntro * 1.65 - length(point / uView - 0.5));
  float dist = length(fract(grid) - 0.5);
  float edge = max(fwidth(dist), 0.001) * 0.75;
  radius *= grow;
  float dotAlpha = (1.0 - smoothstep(radius - edge, radius + edge, dist)) * min(1.0, radius / (2.0 * edge));

  float reveal = texture(uMask, uv).r;
  for (int i = 0; i < 4; i++) {
    vec4 ring = uBursts[i];
    if (ring.w <= 0.0) continue;
    float distanceToRing = abs(length(point - ring.xy) - ring.z);
    reveal = max(reveal, (1.0 - smoothstep(0.0, 53.0, distanceToRing)) * ring.w);
  }
  vec4 sharp = photo(point, 0.0);
  outColor = mix(vec4(uInk * dotAlpha, dotAlpha), vec4(sharp.rgb * sharp.a, sharp.a),
    max(uStill, smoothstep(0.0, 1.0, reveal)));
}`;

  window.TinHalftone = function createHalftone(gl, image, helpers) {
    const { vertex, makeProgram, texture, target, resizeTarget } = helpers;
    const mask = makeProgram(gl, vertex, MASK);
    const view = makeProgram(gl, vertex, VIEW);
    const vao = gl.createVertexArray();
    const imageTexture = texture(gl);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);

    let front = target(gl, 1);
    let back = target(gl, 1);
    let lastHit = -Infinity;
    let from = null;
    let start;
    const rings = [];
    const bursts = new Float32Array(16);

    return ({ width, height, cssWidth, cssHeight, time, dt, reduced, pointer, presses }) => {
      start ??= time;
      const age = time - start;
      const sizeX = Math.max(2, Math.round(cssWidth / 2));
      const sizeY = Math.max(2, Math.round(cssHeight / 2));
      resizeTarget(gl, front, sizeX, sizeY);
      resizeTarget(gl, back, sizeX, sizeY);
      const at = [pointer.x * cssWidth, pointer.y * cssHeight];
      if (pointer.inside && !reduced) lastHit = time;
      for (const press of presses) rings.unshift({ x: press.x, y: press.y, born: time });
      while (rings.length > 4 || (rings.length && time - rings.at(-1).born >= 1.3)) rings.pop();
      bursts.fill(0);
      rings.forEach((ring, i) => {
        const progress = (time - ring.born) / 1.3;
        bursts.set([ring.x * cssWidth, ring.y * cssHeight,
          (.05 + progress) * Math.max(cssWidth, cssHeight), (1 - progress) ** 1.2], i * 4);
      });

      gl.bindVertexArray(vao);
      if (!reduced && time - lastHit < 1.3) {
        const u = mask.uniforms;
        gl.bindFramebuffer(gl.FRAMEBUFFER, back.framebuffer);
        gl.viewport(0, 0, sizeX, sizeY);
        gl.useProgram(mask.program);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, front.textures[0]);
        gl.uniform1i(u.uPrevious, 0);
        gl.uniform2f(u.uSize, sizeX, sizeY);
        gl.uniform2f(u.uView, cssWidth, cssHeight);
        gl.uniform2fv(u.uFrom, from || at);
        gl.uniform2fv(u.uTo, at);
        gl.uniform1f(u.uRadius, Math.min(152, Math.max(78, cssWidth * .29)));
        gl.uniform1f(u.uStrength, pointer.inside ? 1 : 0);
        gl.uniform1f(u.uFade, Math.max(dt / 1.2, 2 / 255));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        [front, back] = [back, front];
      }
      from = pointer.inside ? at : null;

      const u = view.uniforms;
      const scale = Math.max(cssWidth / image.naturalWidth, cssHeight / image.naturalHeight);
      const imageW = image.naturalWidth * scale;
      const imageH = image.naturalHeight * scale;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, width, height);
      gl.useProgram(view.program);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, imageTexture);
      gl.uniform1i(u.uImage, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, front.textures[0]);
      gl.uniform1i(u.uMask, 1);
      gl.uniform2f(u.uView, cssWidth, cssHeight);
      gl.uniform2f(u.uResolution, width, height);
      gl.uniform4f(u.uFrame, (cssWidth - imageW) / 2, (cssHeight - imageH) / 2, imageW, imageH);
      gl.uniform1f(u.uCell, Math.min(5.8, Math.max(3.7, cssWidth / 87)));
      gl.uniform1f(u.uTexels, 1 / scale);
      gl.uniform1f(u.uIntro, reduced ? 1 : Math.min(1, age / 1.4));
      if (document.documentElement.dataset.theme === 'light') gl.uniform3f(u.uInk, 56/255, 107/255, 178/255);
      else gl.uniform3f(u.uInk, 184/255, 212/255, 252/255);
      gl.uniform1f(u.uStill, reduced ? 1 : 0);
      gl.uniform4fv(u.uBursts, bursts);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return age < 1.4 || time - lastHit < 1.3 || rings.length > 0;
    };
  };
})();

