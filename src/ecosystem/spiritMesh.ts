import * as THREE from 'three';
import type { MoodKey, PaletteConfig, SpiritTier } from '../types';
import { TIER_META } from '../config/palettes';
import {
  SPIRIT_APPENDAGE_FRAG,
  SPIRIT_APPENDAGE_VERT,
  SPIRIT_BODY_FRAG,
  SPIRIT_BODY_VERT
} from '../shaders/spiritShaders';

/** Shared procedural geometries reused across all 96 spirits for high FPS */
class SpiritGeometryCache {
  readonly body = new THREE.SphereGeometry(1, 28, 22);
  readonly eyeBall = new THREE.SphereGeometry(0.115, 12, 10);
  readonly catchlight = new THREE.SphereGeometry(0.042, 8, 8);
  readonly cheek = new THREE.SphereGeometry(0.095, 10, 8);
  readonly sproutBead = new THREE.SphereGeometry(0.16, 12, 10);
  readonly sproutStem = new THREE.CylinderGeometry(0.032, 0.048, 0.45, 8);
  readonly nucleus = new THREE.OctahedronGeometry(0.46, 0);
  readonly halo = new THREE.TorusGeometry(0.62, 0.032, 10, 36);
  readonly astroRingA = new THREE.TorusGeometry(1.18, 0.026, 10, 48);
  readonly astroRingB = new THREE.TorusGeometry(1.38, 0.02, 10, 48);
  readonly pearl = new THREE.SphereGeometry(0.09, 10, 8);
  readonly hitSphere = new THREE.SphereGeometry(1.25, 10, 8);
  readonly tentacle: THREE.BufferGeometry;
  readonly wingLeft: THREE.BufferGeometry;
  readonly wingRight: THREE.BufferGeometry;

  constructor() {
    // Tapered organic jellyfish tentacle pointing downward along -Y
    const tent = new THREE.CylinderGeometry(0.068, 0.012, 1.25, 7, 12, true);
    tent.translate(0, -0.625, 0);
    this.tentacle = tent;

    // Sculpted fairy/butterfly wing shape
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.1);
    shape.bezierCurveTo(0.45, 0.85, 1.25, 0.92, 1.32, 0.36);
    shape.bezierCurveTo(1.36, -0.05, 0.85, -0.35, 0.48, -0.28);
    shape.bezierCurveTo(0.85, -0.45, 0.92, -0.82, 0.44, -0.86);
    shape.bezierCurveTo(0.18, -0.88, 0.04, -0.45, 0, -0.22);
    shape.closePath();

    const rightWing = new THREE.ShapeGeometry(shape, 14);
    this.wingRight = rightWing;

    const leftWing = rightWing.clone();
    leftWing.scale(-1, 1, 1);
    this.wingLeft = leftWing;
  }
}

let sharedGeo: SpiritGeometryCache | null = null;
function getGeo(): SpiritGeometryCache {
  if (!sharedGeo) sharedGeo = new SpiritGeometryCache();
  return sharedGeo;
}

const eyeBlackMat = new THREE.MeshStandardMaterial({
  color: 0x0b0e18,
  roughness: 0.12,
  metalness: 0.25
});
const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const hitInvisibleMat = new THREE.MeshBasicMaterial({ visible: false });

export interface SpiritRig {
  group: THREE.Group;
  bodyMat: THREE.ShaderMaterial;
  appendageMat: THREE.ShaderMaterial | null;
  coreMat: THREE.MeshBasicMaterial | null;
  ringMats: THREE.MeshBasicMaterial[];
  cheekMat: THREE.MeshBasicMaterial;
  eyeLeftGroup: THREE.Group;
  eyeRightGroup: THREE.Group;
  innerCore: THREE.Mesh | null;
  astroGroup: THREE.Group | null;
  hitMesh: THREE.Mesh;
  dispose: () => void;
}

