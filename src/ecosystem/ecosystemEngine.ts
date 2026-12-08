import * as THREE from 'three';
import type { AppState, PaletteConfig, SpatialMode, SpiritTier } from '../types';
import { TIER_META } from '../config/palettes';
import {
  applyPaletteToSpiritRig,
  createSpiritRig,
  updateSpiritEyes,
  type SpiritRig
} from './spiritMesh';

export const MAX_SPIRITS = 96;
const TREE_HEIGHT = 7.0;
const TREE_BASE_Y = 0.45;
const DOME_RADIUS = 4.9;

export interface SpiritAgent {
  id: number;
  tier: SpiritTier;
  rig: SpiritRig;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  target: THREE.Vector3;
  phase: number;
  slotIndex: number;
  noteIndex: number;
  squish: number;
  squishVel: number;
  wobble: number;
  singPulse: number;
  hover: number;
  fuseReady: number;
  scaleAnim: number;
  lastSingTime: number;
  dropping: boolean;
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
}

export interface EcosystemCallbacks {
  onPlayNote: (tier: SpiritTier, heightNorm: number, velocity: number, pan: number) => void;
  onFusionSound: (newTier: SpiritTier) => void;
  onSplashRipple: (x: number, z: number, intensity: number) => void;
  onCountsChanged: (counts: [number, number, number, number], totalFusions: number) => void;
}

export class EcosystemEngine {
  readonly group = new THREE.Group();
  readonly spirits: SpiritAgent[] = [];
  private nextId = 1;
  private palette: PaletteConfig;
  private callbacks: EcosystemCallbacks;

  // Dragging & Magnetic Fusion Tether
  private draggedSpirit: SpiritAgent | null = null;
  private fusionCandidate: SpiritAgent | null = null;
  private hoveredSpiritId: number | null = null;
  private tetherLine: THREE.Line;
  private tetherGeom: THREE.BufferGeometry;
  private tetherMat: THREE.LineBasicMaterial;

  // Orbit Mode Sequencer Sweep Beam
  private orbitBeamGroup = new THREE.Group();
  private orbitBeamAngle = 0;
  private orbitBeamMat: THREE.MeshBasicMaterial;

  // Transient stardust bursts & fusion shockwaves
  private bursts: BurstParticle[] = [];
  private burstPoints: THREE.Points;
  private burstPositions: Float32Array;
  private burstColors: Float32Array;
  private shockwaves: ShockwaveRing[] = [];
  private shockwaveGeo = new THREE.RingGeometry(0.18, 0.27, 40);

  // External forces (breeze, pointer look target)
  private breezeVector = new THREE.Vector3();
  private pointerLook = new THREE.Vector2(0, 0);
  private totalFusions = 0;
  private lastResonanceCheck = 0;
  private clockTime = 0;

  // Scratch vectors to avoid per-frame allocations
  private readonly tmpV1 = new THREE.Vector3();
  private readonly tmpV2 = new THREE.Vector3();
  private readonly tmpSep = new THREE.Vector3();
  private readonly tmpCoh = new THREE.Vector3();

