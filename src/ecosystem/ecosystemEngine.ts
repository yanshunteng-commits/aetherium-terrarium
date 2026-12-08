import * as THREE from 'three';
import type { AppState, PaletteConfig, SpatialMode, SpiritTier } from '../types';
import {
  DUST_FAREWELL_LINES,
  THANOS_RAGE_LINES,
  TIER_META,
  ZAKO_TAUNT_LINES
} from '../config/palettes';
import { applyPaletteToSpiritRig, createSpiritRig, type SpiritRig } from './spiritMesh';
import type { SpriteTextureBank } from './spriteTextures';
import { SpeechBubbleSystem } from '../scene/speechBubbles';

export const MAX_SPIRITS = 96;
const TREE_HEIGHT = 7.0;
const TREE_BASE_Y = 0.52;
const DOME_RADIUS = 4.9;

export interface SpiritAgent {
  id: number;
  tier: SpiritTier;
  rig: SpiritRig;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  phase: number;
  slotIndex: number;
  squish: number;
  squishVel: number;
  wobble: number;
  singPulse: number;
  hover: number;
  fuseReady: number;
  scaleAnim: number;
  lastSingTime: number;
  dropping: boolean;
  dusting: boolean;
  dustProgress: number;
}

interface BurstParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  color: THREE.Color;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  maxScale: number;
}

export interface EcosystemCallbacks {
  onPlayNote: (tier: SpiritTier, heightNorm: number, velocity: number, pan: number) => void;
  onTauntChirp: (pan: number, forceVoice?: boolean) => void;
  onThanosRageVoice: (pan: number, forceVoice?: boolean) => void;
  onFusionSound: (newTier: SpiritTier) => void;
  onInfinitySnapAudio: () => void;
  onBeatPulse: () => void;
  onSplashRipple: (x: number, z: number, intensity: number) => void;
  onCountsChanged: (counts: [number, number, number, number], totalFusions: number) => void;
  onRageChanged: (rage: number, snapCount: number, dustingActive: boolean) => void;
  onSnapFlash: () => void;
  onToast: (msg: string) => void;
}

export class EcosystemEngine {
  readonly group = new THREE.Group();
  readonly spirits: SpiritAgent[] = [];
  readonly bubbles = new SpeechBubbleSystem();

  private nextId = 1;
  private palette: PaletteConfig;
  private textureBank: SpriteTextureBank;
  private callbacks: EcosystemCallbacks;

  // Dragging & Magnetic Fusion / Face-Taunt Tether
  private draggedSpirit: SpiritAgent | null = null;
  private interactionTarget: SpiritAgent | null = null;
  private interactionKind: 'none' | 'fuse' | 'taunt' = 'none';
  private hoveredSpiritId: number | null = null;
  private tetherLine: THREE.Line;
  private tetherGeom: THREE.BufferGeometry;
  private tetherMat: THREE.LineBasicMaterial;

  // Orbit Mode Sequencer Sweep Beam
  private orbitBeamGroup = new THREE.Group();
  private orbitBeamAngle = 0;
  private orbitBeamMat: THREE.MeshBasicMaterial;

  // Transient stardust / Thanos ash bursts & shockwaves
  private bursts: BurstParticle[] = [];
  private burstPoints: THREE.Points;
  private burstPositions: Float32Array;
  private burstColors: Float32Array;
  private shockwaves: ShockwaveRing[] = [];
  private shockwaveGeo = new THREE.RingGeometry(0.18, 0.28, 48);

  // Rage & Infinity Snap state machine
  private rageLevel = 22; // 0..100
  private snapCount = 0;
  private dustingActive = false;
  private slowMoTimer = 0;

  private breezeVector = new THREE.Vector3();
  private totalFusions = 0;
  private lastBeatTime = 0;
  private lastAutoTauntTime = 0;
  private clockTime = 0;

  private readonly tmpV1 = new THREE.Vector3();
  private readonly tmpV2 = new THREE.Vector3();
  private readonly tmpSep = new THREE.Vector3();
  private readonly tmpCoh = new THREE.Vector3();