export function createSpiritRig(
  spiritId: number,
  tier: SpiritTier,
  palette: PaletteConfig,
  phase: number
): SpiritRig {
  const geo = getGeo();
  const colors = palette.tierColors[tier];
  const group = new THREE.Group();
  const baseScale = TIER_META[tier].baseScale;
  group.scale.setScalar(baseScale);

  const bodyMat = new THREE.ShaderMaterial({
    vertexShader: SPIRIT_BODY_VERT,
    fragmentShader: SPIRIT_BODY_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uPhase: { value: phase },
      uSquish: { value: 0 },
      uWobble: { value: 0 },
      uSingPulse: { value: 0 },
      uElasticity: { value: 0.8 },
      uTier: { value: tier },
      uHover: { value: 0 },
      uFuseReady: { value: 0 },
      uBrilliance: { value: 0.85 },
      uVelocity: { value: new THREE.Vector3() },
      uColorCore: { value: new THREE.Color(colors.core) },
      uColorBody: { value: new THREE.Color(colors.body) },
      uColorRim: { value: new THREE.Color(colors.rim) }
    }
  });

  const bodyMesh = new THREE.Mesh(geo.body, bodyMat);
  bodyMesh.renderOrder = 3;
  group.add(bodyMesh);

  // Invisible hit sphere for effortless raycast click/drag
  const hitMesh = new THREE.Mesh(geo.hitSphere, hitInvisibleMat);
  hitMesh.userData.spiritId = spiritId;
  group.add(hitMesh);

  // Inner luminous nucleus for warm bioluminescent depth
  const coreMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(colors.core),
    transparent: true,
    opacity: tier === 4 ? 0.92 : 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const innerCore = new THREE.Mesh(geo.nucleus, coreMat);
  innerCore.scale.setScalar(tier === 4 ? 1.0 : 0.58);
  innerCore.position.y = tier === 2 ? 0.08 : 0.0;
  innerCore.renderOrder = 2;
  group.add(innerCore);

  // Expressive 3D Eyes + Rosy Glowing Cheeks (facing +Z)
  const faceZ = tier === 1 ? 0.78 : tier === 2 ? 0.92 : tier === 3 ? 0.8 : 0.86;
  const eyeY = tier === 1 ? 0.14 : tier === 2 ? 0.16 : tier === 3 ? 0.24 : 0.12;
  const eyeSpacing = tier === 1 ? 0.28 : tier === 2 ? 0.34 : 0.29;
  const eyeScale = tier === 1 ? 0.82 : tier === 2 ? 1.05 : tier === 3 ? 0.92 : 0.88;

  const makeEye = (side: -1 | 1): THREE.Group => {
    const eg = new THREE.Group();
    eg.position.set(side * eyeSpacing, eyeY, faceZ);
    eg.scale.setScalar(eyeScale);
    const ball = new THREE.Mesh(geo.eyeBall, eyeBlackMat);
    const catch1 = new THREE.Mesh(geo.catchlight, catchlightMat);
    catch1.position.set(0.036, 0.045, 0.095);
    const catch2 = new THREE.Mesh(geo.catchlight, catchlightMat);
    catch2.scale.setScalar(0.5);
    catch2.position.set(-0.035, -0.03, 0.095);
    eg.add(ball, catch1, catch2);
    return eg;
  };

  const eyeLeftGroup = makeEye(-1);
  const eyeRightGroup = makeEye(1);
  group.add(eyeLeftGroup, eyeRightGroup);

  const cheekMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(colors.core).lerp(new THREE.Color('#ff8bb5'), 0.48),
    transparent: true,
    opacity: 0.42,
    depthWrite: false
  });
  const cheekL = new THREE.Mesh(geo.cheek, cheekMat);
  cheekL.scale.set(1.3, 0.65, 0.5);
  cheekL.position.set(-eyeSpacing * 1.48, eyeY - 0.16, faceZ - 0.06);
  const cheekR = cheekL.clone();
  cheekR.position.x = eyeSpacing * 1.48;
  group.add(cheekL, cheekR);

  let appendageMat: THREE.ShaderMaterial | null = null;
  const ringMats: THREE.MeshBasicMaterial[] = [];
  let astroGroup: THREE.Group | null = null;

  if (tier === 1) {
    // Tier 1 Spore: adorable glowing dew-sprout antenna on crown
    const stemMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colors.rim),
      transparent: true,
      opacity: 0.72
    });
    const stem = new THREE.Mesh(geo.sproutStem, stemMat);
    stem.position.set(0, 1.12, 0);
    stem.rotation.z = 0.12;
    const bead = new THREE.Mesh(geo.sproutBead, coreMat);
    bead.position.set(-0.04, 1.38, 0);
    ringMats.push(stemMat);
    group.add(stem, bead);
  } else if (tier === 2) {
    // Tier 2 Mochi Jelly: 4 waving bioluminescent tentacles under bell
    appendageMat = new THREE.ShaderMaterial({
      vertexShader: SPIRIT_APPENDAGE_VERT,
      fragmentShader: SPIRIT_APPENDAGE_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPhase: { value: phase },
        uElasticity: { value: 0.8 },
        uSingPulse: { value: 0 },
        uBrilliance: { value: 0.85 },
        uKind: { value: 0 },
        uColorBody: { value: new THREE.Color(colors.body) },
        uColorRim: { value: new THREE.Color(colors.rim) }
      }
    });

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
      const tent = new THREE.Mesh(geo.tentacle, appendageMat);
      tent.position.set(Math.cos(a) * 0.42, -0.58, Math.sin(a) * 0.42);
      tent.rotation.y = a;
      tent.scale.setScalar(0.85 + (i % 2) * 0.22);
      group.add(tent);
    }
  } else if (tier === 3) {
    // Tier 3 Aether Wing: translucent flapping iridescent wings + golden halo
    appendageMat = new THREE.ShaderMaterial({
      vertexShader: SPIRIT_APPENDAGE_VERT,
      fragmentShader: SPIRIT_APPENDAGE_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPhase: { value: phase },
        uElasticity: { value: 0.8 },
        uSingPulse: { value: 0 },
        uBrilliance: { value: 0.85 },
        uKind: { value: 1 },
        uColorBody: { value: new THREE.Color(colors.body) },
        uColorRim: { value: new THREE.Color(colors.rim) }
      }
    });

    const wingL = new THREE.Mesh(geo.wingLeft, appendageMat);
    wingL.position.set(-0.34, 0.14, -0.18);
    wingL.scale.setScalar(1.36);
    const wingR = new THREE.Mesh(geo.wingRight, appendageMat);
    wingR.position.set(0.34, 0.14, -0.18);
    wingR.scale.setScalar(1.36);
    group.add(wingL, wingR);

    const haloMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colors.rim),
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    ringMats.push(haloMat);
    const halo = new THREE.Mesh(geo.halo, haloMat);
    halo.position.set(0, 1.38, 0);
    halo.rotation.x = Math.PI * 0.46;
    group.add(halo);
  } else {
    // Tier 4 Resonance Core: twin rotating astrolabe rings + 3 orbiting pearls
    astroGroup = new THREE.Group();
    const ringMatA = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colors.body),
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ringMatB = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colors.rim),
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    ringMats.push(ringMatA, ringMatB);

    const ringA = new THREE.Mesh(geo.astroRingA, ringMatA);
    ringA.rotation.set(Math.PI * 0.35, 0.3, 0);
    const ringB = new THREE.Mesh(geo.astroRingB, ringMatB);
    ringB.rotation.set(-Math.PI * 0.38, 0.6, 0.4);
    astroGroup.add(ringA, ringB);

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const p = new THREE.Mesh(geo.pearl, coreMat);
      p.position.set(Math.cos(a) * 1.38, Math.sin(a) * 0.45, Math.sin(a) * 1.12);
      astroGroup.add(p);
    }
    group.add(astroGroup);
  }

  return {
    group,
    bodyMat,
    appendageMat,
    coreMat,
    ringMats,
    cheekMat,
    eyeLeftGroup,
    eyeRightGroup,
    innerCore,
    astroGroup,
    hitMesh,
    dispose: () => {
      bodyMat.dispose();
      appendageMat?.dispose();
      coreMat.dispose();
      cheekMat.dispose();
      ringMats.forEach((m) => m.dispose());
    }
  };
}

