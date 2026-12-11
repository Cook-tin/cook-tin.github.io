/* Shader sources from the React Bits component references supplied for this site. */
window.TinShaders = {
  threads: (() => {
    const MAX_THREADS = 24;
    const MAX_COLORS = 6;
    const MAX_SURGES = 3;
    const SURGE_SECONDS = 1.6;
    const SURGE_STAGGER = 0.05;
    const STROKE_SECONDS = 1.25;
    const TAU = Math.PI * 2;

    const VERTEX = `#version 300 es
    in vec2 aPosition;
    void main() {
      gl_Position = vec4(aPosition, 0.0, 1.0);
    }`;

    const FRAGMENT = `#version 300 es
    precision highp float;
    uniform vec2 uResolution;
    uniform float uPhase;
    uniform float uClock;
    uniform int uCount;
    uniform float uFrequency;
    uniform float uSpread;
    uniform float uTaper;
    uniform float uPosition;
    uniform float uPinch;
    uniform float uNodes;
    uniform vec2 uAngle;
    uniform float uGlow;
    uniform float uFalloff;
    uniform float uThickness;
    uniform float uBrightness;
    uniform float uOpacity;
    uniform float uMirror;
    uniform float uShimmer;
    uniform float uDepth;
    uniform float uPulses;
    uniform float uFade;
    uniform float uGrain;
    uniform vec3 uColors[${MAX_COLORS}];
    uniform int uColorCount;
    uniform vec3 uCore;
    uniform vec3 uBackground;
    uniform float uOpaque;
    uniform float uLight;
    uniform vec4 uIntro;
    uniform float uFocus[${MAX_THREADS}];
    uniform vec2 uFocusState;
    uniform vec4 uSurges[${MAX_SURGES}];
    out vec4 outColor;

    const float PI = 3.14159265;
    const float TAU = 6.28318530;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float easeInOut(float t) {
      return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) * 0.5;
    }

    vec3 palette(float t) {
      if (uColorCount <= 1) return uColors[0];
      float scaled = clamp(t, 0.0, 1.0) * float(uColorCount - 1);
      int index = int(min(floor(scaled), float(uColorCount - 2)));
      return mix(uColors[index], uColors[index + 1], scaled - float(index));
    }

    vec2 envelope(float x) {
      float dx = x - uPinch;
      if (uNodes <= 1.0) return vec2(uSpread * abs(dx), uSpread * sign(dx));
      float k = PI * uNodes;
      float c = cos(k * (dx + 0.5));
      return vec2(uSpread * 0.5 * abs(c), -uSpread * 0.5 * k * sin(k * (dx + 0.5)) * sign(c));
    }

    vec2 space(vec2 p, float aspect) {
      vec2 q = (p - 0.5) * vec2(aspect, 1.0);
      q = vec2(q.x * uAngle.x + q.y * uAngle.y, -q.x * uAngle.y + q.y * uAngle.x);
      return vec2(q.x / aspect + 0.5, q.y + 0.5);
    }

    float hubAt(float x) {
      if (uNodes <= 1.0) return uPinch;
      float spacing = 1.0 / uNodes;
      return uPinch - 0.5 + (floor((x - uPinch + 0.5) / spacing) + 0.5) * spacing;
    }

    vec3 thread(float x, float i, float n) {
      float lane = uNodes <= 1.0 ? x - uPinch : (x - uPinch + 0.5) * uNodes - 0.5;
      float side = uMirror > 0.5 ? (mod(floor(lane), 2.0) < 0.5 ? -1.0 : 1.0) : 1.0;
      vec2 env = envelope(x);
      float amp = 1.0 + i * uTaper;
      float shimmer = uShimmer > 0.5 ? sin(uClock * 1.7 + i * 1.3) * 0.35 : 0.0;
      float angle = x * uFrequency + (uPhase + i * TAU / max(n, 1.0)) * side + shimmer;
      float wave = sin(angle);
      float y = uPosition - env.x * amp * wave;
      float slope = -(env.y * amp * wave + env.x * amp * cos(angle) * uFrequency);
      return vec3(y, slope, angle);
    }

    float segmentDistance(vec2 point, vec2 a, vec2 b) {
      vec2 span = b - a;
      vec2 offset = point - a;
      float fraction = clamp(dot(offset, span) / max(dot(span, span), 1e-6), 0.0, 1.0);
      return length(offset - span * fraction);
    }

    vec2 threadPoint(float x, float i, float n, float aspect) {
      return vec2(x * aspect, thread(x, i, n).x);
    }

    float pinchDistance(vec2 point, float hub, float i, float n, float aspect) {
      vec2 middle = threadPoint(hub, i, n, aspect);
      vec2 nearLeft = threadPoint(hub - 0.11, i, n, aspect);
      vec2 nearRight = threadPoint(hub + 0.11, i, n, aspect);
      vec2 farLeft = threadPoint(hub - 0.22, i, n, aspect);
      vec2 farRight = threadPoint(hub + 0.22, i, n, aspect);
      return min(min(segmentDistance(point, farLeft, nearLeft), segmentDistance(point, nearLeft, middle)),
        min(segmentDistance(point, middle, nearRight), segmentDistance(point, nearRight, farRight)));
    }

    void main() {
      vec2 p = gl_FragCoord.xy / uResolution;
      float aspect = uResolution.x / uResolution.y;
      vec2 s = space(p, aspect);
      float x = s.x;
      float y = s.y;
      float n = float(uCount);
      float pixel = 1.0 / uResolution.y;
      float hub = hubAt(x);
      vec2 point = vec2(x * aspect, y);
      float hubDistance = abs(x - hub);
      float portrait = 1.0 - smoothstep(0.76, 1.18, aspect);
      float joinWeight = portrait * (1.0 - smoothstep(0.05, 0.15, hubDistance));
      float presence = uFocusState.x;
      float settle = uFocusState.y;

      vec3 color = vec3(0.0);
      float energy = 0.0;
      float ink = 0.0;
      vec3 inkColor = vec3(0.0);

      for (int idx = 0; idx < ${MAX_THREADS}; idx++) {
        if (idx >= uCount) break;
        float i = float(idx);
        float ci = n > 1.0 ? i / (n - 1.0) : 0.0;

        float head = 2.0;
        float bead = 0.0;
        float born = 1.0;
        if (uIntro.w > 0.5) {
          float progress = clamp((uIntro.x - i * uIntro.y) / uIntro.z, 0.0, 1.0);
          head = mix(-0.06, 1.06, easeInOut(progress));
          bead = sin(PI * progress);
          born = progress > 0.0 ? smoothstep(-0.05, 0.03, head) : 0.0;
        }
        if (born <= 0.0) continue;

        bool tip = x > head;
        vec3 lead = bead > 0.0 || tip ? thread(head, i, n) : vec3(0.0);
        vec3 t = tip ? lead : thread(x, i, n);

        float focus = uFocus[idx];
        float spot = tip ? head : x;
        float twist = uDepth * smoothstep(0.0, 0.07, abs(spot - hubAt(spot)));
        float depth = 0.5 + 0.5 * cos(t.z);
        float front = mix(1.0, 0.3 + 0.7 * depth, twist);
        float width = uThickness * mix(1.0, 0.55 + 0.7 * depth, twist) * (1.0 + 0.3 * focus * presence);

        float d;
        if (tip) {
          float back = head - 0.02;
          vec2 a = vec2(back * aspect, thread(back, i, n).x);
          vec2 b = vec2(head * aspect, lead.x);
          d = segmentDistance(point, a, b);
        } else {
          float bend = t.y * smoothstep(0.0, 0.04, hubDistance);
          d = abs(y - t.x) / sqrt(1.0 + bend * bend / (aspect * aspect));
          // The tangent loses the opposite half of the glow where mirrored strands meet.
          float shown = smoothstep(hub + 0.12, hub + 0.22, head);
          if (uLight < 0.5 && joinWeight > 0.0 && shown > 0.0) {
            d = mix(d, pinchDistance(point, hub, i, n, aspect), joinWeight * shown);
          }
          // Ink follows the analytic curve all the way to the hub, including on tall screens.
          if (uLight > 0.5) d = abs(y - t.x) / length(vec2(1.0, t.y / aspect));
        }
        float g = uGlow / pow(max(d / width, pixel * 0.35), uFalloff) * front * born;
        float onLine = exp(-d / (width * 0.012));

        if (bead > 0.0) {
          vec2 near = vec2((x - head) * aspect, y - lead.x);
          g *= 1.0 + bead * 1.6 * exp(-dot(near, near) / 0.0025);
        }

        float light = 0.0;
        for (int k = 0; k < ${MAX_SURGES}; k++) {
          vec4 surge = uSurges[k];
          if (surge.w <= 0.0) continue;
          float progress = clamp((surge.y - i * ${SURGE_STAGGER.toFixed(3)}) / ${SURGE_SECONDS.toFixed(2)}, 0.0, 1.0);
          if (progress <= 0.0 || progress >= 1.0) continue;
          float lead = mix(surge.x, surge.z > 0.0 ? 1.12 : -0.12, easeInOut(progress));
          float along = (x - lead) * surge.z * aspect;
          float trail = along < 0.0 ? exp(along / 0.24) : exp(-along * along / 0.0009);
          light += trail * sin(PI * progress);
        }
        g *= 1.0 + light * (0.12 + 2.8 * onLine);

        if (uPulses > 0.0) {
          float travel = abs(x - hub);
          float pulse = pow(0.5 + 0.5 * sin(travel * 16.0 + uClock * 2.2 + i * 1.9), 24.0);
          g *= 1.0 + uPulses * 5.0 * pulse * onLine;
        }

        float sheen = pow(0.5 + 0.5 * sin(abs(x - hub) * 11.0 + uClock * 1.4), 10.0);
        float lift = focus * presence;
        g *= (1.0 - settle * (1.0 - focus)) * (1.0 + lift * (0.9 + 1.4 * sheen * onLine));

        vec3 tint = mix(palette(ci), uCore, 0.3 * lift);
        color += g * tint;
        energy += g;
        float radius = max(pixel, 0.00115) * width * (1.0 + light * 0.25);
        float stroke = (1.0 - smoothstep(radius - pixel * 0.65, radius + pixel * 0.65, d)) * born;
        inkColor += tint * stroke;
        ink += stroke;
      }

      float fade = 1.0;
      if (uFade > 0.0) {
        float edge = min(x, 1.0 - x);
        float f = clamp(edge / max(uFade * 0.5, 0.001), 0.0, 1.0);
        fade = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
      }
      float core = smoothstep(0.5, 2.2, energy);
      color = mix(color, uCore * energy, core * 0.5);
      color *= uBrightness * fade;
      float alpha = clamp(energy * fade, 0.0, 1.0) * uOpacity;
      float grain = (hash(gl_FragCoord.xy + fract(uClock) * 97.0) - 0.5) * uGrain;

      if (uLight < 0.5) {
        vec3 rgb = max(color * alpha * (1.0 + grain * 2.0), 0.0);
        if (uOpaque > 0.5) {
          outColor = vec4(min(uBackground * (1.0 - alpha) + rgb, 1.0), 1.0);
        } else {
          outColor = vec4(rgb, alpha);
        }
      } else {
        ink *= fade;
        vec3 hue = ink > 0.0001 ? inkColor / ink : palette(0.5);
        float body = clamp(ink, 0.0, 1.0);
        float haze = clamp(1.0 - exp(-energy * fade * 0.3), 0.0, 1.0) * 0.12;
        float focal = smoothstep(2.0, 9.0, energy * fade) * 0.25;
        float cover = clamp((body * 0.9 + (haze + focal) * (1.0 - body)) * (1.0 + grain * 2.0), 0.0, 0.95) * uOpacity;
        vec3 stroke = hue;
        if (uOpaque > 0.5) {
          outColor = vec4(mix(uBackground, stroke, cover), 1.0);
        } else {
          outColor = vec4(stroke * cover, cover);
        }
      }
    }`;
    return { vertex: VERTEX, fragment: FRAGMENT };
  })(),
  rays: (() => {
    const VERTEX = `#version 300 es
    const vec2 corners[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
    void main() {
      gl_Position = vec4(corners[gl_VertexID], 0.0, 1.0);
    }`;

    const FRAGMENT = `#version 300 es
    precision highp float;
    uniform vec2 uResolution;
    uniform float uTime;
    uniform vec3 uColorA;
    uniform vec3 uColorB;
    uniform float uBlend;
    uniform float uIntensity;
    uniform float uSpread;
    uniform float uDensity;
    uniform float uSharpness;
    uniform float uFalloff;
    uniform float uGlow;
    uniform float uSaturation;
    uniform float uDust;
    uniform float uOpacity;
    uniform float uReveal;
    uniform float uLight;
    uniform vec3 uFrame;
    uniform float uAim;
    uniform vec3 uFocus;
    uniform float uSway;
    out vec4 fragColor;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = p - i;
      vec2 w = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, w.x), mix(c, d, w.x), w.y);
    }

    float shafts(float u, float t, float seed, float aa) {
      float sway = (0.4 * sin(t * 0.31 + seed) + 0.24 * sin(t * 0.17 + seed * 2.3)) * uSway;
      float n = 0.7 * noise(vec2(u + sway + seed, t * 0.3)) + 0.3 * noise(vec2(u * 2.4 + sway * 1.5 + seed * 1.7, t * 0.45 + 3.0));
      float width = mix(0.5, 0.1, uSharpness);
      float s = mix(smoothstep(0.5 - width, 0.5 + width, n), 0.5, aa);
      return mix(0.05, 1.0, s);
    }

    float motes(vec2 p, float cell, float t, float seed) {
      p += vec2(t * 0.021, -t * 0.013) + seed * 7.31;
      vec2 grid = p / cell;
      vec2 id = floor(grid);
      vec2 f = grid - id;
      float h = hash(id + seed);
      if (h > 0.5) return 0.0;
      vec2 center = 0.25 + 0.5 * vec2(hash(id + 1.7 + seed), hash(id + 3.1 + seed));
      center += 0.1 * vec2(sin(t * 0.7 + h * 31.0), cos(t * 0.6 + h * 23.0));
      float size = mix(0.035, 0.09, hash(id + 5.3 + seed));
      float edge = length(fwidth(grid)) * 0.7;
      float twinkle = 0.55 + 0.45 * sin(t * 1.9 + h * 41.0);
      return (1.0 - smoothstep(size - edge, size + edge, length(f - center))) * twinkle;
    }

    void main() {
      float aspect = uResolution.x / uResolution.y;
      vec2 q = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;
      if (uFrame.x > 0.5) q.x = -q.x;
      if (uFrame.y > 0.5) q.y = -q.y;
      vec2 source = uFrame.z > 0.5 ? vec2(aspect * 0.5 + 0.42, 0.3) : vec2(aspect * 0.5 + 0.1, 0.62);
      float heading = (uFrame.z > 0.5 ? 3.42 : -2.48) + uAim + 0.035 * sin(uTime * 0.21) * uSway;
      vec2 v = q - source;
      float r = length(v);
      float angle = mod(atan(v.y, v.x) - heading + 3.14159265, 6.28318531) - 3.14159265;
      float t = uTime;
      float u = angle * uDensity;
      float aa = smoothstep(0.12, 0.45, fwidth(u));
      float offset = uSpread * 0.22;
      float fanA = exp(-pow((angle + offset) / uSpread, 2.0) * 1.4);
      float fanB = exp(-pow((angle - offset) / (uSpread * 1.15), 2.0) * 1.4);
      float focus = 1.0 + uFocus.z * exp(-pow((angle - uFocus.x) / uFocus.y, 2.0));
      float lightA = fanA * shafts(u, t, 0.0, aa) * focus;
      float lightB = fanB * shafts(u * 0.83, t * 0.6, 17.0, aa) * focus;
      float reach = 1.0 / (1.0 + pow(r / 0.4, uFalloff));
      vec3 glowColor = mix(uColorA, uColorB, uBlend);
      vec3 light = (uColorA * lightA * (1.0 - uBlend) + uColorB * lightB * uBlend) * 2.0 * reach;
      light += glowColor * uGlow * exp(-pow(r / 0.4, 2.0));
      if (uDust > 0.0) {
        float sparkle = motes(q, 0.06, t, 0.0) + 0.7 * motes(q, 0.038, t * 0.8, 9.0);
        light += mix(glowColor, vec3(1.0), 0.6) * sparkle * (lightA + lightB) * reach * uDust * 2.5;
      }
      light *= uIntensity * (1.0 - smoothstep(uReveal * 2.6 - 0.45, uReveal * 2.6, r)) * smoothstep(0.0, 0.35, uReveal);
      float gray = dot(light, vec3(0.2126, 0.7152, 0.0722));
      light = max(mix(vec3(gray), light, uSaturation), 0.0);
      float peak = max(light.r, max(light.g, light.b));
      float grain = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
      if (uLight > 0.5) {
        vec3 ink = pow(light / max(peak, 1e-4), vec3(2.0)) * 0.75;
        float alpha = clamp(pow(1.0 - exp(-peak * 2.6), 2.5) * 0.9 * uOpacity + grain, 0.0, 1.0);
        fragColor = vec4(pow(ink, vec3(1.0 / 2.2)) * alpha, alpha);
        return;
      }
      float mapped = 1.0 - exp(-peak);
      vec3 tone = light * (mapped / max(peak, 1e-4));
      tone = mix(tone, vec3(mapped), smoothstep(0.7, 1.0, mapped) * 0.55);
      vec3 shown = clamp(tone * uOpacity, 0.0, 1.0);
      float alpha = max(shown.r, max(shown.g, shown.b));
      vec3 color = clamp(shown * alpha + grain, 0.0, 1.0);
      fragColor = vec4(min(color, vec3(alpha)), alpha);
    }`;
    return { vertex: VERTEX, fragment: FRAGMENT };
  })(),
  ascii: (() => {
    const VERTEX = `#version 300 es
    out vec2 vUv;
    void main() {
      vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
      vUv = p;
      gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
    }`;

    const COMMON = `
    float hash12(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * 0.1031);
      q += dot(q, q.yzx + 33.33);
      return fract((q.x + q.y) * q.z);
    }
    `;

    const FIELD = `#version 300 es
    precision highp float;
    precision highp int;
    uniform float uAspect;
    uniform float uTime;
    uniform int uShape;
    uniform vec3 uRamp[8];
    uniform int uCount;
    uniform float uScale;
    uniform float uSoftness;
    uniform float uFlow;
    uniform vec2 uSeed;
    uniform vec4 uTrail[24];
    uniform float uRadius;
    uniform vec4 uClicks[4];
    uniform int uClickEffect;
    uniform float uIntro;
    uniform float uFrame;
    in vec2 vUv;
    layout(location = 0) out vec4 outColor;
    layout(location = 1) out vec4 outAux;
    ${COMMON}
    vec2 hash22(vec2 p) {
      vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973));
      q += dot(q, q.yzx + 33.33);
      return fract((q.xx + q.yz) * q.zy) * 2.0 - 1.0;
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
      float a = dot(hash22(i), f);
      float b = dot(hash22(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
      float c = dot(hash22(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
      float d = dot(hash22(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
      return 0.5 + 0.5 * mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    vec3 labToRgb(vec3 lab) {
      float l = lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z;
      float m = lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z;
      float s = lab.x - 0.0894841775 * lab.y - 1.2914855480 * lab.z;
      l = l * l * l;
      m = m * m * m;
      s = s * s * s;
      return vec3(
        4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
        -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
        -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
      );
    }

    vec3 encode(vec3 c) {
      c = clamp(c, 0.0, 1.0);
      return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
    }

    vec3 horizon(vec2 p, float time, out float order) {
      float span = 0.5 * max(uAspect, 1.0);
      float x = p.x / span;
      float arch = -0.17 - 0.2 * x * x + 0.02 * sin(time * 0.6);
      float soft = mix(0.05, 0.22, uSoftness);
      float edge = p.y - arch;
      float rim = 0.38 * smoothstep(-soft, 0.42, edge);
      vec2 sun = vec2(0.08 * sin(time * 0.31) * span, 0.58);
      float spread = length((p - sun) / vec2(0.95 * span, 0.75));
      float sky = mix(0.55, 1.0, smoothstep(0.2, 0.95, spread));
      order = clamp(edge * 1.3, 0.0, 1.0);
      return vec3(rim, sky, smoothstep(0.18, 0.62, edge));
    }

    vec3 pinch(vec2 p, float time, out float order) {
      float span = 0.5 * max(uAspect, 0.75);
      float x = p.x / span;
      float sway = 0.02 * sin(x * 1.7 + time * 0.55);
      float breathe = 1.0 + 0.06 * sin(time * 0.8);
      float width = (0.13 + 0.22 * x * x) * breathe * mix(0.85, 1.2, uSoftness);
      float y = abs(p.y - sway) / width;
      float t = exp(-pow(y, 2.2)) * (0.42 + 0.58 * exp(-x * x * 1.8));
      order = clamp(abs(p.y - sway) * 2.4 + abs(x) * 0.3, 0.0, 1.0);
      return vec3(t, t, 0.0);
    }

    vec3 rise(vec2 p, float time, out float order) {
      float wide = max(uAspect, 0.9);
      vec2 center = vec2(0.05 * sin(time * 0.45) * wide, -0.7);
      vec2 radius = vec2(0.82 * wide, 0.64 * (1.0 + 0.04 * sin(time * 0.8)));
      float d = length((p - center) / radius);
      float soft = mix(0.6, 1.15, uSoftness);
      float t = clamp(pow(clamp(1.0 - d, 0.0, 1.0), soft) * 1.35, 0.0, 1.0);
      order = clamp((d - 0.2) * 1.3, 0.0, 1.0);
      return vec3(t, t, 0.0);
    }

    vec3 eclipse(vec2 p, float time, out float order) {
      float fit = min(1.0, uAspect * 1.25);
      float r = 0.23 * fit * (1.0 + 0.015 * sin(time * 0.9));
      float angle = atan(p.y, p.x);
      float rays = noise(vec2(cos(angle), sin(angle)) * 2.2 + time * 0.08) * 0.8 + 0.6;
      float d = length(p) - r;
      float reach = mix(0.07, 0.15, uSoftness) * rays * fit;
      float t = smoothstep(-0.006, 0.006 + 0.02 * uSoftness, d) * exp(-max(d, 0.0) / reach);
      order = clamp(d * 2.0, 0.0, 1.0);
      return vec3(t, t, 0.0);
    }

    vec4 tone(float t) {
      float x = smoothstep(0.3, 1.0, t) * float(uCount - 1);
      int index = int(floor(x));
      return vec4(mix(uRamp[index], uRamp[min(index + 1, uCount - 1)], fract(x)), smoothstep(0.0, 0.38, t));
    }

    void main() {
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
      float time = uTime;
      vec2 q = p / uScale;
      vec2 warp = vec2(
        noise(q * 1.6 + uSeed + vec2(0.0, time * 0.3)),
        noise(q * 1.6 + uSeed.yx + vec2(4.3, -time * 0.24))
      ) - 0.5;
      q += warp * uFlow * (uShape == 3 ? 0.04 : 0.18);
      float order = 0.0;
      vec3 shape;
      if (uShape == 0) shape = horizon(q, time, order);
      else if (uShape == 1) shape = pinch(q, time, order);
      else if (uShape == 2) shape = rise(q, time, order);
      else shape = eclipse(q, time, order);

      float reveal = clamp((uIntro * 1.45 - order) / 0.45, 0.0, 1.0);
      reveal = reveal * reveal * (3.0 - 2.0 * reveal);

      float scramble = 0.0;
      for (int i = 0; i < 24; i++) {
        vec4 point = uTrail[i];
        if (point.z <= 0.0) continue;
        vec2 d = p - point.xy;
        scramble = max(scramble, point.z * exp(-dot(d, d) / (uRadius * uRadius)));
      }
      for (int i = 0; i < 4; i++) {
        vec4 c = uClicks[i];
        if (c.w <= 0.0) continue;
        float d = length(p - c.xy);
        if (uClickEffect == 1) {
          scramble = max(scramble, exp(-pow((d - c.z * 0.75) / 0.06, 2.0)) * c.w);
        } else if (uClickEffect == 2) {
          float size = 0.08 + 0.22 * (1.0 - exp(-c.z * 5.0));
          scramble = max(scramble, (1.0 - smoothstep(size * 0.6, size, d)) * c.w);
        }
      }
      vec2 t = clamp(shape.xy * mix(0.7, 1.0, reveal), 0.0, 1.0);
      vec4 mixed = mix(tone(t.x), tone(t.y), shape.z);
      vec3 color = encode(labToRgb(mixed.rgb));
      float alpha = mixed.a * reveal;
      float dither = (hash12(gl_FragCoord.xy + uFrame * 13.7) - 0.5) / 255.0;
      outColor = clamp(vec4(color * alpha + dither, alpha + dither), 0.0, 1.0);
      outAux = vec4(reveal, scramble, 0.0, 1.0);
    }`;

    const GLYPHS = `
    uniform sampler2D uField;
    uniform sampler2D uAux;
    uniform sampler2D uAtlas;
    uniform vec2 uResolution;
    uniform vec2 uCell;
    uniform vec2 uOffset;
    uniform vec2 uAtlasGrid;
    uniform float uCount;
    uniform float uDensity;
    uniform float uOpacity;
    uniform float uFlicker;
    uniform float uDepth;
    uniform float uGlyphTime;
    uniform float uSeedValue;
    uniform float uLight;
    ${COMMON}
    float sampleGlyph(float index, vec2 local, vec2 coord, float soft) {
      float column = mod(index, uAtlasGrid.x);
      float row = floor(index / uAtlasGrid.x);
      vec2 atlasUv = vec2((column + local.x) / uAtlasGrid.x, (row + 1.0 - local.y) / uAtlasGrid.y);
      vec2 continuous = coord / uAtlasGrid;
      float scale = exp2(soft);
      return textureGrad(uAtlas, atlasUv, dFdx(continuous) * scale, dFdy(continuous) * scale).a;
    }

    vec4 glyphAt(vec2 px) {
      vec2 coord = (px - uOffset) / uCell;
      vec2 cell = floor(coord);
      vec2 local = coord - cell;
      vec2 uv = clamp(((cell + 0.5) * uCell + uOffset) / uResolution, vec2(0.0), vec2(1.0));
      vec4 field = texture(uField, uv);
      vec4 aux = texture(uAux, uv);
      vec3 visible = uLight > 0.5 ? field.rgb + (1.0 - field.a) : field.rgb;
      float luma = dot(visible, vec3(0.2126, 0.7152, 0.0722));
      float value = uLight > 0.5 ? clamp((1.0 - luma) * 1.5, 0.0, 1.0) : luma;
      float pick = hash12(cell + uSeedValue * 7.31);
      float level = hash12(cell * 1.73 + 4.1 + uSeedValue);
      float tick = floor(uGlyphTime * 9.0 + level * 9.0);
      float wobble = (hash12(cell * 2.31 + tick * 17.7) - 0.5) * uFlicker * 0.4 + (level - 0.5) * 0.1;
      float tone = clamp(pow(value, 0.75) + wobble, 0.0, 1.0);
      float index = floor(tone * (uCount - 1.0) + 0.5);
      float decode = max(aux.g, 1.0 - aux.r);
      if (decode > 0.02) {
        float frame = floor(uGlyphTime * 20.0);
        if (hash12(cell * 3.7 + frame * 5.3) < decode * 1.25) index = 1.0 + floor(hash12(cell + frame * 1.37) * (uCount - 1.0));
      }
      float present = step(pick, uDensity * mix(1.0, 0.3 + tone * 1.1, 0.55));
      float cutoff = smoothstep(0.03, 0.1, value);
      float focus = step(hash12(cell * 0.71 + 9.2 + uSeedValue), uDepth);
      float coverage = sampleGlyph(index, local, coord, focus * 1.2);
      float alpha = uOpacity * present * cutoff * coverage * mix(1.0, 0.35 + 0.65 * level, 0.55) * (1.0 - focus * 0.5);
      if (uLight < 0.5) {
        vec3 light = field.rgb * 0.55 + vec3(0.03) * field.a;
        return vec4(light * alpha, 0.6 * field.a * alpha);
      }
      vec3 ink = visible * 0.8;
      return vec4(ink * alpha, alpha);
    }
    `;

    const HALO = `#version 300 es
    precision highp float;
    uniform float uDownscale;
    in vec2 vUv;
    out vec4 outColor;
    ${GLYPHS}
    void main() {
      outColor = glyphAt(gl_FragCoord.xy * uDownscale);
    }`;

    const BLUR = `#version 300 es
    precision highp float;
    uniform sampler2D uSource;
    uniform vec2 uStep;
    in vec2 vUv;
    out vec4 outColor;
    void main() {
      vec4 sum = texture(uSource, vUv) * 0.2270270270;
      sum += texture(uSource, vUv + uStep * 1.3846153846) * 0.3162162162;
      sum += texture(uSource, vUv - uStep * 1.3846153846) * 0.3162162162;
      sum += texture(uSource, vUv + uStep * 3.2307692308) * 0.0702702703;
      sum += texture(uSource, vUv - uStep * 3.2307692308) * 0.0702702703;
      outColor = sum;
    }`;

    const COMPOSITE = `#version 300 es
    precision highp float;
    uniform sampler2D uHalo;
    uniform float uGlow;
    uniform float uGradient;
    uniform float uGrain;
    uniform float uFrame;
    in vec2 vUv;
    out vec4 outColor;
    ${GLYPHS}
    void main() {
      vec4 base = texture(uField, vUv) * uGradient;
      vec4 glyph = glyphAt(gl_FragCoord.xy);
      vec4 halo = texture(uHalo, vUv) * uGlow;
      vec4 color;
      if (uLight < 0.5) {
        color = base + glyph + halo;
      } else {
        color = glyph + base * (1.0 - glyph.a);
        color += halo * 0.6 * (1.0 - color.a);
      }
      float grain = (hash12(gl_FragCoord.xy + uFrame * vec2(17.0, 59.0)) + hash12(gl_FragCoord.xy * 1.31 + uFrame * 7.0) - 1.0) * uGrain;
      float body = clamp(color.a, 0.0, 1.0);
      color.rgb += grain * (0.25 + body) * 0.5;
      color.a = clamp(color.a, 0.0, 1.0);
      color.rgb = clamp(color.rgb, 0.0, color.a);
      outColor = color;
    }`;
    return { vertex: VERTEX, field: FIELD, halo: HALO, blur: BLUR, composite: COMPOSITE };
  })()
};