  constructor(palette: PaletteConfig, callbacks: EcosystemCallbacks) {
    this.palette = palette;
    this.callbacks = callbacks;

    // Magnetic fusion tether beam between dragged spirit and compatible target
    this.tetherGeom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3()
    ]);
    this.tetherMat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#ffe89e'),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending
    });
    this.tetherLine = new THREE.Line(this.tetherGeom, this.tetherMat);
    this.tetherLine.visible = false;
    this.group.add(this.tetherLine);

    // Orbit mode rotating golden acoustic playhead beam
    this.orbitBeamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(palette.auroraC),
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const beamGeo = new THREE.PlaneGeometry(4.4, 5.8);
    beamGeo.translate(2.2, 3.3, 0);
    const beamMesh = new THREE.Mesh(beamGeo, this.orbitBeamMat);
    this.orbitBeamGroup.add(beamMesh);
    this.orbitBeamGroup.visible = false;
    this.group.add(this.orbitBeamGroup);

    // Pooled burst particles (up to 420 concurrent sparks)
    const maxBursts = 420;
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
    sg.addColorStop(0.35, 'rgba(255,255,255,0.75)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 48, 48);
    const sparkTex = new THREE.CanvasTexture(sparkCanvas);

    const bMat = new THREE.PointsMaterial({
      size: 0.34,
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
    return this.spirits.map((s) => s.rig.hitMesh);
  }

  getSpiritById(id: number): SpiritAgent | undefined {
    return this.spirits.find((s) => s.id === id);
  }

  setPalette(palette: PaletteConfig): void {
    this.palette = palette;
    this.orbitBeamMat.color.set(palette.auroraC);
    for (const s of this.spirits) {
      applyPaletteToSpiritRig(s.rig, s.tier, palette);
    }
  }

  setPointerLook(nx: number, ny: number): void {
    this.pointerLook.set(nx, ny);
  }

  setHoveredSpirit(id: number | null): void {
    this.hoveredSpiritId = id;
  }

  applyBreeze(strength: number, dirX = 1, dirZ = 0.35): void {
    this.breezeVector.set(dirX * strength, strength * 0.25, dirZ * strength);
  }

  /** Populate initial balanced ecosystem or reconstruct from Capsule counts */
  seedPopulation(counts: [number, number, number, number], mode: SpatialMode): void {
    this.clearAll();
    const tiers: SpiritTier[] = [1, 2, 3, 4];
    for (let ti = 0; ti < tiers.length; ti++) {
      const tier = tiers[ti];
      const n = Math.max(0, Math.min(48, counts[ti]));
      for (let i = 0; i < n; i++) {
        if (this.spirits.length >= MAX_SPIRITS) break;
        const slot = this.spirits.length;
        const pos = this.computeFormationSlot(slot, Math.max(24, counts.reduce((a, b) => a + b, 0)), tier, mode, 0);
        // Gentle initial offset so spirits settle organically
        pos.x += (Math.random() - 0.5) * 0.4;
        pos.y += (Math.random() - 0.5) * 0.35;
        pos.z += (Math.random() - 0.5) * 0.4;
        this.spawnSpirit(tier, pos, false);
      }
    }
    this.emitCounts();
  }

  clearAll(): void {
    for (const s of this.spirits) {
      this.group.remove(s.rig.group);
      s.rig.dispose();
    }
    this.spirits.length = 0;
    this.draggedSpirit = null;
    this.fusionCandidate = null;
    this.tetherLine.visible = false;
  }

  spawnSpirit(tier: SpiritTier, pos: THREE.Vector3, fromDispenser = false): SpiritAgent | null {
    if (this.spirits.length >= MAX_SPIRITS) {
      // Recycle the oldest Tier 1 spore so dispenser always feels generous
      const oldest = this.spirits.find((s) => s.tier === 1 && s !== this.draggedSpirit);
      if (oldest) {
        this.removeSpirit(oldest);
      } else {
        return null;
      }
    }

    const id = this.nextId++;
    const phase = Math.random() * Math.PI * 2;
    const rig = createSpiritRig(id, tier, this.palette, phase);
    rig.group.position.copy(pos);

    const agent: SpiritAgent = {
      id,
      tier,
      rig,
      position: pos.clone(),
      velocity: new THREE.Vector3(
        (Math.random() - 0.5) * 0.4,
        fromDispenser ? -2.2 : (Math.random() - 0.5) * 0.2,
        (Math.random() - 0.5) * 0.4
      ),
      target: pos.clone(),
      phase,
      slotIndex: this.spirits.length,
      noteIndex: Math.floor(Math.random() * 14),
      squish: fromDispenser ? -0.45 : 0.42,
      squishVel: 0,
      wobble: fromDispenser ? 1.0 : 0.65,
      singPulse: 0.9,
      hover: 0,
      fuseReady: 0,
      scaleAnim: fromDispenser ? 0.25 : 0.05,
      lastSingTime: -10,
      dropping: fromDispenser
    };

    this.group.add(rig.group);
    this.spirits.push(agent);
    this.emitCounts();
    return agent;
  }

  /** Dispense a glowing spore from overhead pipette nozzle */
  dispenseFromNozzle(tier: SpiritTier = 1): SpiritAgent | null {
    const startPos = new THREE.Vector3(
      (Math.random() - 0.5) * 0.24,
      TREE_BASE_Y + TREE_HEIGHT + 0.55,
      (Math.random() - 0.5) * 0.24
    );
    const agent = this.spawnSpirit(tier, startPos, true);
    if (agent) {
      this.spawnBurst(startPos, 14, this.palette.tierColors[tier].rim);
      this.callbacks.onPlayNote(tier, 0.85, 0.72, 0);
    }
    return agent;
  }

  pokeSpirit(spirit: SpiritAgent): void {
    spirit.squish = 0.56;
    spirit.squishVel = -2.4;
    spirit.wobble = 1.0;
    spirit.singPulse = 1.0;
    spirit.velocity.y += 1.35;
    spirit.velocity.x += (Math.random() - 0.5) * 0.9;
    spirit.velocity.z += (Math.random() - 0.5) * 0.9;

    const hNorm = THREE.MathUtils.clamp((spirit.position.y - TREE_BASE_Y) / TREE_HEIGHT, 0, 1);
    const pan = THREE.MathUtils.clamp(spirit.position.x / 4.0, -0.85, 0.85);
    this.callbacks.onPlayNote(spirit.tier, hNorm, 0.92, pan);
    this.spawnBurst(spirit.position, 16, this.palette.tierColors[spirit.tier].core);
    if (spirit.position.y < 1.8) {
      this.callbacks.onSplashRipple(spirit.position.x, spirit.position.z, 0.85);
    }
  }

  /** Strum nearby spirits when user swipes across the air/water */
  strumAlongPoint(worldPos: THREE.Vector3): void {
    for (const s of this.spirits) {
      const d = s.position.distanceTo(worldPos);
      if (d < 1.55 && this.clockTime - s.lastSingTime > 0.26) {
        s.lastSingTime = this.clockTime;
        s.singPulse = 0.85;
        s.wobble = Math.max(s.wobble, 0.72);
        s.squish = 0.28;
        this.tmpV1.subVectors(s.position, worldPos).normalize();
        s.velocity.addScaledVector(this.tmpV1, 0.85);
        const hNorm = THREE.MathUtils.clamp((s.position.y - TREE_BASE_Y) / TREE_HEIGHT, 0, 1);
        const pan = THREE.MathUtils.clamp(s.position.x / 4.2, -0.85, 0.85);
        this.callbacks.onPlayNote(s.tier, hNorm, 0.55, pan);
      }
    }
  }

  /** Trigger harmonic wave across the whole tree — and fuse up to 2 close pairs! */
  triggerHarmonicWave(autoFusePair = true): number {
    let fusedCount = 0;
    // Sort by height for shimmering ascending arpeggio
    const ordered = [...this.spirits].sort((a, b) => a.position.y - b.position.y);
    ordered.forEach((s, idx) => {
      const delayFactor = idx / Math.max(1, ordered.length);
      window.setTimeout(() => {
        if (!this.spirits.includes(s)) return;
        s.singPulse = 1.0;
        s.squish = 0.38;
        s.wobble = 0.9;
        s.velocity.y += 0.65;
        if (idx % 3 === 0) {
          const hNorm = THREE.MathUtils.clamp((s.position.y - TREE_BASE_Y) / TREE_HEIGHT, 0, 1);
          const pan = THREE.MathUtils.clamp(s.position.x / 4.0, -0.8, 0.8);
          this.callbacks.onPlayNote(s.tier, hNorm, 0.52, pan);
        }
      }, delayFactor * 950);
    });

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

  /** Trigger spirits matching a microphone pitch band to glow and sing back */
  triggerMicResonance(pitchNorm: number, energy: number): void {
    const targetY = TREE_BASE_Y + pitchNorm * TREE_HEIGHT;
    let triggered = 0;
    for (const s of this.spirits) {
      const distY = Math.abs(s.position.y - targetY);
      if (distY < 1.35 && this.clockTime - s.lastSingTime > 0.35) {
        s.lastSingTime = this.clockTime;
        s.singPulse = Math.min(1, 0.7 + energy * 0.5);
        s.squish = 0.34;
        s.wobble = 0.85;
        s.velocity.y += 0.35 * energy;
        if (triggered < 2) {
          const pan = THREE.MathUtils.clamp(s.position.x / 4.0, -0.85, 0.85);
          this.callbacks.onPlayNote(s.tier, pitchNorm, Math.min(0.8, 0.35 + energy * 0.45), pan);
          triggered++;
        }
      }
    }
  }

  startDrag(spirit: SpiritAgent): void {
    this.draggedSpirit = spirit;
    spirit.dropping = false;
    spirit.squish = -0.28;
    spirit.wobble = 0.6;
  }

  moveDrag(worldPos: THREE.Vector3): void {
    if (!this.draggedSpirit) return;
    // Clamp inside generous terrarium volume
    const clamped = worldPos.clone();
    clamped.y = THREE.MathUtils.clamp(clamped.y, 0.35, TREE_BASE_Y + TREE_HEIGHT + 0.8);
    const radial = Math.hypot(clamped.x, clamped.z);
    if (radial > DOME_RADIUS - 0.35) {
      const s = (DOME_RADIUS - 0.35) / radial;
      clamped.x *= s;
      clamped.z *= s;
    }

    this.tmpV1.subVectors(clamped, this.draggedSpirit.position);
    this.draggedSpirit.velocity.copy(this.tmpV1).multiplyScalar(14);
    this.draggedSpirit.position.lerp(clamped, 0.42);
    this.draggedSpirit.squish = THREE.MathUtils.clamp(-this.tmpV1.length() * 0.85, -0.48, 0.25);

    // Search for nearest same-tier fusion candidate (Tier 1..3 can evolve up to Tier 4!)
    let best: SpiritAgent | null = null;
    let bestDist = 1.65;
    if (this.draggedSpirit.tier < 4) {
      for (const other of this.spirits) {
        if (other === this.draggedSpirit || other.tier !== this.draggedSpirit.tier) continue;
        const d = other.position.distanceTo(this.draggedSpirit.position);
        if (d < bestDist) {
          bestDist = d;
          best = other;
        }
      }
    }
    this.fusionCandidate = best;

    // Auto-fuse immediately if dragged directly into contact!
    if (best && bestDist < (TIER_META[best.tier].radius * 2.15)) {
      const target = best;
      const source = this.draggedSpirit;
      this.draggedSpirit = null;
      this.fusionCandidate = null;
      this.tetherLine.visible = false;
      this.fuseSpirits(source, target);
    }
  }

  endDrag(): boolean {
    if (!this.draggedSpirit) return false;
    let fused = false;
    if (this.fusionCandidate && this.draggedSpirit.tier < 4) {
      const d = this.fusionCandidate.position.distanceTo(this.draggedSpirit.position);
      if (d < 1.55) {
        this.fuseSpirits(this.draggedSpirit, this.fusionCandidate);
        fused = true;
      }
    }
    if (!fused && this.draggedSpirit) {
      this.draggedSpirit.squish = 0.32;
      this.draggedSpirit.wobble = 0.85;
    }
    this.draggedSpirit = null;
    this.fusionCandidate = null;
    this.tetherLine.visible = false;
    return fused;
  }

  private findClosestFusiblePair(): [SpiritAgent, SpiritAgent] | null {
    let best: [SpiritAgent, SpiritAgent] | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.spirits.length; i++) {
      const a = this.spirits[i];
      if (a.tier >= 4 || a === this.draggedSpirit) continue;
      for (let j = i + 1; j < this.spirits.length; j++) {
        const b = this.spirits[j];
        if (b.tier !== a.tier || b === this.draggedSpirit) continue;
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
      born.scaleAnim = 0.15;
    }

    this.totalFusions++;
    this.spawnBurst(mid, 42, this.palette.tierColors[nextTier].core);
    this.spawnShockwave(mid, this.palette.tierColors[nextTier].rim);
    this.callbacks.onFusionSound(nextTier);
    this.callbacks.onSplashRipple(mid.x, mid.z, 1.35);
    this.emitCounts();
    return born;
  }

  private spawnBurst(origin: THREE.Vector3, count: number, hexColor: string): void {
    const baseCol = new THREE.Color(hexColor);
    for (let i = 0; i < count; i++) {
      if (this.bursts.length >= 420) this.bursts.shift();
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 1.2 + Math.random() * 2.8;
      this.bursts.push({
        pos: origin.clone(),
        vel: new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed + 0.65,
          Math.sin(phi) * Math.sin(theta) * speed
        ),
        life: 0,
        maxLife: 0.7 + Math.random() * 0.65,
        color: baseCol.clone().lerp(new THREE.Color('#ffffff'), Math.random() * 0.5)
      });
    }
  }

  private spawnShockwave(origin: THREE.Vector3, hexColor: string): void {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hexColor),
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(this.shockwaveGeo, mat);
    mesh.position.copy(origin);
    mesh.rotation.x = Math.PI * 0.5;
    this.group.add(mesh);
    this.shockwaves.push({ mesh, mat, age: 0, maxAge: 0.9 });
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
      // Spiral conical World Tree distribution; higher tiers rise gracefully
      const tierBias = (tier - 1) * 0.14;
      const hNorm = THREE.MathUtils.clamp(u * 0.84 + tierBias * 0.45, 0.05, 0.94);
      const radius = (1.0 - hNorm * 0.82) * 3.1 + 0.55 + (tier === 4 ? -0.35 : 0);
      const angle = hNorm * Math.PI * 11.0 + idx * 0.85 + time * 0.12;
      out.set(
        Math.cos(angle) * radius,
        TREE_BASE_Y + hNorm * TREE_HEIGHT,
        Math.sin(angle) * radius
      );
    } else if (mode === 'orbit') {
      // Concentric planetary music-box rings ordered by Tier!
      const ringRadius = 1.25 + (tier - 1) * 0.92 + (idx % 3) * 0.2;
      const ringY = 1.35 + (4 - tier) * 1.32 + Math.sin(idx * 1.3 + time * 0.8) * 0.22;
      const speed = (0.38 - (tier - 1) * 0.06) * (tier % 2 === 0 ? 1 : -1);
      const angle = goldenAngle + time * speed;
      out.set(Math.cos(angle) * ringRadius, ringY, Math.sin(angle) * ringRadius);
    } else if (mode === 'vortex') {
      // Rising deep-sea bioluminescent vortex current
      const cycle = (u + time * 0.065) % 1.0;
      const radius = 0.85 + Math.pow(cycle, 0.85) * 3.2;
      const angle = cycle * Math.PI * 8.0 + idx * 1.15;
      out.set(
        Math.cos(angle) * radius,
        TREE_BASE_Y + cycle * (TREE_HEIGHT + 0.3),
        Math.sin(angle) * radius
      );
    } else if (mode === 'heart') {
      // Parametric 3D pulsing heart resonance sphere
      const t = u * Math.PI * 2 + time * 0.18;
      const layer = ((idx % 5) - 2) * 0.46;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      const beat = 1.0 + Math.pow(Math.max(0, Math.sin(time * 2.8)), 6) * 0.12;
      const scale = 0.195 * beat;
      const rot = time * 0.22;
      const rx = hx * scale;
      const rz = layer;
      out.set(
        rx * Math.cos(rot) - rz * Math.sin(rot),
        4.1 + hy * scale,
        rx * Math.sin(rot) + rz * Math.cos(rot)
      );
    } else {
      // Mirror Lake gliding hover just above the obsidian water
      const radius = 1.05 + Math.sqrt(u) * 3.45;
      const angle = goldenAngle + time * (0.24 - u * 0.12);
      const bob = Math.sin(time * 2.1 + idx) * 0.22;
      out.set(Math.cos(angle) * radius, 0.58 + (tier - 1) * 0.26 + bob, Math.sin(angle) * radius);
    }

    return out;
  }

  update(dt: number, elapsed: number, state: AppState, cameraPos: THREE.Vector3): void {
    const safeDt = Math.min(dt, 0.05);
    this.clockTime = elapsed;
    const tempoFactor = 0.45 + (state.tempo / 100) * 1.25;
    const elasticityNorm = state.elasticity / 100;
    const brillianceNorm = state.brilliance / 100;

    // Orbit acoustic playhead sweep
    this.orbitBeamGroup.visible = state.mode === 'orbit';
    const prevBeamAngle = this.orbitBeamAngle;
    if (state.mode === 'orbit') {
      this.orbitBeamAngle = (this.orbitBeamAngle + safeDt * 0.85 * tempoFactor) % (Math.PI * 2);
      this.orbitBeamGroup.rotation.y = this.orbitBeamAngle;
    }

    // Decay breeze force smoothly
    this.breezeVector.multiplyScalar(Math.pow(0.18, safeDt));

    const total = this.spirits.length;
    const gather = state.gatherAmount;

    // Global gentle blink pulse
    const blinkCycle = elapsed % 4.3;
    const globalBlink = blinkCycle > 4.08 ? Math.sin(((blinkCycle - 4.08) / 0.22) * Math.PI) : 0;

    for (let i = 0; i < total; i++) {
      const s = this.spirits[i];
      s.slotIndex = i;

      // Smooth spawn scale-in
      s.scaleAnim = THREE.MathUtils.lerp(s.scaleAnim, 1.0, 1 - Math.exp(-safeDt * 6.5));
      const baseScale = TIER_META[s.tier].baseScale * s.scaleAnim;
      s.rig.group.scale.setScalar(baseScale);

      if (s !== this.draggedSpirit) {
        // Compute spatial formation attractor slot
        const slot = this.computeFormationSlot(i, total, s.tier, state.mode, elapsed * tempoFactor);

        // Gather slider pulls everyone toward an intimate luminous hearth cluster
        if (gather > 0.01) {
          const gatherAngle = i * 2.39996323 + elapsed * 0.35;
          const gRad = 0.7 + (i % 7) * 0.22;
          this.tmpV2.set(
            Math.cos(gatherAngle) * gRad,
            2.3 + ((i % 9) / 9) * 2.4,
            Math.sin(gatherAngle) * gRad
          );
          slot.lerp(this.tmpV2, gather);
        }

        // Boids separation + gentle cohesion with nearby flockmates
        this.tmpSep.set(0, 0, 0);
        this.tmpCoh.set(0, 0, 0);
        let cohCount = 0;

        const minDist = TIER_META[s.tier].radius * 2.55;
        for (let j = 0; j < total; j++) {
          if (i === j) continue;
          const other = this.spirits[j];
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

        // Steer toward formation target + organic boids float
        this.tmpV1.subVectors(slot, s.position);
        const attractGain = s.dropping ? 1.4 : 2.35 * tempoFactor;
        s.velocity.addScaledVector(this.tmpV1, attractGain * safeDt);
        s.velocity.addScaledVector(this.tmpSep, 4.2 * safeDt);
        if (cohCount > 0) {
          this.tmpCoh.divideScalar(cohCount).sub(s.position);
          s.velocity.addScaledVector(this.tmpCoh, 0.22 * safeDt);
        }

        // Ambient living drift + breeze
        s.velocity.x += (Math.sin(elapsed * 1.1 + s.phase) * 0.28 + this.breezeVector.x) * safeDt;
        s.velocity.y += (Math.cos(elapsed * 0.95 + s.phase * 1.3) * 0.24 + this.breezeVector.y) * safeDt;
        s.velocity.z += (Math.sin(elapsed * 0.85 + s.phase * 0.7) * 0.28 + this.breezeVector.z) * safeDt;

        // Fluid damping
        const drag = Math.pow(0.14, safeDt);
        s.velocity.multiplyScalar(drag);
        s.position.addScaledVector(s.velocity, safeDt);

        if (s.dropping && s.position.distanceTo(slot) < 1.2) {
          s.dropping = false;
          s.squish = 0.44;
          s.wobble = 0.85;
        }

        // Mirror lake bounce + water ripple!
        if (s.position.y < 0.36) {
          s.position.y = 0.36;
          if (s.velocity.y < -0.25) {
            s.velocity.y = Math.abs(s.velocity.y) * 0.6;
            s.squish = 0.45;
            this.callbacks.onSplashRipple(s.position.x, s.position.z, 0.7);
          }
        }

        // Soft glass dome boundary containment
        const domeCenterY = 3.55;
        const relY = s.position.y - domeCenterY;
        const distFromDome = Math.hypot(s.position.x, relY * 0.82, s.position.z);
        if (distFromDome > DOME_RADIUS - 0.3) {
          const pull = (DOME_RADIUS - 0.3) / distFromDome;
          s.position.x *= pull;
          s.position.z *= pull;
          s.position.y = domeCenterY + relY * pull;
        }
      }

      // Orbit mode sequencer sweep trigger!
      if (state.mode === 'orbit' && state.ambientChorus && elapsed - s.lastSingTime > 1.25) {
        const ang = (Math.atan2(-s.position.z, s.position.x) + Math.PI * 2) % (Math.PI * 2);
        const crossed =
          prevBeamAngle < this.orbitBeamAngle
            ? ang >= prevBeamAngle && ang <= this.orbitBeamAngle
            : ang >= prevBeamAngle || ang <= this.orbitBeamAngle;
        if (crossed) {
          s.lastSingTime = elapsed;
          s.singPulse = 1.0;
          s.squish = 0.32;
          const hNorm = THREE.MathUtils.clamp((s.position.y - TREE_BASE_Y) / TREE_HEIGHT, 0, 1);
          const pan = THREE.MathUtils.clamp(s.position.x / 4.2, -0.85, 0.85);
          this.callbacks.onPlayNote(s.tier, hNorm, 0.56, pan);
        }
      }

      // Spring rheology update (squish + jelly wobble)
      const springK = 28 + elasticityNorm * 36;
      const springDamp = 4.5 + (1 - elasticityNorm) * 6.0;
      const acc = -springK * s.squish - springDamp * s.squishVel;
      s.squishVel += acc * safeDt;
      s.squish += s.squishVel * safeDt;
      s.wobble = Math.max(0, s.wobble - safeDt * 1.45);
      s.singPulse = Math.max(0, s.singPulse - safeDt * 1.35);

      const targetHover = s.id === this.hoveredSpiritId || s === this.draggedSpirit ? 1 : 0;
      s.hover = THREE.MathUtils.lerp(s.hover, targetHover, safeDt * 10);
      const targetFuse = s === this.fusionCandidate || (s === this.draggedSpirit && this.fusionCandidate) ? 1 : 0;
      s.fuseReady = THREE.MathUtils.lerp(s.fuseReady, targetFuse, safeDt * 12);

      // Update mesh transform (face camera gently so 3D eyes remain expressive)
      s.rig.group.position.copy(s.position);
      const yawToCam = Math.atan2(cameraPos.x - s.position.x, cameraPos.z - s.position.z);
      s.rig.group.rotation.y = yawToCam + Math.sin(elapsed * 0.7 + s.phase) * 0.16;
      s.rig.group.rotation.z = THREE.MathUtils.clamp(-s.velocity.x * 0.08, -0.35, 0.35);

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
      u.uVelocity.value.copy(s.velocity).clampLength(0, 2.5);

      if (s.rig.appendageMat) {
        s.rig.appendageMat.uniforms.uTime.value = elapsed;
        s.rig.appendageMat.uniforms.uElasticity.value = elasticityNorm;
        s.rig.appendageMat.uniforms.uSingPulse.value = s.singPulse;
        s.rig.appendageMat.uniforms.uBrilliance.value = brillianceNorm;
      }

      if (s.rig.innerCore) {
        s.rig.innerCore.rotation.y = elapsed * (0.6 + s.tier * 0.25) + s.phase;
        s.rig.innerCore.rotation.x = Math.sin(elapsed * 0.5 + s.phase) * 0.5;
      }
      if (s.rig.astroGroup) {
        s.rig.astroGroup.rotation.y = elapsed * 0.55 + s.phase;
        s.rig.astroGroup.rotation.z = Math.sin(elapsed * 0.35 + s.phase) * 0.25;
      }

      // Live blinking & cursor gaze tracking
      const localBlink = Math.max(
        globalBlink,
        ((elapsed + s.phase * 1.7) % 5.8) > 5.62 ? 1 : 0
      );
      updateSpiritEyes(
        s.rig,
        s.tier,
        state.mood,
        localBlink,
        this.pointerLook.x,
        this.pointerLook.y,
        s.singPulse
      );
    }

    // Autonomous ambient proximity resonance (except Orbit mode which uses playhead beam)
    const resonanceInterval = Math.max(0.28, 1.05 - (state.tempo / 100) * 0.72);
    if (
      state.ambientChorus &&
      state.mode !== 'orbit' &&
      elapsed - this.lastResonanceCheck > resonanceInterval &&
      total >= 2
    ) {
      this.lastResonanceCheck = elapsed;
      const pick = this.spirits[Math.floor(Math.random() * total)];
      if (pick && elapsed - pick.lastSingTime > 1.4) {
        pick.lastSingTime = elapsed;
        pick.singPulse = 0.85;
        pick.squish = 0.2;
        const hNorm = THREE.MathUtils.clamp((pick.position.y - TREE_BASE_Y) / TREE_HEIGHT, 0, 1);
        const pan = THREE.MathUtils.clamp(pick.position.x / 4.2, -0.8, 0.8);
        this.callbacks.onPlayNote(pick.tier, hNorm, 0.34, pan);
        if (state.mode === 'lake') {
          this.callbacks.onSplashRipple(pick.position.x, pick.position.z, 0.55);
        }
      }
    }

    // Update magnetic fusion tether line
    if (this.draggedSpirit && this.fusionCandidate) {
      this.tetherLine.visible = true;
      const posAttr = this.tetherGeom.attributes.position as THREE.BufferAttribute;
      posAttr.setXYZ(0, this.draggedSpirit.position.x, this.draggedSpirit.position.y, this.draggedSpirit.position.z);
      posAttr.setXYZ(1, this.fusionCandidate.position.x, this.fusionCandidate.position.y, this.fusionCandidate.position.z);
      posAttr.needsUpdate = true;
    } else {
      this.tetherLine.visible = false;
    }

    // Update stardust bursts
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life += safeDt;
      if (b.life >= b.maxLife) {
        this.bursts.splice(i, 1);
        continue;
      }
      b.vel.multiplyScalar(Math.pow(0.18, safeDt));
      b.vel.y += 0.4 * safeDt;
      b.pos.addScaledVector(b.vel, safeDt);
    }
    const maxBursts = 420;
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

    // Update fusion shockwave rings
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
      const scale = 1.0 + p * 7.5;
      sw.mesh.scale.setScalar(scale);
      sw.mat.opacity = (1 - p) * (1 - p) * 0.9;
    }
  }

  getCounts(): [number, number, number, number] {
    const counts: [number, number, number, number] = [0, 0, 0, 0];
    for (const s of this.spirits) {
      counts[s.tier - 1]++;
    }
    return counts;
  }

  private emitCounts(): void {
    this.callbacks.onCountsChanged(this.getCounts(), this.totalFusions);
  }
}