export function applyPaletteToSpiritRig(
  rig: SpiritRig,
  tier: SpiritTier,
  palette: PaletteConfig
): void {
  const c = palette.tierColors[tier];
  rig.bodyMat.uniforms.uColorCore.value.set(c.core);
  rig.bodyMat.uniforms.uColorBody.value.set(c.body);
  rig.bodyMat.uniforms.uColorRim.value.set(c.rim);
  if (rig.appendageMat) {
    rig.appendageMat.uniforms.uColorBody.value.set(c.body);
    rig.appendageMat.uniforms.uColorRim.value.set(c.rim);
  }
  if (rig.coreMat) {
    rig.coreMat.color.set(c.core);
  }
  rig.ringMats.forEach((m, idx) => {
    m.color.set(idx % 2 === 0 ? c.rim : c.body);
  });
  rig.cheekMat.color.set(c.core).lerp(new THREE.Color('#ff85b3'), 0.48);
}

export function updateSpiritEyes(
  rig: SpiritRig,
  tier: SpiritTier,
  mood: MoodKey,
  blinkAmt: number,
  lookX: number,
  lookY: number,
  singPulse: number
): void {
  const baseScale = tier === 1 ? 0.82 : tier === 2 ? 1.05 : tier === 3 ? 0.92 : 0.88;
  let sy = baseScale * (1.0 - blinkAmt * 0.88);
  let sx = baseScale;

  if (mood === 'joyful') {
    sy *= 0.48 + singPulse * 0.16;
    sx *= 1.18;
    rig.cheekMat.opacity = 0.68 + singPulse * 0.2;
  } else if (mood === 'serene') {
    sy *= 0.66;
    rig.cheekMat.opacity = 0.34;
  } else {
    sy *= 1.0 + singPulse * 0.14;
    rig.cheekMat.opacity = 0.44 + singPulse * 0.25;
  }

  const faceZ = tier === 1 ? 0.78 : tier === 2 ? 0.92 : tier === 3 ? 0.8 : 0.86;
  const eyeY = tier === 1 ? 0.14 : tier === 2 ? 0.16 : tier === 3 ? 0.24 : 0.12;
  const eyeSpacing = tier === 1 ? 0.28 : tier === 2 ? 0.34 : 0.29;

  const ox = THREE.MathUtils.clamp(lookX, -1, 1) * 0.055;
  const oy = THREE.MathUtils.clamp(lookY, -1, 1) * 0.045;

  rig.eyeLeftGroup.scale.set(sx, Math.max(0.08, sy), baseScale);
  rig.eyeRightGroup.scale.set(sx, Math.max(0.08, sy), baseScale);
  rig.eyeLeftGroup.position.set(-eyeSpacing + ox, eyeY + oy, faceZ);
  rig.eyeRightGroup.position.set(eyeSpacing + ox, eyeY + oy, faceZ);
}
