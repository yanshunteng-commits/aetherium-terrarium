/**
 * Custom GLSL shaders for photorealistic Thanos & Raccoon soft-body sprites:
 * - Volume-preserving jelly squish & damped wobble
 * - Pedro Raccoon high-energy bouncy dance groove
 * - Thanos purple-to-crimson red-temp rage flush & tremor
 * - Cinematic diagonal Thanos-Snap dust disintegration with glowing golden-violet embers
 * - Luminous palette-matched holographic rim outline derived from sprite alpha
 */

export const CHARACTER_SPRITE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform float uSquish;      // positive = squash wide, negative = stretch tall
  uniform float uWobble;      // damped spring ripple amplitude
  uniform float uSingPulse;   // 0..1 beat/taunt pop
  uniform float uElasticity;  // 0.2..1.0 rheology softness
  uniform float uFaction;     // 0 = raccoon, 1 = thanos
  uniform float uRage;        // 0..1 global Thanos rage level
  uniform float uDust;        // 0..1 Thanos snap dust disintegration progress
  uniform float uHover;       // 0..1 hover/drag highlight
  uniform float uTempo;       // 0.5..1.8 beat speed

  varying vec2 vUv;
  varying float vDust;

  void main() {
    vUv = uv;
    vDust = uDust;
    vec3 pos = position;

    float yFromBottom = uv.y; // 0 at feet, 1 at crown

    // Volume-preserving mochi squish + spring jelly wave
    float squish = clamp(uSquish, -0.52, 0.62);
    float wobbleWave = sin(uv.y * 8.5 - uTime * 15.0 + uPhase) * uWobble * (0.05 + 0.08 * uElasticity);

    float danceBounce = 0.0;
    float danceSway = 0.0;
    float danceTilt = 0.0;

    if (uFaction < 0.5) {
      // Raccoon: hyper-catchy Pedro-style bouncy hip wiggle & head bob!
      float beat = uTime * (6.8 * uTempo) + uPhase;
      danceBounce = abs(sin(beat)) * (0.065 + 0.04 * uElasticity) + uSingPulse * 0.11;
      danceSway = sin(beat) * (0.085 + 0.06 * uElasticity) * yFromBottom;
      danceTilt = cos(beat * 0.5) * 0.09;
    } else {
      // Thanos: imposing slow breath + intense red-temp rage tremor!
      float breath = sin(uTime * 2.1 + uPhase) * 0.032;
      danceBounce = breath + uSingPulse * 0.08;
      float shake = uRage * uRage * 0.055;
      danceSway = sin(uTime * 42.0 + uPhase * 7.0) * shake;
      pos.y += cos(uTime * 37.0 + uPhase) * shake * 0.6;
    }

    float scaleY = 1.0 - squish * 0.4 + danceBounce + uHover * 0.05;
    float scaleX = 1.0 / sqrt(max(0.45, 1.0 - squish * 0.4)) + wobbleWave + uHover * 0.05;

    // Anchor squash near bottom center so characters bounce organically
    pos.y = (pos.y + 0.5) * scaleY - 0.5;
    pos.x = pos.x * scaleX + danceSway;

    // Subtle comedic rock tilt for dancing raccoons
    if (abs(danceTilt) > 0.001) {
      float c = cos(danceTilt);
      float s = sin(danceTilt);
      pos.xy = vec2(pos.x * c - pos.y * s, pos.x * s + pos.y * c);
    }

    // Windward scatter expansion during Thanos Snap disintegration
    if (uDust > 0.001) {
      float drift = uDust * uDust;
      pos.x += drift * (0.42 + 0.25 * sin(uv.y * 12.0 + uPhase));
      pos.y += drift * (0.55 + 0.2 * uv.x);
    }

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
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
  uniform float uFaction; // 0 = raccoon, 1 = thanos
  uniform float uRage;    // 0..1 red-temp rage meter
  uniform float uDust;    // 0..1 dust disintegration
  uniform float uMood;    // 0 curious, 1 joyful, 2 serene

  varying vec2 vUv;
  varying float vDust;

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
    if (tex.a < 0.06) discard;

    vec3 col = tex.rgb;
    float alpha = tex.a;

    // Sample neighbor alpha for crisp luminous studio halo rim
    float px = 0.014;
    float aUp = texture2D(uMap, clamp(vUv + vec2(0.0, px), 0.0, 1.0)).a;
    float aDn = texture2D(uMap, clamp(vUv - vec2(0.0, px), 0.0, 1.0)).a;
    float aLt = texture2D(uMap, clamp(vUv - vec2(px, 0.0), 0.0, 1.0)).a;
    float aRt = texture2D(uMap, clamp(vUv + vec2(px, 0.0), 0.0, 1.0)).a;
    float edgeFactor = clamp(1.0 - min(min(aUp, aDn), min(aLt, aRt)), 0.0, 1.0);

    // Vibrant studio-lit color presentation + crisp holographic rim matching active palette
    col = col * (1.06 + 0.16 * uBrilliance) + vec3(0.025);
    col += uColorRim * edgeFactor * (0.48 + 0.42 * uBrilliance + uSingPulse * 0.65);

    // Joyful disco shimmer tint / Serene cool moonlight tint
    if (uMood > 0.5 && uMood < 1.5) {
      float disco = 0.5 + 0.5 * sin(uTime * 7.0 + uPhase + vUv.y * 4.0);
      col += mix(uColorCore, uColorRim, disco) * 0.14;
    } else if (uMood > 1.5) {
      col = mix(col, col * vec3(0.84, 0.92, 1.08), 0.35);
    }

    // Thanos Red-Temp Meltdown Flush! (purple skin glows fiery crimson as rage rises)
    if (uFaction > 0.5 && uRage > 0.12) {
      float heat = smoothstep(0.12, 1.0, uRage);
      float pulse = 0.72 + 0.28 * sin(uTime * 14.0 + uPhase);
      float upperFace = smoothstep(0.28, 0.85, vUv.y);
      vec3 crimson = vec3(1.0, 0.18, 0.22);
      col = mix(col, col * vec3(1.38, 0.62, 0.66) + crimson * 0.28, heat * upperFace * 0.78 * pulse);
      col += vec3(1.0, 0.42, 0.22) * edgeFactor * heat * 0.95;
    }

    // Audio sing pulse & magnetic taunt/fusion golden highlight
    col += uColorCore * (uSingPulse * 0.26 + uHover * 0.16);
    col += vec3(1.0, 0.86, 0.42) * (uFuseReady * (0.35 + edgeFactor * 0.95));

    // Cinematic Thanos Infinity Snap Dust Disintegration!
    if (vDust > 0.001) {
      float n = noise2d(vUv * 18.0 + vec2(uPhase, uTime * 0.8)) * 0.65
              + noise2d(vUv * 42.0 - vec2(uTime * 1.4, 0.0)) * 0.35;
      // Dissolve sweeps diagonally from upper-right to lower-left
      float sweep = (1.0 - vUv.x) * 0.35 + (1.0 - vUv.y) * 0.35 + n * 0.48;
      float cutoff = vDust * 1.18;
      if (sweep < cutoff) discard;

      // Glowing golden-violet ash ember border right along disintegration front
      float ember = 1.0 - smoothstep(cutoff, cutoff + 0.14, sweep);
      vec3 ashGold = mix(vec3(1.0, 0.78, 0.28), vec3(0.75, 0.35, 1.0), n);
      col = mix(col, ashGold * 1.75, ember * 0.95);
      alpha *= (1.0 - smoothstep(0.78, 1.0, vDust));
    }

    gl_FragColor = vec4(col, alpha);
  }
`;
