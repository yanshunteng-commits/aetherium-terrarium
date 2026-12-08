/**
 * Custom GLSL shaders for procedural 4-tier soft-body bioluminescent spirits.
 * Combines volume-preserving jelly squish, organic breathing, swimming undulation,
 * subsurface-scattering core glow, iridescent Fresnel rim, and audio-reactive harmonic flash.
 */

export const SPIRIT_BODY_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform float uSquish;      // positive = squash wide, negative = stretch tall
  uniform float uWobble;      // damped spring ripple amplitude
  uniform float uSingPulse;   // 0..1 harmonic note pulse
  uniform float uElasticity;  // 0.2..1.0 rheology softness
  uniform float uTier;        // 1..4
  uniform float uHover;       // 0..1 highlight/magnetic fusion glow
  uniform vec3 uVelocity;     // local-space swim stretch hint

  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;
  varying float vPulse;

  void main() {
    vec3 pos = position;
    vec3 norm = normal;

    // Gentle living breath
    float breathSpeed = mix(2.6, 1.4, (uTier - 1.0) / 3.0);
    float breath = sin(uTime * breathSpeed + uPhase) * (0.045 + 0.03 * uElasticity);

    // Tier-specific organic sculptural shaping
    if (uTier < 1.5) {
      // Tier 1 Spore: plump pear-droplet mochi silhouette
      float pear = mix(1.16, 0.78, smoothstep(-0.75, 0.85, pos.y));
      pos.xz *= pear;
      pos.y *= 1.04;
    } else if (uTier < 2.5) {
      // Tier 2 Mochi Jelly: chubby translucent umbrella-bell with scalloped skirt
      float yNorm = clamp((pos.y + 1.0) * 0.5, 0.0, 1.0);
      float bellWidth = mix(1.26, 0.86, pow(yNorm, 1.25));
      float angle = atan(pos.z, pos.x);
      float skirtWave = (1.0 - smoothstep(0.0, 0.45, yNorm)) * sin(angle * 7.0 + uTime * 3.0 + uPhase) * 0.075;
      float pulseFlare = (1.0 - yNorm) * sin(uTime * 3.2 + uPhase) * 0.08 * uElasticity;
      pos.xz *= (bellWidth + skirtWave + pulseFlare);
      pos.y = pos.y * 0.88 + 0.08;
    } else if (uTier < 3.5) {
      // Tier 3 Aether Wing: graceful rounded celestial spirit droplet
      float yNorm = clamp((pos.y + 1.0) * 0.5, 0.0, 1.0);
      float rounded = 0.88 + sin(yNorm * 3.14159) * 0.16 - smoothstep(0.6, 1.0, yNorm) * 0.12;
      pos.xz *= rounded;
      pos.y *= 1.08;
    } else {
      // Tier 4 Resonance Core: slow harmonic plasma membrane enveloping inner crystal
      float harmonic = sin(pos.x * 3.2 + uTime * 1.9 + uPhase) *
                       cos(pos.y * 3.2 - uTime * 1.6) *
                       sin(pos.z * 3.2 + uTime * 1.4) * (0.07 + 0.06 * uSingPulse);
      pos += norm * harmonic;
    }

    // Volume-preserving squish + damped jelly wobble + audio sing expansion
    float squish = clamp(uSquish, -0.55, 0.65);
    float wobbleRipple = sin(pos.y * 5.2 - uTime * 14.0 + uPhase) * uWobble * (0.06 + 0.08 * uElasticity);
    float singInflate = uSingPulse * 0.14 + uHover * 0.05;

    float scaleY = 1.0 - squish * 0.42 + breath + singInflate;
    float scaleXZ = 1.0 / sqrt(max(0.45, 1.0 - squish * 0.42)) + wobbleRipple + singInflate * 0.85;

    pos.y *= scaleY;
    pos.xz *= scaleXZ;

    // Subtle velocity shear
    pos.xz += uVelocity.xz * (pos.y * 0.08);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vViewPos = -mvPos.xyz;
    vNormal = normalize(normalMatrix * norm);
    vLocalPos = pos;
    vPulse = uSingPulse + uHover * 0.6;

    gl_Position = projectionMatrix * mvPos;
  }
