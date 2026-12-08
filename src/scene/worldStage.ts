import * as THREE from 'three';
import type { AtmosphereMode, PaletteConfig, WishCocoonData } from '../types';
import {
  AURORA_DOME_FRAG,
  AURORA_DOME_VERT,
  CRYSTAL_DOME_FRAG,
  CRYSTAL_DOME_VERT,
  FOLIAGE_POINTS_FRAG,
  FOLIAGE_POINTS_VERT,
  MIRROR_LAKE_FRAG,
  MIRROR_LAKE_VERT
} from '../shaders/environmentShaders';

const TREE_HEIGHT = 7.15;
const TREE_BASE_Y = 0.25;
const MAX_RIPPLES = 8;

function createBokehTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.82)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.18)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

interface CocoonVisual {
  id: string;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  basePos: THREE.Vector3;
  phase: number;
}

export class WorldStage {
  readonly group = new THREE.Group();

  private auroraMat: THREE.ShaderMaterial;
  private lakeMat: THREE.ShaderMaterial;
  private domeMat: THREE.ShaderMaterial;
  private domeMesh: THREE.Mesh;
  private foliageMat: THREE.ShaderMaterial;
  private reflectionFoliageMat: THREE.ShaderMaterial;

  private trunkMats: THREE.MeshBasicMaterial[] = [];
  private ribbonMats: THREE.MeshBasicMaterial[] = [];
  private pedestalMats: THREE.MeshBasicMaterial[] = [];
  private starGroup = new THREE.Group();
  private starMats: THREE.MeshBasicMaterial[] = [];
  private pipetteGroup = new THREE.Group();
  private pipetteDroplet: THREE.Mesh;
  private pipetteDropletMat: THREE.MeshBasicMaterial;
  private pipettePulse = 0;

  // Atmosphere snow/motes/fireflies
  private atmoPoints: THREE.Points;
  private atmoPositions: Float32Array;
  private atmoSeeds: Float32Array;
  private atmoMat: THREE.PointsMaterial;
  private atmoCount: number;

  // Interactive mirror ripples
  private ripples: THREE.Vector4[] = Array.from(
    { length: MAX_RIPPLES },
    () => new THREE.Vector4(0, 0, -99, 0)
  );
  private rippleCursor = 0;

  // Floating 3D Wish Cocoons
  private cocoonGroup = new THREE.Group();
  private cocoons: CocoonVisual[] = [];
  private cocoonGeo = new THREE.OctahedronGeometry(0.18, 1);
  private cocoonRingGeo = new THREE.TorusGeometry(0.24, 0.014, 8, 24);
  private cocoonHitGeo = new THREE.SphereGeometry(0.36, 8, 8);

  private breezeLevel = 0;
  private wavePulse = 0;
  private micEnergy = 0;