  constructor(
    palette: PaletteConfig,
    textureBank: SpriteTextureBank,
    callbacks: EcosystemCallbacks
  ) {
    this.palette = palette;
    this.textureBank = textureBank;
    this.callbacks = callbacks;

    this.group.add(this.bubbles.group);

    this.tetherGeom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3()
    ]);
    this.tetherMat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#ff66c4'),
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending
    });
    this.tetherLine = new THREE.Line(this.tetherGeom, this.tetherMat);
    this.tetherLine.visible = false;
    this.group.add(this.tetherLine);

    this.orbitBeamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(palette.auroraC),
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const beamGeo = new THREE.PlaneGeometry(4.5, 6.0);
    beamGeo.translate(2.25, 3.3, 0);
    this.orbitBeamGroup.add(new THREE.Mesh(beamGeo, this.orbitBeamMat));
    this.orbitBeamGroup.visible = false;
    this.group.add(this.orbitBeamGroup);

    const maxBursts = 680;
    this.burstPositions = new Float32Array(maxBursts * 3);
    this.burstColors = new Float32Array(maxBursts * 3);
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.BufferAttribute(this.burstPositions, 3));
    bGeo.setAttribute('color', new THREE.BufferAttribute(this.burstColors, 3));

    const sparkCanvas = document.createElement('canvas');
    sparkCanvas.width = 48;
    sparkCanvas.height = 48;
    const sctx = sparkCanvas.getContext('2d')!;
    const sg = sctx.createRadialGradient(24, 24, 1, 24, 24, 22);
    sg.addColorStop(0, 'rgba(255,255,255,1)');
    sg.addColorStop(0.35, 'rgba(255,255,255,0.78)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 48, 48);
    const sparkTex = new THREE.CanvasTexture(sparkCanvas);

    const bMat = new THREE.PointsMaterial({
      size: 0.32,
      map: sparkTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.burstPoints = new THREE.Points(bGeo, bMat);
    this.burstPoints.frustumCulled = false;
    this.group.add(this.burstPoints);
  }

  getHitMeshes(): THREE.Object3D[] {
    return this.spirits.filter((s) => !s.dusting).map((s) => s.rig.hitMesh);
  }

  getSpiritById(id: number): SpiritAgent | undefined {
    return this.spirits.find((s) => s.id === id && !s.dusting);
  }

  setPalette(palette: PaletteConfig): void {
    this.palette = palette;
    this.orbitBeamMat.color.set(palette.auroraC);
    for (const s of this.spirits) {
      applyPaletteToSpiritRig(s.rig, s.tier, palette);
    }
  }

  setHoveredSpirit(id: number | null): void {
    this.hoveredSpiritId = id;
  }

  applyBreeze(strength: number, dirX = 1, dirZ = 0.35): void {
    this.breezeVector.set(dirX * strength, strength * 0.25, dirZ * strength);
  }

  seedPopulation(counts: [number, number, number, number], mode: SpatialMode): void {
    this.clearAll();
    const tiers: SpiritTier[] = [1, 2, 3, 4];
    const totalEst = Math.max(24, counts.reduce((a, b) => a + b, 0));
    for (let ti = 0; ti < tiers.length; ti++) {
      const tier = tiers[ti];
      const n = Math.max(0, Math.min(48, counts[ti]));
      for (let i = 0; i < n; i++) {
        if (this.spirits.length >= MAX_SPIRITS) break;
        const slot = this.spirits.length;
        const pos = this.computeFormationSlot(slot, totalEst, tier, mode, 0);
        pos.x += (Math.random() - 0.5) * 0.35;
        pos.y += (Math.random() - 0.5) * 0.3;
        pos.z += (Math.random() - 0.5) * 0.35;
        this.spawnSpirit(tier, pos, false);
      }
    }
    this.emitCounts();
    this.emitRage();
  }

  clearAll(): void {
    for (const s of this.spirits) {
      this.group.remove(s.rig.group);
      s.rig.dispose();
    }
    this.spirits.length = 0;
    this.draggedSpirit = null;
    this.interactionTarget = null;
    this.interactionKind = 'none';
    this.tetherLine.visible = false;
  }

  spawnSpirit(tier: SpiritTier, pos: THREE.Vector3, fromDispenser = false): SpiritAgent | null {
    if (this.spirits.length >= MAX_SPIRITS) {
      const oldest = this.spirits.find((s) => s.tier === 1 && s !== this.draggedSpirit && !s.dusting);
      if (oldest) this.removeSpirit(oldest);
      else return null;
    }

    const id = this.nextId++;
    const phase = Math.random() * Math.PI * 2;
    const rig = createSpiritRig(id, tier, this.palette, this.textureBank.getTexture(tier), phase);
    rig.group.position.copy(pos);

    const agent: SpiritAgent = {
      id,
      tier,
      rig,
      position: pos.clone(),
      velocity: new THREE.Vector3(
        (Math.random() - 0.5) * 0.45,
        fromDispenser ? -2.4 : (Math.random() - 0.5) * 0.25,
        (Math.random() - 0.5) * 0.45
      ),
      phase,
      slotIndex: this.spirits.length,
      squish: fromDispenser ? -0.42 : 0.42,
      squishVel: 0,
      wobble: fromDispenser ? 1.0 : 0.65,
      singPulse: 0.9,
      hover: 0,
      fuseReady: 0,
      scaleAnim: fromDispenser ? 0.25 : 0.08,
      lastSingTime: -10,
      dropping: fromDispenser,
      dusting: false,
      dustProgress: 0
    };

    this.group.add(rig.group);
    this.spirits.push(agent);
    this.emitCounts();
    return agent;
  }

  dispenseFromNozzle(tier: SpiritTier = 1, bubbleText?: string): SpiritAgent | null {
    const startPos = new THREE.Vector3(
      (Math.random() - 0.5) * 0.28,
      TREE_BASE_Y + TREE_HEIGHT + 0.55,
      (Math.random() - 0.5) * 0.28
    );
    const agent = this.spawnSpirit(tier, startPos, true);
    if (agent) {
      this.spawnBurst(startPos, 16, this.palette.tierColors[tier].rim);
      this.callbacks.onPlayNote(tier, 0.85, 0.72, 0);
      if (bubbleText) {
        this.bubbles.spawn(startPos, bubbleText, 'zako');
      }
    }
    return agent;
  }

  addRage(delta: number, origin?: THREE.Vector3): void {
    if (this.dustingActive) return;
    this.rageLevel = THREE.MathUtils.clamp(this.rageLevel + delta, 0, 100);
    this.emitRage();

    if (this.rageLevel >= 100) {
      this.triggerInfinitySnap();
    } else if (delta >= 12 && origin && Math.random() < 0.7) {
      const line = THANOS_RAGE_LINES[Math.floor(Math.random() * THANOS_RAGE_LINES.length)];
      this.bubbles.spawn(origin, line, 'rage');
    }
  }

  /**
   * Iconic Thanos Infinity Snap climax:
   * 0.3s slow-motion vacuum hush -> 6-stone shockwave -> 50% raccoons disintegrate into ash
   * -> 3.2s later fresh cheeky raccoons respawn yelling "满血复活！闸口~闸口~♡"!
   */
  triggerInfinitySnap(): void {
    if (this.dustingActive) return;
    this.dustingActive = true;
    this.slowMoTimer = 0.32;
    this.rageLevel = 100;
    this.snapCount++;
    this.emitRage();

    this.callbacks.onInfinitySnapAudio();

    // Ensure at least one Infinity Thanos strikes a triumphant center flash
    const thanosList = this.spirits.filter((s) => TIER_META[s.tier].faction === 'thanos');
    const leader = thanosList[thanosList.length - 1];
    const snapOrigin = leader ? leader.position.clone() : new THREE.Vector3(0, 5.2, 0);
    this.bubbles.spawn(snapOrigin, '天命难违 · SNAP!!', 'snap');

    window.setTimeout(() => {
      this.callbacks.onSnapFlash();
      this.callbacks.onSplashRipple(0, 0, 1.8);

      // Six multicolored Infinity Stone shockwaves!
      const stoneColors = ['#ffd166', '#a855f7', '#38bdf8', '#f43f5e', '#34d399', '#fb923c'];
      stoneColors.forEach((col, i) => {
        window.setTimeout(() => {
          this.spawnShockwave(snapOrigin, col, 14.0 + i * 1.4);
        }, i * 55);
      });
      this.spawnBurst(snapOrigin, 95, '#ffd166');

      // Select EXACTLY 50% of living raccoons to turn into Thanos dust!
      const raccoons = this.spirits.filter(
        (s) => TIER_META[s.tier].faction === 'raccoon' && !s.dusting
      );
      const shuffled = [...raccoons].sort(() => Math.random() - 0.5);
      const halfCount = Math.max(1, Math.ceil(shuffled.length * 0.5));
      const doomed = shuffled.slice(0, halfCount);

      doomed.forEach((r, idx) => {
        r.dusting = true;
        r.dustProgress = 0.01;
        r.velocity.set(0.7 + Math.random() * 0.8, 0.9 + Math.random() * 0.7, (Math.random() - 0.5) * 0.8);
        if (idx < 4) {
          const bye = DUST_FAREWELL_LINES[idx % DUST_FAREWELL_LINES.length];
          this.bubbles.spawn(r.position, bye, 'dust');
        }
      });

      this.callbacks.onToast(`无限手套打响指！${doomed.length} 只小浣熊正在灰飞烟灭……`);

      // Reset rage smoothly after snap release
      this.rageLevel = 8;
      this.emitRage();

      // 3.2 seconds later: respawn a fresh cheeky raccoon squad!
      window.setTimeout(() => {
        this.dustingActive = false;
        this.emitRage();
        const respawnTotal = Math.min(10, Math.max(5, doomed.length));
        for (let k = 0; k < respawnTotal; k++) {
          window.setTimeout(() => {
            const tier: SpiritTier = k % 3 === 0 ? 2 : 1;
            this.dispenseFromNozzle(
              tier,
              k === 0 ? '复活啦！闸口~ 闸口~ ♡' : k === 2 ? '紫薯精就这？♡' : undefined
            );
          }, k * 140);
        }
        this.callbacks.onToast('小浣熊满血复活，继续贴脸输出「闸口~闸口~♡」！');
      }, 3200);
    }, 290);
  }

  pokeSpirit(spirit: SpiritAgent): void {
    spirit.squish = 0.58;
    spirit.squishVel = -2.6;
    spirit.wobble = 1.0;
    spirit.singPulse = 1.0;
    spirit.velocity.y += 1.45;
    spirit.velocity.x += (Math.random() - 0.5) * 1.0;
    spirit.velocity.z += (Math.random() - 0.5) * 1.0;

    const hNorm = THREE.MathUtils.clamp((spirit.position.y - TREE_BASE_Y) / TREE_HEIGHT, 0, 1);
    const pan = THREE.MathUtils.clamp(spirit.position.x / 4.0, -0.85, 0.85);
    const isRaccoon = TIER_META[spirit.tier].faction === 'raccoon';

    if (isRaccoon) {
      const line = ZAKO_TAUNT_LINES[Math.floor(Math.random() * ZAKO_TAUNT_LINES.length)];
      this.bubbles.spawn(spirit.position, line, 'zako');
      this.callbacks.onTauntChirp(pan, true);
      this.addRage(spirit.tier === 2 ? 9 : 6, spirit.position);
    } else {
      const line = THANOS_RAGE_LINES[Math.floor(Math.random() * THANOS_RAGE_LINES.length)];
      this.bubbles.spawn(spirit.position, line, 'rage');
      this.callbacks.onPlayNote(spirit.tier, hNorm, 0.95, pan);
      this.callbacks.onThanosRageVoice(pan, true);
      this.addRage(12, spirit.position);
    }

    this.spawnBurst(spirit.position, 18, this.palette.tierColors[spirit.tier].core);
    if (spirit.position.y < 2.0) {
      this.callbacks.onSplashRipple(spirit.position.x, spirit.position.z, 0.85);
    }
  }

  strumAlongPoint(worldPos: THREE.Vector3): void {
    for (const s of this.spirits) {
      if (s.dusting) continue;
      const d = s.position.distanceTo(worldPos);
      if (d < 1.55 && this.clockTime - s.lastSingTime > 0.28) {
        s.lastSingTime = this.clockTime;
        s.singPulse = 0.88;
        s.wobble = Math.max(s.wobble, 0.72);
        s.squish = 0.28;
        this.tmpV1.subVectors(s.position, worldPos).normalize();
        s.velocity.addScaledVector(this.tmpV1, 0.85);
        const hNorm = THREE.MathUtils.clamp((s.position.y - TREE_BASE_Y) / TREE_HEIGHT, 0, 1);
        const pan = THREE.MathUtils.clamp(s.position.x / 4.2, -0.85, 0.85);
        this.callbacks.onPlayNote(s.tier, hNorm, 0.56, pan);
      }
    }
  }

  /** Trigger full-tree "闸口闸口" dance wave + auto-fuse up to 2 pairs! */
  triggerHarmonicWave(autoFusePair = true): number {
    let fusedCount = 0;
    const ordered = [...this.spirits].filter((s) => !s.dusting).sort((a, b) => a.position.y - b.position.y);
    ordered.forEach((s, idx) => {
      const delayFactor = idx / Math.max(1, ordered.length);
      window.setTimeout(() => {
        if (!this.spirits.includes(s) || s.dusting) return;
        s.singPulse = 1.0;
        s.squish = 0.42;
        s.wobble = 0.95;
        s.velocity.y += 0.72;
        if (idx % 4 === 0) {
          const hNorm = THREE.MathUtils.clamp((s.position.y - TREE_BASE_Y) / TREE_HEIGHT, 0, 1);
          const pan = THREE.MathUtils.clamp(s.position.x / 4.0, -0.8, 0.8);
          this.callbacks.onPlayNote(s.tier, hNorm, 0.58, pan);
        }
        if (idx === Math.floor(ordered.length * 0.35)) {
          this.bubbles.spawn(s.position, '全场齐喊：闸口~ 闸口~ ♡', 'zako');
        }
      }, delayFactor * 900);
    });

    this.addRage(15);

    if (autoFusePair) {
      for (let attempt = 0; attempt < 2; attempt++) {
        const pair = this.findClosestFusiblePair();
        if (pair) {
          this.fuseSpirits(pair[0], pair[1]);
          fusedCount++;
        }
      }
    }
    return fusedCount;
  }

  triggerMicResonance(pitchNorm: number, energy: number): void {
    const targetY = TREE_BASE_Y + pitchNorm * TREE_HEIGHT;
    let triggered = 0;
    for (const s of this.spirits) {
      if (s.dusting) continue;
      if (Math.abs(s.position.y - targetY) < 1.45 && this.clockTime - s.lastSingTime > 0.35) {
        s.lastSingTime = this.clockTime;
        s.singPulse = Math.min(1, 0.75 + energy * 0.5);
        s.squish = 0.36;
        s.wobble = 0.88;
        s.velocity.y += 0.42 * energy;
        if (triggered === 0) {
          this.bubbles.spawn(s.position, '声控闸口~ ♡', 'zako');
          this.addRage(5);
        }
        if (triggered < 2) {
          const pan = THREE.MathUtils.clamp(s.position.x / 4.0, -0.85, 0.85);
          this.callbacks.onPlayNote(s.tier, pitchNorm, Math.min(0.8, 0.38 + energy * 0.45), pan);
          triggered++;
        }
      }
    }
  }

  startDrag(spirit: SpiritAgent): void {
    this.draggedSpirit = spirit;
    spirit.dropping = false;
    spirit.squish = -0.32;
    spirit.wobble = 0.65;
  }

  moveDrag(worldPos: THREE.Vector3): void {
    if (!this.draggedSpirit) return;
    const clamped = worldPos.clone();
    clamped.y = THREE.MathUtils.clamp(clamped.y, 0.45, TREE_BASE_Y + TREE_HEIGHT + 0.8);
    const radial = Math.hypot(clamped.x, clamped.z);
    if (radial > DOME_RADIUS - 0.35) {
      const s = (DOME_RADIUS - 0.35) / radial;
      clamped.x *= s;
      clamped.z *= s;
    }

    this.tmpV1.subVectors(clamped, this.draggedSpirit.position);
    this.draggedSpirit.velocity.copy(this.tmpV1).multiplyScalar(14);
    this.draggedSpirit.position.lerp(clamped, 0.45);
    this.draggedSpirit.squish = THREE.MathUtils.clamp(-this.tmpV1.length() * 0.85, -0.48, 0.25);

    const draggedFaction = TIER_META[this.draggedSpirit.tier].faction;

    // Look for either (1) Raccoon dragged near Thanos -> FACE TAUNT! or (2) Same-tier -> FUSION!
    let best: SpiritAgent | null = null;
    let bestKind: 'none' | 'fuse' | 'taunt' = 'none';
    let bestDist = 1.85;

    for (const other of this.spirits) {
      if (other === this.draggedSpirit || other.dusting) continue;
      const otherFaction = TIER_META[other.tier].faction;
      const canTaunt = draggedFaction === 'raccoon' && otherFaction === 'thanos';
      const canFuse = other.tier === this.draggedSpirit.tier && this.draggedSpirit.tier < 4;
      if (!canTaunt && !canFuse) continue;

      const d = other.position.distanceTo(this.draggedSpirit.position);
      if (d < bestDist) {
        bestDist = d;
        best = other;
        bestKind = canTaunt ? 'taunt' : 'fuse';
      }
    }

    this.interactionTarget = best;
    this.interactionKind = bestKind;

    if (best && bestDist < 0.92) {
      const source = this.draggedSpirit;
      const target = best;
      const kind = bestKind;
      this.draggedSpirit = null;
      this.interactionTarget = null;
      this.interactionKind = 'none';
      this.tetherLine.visible = false;

      if (kind === 'taunt') {
        this.performFaceTaunt(source, target);
      } else if (kind === 'fuse') {
        this.fuseSpirits(source, target);
      }
    }
  }

  endDrag(): boolean {
    if (!this.draggedSpirit) return false;
    let acted = false;
    if (this.interactionTarget && this.interactionKind !== 'none') {
      const d = this.interactionTarget.position.distanceTo(this.draggedSpirit.position);
      if (d < 1.65) {
        if (this.interactionKind === 'taunt') {
          this.performFaceTaunt(this.draggedSpirit, this.interactionTarget);
          acted = true;
        } else if (this.interactionKind === 'fuse') {
          this.fuseSpirits(this.draggedSpirit, this.interactionTarget);
          acted = true;
        }
      }
    }
    if (!acted && this.draggedSpirit) {
      this.draggedSpirit.squish = 0.34;
      this.draggedSpirit.wobble = 0.85;
    }
    this.draggedSpirit = null;
    this.interactionTarget = null;
    this.interactionKind = 'none';
    this.tetherLine.visible = false;
    return acted;
  }

  /** Hilarious face-to-face raccoon taunt against Thanos -> huge rage spike! */
  private performFaceTaunt(raccoon: SpiritAgent, thanos: SpiritAgent): void {
    // Bounce raccoon playfully away while Thanos jumps furiously
    const pushDir = new THREE.Vector3().subVectors(raccoon.position, thanos.position).normalize();
    raccoon.velocity.copy(pushDir).multiplyScalar(3.6);
    raccoon.velocity.y += 1.4;
    raccoon.squish = 0.56;
    raccoon.wobble = 1.1;

    thanos.squish = 0.62;
    thanos.wobble = 1.25;
    thanos.singPulse = 1.0;

    const line = ZAKO_TAUNT_LINES[Math.floor(Math.random() * ZAKO_TAUNT_LINES.length)];
    this.bubbles.spawn(raccoon.position, `贴脸暴击：${line}`, 'zako');
    this.spawnBurst(thanos.position, 32, '#ff4d6d');
    this.spawnShockwave(thanos.position, '#ff66c4', 4.8);
    const pan = THREE.MathUtils.clamp(raccoon.position.x / 4, -0.85, 0.85);
    this.callbacks.onTauntChirp(pan, true);
    window.setTimeout(() => {
      if (!this.dustingActive) this.callbacks.onThanosRageVoice(-pan * 0.5, true);
    }, 1300);
    this.addRage(24, thanos.position);
  }

  private findClosestFusiblePair(): [SpiritAgent, SpiritAgent] | null {
    let best: [SpiritAgent, SpiritAgent] | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.spirits.length; i++) {
      const a = this.spirits[i];
      if (a.tier >= 4 || a === this.draggedSpirit || a.dusting) continue;
      for (let j = i + 1; j < this.spirits.length; j++) {
        const b = this.spirits[j];
        if (b.tier !== a.tier || b === this.draggedSpirit || b.dusting) continue;
        const d = a.position.distanceTo(b.position);
        if (d < bestDist) {
          bestDist = d;
          best = [a, b];
        }
      }
    }
    return best;
  }

  private removeSpirit(spirit: SpiritAgent): void {
    const idx = this.spirits.indexOf(spirit);
    if (idx !== -1) {
      this.spirits.splice(idx, 1);
      this.group.remove(spirit.rig.group);
      spirit.rig.dispose();
    }
  }

  fuseSpirits(a: SpiritAgent, b: SpiritAgent): SpiritAgent | null {
    if (a.tier !== b.tier || a.tier >= 4) return null;
    const nextTier = (a.tier + 1) as SpiritTier;
    const mid = new THREE.Vector3().addVectors(a.position, b.position).multiplyScalar(0.5);

    this.removeSpirit(a);
    this.removeSpirit(b);

    const born = this.spawnSpirit(nextTier, mid, false);
    if (born) {
      born.squish = 0.62;
      born.wobble = 1.2;
      born.singPulse = 1.0;
      born.scaleAnim = 0.2;
    }

    this.totalFusions++;
    this.spawnBurst(mid, 46, this.palette.tierColors[nextTier].core);
    this.spawnShockwave(mid, this.palette.tierColors[nextTier].rim, 7.5);
    this.callbacks.onFusionSound(nextTier);
    this.callbacks.onSplashRipple(mid.x, mid.z, 1.35);

    const info = TIER_META[nextTier];
    this.bubbles.spawn(
      mid,
      nextTier >= 3 ? `进化！${info.nameZh}` : `升阶！${info.nameZh} ♡`,
      nextTier >= 3 ? 'rage' : 'zako'
    );
    this.emitCounts();
    return born;
  }

  private spawnBurst(origin: THREE.Vector3, count: number, hexColor: string): void {
    const baseCol = new THREE.Color(hexColor);
    for (let i = 0; i < count; i++) {
      if (this.bursts.length >= 680) this.bursts.shift();
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 1.2 + Math.random() * 3.0;
      this.bursts.push({
        pos: origin.clone(),
        vel: new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed + 0.7,
          Math.sin(phi) * Math.sin(theta) * speed
        ),
        life: 0,
        maxLife: 0.75 + Math.random() * 0.75,
        color: baseCol.clone().lerp(new THREE.Color('#ffffff'), Math.random() * 0.45)
      });
    }
  }

  private spawnShockwave(origin: THREE.Vector3, hexColor: string, maxScale = 7.5): void {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hexColor),
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.shockwaveGeo, mat);
    mesh.position.copy(origin);
    mesh.rotation.x = Math.PI * 0.5;
    this.group.add(mesh);
    this.shockwaves.push({ mesh, mat, age: 0, maxAge: 0.95, maxScale });
  }

  private computeFormationSlot(
    idx: number,
    total: number,
    tier: SpiritTier,
    mode: SpatialMode,
    time: number
  ): THREE.Vector3 {
    const u = (idx + 0.5) / Math.max(1, total);
    const goldenAngle = idx * 2.39996323;
    const out = new THREE.Vector3();

    if (mode === 'tree') {
      const tierBias = (tier - 1) * 0.16;
      const hNorm = THREE.MathUtils.clamp(u * 0.8 + tierBias * 0.45, 0.06, 0.92);
      const radius = (1.0 - hNorm * 0.8) * 3.15 + 0.62;
      const angle = hNorm * Math.PI * 10.5 + idx * 0.9 + time * 0.14;
      out.set(Math.cos(angle) * radius, TREE_BASE_Y + hNorm * TREE_HEIGHT, Math.sin(angle) * radius);
    } else if (mode === 'orbit') {
      const ringRadius = 1.35 + (tier - 1) * 0.95 + (idx % 3) * 0.2;
      const ringY = 1.45 + (4 - tier) * 1.32 + Math.sin(idx * 1.3 + time * 0.8) * 0.22;
      const speed = (0.42 - (tier - 1) * 0.06) * (tier % 2 === 0 ? 1 : -1);
      const angle = goldenAngle + time * speed;
      out.set(Math.cos(angle) * ringRadius, ringY, Math.sin(angle) * ringRadius);
    } else if (mode === 'vortex') {
      const cycle = (u + time * 0.07) % 1.0;
      const radius = 0.95 + Math.pow(cycle, 0.85) * 3.15;
      const angle = cycle * Math.PI * 8.0 + idx * 1.15;
      out.set(Math.cos(angle) * radius, TREE_BASE_Y + cycle * (TREE_HEIGHT + 0.2), Math.sin(angle) * radius);
    } else if (mode === 'heart') {
      const t = u * Math.PI * 2 + time * 0.2;
      const layer = ((idx % 5) - 2) * 0.48;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      const beat = 1.0 + Math.pow(Math.max(0, Math.sin(time * 3.2)), 6) * 0.13;
      const scale = 0.195 * beat;
      const rot = time * 0.22;
      const rx = hx * scale;
      out.set(
        rx * Math.cos(rot) - layer * Math.sin(rot),
        4.1 + hy * scale,
        rx * Math.sin(rot) + layer * Math.cos(rot)
      );
    } else {
      const radius = 1.15 + Math.sqrt(u) * 3.35;
      const angle = goldenAngle + time * (0.26 - u * 0.12);
      const bob = Math.sin(time * 2.6 + idx) * 0.22;
      out.set(Math.cos(angle) * radius, 0.78 + (tier - 1) * 0.24 + bob, Math.sin(angle) * radius);
    }
    return out;
  }

  update(dt: number, elapsed: number, state: AppState, cameraPos: THREE.Vector3): void {
    let safeDt = Math.min(dt, 0.05);
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - safeDt);
      safeDt *= 0.16; // Dramatic 0.3s Thanos Snap bullet-time hush!
    }

    this.clockTime = elapsed;
    const tempoFactor = 0.55 + (state.tempo / 100) * 1.15;
    const elasticityNorm = state.elasticity / 100;
    const brillianceNorm = state.brilliance / 100;
    const rageNorm = this.rageLevel / 100;
    const moodCode = state.mood === 'joyful' ? 1.0 : state.mood === 'serene' ? 2.0 : 0.0;

    // 138-BPM Pedro bounce rhythmic pulse when ambient chorus is on
    const beatInterval = Math.max(0.22, 0.48 - (state.tempo / 100) * 0.24);
    if (state.ambientChorus && elapsed - this.lastBeatTime > beatInterval && this.slowMoTimer <= 0) {
      this.lastBeatTime = elapsed;
      this.callbacks.onBeatPulse();
    }

    // Orbit acoustic playhead sweep
    this.orbitBeamGroup.visible = state.mode === 'orbit';
    const prevBeamAngle = this.orbitBeamAngle;
    if (state.mode === 'orbit') {
      this.orbitBeamAngle = (this.orbitBeamAngle + safeDt * 0.88 * tempoFactor) % (Math.PI * 2);
      this.orbitBeamGroup.rotation.y = this.orbitBeamAngle;
    }

    this.breezeVector.multiplyScalar(Math.pow(0.18, safeDt));

    const total = this.spirits.length;
    const gather = state.gatherAmount;
    const toRemove: SpiritAgent[] = [];

    for (let i = 0; i < total; i++) {
      const s = this.spirits[i];
      s.slotIndex = i;

      // Handle Thanos-Snap ash disintegration lifecycle
      if (s.dusting) {
        s.dustProgress += safeDt * 0.62;
        s.position.addScaledVector(s.velocity, safeDt);
        s.velocity.x += 0.85 * safeDt;
        s.velocity.y += 0.45 * safeDt;

        // Continuously shed drifting golden-violet ash particles!
        if (Math.random() < 0.72) {
          this.spawnBurst(
            s.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, 0)),
            2,
            Math.random() < 0.5 ? '#ffd166' : '#c084fc'
          );
        }

        if (s.dustProgress >= 1.05) {
          toRemove.push(s);
          continue;
        }
      }

      s.scaleAnim = THREE.MathUtils.lerp(s.scaleAnim, 1.0, 1 - Math.exp(-safeDt * 6.5));
      const baseScale = TIER_META[s.tier].baseScale * s.scaleAnim;
      s.rig.group.scale.setScalar(baseScale);

      if (s !== this.draggedSpirit && !s.dusting) {
        const slot = this.computeFormationSlot(i, total, s.tier, state.mode, elapsed * tempoFactor);

        if (gather > 0.01) {
          const gatherAngle = i * 2.39996323 + elapsed * 0.4;
          const gRad = 0.75 + (i % 7) * 0.24;
          this.tmpV2.set(
            Math.cos(gatherAngle) * gRad,
            2.4 + ((i % 9) / 9) * 2.5,
            Math.sin(gatherAngle) * gRad
          );
          slot.lerp(this.tmpV2, gather);
        }

        this.tmpSep.set(0, 0, 0);
        this.tmpCoh.set(0, 0, 0);
        let cohCount = 0;

        const minDist = TIER_META[s.tier].radius * 2.35;
        for (let j = 0; j < total; j++) {
          if (i === j) continue;
          const other = this.spirits[j];
          if (other.dusting) continue;
          const dx = s.position.x - other.position.x;
          const dy = s.position.y - other.position.y;
          const dz = s.position.z - other.position.z;
          const dSq = dx * dx + dy * dy + dz * dz;
          if (dSq > 0.0001 && dSq < minDist * minDist) {
            const d = Math.sqrt(dSq);
            const push = (minDist - d) / minDist;
            this.tmpSep.x += (dx / d) * push;
            this.tmpSep.y += (dy / d) * push;
            this.tmpSep.z += (dz / d) * push;
          } else if (dSq < 4.5 && other.tier === s.tier) {
            this.tmpCoh.add(other.position);
            cohCount++;
          }
        }

        this.tmpV1.subVectors(slot, s.position);
        const attractGain = s.dropping ? 1.45 : 2.35 * tempoFactor;
        s.velocity.addScaledVector(this.tmpV1, attractGain * safeDt);
        s.velocity.addScaledVector(this.tmpSep, 4.4 * safeDt);
        if (cohCount > 0) {
          this.tmpCoh.divideScalar(cohCount).sub(s.position);
          s.velocity.addScaledVector(this.tmpCoh, 0.2 * safeDt);
        }

        s.velocity.x += (Math.sin(elapsed * 1.2 + s.phase) * 0.28 + this.breezeVector.x) * safeDt;
        s.velocity.y += (Math.cos(elapsed * 1.0 + s.phase * 1.3) * 0.24 + this.breezeVector.y) * safeDt;
        s.velocity.z += (Math.sin(elapsed * 0.9 + s.phase * 0.7) * 0.28 + this.breezeVector.z) * safeDt;

        s.velocity.multiplyScalar(Math.pow(0.14, safeDt));
        s.position.addScaledVector(s.velocity, safeDt);

        if (s.dropping && s.position.distanceTo(slot) < 1.2) {
          s.dropping = false;
          s.squish = 0.45;
          s.wobble = 0.85;
        }

        if (s.position.y < 0.5) {
          s.position.y = 0.5;
          if (s.velocity.y < -0.25) {
            s.velocity.y = Math.abs(s.velocity.y) * 0.6;
            s.squish = 0.45;
            this.callbacks.onSplashRipple(s.position.x, s.position.z, 0.72);
          }
        }

        const domeCenterY = 3.6;
        const relY = s.position.y - domeCenterY;
        const distFromDome = Math.hypot(s.position.x, relY * 0.82, s.position.z);
        if (distFromDome > DOME_RADIUS - 0.35) {
          const pull = (DOME_RADIUS - 0.35) / distFromDome;
          s.position.x *= pull;
          s.position.z *= pull;
          s.position.y = domeCenterY + relY * pull;
        }
      }

      // Orbit mode acoustic sweep
      if (state.mode === 'orbit' && state.ambientChorus && !s.dusting && elapsed - s.lastSingTime > 1.2) {
        const ang = (Math.atan2(-s.position.z, s.position.x) + Math.PI * 2) % (Math.PI * 2);
        const crossed =
          prevBeamAngle < this.orbitBeamAngle
            ? ang >= prevBeamAngle && ang <= this.orbitBeamAngle
            : ang >= prevBeamAngle || ang <= this.orbitBeamAngle;
        if (crossed) {
          s.lastSingTime = elapsed;
          s.singPulse = 1.0;
          s.squish = 0.34;
          const hNorm = THREE.MathUtils.clamp((s.position.y - TREE_BASE_Y) / TREE_HEIGHT, 0, 1);
          const pan = THREE.MathUtils.clamp(s.position.x / 4.2, -0.85, 0.85);
          this.callbacks.onPlayNote(s.tier, hNorm, 0.58, pan);
        }
      }

      // Spring rheology update
      const springK = 28 + elasticityNorm * 36;
      const springDamp = 4.4 + (1 - elasticityNorm) * 6.0;
      const acc = -springK * s.squish - springDamp * s.squishVel;
      s.squishVel += acc * safeDt;
      s.squish += s.squishVel * safeDt;
      s.wobble = Math.max(0, s.wobble - safeDt * 1.45);
      s.singPulse = Math.max(0, s.singPulse - safeDt * 1.4);

      const targetHover = s.id === this.hoveredSpiritId || s === this.draggedSpirit ? 1 : 0;
      s.hover = THREE.MathUtils.lerp(s.hover, targetHover, safeDt * 10);
      const targetFuse =
        s === this.interactionTarget || (s === this.draggedSpirit && this.interactionTarget) ? 1 : 0;
      s.fuseReady = THREE.MathUtils.lerp(s.fuseReady, targetFuse, safeDt * 12);

      // Billboard cleanly toward camera so photorealistic character sprites always look razor sharp!
      s.rig.group.position.copy(s.position);
      s.rig.group.lookAt(cameraPos);

      // Update shader uniforms
      const u = s.rig.bodyMat.uniforms;
      u.uTime.value = elapsed;
      u.uSquish.value = s.squish;
      u.uWobble.value = s.wobble;
      u.uSingPulse.value = s.singPulse;
      u.uElasticity.value = elasticityNorm;
      u.uBrilliance.value = brillianceNorm;
      u.uHover.value = s.hover;
      u.uFuseReady.value = s.fuseReady;
      u.uRage.value = rageNorm;
      u.uDust.value = s.dustProgress;
      u.uMood.value = moodCode;
      u.uTempo.value = tempoFactor;

      if (s.rig.propGroup) {
        s.rig.propGroup.rotation.z = elapsed * (s.tier === 4 ? 0.85 : s.tier === 2 ? -1.4 : 0.5) + s.phase;
        if (s.tier === 3 && s.rig.propMats[0]) {
          s.rig.propMats[0].opacity = 0.2 + rageNorm * 0.72;
        }
        s.rig.propGroup.visible = !s.dusting;
      }
    }

    if (toRemove.length > 0) {
      toRemove.forEach((s) => this.removeSpirit(s));
      this.emitCounts();
    }

    // Autonomous cheeky raccoon taunts every ~2.6s (raises rage gradually & spawns neon bubbles!)
    const tauntInterval = Math.max(1.4, 3.6 - (state.tempo / 100) * 1.8);
    if (elapsed - this.lastAutoTauntTime > tauntInterval && !this.dustingActive) {
      this.lastAutoTauntTime = elapsed;
      const raccoons = this.spirits.filter((s) => TIER_META[s.tier].faction === 'raccoon' && !s.dusting);
      if (raccoons.length > 0) {
        const speaker = raccoons[Math.floor(Math.random() * raccoons.length)];
        speaker.singPulse = 1.0;
        speaker.squish = 0.36;
        const line = ZAKO_TAUNT_LINES[Math.floor(Math.random() * ZAKO_TAUNT_LINES.length)];
        this.bubbles.spawn(speaker.position, line, 'zako');
        if (state.ambientChorus) {
          const pan = THREE.MathUtils.clamp(speaker.position.x / 4.2, -0.8, 0.8);
          this.callbacks.onTauntChirp(pan);
        }
        // Slowly tick up purple rage meter so Thanos eventually snaps!
        this.addRage(3.5);
      }
    }

    // Update magnetic taunt / fusion tether
    if (this.draggedSpirit && this.interactionTarget) {
      this.tetherLine.visible = true;
      this.tetherMat.color.set(this.interactionKind === 'taunt' ? '#ff4d8d' : '#ffe89e');
      const posAttr = this.tetherGeom.attributes.position as THREE.BufferAttribute;
      posAttr.setXYZ(0, this.draggedSpirit.position.x, this.draggedSpirit.position.y, this.draggedSpirit.position.z);
      posAttr.setXYZ(
        1,
        this.interactionTarget.position.x,
        this.interactionTarget.position.y,
        this.interactionTarget.position.z
      );
      posAttr.needsUpdate = true;
    } else {
      this.tetherLine.visible = false;
    }

    // Update 3D floating meme speech bubbles
    this.bubbles.update(safeDt);

    // Update stardust / Thanos ash bursts
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life += safeDt;
      if (b.life >= b.maxLife) {
        this.bursts.splice(i, 1);
        continue;
      }
      b.vel.multiplyScalar(Math.pow(0.22, safeDt));
      b.vel.y += 0.45 * safeDt;
      b.pos.addScaledVector(b.vel, safeDt);
    }
    const maxBursts = 680;
    for (let i = 0; i < maxBursts; i++) {
      if (i < this.bursts.length) {
        const b = this.bursts[i];
        const fade = 1 - b.life / b.maxLife;
        this.burstPositions[i * 3] = b.pos.x;
        this.burstPositions[i * 3 + 1] = b.pos.y;
        this.burstPositions[i * 3 + 2] = b.pos.z;
        this.burstColors[i * 3] = b.color.r * fade;
        this.burstColors[i * 3 + 1] = b.color.g * fade;
        this.burstColors[i * 3 + 2] = b.color.b * fade;
      } else {
        this.burstPositions[i * 3] = 0;
        this.burstPositions[i * 3 + 1] = -999;
        this.burstPositions[i * 3 + 2] = 0;
      }
    }
    this.burstPoints.geometry.attributes.position.needsUpdate = true;
    this.burstPoints.geometry.attributes.color.needsUpdate = true;

    // Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += safeDt;
      if (sw.age >= sw.maxAge) {
        this.group.remove(sw.mesh);
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const p = sw.age / sw.maxAge;
      sw.mesh.scale.setScalar(1.0 + p * sw.maxScale);
      sw.mat.opacity = (1 - p) * (1 - p) * 0.9;
    }
  }

  getCounts(): [number, number, number, number] {
    const counts: [number, number, number, number] = [0, 0, 0, 0];
    for (const s of this.spirits) {
      if (!s.dusting) counts[s.tier - 1]++;
    }
    return counts;
  }

  private emitCounts(): void {
    this.callbacks.onCountsChanged(this.getCounts(), this.totalFusions);
  }

  private emitRage(): void {
    this.callbacks.onRageChanged(this.rageLevel, this.snapCount, this.dustingActive);
  }
}
