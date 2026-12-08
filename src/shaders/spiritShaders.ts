/**
 * Refined cinematic soft-body shaders for photorealistic Thanos & White-Stocking Raccoons:
 * - Eliminates flat sticker outlines in favor of soft directional studio rim lighting + depth atmosphere
 * - Volume-preserving jelly squish & damped spring wobble
 * - Pedro Raccoon hip-wiggle dance groove + Thanos rage tremor & crimson flush
 * - Cinematic diagonal Thanos-Snap golden-violet ember disintegration
 */

export const CHARACTER_SPRITE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform float uSquish;
  uniform float uWobble;
  uniform float uSingPulse;
  uniform float uElasticity;
  uniform float uFaction;
  uniform float uRage;
  uniform float uDust;
  uniform float uHover;
  uniform float uTempo;

  varying vec2 vUv;
  varying float vDust;
  varying float vViewDepth;

  void main() {
    vUv = uv;
    vDust = uDust;
    vec3 pos = position;

    float yFromBottom = uv.y;
    float squish = clamp(uSquish, -0.52, 0.62);
    float wobbleWave = sin(uv.y * 8.5 - uTime * 15.0 + uPhase) * uWobble * (0.045 + 0.07 * uElasticity);

    float danceBounce = 0.0;
    float danceSway = 0.0;
    float danceTilt = 0.0;

    if (uFaction < 0.5) {
      float beat = uTime * (6.6 * uTempo) + uPhase;
      danceBounce = abs(sin(beat)) * (0.055 + 0.035 * uElasticity) + uSingPulse * 0.10;
      danceSway = sin(beat) * (0.075 + 0.05 * uElasticity) * yFromBottom;
      danceTilt = cos(beat * 0.5) * 0.08;
    } else {
      float breath = sin(uTime * 2.0 + uPhase) * 0.028;
      danceBounce = breath + uSingPulse * 0.07;
      float shake = uRage * uRage * 0.048;
      danceSway = sin(uTime * 40.0 + uPhase * 7.0) * shake;
      pos.y += cos(uTime * 35.0 + uPhase) * shake * 0.55;
    }

    float scaleY = 1.0 - squish * 0.38 + danceBounce + uHover * 0.06;
    float scaleX = 1.0 / sqrt(max(0.48, 1.0 - squish * 0.38)) + wobbleWave + uHover * 0.06;

    pos.y = (pos.y + 0.5) * scaleY - 0.5;
    pos.x = pos.x * scaleX + danceSway;

    if (abs(danceTilt) > 0.001) {
      float c = cos(danceTilt);
      float s = sin(danceTilt);
      pos.xy = vec2(pos.x * c - pos.y * s, pos.x * s + pos.y * c);
    }

    if (uDust > 0.001) {
      float drift = uDust * uDust;
      pos.x += drift * (0.45 + 0.25 * sin(uv.y * 12.0 + uPhase));
      pos.y += drift * (0.58 + 0.2 * uv.x);
    }

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vViewDepth = -mvPos.z;
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const CHARACTER_SPRITE_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uColorRim;
  uniform vec3 uColorCore;
  uniform float uTime;
  uniform float uPhase;
  uniform float uSingPulse;
  uniform float uBrilliance;
  uniform float uHover;
  uniform float uFuseReady;
  uniform float uFaction;
  uniform float uRage;
  uniform float uDust;
  uniform float uMood;

  varying vec2 vUv;
  varying float vDust;
  varying float vViewDepth;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }

  float noise2d(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    if (tex.a < 0.05) discard;

    vec3 col = tex.rgb;
    float alpha = tex.a;

    // Soft directional top-edge studio rim light (replaces harsh uniform sticker outline!)
    float px = 0.011;
    float aUp = texture2D(uMap, clamp(vUv + vec2(0.0, px), 0.0, 1.0)).a;
    float aRt = texture2D(uMap, clamp(vUv + vec2(px, 0.0), 0.0, 1.0)).a;
    float aLt = texture2D(uMap, clamp(vUv - vec2(px, 0.0), 0.0, 1.0)).a;
    float topRim = clamp((1.0 - aUp) * 0.85 + (1.0 - min(aRt, aLt)) * 0.35, 0.0, 1.0) * smoothstep(0.18, 0.92, vUv.y);

    // Rich photographic exposure + subtle champagne/aurora studio key light
    col = col * (1.04 + 0.14 * uBrilliance) + vec3(0.018);
    vec3 studioRimCol = mix(vec3(1.0, 0.96, 0.88), uColorRim, 0.55);
    col += studioRimCol * topRim * (0.28 + 0.25 * uBrilliance + uSingPulse * 0.55 + uHover * 0.45);

    // Mood lighting grades (subtle cinema LUT instead of harsh tint)
    if (uMood > 0.5 && uMood < 1.5) {
      float disco = 0.5 + 0.5 * sin(uTime * 6.5 + uPhase + vUv.y * 3.5);
      col += mix(uColorCore, uColorRim, disco) * 0.11;
    } else if (uMood > 1.5) {
      col = mix(col, col * vec3(0.86, 0.93, 1.08), 0.32);
    }

    // Thanos Red-Temp Flush (warm volcanic crimson glow across upper brow & cheeks)
    if (uFaction > 0.5 && uRage > 0.15) {
      float heat = smoothstep(0.15, 1.0, uRage);
      float pulse = 0.78 + 0.22 * sin(uTime * 12.0 + uPhase);
      float upperFace = smoothstep(0.32, 0.88, vUv.y);
      col = mix(col, col * vec3(1.34, 0.66, 0.70) + vec3(0.24, 0.04, 0.06), heat * upperFace * 0.72 * pulse);
      col += vec3(1.0, 0.38, 0.20) * topRim * heat * 0.75;
    }

    // Singing / Drag-Hover / Fusion highlights
    col += uColorCore * (uSingPulse * 0.20 + uHover * 0.14);
    col += vec3(1.0, 0.88, 0.52) * (uFuseReady * (0.28 + topRim * 0.9));

    // Gentle atmospheric depth perspective so rear spirits sink organically into the crystal terrarium mist
    float depthFade = smoothstep(13.5, 22.0, vViewDepth);
    col = mix(col, col * 0.68 + uColorRim * 0.08, depthFade * 0.55);

    // Thanos Infinity Snap Diagonal Ember Disintegration
    if (vDust > 0.001) {
      float n = noise2d(vUv * 18.0 + vec2(uPhase, uTime * 0.8)) * 0.65
              + noise2d(vUv * 42.0 - vec2(uTime * 1.4, 0.0)) * 0.35;
      float sweep = (1.0 - vUv.x) * 0.35 + (1.0 - vUv.y) * 0.35 + n * 0.48;
      float cutoff = vDust * 1.18;
      if (sweep < cutoff) discard;

      float ember = 1.0 - smoothstep(cutoff, cutoff + 0.14, sweep);
      vec3 ashGold = mix(vec3(1.0, 0.80, 0.32), vec3(0.76, 0.38, 1.0), n);
      col = mix(col, ashGold * 1.8, ember * 0.95);
      alpha *= (1.0 - smoothstep(0.78, 1.0, vDust));
    }

    gl_FragColor = vec4(col, alpha);
  }
`;
