import * as THREE from 'three';
import type { PaletteConfig, SpiritTier } from '../types';
import { TIER_META } from '../config/palettes';
import { CHARACTER_SPRITE_FRAG, CHARACTER_SPRITE_VERT } from '../shaders/spiritShaders';

const INFINITY_STONE_COLORS = [
  '#38bdf8', // Space Blue
  '#facc15', // Mind Yellow
  '#f43f5e', // Reality Red
  '#a855f7', // Power Purple
  '#34d399', // Time Green
  '#fb923c'  // Soul Orange
];

class CharacterGeoCache {
  readonly quad = new THREE.PlaneGeometry(1.0, 1.0, 16, 16);
  readonly hitSphere = new THREE.SphereGeometry(0.62, 10, 8);
  readonly stoneGem = new THREE.OctahedronGeometry(0.068, 0);
  readonly haloRing = new THREE.TorusGeometry(0.58, 0.014, 8, 42);
  readonly zakoRing = new THREE.TorusGeometry(0.46, 0.011, 8, 32);
}

let sharedGeo: CharacterGeoCache | null = null;
function getGeo(): CharacterGeoCache {
  if (!sharedGeo) sharedGeo = new CharacterGeoCache();
  return sharedGeo;
}

const hitInvisibleMat = new THREE.MeshBasicMaterial({ visible: false });

export interface SpiritRig {
  group: THREE.Group;
  bodyMat: THREE.ShaderMaterial;
  propGroup: THREE.Group | null;
  propMats: THREE.MeshBasicMaterial[];
  hitMesh: THREE.Mesh;
  dispose: () => void;
}

export function createSpiritRig(
  spiritId: number,
  tier: SpiritTier,
  palette: PaletteConfig,
  texture: THREE.Texture,
  phase: number
): SpiritRig {
  const geo = getGeo();
  const colors = palette.tierColors[tier];
  const meta = TIER_META[tier];
  const group = new THREE.Group();
  group.scale.setScalar(meta.baseScale);

  const bodyMat = new THREE.ShaderMaterial({
    vertexShader: CHARACTER_SPRITE_VERT,
    fragmentShader: CHARACTER_SPRITE_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMap: { value: texture },
      uTime: { value: 0 },
      uPhase: { value: phase },
      uSquish: { value: 0 },
      uWobble: { value: 0 },
      uSingPulse: { value: 0 },
      uElasticity: { value: 0.82 },
      uBrilliance: { value: 0.88 },
      uHover: { value: 0 },
      uFuseReady: { value: 0 },
      uFaction: { value: meta.faction === 'thanos' ? 1.0 : 0.0 },
      uRage: { value: 0 },
      uDust: { value: 0 },
      uMood: { value: 0 },
      uTempo: { value: 1.0 },
      uColorCore: { value: new THREE.Color(colors.core) },
      uColorRim: { value: new THREE.Color(colors.rim) }
    }
  });

  const quadMesh = new THREE.Mesh(geo.quad, bodyMat);
  quadMesh.renderOrder = 4 + tier;
  group.add(quadMesh);

  const hitMesh = new THREE.Mesh(geo.hitSphere, hitInvisibleMat);
  hitMesh.userData.spiritId = spiritId;
  group.add(hitMesh);

  let propGroup: THREE.Group | null = null;
  const propMats: THREE.MeshBasicMaterial[] = [];

  if (tier === 2) {
    // Tier 2 Zako Raccoon: cheeky spinning neon party halo ring behind
    propGroup = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colors.body),
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    propMats.push(ringMat);
    const ring = new THREE.Mesh(geo.zakoRing, ringMat);
    ring.position.z = -0.06;
    propGroup.add(ring);
    group.add(propGroup);
  } else if (tier === 3) {
    // Tier 3 Salty Thanos: crimson rage aura ring that intensifies as rage rises
    propGroup = new THREE.Group();
    const rageMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ff4d6d'),
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    propMats.push(rageMat);
    const ring = new THREE.Mesh(geo.haloRing, rageMat);
    ring.scale.setScalar(0.92);
    ring.position.z = -0.06;
    propGroup.add(ring);
    group.add(propGroup);
  } else if (tier === 4) {
    // Tier 4 Infinity Snap Thanos: iconic spinning 6-Infinity-Stone golden ring!
    propGroup = new THREE.Group();
    const goldMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffd166'),
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    propMats.push(goldMat);
    const halo = new THREE.Mesh(geo.haloRing, goldMat);
    halo.position.z = -0.05;
    propGroup.add(halo);

    INFINITY_STONE_COLORS.forEach((hex, idx) => {
      const angle = (idx / 6) * Math.PI * 2;
      const gMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(hex),
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      propMats.push(gMat);
      const gem = new THREE.Mesh(geo.stoneGem, gMat);
      gem.position.set(Math.cos(angle) * 0.58, Math.sin(angle) * 0.58, -0.03);
      gem.scale.set(0.85, 1.35, 0.85);
      propGroup!.add(gem);
    });
    group.add(propGroup);
  }

  return {
    group,
    bodyMat,
    propGroup,
    propMats,
    hitMesh,
    dispose: () => {
      bodyMat.dispose();
      propMats.forEach((m) => m.dispose());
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
  rig.bodyMat.uniforms.uColorRim.value.set(c.rim);
  if (tier === 2 && rig.propMats[0]) {
    rig.propMats[0].color.set(c.body);
  }
}