  constructor(palette: PaletteConfig, isMobile: boolean) {
    // 1. Aurora Sky Dome
    this.auroraMat = new THREE.ShaderMaterial({
      vertexShader: AURORA_DOME_VERT,
      fragmentShader: AURORA_DOME_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uBgBottom: { value: new THREE.Color(palette.bgBottom) },
        uBgTop: { value: new THREE.Color(palette.bgTop) },
        uAuroraA: { value: new THREE.Color(palette.auroraA) },
        uAuroraB: { value: new THREE.Color(palette.auroraB) },
        uAuroraC: { value: new THREE.Color(palette.auroraC) },
        uBrilliance: { value: 0.85 },
        uMicEnergy: { value: 0 }
      }
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(62, 36, 24), this.auroraMat);
    this.group.add(skyDome);

    // Deep subtle starfield
    const starCount = isMobile ? 550 : 1200;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 28 + Math.random() * 26;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 0.92);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi) + 1.0;
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const bokehTex = createBokehTexture();
    const starField = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: 0xeaf6ff,
        size: 0.34,
        map: bokehTex,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.group.add(starField);

    // 2. Obsidian Mirror Lake with Live Interactive Ripples
    this.lakeMat = new THREE.ShaderMaterial({
      vertexShader: MIRROR_LAKE_VERT,
      fragmentShader: MIRROR_LAKE_FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uLakeTint: { value: new THREE.Color(palette.lakeTint) },
        uAuroraA: { value: new THREE.Color(palette.auroraA) },
        uAuroraC: { value: new THREE.Color(palette.auroraC) },
        uBrilliance: { value: 0.85 },
        uRipples: { value: this.ripples }
      }
    });
    const lake = new THREE.Mesh(new THREE.CircleGeometry(34, 72), this.lakeMat);
    lake.rotation.x = -Math.PI * 0.5;
    lake.position.y = 0;
    this.group.add(lake);

    // Sacred Concentric Pedestal Rings on the water surface
    [1.15, 2.55, 3.85, 5.05].forEach((radius, idx) => {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(idx % 2 === 0 ? palette.auroraA : palette.auroraC),
        transparent: true,
        opacity: idx === 3 ? 0.36 : 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.pedestalMats.push(mat);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, idx === 3 ? 0.022 : 0.012, 8, 96), mat);
      ring.rotation.x = Math.PI * 0.5;
      ring.position.y = 0.03;
      this.group.add(ring);
    });

    // 3. Sculpted Luminous World Tree (Braided Fiber-Optic Trunk & Roots)
    this.buildBraidedTrunk(palette);

    // 4. Bioluminescent Canopy Foliage Particles + Mirror Lake Reflection
    const foliageCount = isMobile ? 11000 : 21000;
    const foliageGeo = this.buildFoliageGeometry(foliageCount);
    const pr = Math.min(window.devicePixelRatio || 1, 2);

    this.foliageMat = new THREE.ShaderMaterial({
      vertexShader: FOLIAGE_POINTS_VERT,
      fragmentShader: FOLIAGE_POINTS_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: pr },
        uBreeze: { value: 0 },
        uWavePulse: { value: 0 },
        uBrilliance: { value: 0.85 },
        uReflection: { value: 0 },
        uColorBase: { value: new THREE.Color(palette.foliageBase) },
        uColorTip: { value: new THREE.Color(palette.foliageTip) },
        uColorAccent: { value: new THREE.Color(palette.foliageAccent) }
      }
    });
    const foliagePoints = new THREE.Points(foliageGeo, this.foliageMat);
    this.group.add(foliagePoints);

    // Inverted shimmer reflection beneath the obsidian lake
    this.reflectionFoliageMat = this.foliageMat.clone();
    this.reflectionFoliageMat.uniforms = THREE.UniformsUtils.clone(this.foliageMat.uniforms);
    this.reflectionFoliageMat.uniforms.uReflection.value = 1.0;
    const reflectionPoints = new THREE.Points(foliageGeo, this.reflectionFoliageMat);
    this.group.add(reflectionPoints);

    // Dual Spiral Harmonic Light Ribbons
    this.buildHarmonicRibbons(palette);

    // Crystalline Crown Astrolabe Star at Tree Apex
    this.buildCrownAstrolabe(palette);

    // Overhead Luminous Glass Pipette Dispenser Nozzle
    const { droplet, dropletMat } = this.buildPipetteNozzle(palette);
    this.pipetteDroplet = droplet;
    this.pipetteDropletMat = dropletMat;

    // 5. Blown-Glass Refractive Crystal Terrarium Bell Dome
    this.domeMat = new THREE.ShaderMaterial({
      vertexShader: CRYSTAL_DOME_VERT,
      fragmentShader: CRYSTAL_DOME_FRAG,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uRimColor: { value: new THREE.Color(palette.domeRim) },
        uAccentColor: { value: new THREE.Color(palette.auroraC) },
        uBrilliance: { value: 0.85 },
        uOpacity: { value: 1.0 }
      }
    });
    const domeGeo = new THREE.SphereGeometry(5.05, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.54);
    domeGeo.scale(1.0, 1.62, 1.0);
    this.domeMesh = new THREE.Mesh(domeGeo, this.domeMat);
    this.domeMesh.position.y = 0.02;
    this.domeMesh.renderOrder = 6;
    this.group.add(this.domeMesh);

    // 6. Floating Atmospheric Particles (Motes / Snow / Fireflies / Flurry)
    this.atmoCount = isMobile ? 360 : 720;
    this.atmoPositions = new Float32Array(this.atmoCount * 3);
    this.atmoSeeds = new Float32Array(this.atmoCount * 3);
    for (let i = 0; i < this.atmoCount; i++) {
      const r = Math.sqrt(Math.random()) * 11.5;
      const a = Math.random() * Math.PI * 2;
      this.atmoPositions[i * 3] = Math.cos(a) * r;
      this.atmoPositions[i * 3 + 1] = 0.2 + Math.random() * 10.5;
      this.atmoPositions[i * 3 + 2] = Math.sin(a) * r;
      this.atmoSeeds[i * 3] = Math.random() * Math.PI * 2;
      this.atmoSeeds[i * 3 + 1] = 0.4 + Math.random() * 0.9;
      this.atmoSeeds[i * 3 + 2] = Math.random();
    }
    const atmoGeo = new THREE.BufferGeometry();
    atmoGeo.setAttribute('position', new THREE.BufferAttribute(this.atmoPositions, 3));
    this.atmoMat = new THREE.PointsMaterial({
      color: new THREE.Color(palette.auroraC),
      size: 0.24,
      map: bokehTex,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.atmoPoints = new THREE.Points(atmoGeo, this.atmoMat);
    this.group.add(this.atmoPoints);

    // 7. Wish Cocoons container
    this.group.add(this.cocoonGroup);
  }

  private buildBraidedTrunk(palette: PaletteConfig): void {
    const strands = 6;
    for (let s = 0; s < strands; s++) {
      const pts: THREE.Vector3[] = [];
      const baseAngle = (s / strands) * Math.PI * 2;
      const steps = 22;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        const y = TREE_BASE_Y + t * (TREE_HEIGHT * 0.95);
        // Flare gracefully into roots near bottom, braid tighter upward
        const flare = Math.pow(1 - t, 3.0) * 1.18 + (1 - t) * 0.24 + 0.03;
        const twist = baseAngle + t * Math.PI * 2.4;
        pts.push(new THREE.Vector3(Math.cos(twist) * flare, y, Math.sin(twist) * flare));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tubeGeo = new THREE.TubeGeometry(curve, 48, 0.052, 8, false);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(s % 2 === 0 ? palette.trunkGlow : palette.foliageAccent),
        transparent: true,
        opacity: s % 2 === 0 ? 0.55 : 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.trunkMats.push(mat);
      this.group.add(new THREE.Mesh(tubeGeo, mat));
    }

    // Translucent luminous heartwood core column
    const coreGeo = new THREE.CylinderGeometry(0.05, 0.34, TREE_HEIGHT * 0.94, 16, 1, true);
    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(palette.foliageBase),
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide
    });
    this.trunkMats.push(coreMat);
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.y = TREE_BASE_Y + TREE_HEIGHT * 0.47;
    this.group.add(coreMesh);
  }

  private buildFoliageGeometry(count: number): THREE.BufferGeometry {
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const mixes = new Float32Array(count);
    const tiers = new Float32Array(count);

    const layers = 11;
    for (let i = 0; i < count; i++) {
      // Concentrate gracefully into tiered conical weeping boughs
      const layerIdx = Math.floor(Math.pow(Math.random(), 0.82) * layers);
      const layerNorm = layerIdx / layers;
      const localSpread = (Math.random() - 0.5) * 0.12;
      const hNorm = THREE.MathUtils.clamp(layerNorm + localSpread, 0.01, 0.99);

      const maxR = Math.pow(1.0 - hNorm * 0.88, 1.04) * 3.35 + 0.14;
      const rFrac = Math.pow(Math.random(), 0.58);
      const r = maxR * rFrac;
      const angle = Math.random() * Math.PI * 2;

      // Graceful willow droop along outer branch tips
      const droop = rFrac * rFrac * 0.42 * (1 - hNorm * 0.5);
      const y = TREE_BASE_Y + 0.35 + hNorm * TREE_HEIGHT - droop;

      positions[i * 3] = Math.cos(angle) * r;
      positions[i * 3 + 1] = Math.max(0.18, y);
      positions[i * 3 + 2] = Math.sin(angle) * r;

      const isAccentStar = Math.random() < 0.14;
      sizes[i] = isAccentStar ? 0.34 + Math.random() * 0.28 : 0.12 + Math.random() * 0.22;
      phases[i] = Math.random() * Math.PI * 2;
      mixes[i] = THREE.MathUtils.clamp(rFrac * 0.72 + hNorm * 0.38, 0, 1);
      tiers[i] = isAccentStar ? 0.85 + Math.random() * 0.15 : Math.random() * 0.55;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setAttribute('aMix', new THREE.BufferAttribute(mixes, 1));
    geo.setAttribute('aTier', new THREE.BufferAttribute(tiers, 1));
    return geo;
  }

  private buildHarmonicRibbons(palette: PaletteConfig): void {
    for (let r = 0; r < 2; r++) {
      const pts: THREE.Vector3[] = [];
      const steps = 110;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const rad = (1.0 - t * 0.86) * 3.42 + 0.18;
        const angle = t * Math.PI * 9.5 + r * Math.PI;
        pts.push(new THREE.Vector3(Math.cos(angle) * rad, TREE_BASE_Y + 0.25 + t * TREE_HEIGHT, Math.sin(angle) * rad));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.TubeGeometry(curve, 120, r === 0 ? 0.022 : 0.014, 6, false);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(r === 0 ? palette.auroraA : palette.auroraC),
        transparent: true,
        opacity: r === 0 ? 0.42 : 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.ribbonMats.push(mat);
      this.group.add(new THREE.Mesh(tube, mat));
    }
  }

  private buildCrownAstrolabe(palette: PaletteConfig): void {
    this.starGroup.position.set(0, TREE_BASE_Y + TREE_HEIGHT + 0.42, 0);

    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#fff9e6'),
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending
    });
    const ringMatA = new THREE.MeshBasicMaterial({
      color: new THREE.Color(palette.auroraC),
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending
    });
    const ringMatB = new THREE.MeshBasicMaterial({
      color: new THREE.Color(palette.auroraA),
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending
    });
    this.starMats.push(coreMat, ringMatA, ringMatB);

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), coreMat);
    crystal.scale.set(0.85, 1.48, 0.85);
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.018, 8, 48), ringMatA);
    ring1.rotation.set(Math.PI * 0.32, 0.2, 0);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.014, 8, 48), ringMatB);
    ring2.rotation.set(-Math.PI * 0.28, 0.6, 0.4);

    // 6-point luminous starburst spikes
    const spikeGeo = new THREE.OctahedronGeometry(0.06, 0);
    spikeGeo.scale(0.55, 4.6, 0.55);
    for (let i = 0; i < 3; i++) {
      const spike = new THREE.Mesh(spikeGeo, ringMatA);
      spike.rotation.z = (i * Math.PI) / 3;
      this.starGroup.add(spike);
    }

    this.starGroup.add(crystal, ring1, ring2);
    this.group.add(this.starGroup);
  }

  private buildPipetteNozzle(palette: PaletteConfig): {
    droplet: THREE.Mesh;
    dropletMat: THREE.MeshBasicMaterial;
  } {
    this.pipetteGroup.position.set(0, TREE_BASE_Y + TREE_HEIGHT + 1.02, 0);
    const glassMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(palette.domeRim),
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.starMats.push(glassMat);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.045, 0.42, 16, 1, true), glassMat);
    this.pipetteGroup.add(nozzle);

    const dropletMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(palette.auroraC),
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending
    });
    const droplet = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), dropletMat);
    droplet.position.y = -0.26;
    droplet.scale.setScalar(0.01);
    this.pipetteGroup.add(droplet);
    this.group.add(this.pipetteGroup);
    return { droplet, dropletMat };
  }

  pulsePipette(): void {
    this.pipettePulse = 1.0;
  }

  triggerRipple(x: number, z: number, intensity = 1.0, elapsed = 0): void {
    this.ripples[this.rippleCursor].set(x, z, elapsed, intensity);
    this.rippleCursor = (this.rippleCursor + 1) % MAX_RIPPLES;
  }

  pulseWave(): void {
    this.wavePulse = 1.0;
  }

  pulseBreeze(amount = 1.0): void {
    this.breezeLevel = Math.min(1.5, this.breezeLevel + amount);
  }

  setMicEnergy(energy: number): void {
    this.micEnergy = energy;
  }

  setDomeVisible(visible: boolean): void {
    this.domeMesh.visible = visible;
  }

  setPalette(palette: PaletteConfig): void {
    this.auroraMat.uniforms.uBgBottom.value.set(palette.bgBottom);
    this.auroraMat.uniforms.uBgTop.value.set(palette.bgTop);
    this.auroraMat.uniforms.uAuroraA.value.set(palette.auroraA);
    this.auroraMat.uniforms.uAuroraB.value.set(palette.auroraB);
    this.auroraMat.uniforms.uAuroraC.value.set(palette.auroraC);

    this.lakeMat.uniforms.uLakeTint.value.set(palette.lakeTint);
    this.lakeMat.uniforms.uAuroraA.value.set(palette.auroraA);
    this.lakeMat.uniforms.uAuroraC.value.set(palette.auroraC);

    this.domeMat.uniforms.uRimColor.value.set(palette.domeRim);
    this.domeMat.uniforms.uAccentColor.value.set(palette.auroraC);

    for (const mat of [this.foliageMat, this.reflectionFoliageMat]) {
      mat.uniforms.uColorBase.value.set(palette.foliageBase);
      mat.uniforms.uColorTip.value.set(palette.foliageTip);
      mat.uniforms.uColorAccent.value.set(palette.foliageAccent);
    }

    this.trunkMats.forEach((m, i) => {
      if (i === this.trunkMats.length - 1) m.color.set(palette.foliageBase);
      else m.color.set(i % 2 === 0 ? palette.trunkGlow : palette.foliageAccent);
    });
    this.ribbonMats.forEach((m, i) => m.color.set(i === 0 ? palette.auroraA : palette.auroraC));
    this.pedestalMats.forEach((m, i) => m.color.set(i % 2 === 0 ? palette.auroraA : palette.auroraC));
    this.starMats[1]?.color.set(palette.auroraC);
    this.starMats[2]?.color.set(palette.auroraA);
    this.starMats[3]?.color.set(palette.domeRim);
    this.pipetteDropletMat.color.set(palette.auroraC);
    this.atmoMat.color.set(palette.auroraC);
  }

  syncCocoons(list: WishCocoonData[]): void {
    for (const c of this.cocoons) {
      this.cocoonGroup.remove(c.group);
    }
    this.cocoons = [];

    const styleColors: Record<string, string> = {
      emerald: '#5fffe0',
      blush: '#ffa8d8',
      amber: '#ffd480',
      starlight: '#b8d8ff'
    };

    list.forEach((item, idx) => {
      const grp = new THREE.Group();
      const angle = (idx / Math.max(1, list.length)) * Math.PI * 2 + 0.55;
      const radius = 3.55 + (idx % 2) * 0.48;
      const y = 1.9 + ((idx * 1.37) % 3.6);
      const basePos = new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      grp.position.copy(basePos);

      const col = new THREE.Color(styleColors[item.style] || '#ffe0a3');
      const mat = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending
      });
      const gem = new THREE.Mesh(this.cocoonGeo, mat);
      gem.scale.set(0.85, 1.35, 0.85);
      const ring = new THREE.Mesh(this.cocoonRingGeo, mat);
      ring.rotation.x = Math.PI * 0.45;
      const hitMesh = new THREE.Mesh(
        this.cocoonHitGeo,
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.userData.cocoonId = item.id;

      grp.add(gem, ring, hitMesh);
      this.cocoonGroup.add(grp);
      this.cocoons.push({ id: item.id, group: grp, hitMesh, basePos, phase: idx * 1.4 });
    });
  }

  getCocoonHitMeshes(): THREE.Object3D[] {
    return this.cocoons.map((c) => c.hitMesh);
  }

  update(
    dt: number,
    elapsed: number,
    brilliance: number,
    atmosphere: AtmosphereMode
  ): void {
    const safeDt = Math.min(dt, 0.05);
    const bNorm = brilliance / 100;

    this.breezeLevel = Math.max(0, this.breezeLevel - safeDt * 0.65);
    this.wavePulse = Math.max(0, this.wavePulse - safeDt * 0.52);

    this.auroraMat.uniforms.uTime.value = elapsed;
    this.auroraMat.uniforms.uBrilliance.value = bNorm;
    this.auroraMat.uniforms.uMicEnergy.value = this.micEnergy;

    this.lakeMat.uniforms.uTime.value = elapsed;
    this.lakeMat.uniforms.uBrilliance.value = bNorm;

    this.domeMat.uniforms.uTime.value = elapsed;
    this.domeMat.uniforms.uBrilliance.value = bNorm;

    for (const mat of [this.foliageMat, this.reflectionFoliageMat]) {
      mat.uniforms.uTime.value = elapsed;
      mat.uniforms.uBreeze.value = this.breezeLevel;
      mat.uniforms.uWavePulse.value = this.wavePulse + this.micEnergy * 0.65;
      mat.uniforms.uBrilliance.value = bNorm;
    }

    // Crown Astrolabe slow celestial rotation
    this.starGroup.rotation.y = elapsed * 0.36;
    this.starGroup.position.y = TREE_BASE_Y + TREE_HEIGHT + 0.42 + Math.sin(elapsed * 1.5) * 0.06;

    // Pipette droplet swelling animation
    if (this.pipettePulse > 0.01) {
      this.pipettePulse = Math.max(0, this.pipettePulse - safeDt * 2.2);
      const swell = Math.sin(this.pipettePulse * Math.PI);
      this.pipetteDroplet.scale.set(0.8 + swell * 0.7, 0.8 + swell * 1.25, 0.8 + swell * 0.7);
      this.pipetteDroplet.position.y = -0.22 - (1 - this.pipettePulse) * 0.25;
    } else {
      this.pipetteDroplet.scale.setScalar(0.01);
    }

    // Wish cocoons gentle orbital bob
    for (const c of this.cocoons) {
      c.group.position.y = c.basePos.y + Math.sin(elapsed * 1.3 + c.phase) * 0.16;
      c.group.rotation.y = elapsed * 0.65 + c.phase;
    }

    // Atmosphere particle motion
    this.atmoMat.size = atmosphere === 'fireflies' ? 0.36 : atmosphere === 'snow' ? 0.24 : 0.22;
    for (let i = 0; i < this.atmoCount; i++) {
      let x = this.atmoPositions[i * 3];
      let y = this.atmoPositions[i * 3 + 1];
      let z = this.atmoPositions[i * 3 + 2];
      const seed = this.atmoSeeds[i * 3];
      const spd = this.atmoSeeds[i * 3 + 1];

      if (atmosphere === 'snow' || atmosphere === 'flurry') {
        const fall = atmosphere === 'flurry' ? 1.55 : 0.58;
        const wind = (atmosphere === 'flurry' ? 1.15 : 0.25) + this.breezeLevel * 2.4;
        y -= fall * spd * safeDt;
        x += (Math.sin(elapsed * 0.9 + seed) * 0.35 + wind) * safeDt;
        z += Math.cos(elapsed * 0.7 + seed) * 0.25 * safeDt;
        if (y < 0.15) {
          y = 10.5;
          x = (Math.random() - 0.5) * 18;
          z = (Math.random() - 0.5) * 18;
        }
      } else if (atmosphere === 'fireflies') {
        x += Math.sin(elapsed * 0.9 + seed) * 0.55 * spd * safeDt + this.breezeLevel * 1.2 * safeDt;
        y += Math.cos(elapsed * 0.8 + seed * 1.4) * 0.35 * spd * safeDt;
        z += Math.cos(elapsed * 0.75 + seed * 0.8) * 0.55 * spd * safeDt;
        if (y < 0.4) y = 0.5;
        if (y > 9.5) y = 9.0;
      } else {
        // Rising bioluminescent motes
        y += 0.34 * spd * safeDt;
        x += (Math.sin(elapsed * 0.6 + seed) * 0.22 + this.breezeLevel * 1.6) * safeDt;
        z += Math.cos(elapsed * 0.55 + seed) * 0.22 * safeDt;
        if (y > 10.5) {
          y = 0.2;
          const r = Math.sqrt(Math.random()) * 10;
          const a = Math.random() * Math.PI * 2;
          x = Math.cos(a) * r;
          z = Math.sin(a) * r;
        }
      }

      if (Math.abs(x) > 12) x = -Math.sign(x) * 11;
      if (Math.abs(z) > 12) z = -Math.sign(z) * 11;

      this.atmoPositions[i * 3] = x;
      this.atmoPositions[i * 3 + 1] = y;
      this.atmoPositions[i * 3 + 2] = z;
    }
    this.atmoPoints.geometry.attributes.position.needsUpdate = true;
  }
}
