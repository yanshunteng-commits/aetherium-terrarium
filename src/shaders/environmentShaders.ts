/**
 * Custom GLSL shaders for the Bioluminescent Terrarium stage:
 * - Starry Aurora Sky Dome
 * - Obsidian Mirror Lake with 8 concurrent live interactive ripples
 * - Blown-Glass Refractive Crystal Terrarium Dome
 * - Twinkling Bioluminescent Canopy Foliage Particles
 */

export const AURORA_DOME_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const AURORA_DOME_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uBgBottom;
  uniform vec3 uBgTop;
  uniform vec3 uAuroraA;
  uniform vec3 uAuroraB;
  uniform vec3 uAuroraC;
  uniform float uBrilliance;
  uniform float uMicEnergy;

  varying vec3 vWorldDir;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(uBgBottom, uBgTop, smoothstep(0.32, 0.92, h));

    // Ethereal aurora curtains in upper hemisphere
    if (dir.y > -0.05) {
      float angle = atan(dir.z, dir.x);
      float band1 = sin(angle * 2.0 + uTime * 0.14 + noise(vec2(angle * 1.4, uTime * 0.08)) * 3.0);
      float band2 = cos(angle * 3.0 - uTime * 0.11 + noise(vec2(angle * 2.2, uTime * 0.06)) * 2.5);

      float curtain1 = exp(-pow((dir.y - (0.28 + band1 * 0.14)) * 5.2, 2.0));
      float curtain2 = exp(-pow((dir.y - (0.44 + band2 * 0.16)) * 4.6, 2.0));

      float shimmer = 0.65 + 0.35 * noise(vec2(angle * 6.0 + uTime * 0.22, dir.y * 8.0));
      float energyBoost = 0.72 + 0.52 * uBrilliance + uMicEnergy * 0.65;

      col += uAuroraA * curtain1 * shimmer * 0.24 * energyBoost;
      col += uAuroraB * curtain2 * (1.0 - shimmer * 0.4) * 0.22 * energyBoost;
      col += uAuroraC * curtain1 * curtain2 * 0.26 * energyBoost;
    }

    // Horizon luminous mist ring
    float horizon = exp(-pow(dir.y * 7.5, 2.0));
    col += mix(uAuroraA, uAuroraB, 0.5) * horizon * (0.09 + 0.08 * uBrilliance);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export const MIRROR_LAKE_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const MIRROR_LAKE_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uLakeTint;
  uniform vec3 uAuroraA;
  uniform vec3 uAuroraC;
  uniform float uBrilliance;
  uniform vec4 uRipples[8]; // xy = world xz, z = birthTime, w = intensity

  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vec2 p = vWorldPos.xz;
    float r = length(p);

    // Radial falloff into abyssal horizon
    float diskFade = smoothstep(32.0, 2.5, r);

    // Subtle concentric obsidian mirror sheen + tree reflection glow
    float centerPool = exp(-r * r * 0.075) * (0.48 + 0.42 * uBrilliance);
    float ringHalo = exp(-pow((r - 3.65) * 2.8, 2.0)) * 0.32;
    float outerRing = exp(-pow((r - 5.1) * 4.0, 2.0)) * 0.16;

    // Gentle water caustics
    float caustic = sin(p.x * 2.1 + uTime * 0.9) * cos(p.y * 2.1 - uTime * 0.75) * 0.04;

    vec3 col = uLakeTint * (0.45 + centerPool * 0.9);
    col += uAuroraA * (centerPool * 0.55 + ringHalo * 0.75 + caustic * centerPool);
    col += uAuroraC * (exp(-r * r * 0.22) * 0.4 + outerRing * 0.8);

    // Live interactive water ripples
    float rippleGlow = 0.0;
    for (int i = 0; i < 8; i++) {
      vec4 rp = uRipples[i];
      float age = uTime - rp.z;
      if (age > 0.0 && age < 3.6 && rp.w > 0.01) {
        float d = length(p - rp.xy);
        float radius = age * 2.35;
        float envelope = exp(-age * 0.95) * rp.w;
        float wave = exp(-pow((d - radius) * 3.8, 2.0)) * sin((d - radius) * 14.0) * 0.5 +
                     exp(-pow((d - radius) * 4.5, 2.0));
        rippleGlow += max(0.0, wave) * envelope;
      }
    }

    col += mix(uAuroraA, vec3(1.0, 0.97, 0.88), 0.55) * rippleGlow * (0.65 + 0.4 * uBrilliance);

    float alpha = clamp(diskFade * (0.72 + centerPool * 0.22 + rippleGlow * 0.28), 0.0, 0.94);
    gl_FragColor = vec4(col, alpha);
  }