`;

export const SPIRIT_BODY_FRAG = /* glsl */ `
  uniform vec3 uColorCore;
  uniform vec3 uColorBody;
  uniform vec3 uColorRim;
  uniform float uTime;
  uniform float uPhase;
  uniform float uSingPulse;
  uniform float uBrilliance; // 0.3..1.0
  uniform float uHover;
  uniform float uTier;
  uniform float uFuseReady;  // 0..1 magnetic fusion highlight

  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;
  varying float vPulse;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewPos);
    float NdotV = clamp(dot(N, V), 0.0, 1.0);

    // Fresnel translucent glass/jelly edge
    float fresnel = pow(1.0 - NdotV, mix(2.35, 1.75, uBrilliance));

    // Subsurface warm inner core glow (strongest near center & lower belly)
    float coreDist = length(vLocalPos * vec3(1.0, 0.9, 1.0));
    float sssCore = smoothstep(1.15, 0.1, coreDist) * pow(NdotV, 0.75);

    // Subtle iridescent spectral shift along grazing angles
    float iridescence = 0.5 + 0.5 * sin(NdotV * 8.5 + uTime * 1.4 + uPhase + vLocalPos.y * 3.0);
    vec3 rimCol = mix(uColorRim, vec3(1.0, 0.95, 0.85), iridescence * 0.25 * uBrilliance);

    // Soft studio top-key specular highlight
    vec3 L = normalize(vec3(0.35, 0.88, 0.45));
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 42.0) * (0.55 + 0.45 * uBrilliance);

    // Gentle internal bioluminescent vein shimmer
    float shimmer = 0.9 + 0.1 * sin(vLocalPos.y * 7.0 - uTime * 3.0 + uPhase);

    vec3 col = mix(uColorBody * 0.62, uColorCore * 1.15, sssCore * 0.85);
    col += rimCol * fresnel * (1.05 + 0.55 * uBrilliance);
    col += vec3(1.0) * spec;
    col *= shimmer;

    // Audio singing harmonic burst & magnetic fusion golden flash
    float singGlow = uSingPulse * (0.55 + 0.65 * fresnel);
    col += mix(uColorCore, vec3(1.0), 0.55) * singGlow;
    col += vec3(1.0, 0.92, 0.62) * (uFuseReady * (0.45 + 0.9 * fresnel));
    col += uColorRim * uHover * 0.25;

    float baseAlpha = uTier > 3.5 ? 0.54 : (uTier > 2.5 ? 0.72 : 0.82);
    float alpha = clamp(baseAlpha + fresnel * 0.32 + uSingPulse * 0.16, 0.35, 0.96);

    gl_FragColor = vec4(col, alpha);
  }
`;

export const SPIRIT_APPENDAGE_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uPhase;
  uniform float uElasticity;
  uniform float uSingPulse;
  uniform float uKind; // 0 = tentacle, 1 = wing

  varying vec2 vUv;
  varying float vTip;

  void main() {
    vUv = uv;
    vec3 pos = position;

    if (uKind < 0.5) {
      // Sinuous jellyfish tentacle wave growing toward tip (uv.y = 0 at top, 1 at tip)
      float tip = clamp(-pos.y, 0.0, 1.5);
      vTip = clamp(tip / 1.2, 0.0, 1.0);
      float swayAmp = (0.12 + 0.12 * uElasticity + 0.08 * uSingPulse) * vTip * vTip;
      pos.x += sin(uTime * 3.8 + uPhase + tip * 5.2) * swayAmp;
      pos.z += cos(uTime * 3.2 + uPhase * 1.3 + tip * 4.5) * swayAmp;
    } else {
      // Translucent Aether Wing organic butterfly flap
      float span = abs(pos.x);
      vTip = clamp(span / 1.2, 0.0, 1.0);
      float flap = sin(uTime * (4.2 + uSingPulse * 3.0) + uPhase) * (0.34 + 0.14 * uElasticity);
      float side = sign(pos.x);
      float angle = flap * side;
      float c = cos(angle);
      float s = sin(angle);
      float nx = pos.x * c - pos.z * s;
      float nz = pos.x * s + pos.z * c;
      pos.x = nx;
      pos.z = nz + sin(uTime * 4.2 + uPhase - span * 2.5) * 0.08 * vTip;
    }

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

export const SPIRIT_APPENDAGE_FRAG = /* glsl */ `
  uniform vec3 uColorBody;
  uniform vec3 uColorRim;
  uniform float uSingPulse;
  uniform float uBrilliance;

  varying vec2 vUv;
  varying float vTip;

  void main() {
    vec3 col = mix(uColorBody, uColorRim, vTip * 0.75 + 0.25);
    col = mix(col, vec3(1.0, 0.96, 0.9), pow(vTip, 1.8) * 0.35);
    col *= (1.15 + 0.65 * uBrilliance + uSingPulse * 0.95);
    float edgeFade = smoothstep(1.0, 0.06, vTip) * 0.82 + 0.18;
    float alpha = clamp((0.48 + 0.36 * vTip + uSingPulse * 0.25) * edgeFade, 0.12, 0.92);
    gl_FragColor = vec4(col, alpha);
  }
`;