`;

export const CRYSTAL_DOME_VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;
  void main() {
    vLocalPos = position;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const CRYSTAL_DOME_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uRimColor;
  uniform vec3 uAccentColor;
  uniform float uBrilliance;
  uniform float uOpacity;

  varying vec3 vNormal;
  varying vec3 vViewPos;
  varying vec3 vLocalPos;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(vViewPos);
    float ndv = abs(dot(N, V));

    // Delicate blown-glass Fresnel rim + subtle prismatic sheen
    float fresnel = pow(1.0 - ndv, 3.2);
    float meridian = pow(0.5 + 0.5 * sin(atan(vLocalPos.z, vLocalPos.x) * 6.0 + uTime * 0.2), 8.0) * 0.14;

    // Specular gallery dome highlight
    vec3 L = normalize(vec3(-0.45, 0.85, 0.55));
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 80.0) * 0.55;

    // Chromatic glass refraction hint near rim
    float prism = 0.5 + 0.5 * sin(vLocalPos.y * 1.4 - uTime * 0.5);
    vec3 col = mix(uRimColor, uAccentColor, prism * 0.45) * (fresnel * 1.25 + meridian);
    col += vec3(1.0) * spec;

    // Fade cleanly near base rim
    float baseRim = exp(-pow((vLocalPos.y + 0.15) * 4.0, 2.0)) * 0.35;
    col += uRimColor * baseRim;

    float alpha = clamp((fresnel * 0.34 + spec * 0.45 + meridian * 0.16 + baseRim * 0.3) * uOpacity * (0.7 + 0.4 * uBrilliance), 0.0, 0.62);
    gl_FragColor = vec4(col, alpha);
  }
`;

export const FOLIAGE_POINTS_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aMix;
  attribute float aTier;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uBreeze;
  uniform float uWavePulse;
  uniform float uBrilliance;
  uniform float uReflection;

  varying float vMix;
  varying float vTwinkle;
  varying float vTier;

  void main() {
    vec3 pos = position;

    // Gentle breathing + breeze sway
    float heightNorm = clamp(pos.y / 7.5, 0.0, 1.0);
    float sway = sin(uTime * 1.4 + aPhase + pos.y * 0.65) * (0.045 + uBreeze * 0.38) * heightNorm;
    pos.x += sway;
    pos.z += cos(uTime * 1.15 + aPhase * 1.2) * (0.035 + uBreeze * 0.24) * heightNorm;

    // Audio / harmonic wave traveling up the world tree
    float wave = exp(-pow((heightNorm - fract(uTime * 0.22)) * 5.5, 2.0)) * uWavePulse;
    pos.xz *= 1.0 + wave * 0.07;

    if (uReflection > 0.5) {
      pos.y = -pos.y - 0.06;
    }

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float twinkle = 0.62 + 0.38 * sin(uTime * 2.6 + aPhase * 3.1);
    vTwinkle = twinkle + wave * 0.9;
    vMix = aMix;
    vTier = aTier;

    float sizeScale = aSize * (0.82 + 0.42 * twinkle + wave * 0.55) * (0.75 + 0.45 * uBrilliance);
    gl_PointSize = clamp(sizeScale * uPixelRatio * (185.0 / max(1.5, -mvPos.z)), 1.2, 34.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const FOLIAGE_POINTS_FRAG = /* glsl */ `
  uniform vec3 uColorBase;
  uniform vec3 uColorTip;
  uniform vec3 uColorAccent;
  uniform float uReflection;

  varying float vMix;
  varying float vTwinkle;
  varying float vTier;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float soft = pow(1.0 - d * 2.0, 2.1);
    float core = exp(-d * d * 28.0);

    vec3 col = mix(uColorBase, uColorTip, vMix);
    col = mix(col, uColorAccent, smoothstep(0.68, 1.0, vTier) * 0.72);
    col += vec3(1.0, 0.97, 0.9) * core * 0.65;
    col *= (0.72 + 0.42 * vTwinkle);

    float alpha = soft * (uReflection > 0.5 ? 0.28 : 0.86);
    gl_FragColor = vec4(col, alpha);
  }
`;
