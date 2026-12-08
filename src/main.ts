import './styles/main.css';
import * as THREE from 'three';
import type { AppState, LensKey, WishCocoonData } from './types';
import { HAUTE_PALETTES, SCALES, TIER_META } from './config/palettes';
import { WorldStage } from './scene/worldStage';
import { SpriteTextureBank } from './ecosystem/spriteTextures';
import { EcosystemEngine, type SpiritAgent } from './ecosystem/ecosystemEngine';
import { SoundscapeEngine } from './audio/soundscapeEngine';
import { MicResonanceAnalyzer } from './audio/micResonance';
import {
  buildCapsulePayload,
  decodeCapsuleFromHash,
  encodeCapsuleUrl,
  loadCocoons,
  saveUserCocoon
} from './capsule/capsuleCodec';
import { renderCommemorativePoster } from './capsule/posterExport';
import { HudController } from './ui/hud';

const LENS_PRESETS: Record<LensKey, { radius: number; polar: number; targetY: number; fov: number }> = {
  standard: { radius: 15.8, polar: 1.33, targetY: 3.95, fov: 44 },
  low: { radius: 13.6, polar: 1.5, targetY: 4.25, fov: 48 },
  macro: { radius: 8.2, polar: 1.28, targetY: 3.95, fov: 36 }
};

function bootstrap(): void {
  const stageEl = document.getElementById('canvas-stage');
  const hudRoot = document.getElementById('hud-root');
  if (!stageEl || !hudRoot) return;

  const isMobile = window.innerWidth < 760 || navigator.maxTouchPoints > 1;
  const capsule = decodeCapsuleFromHash(window.location.hash);

  const state: AppState = {
    paletteIndex: capsule?.p ?? 0,
    autoSymphony: false,
    mode: capsule?.m ?? 'tree',
    scale: capsule?.s ?? 'pedro',
    mood: capsule?.mood ?? 'curious',
    lens: 'standard',
    atmosphere: capsule?.a ?? 'motes',
    domeVisible: capsule?.d ?? true,
    gatherAmount: 0,
    elasticity: capsule?.e ?? 84,
    tempo: capsule?.t ?? 72,
    brilliance: capsule?.g ?? 88,
    audioEnabled: false,
    voiceEnabled: true,
    ambientChorus: true,
    micEnabled: false,
    hudCollapsed: false,
    counts: capsule?.c ?? [13, 10, 5, 3],
    totalFusions: 0,
    rageLevel: 22,
    snapCount: 0,
    dustingActive: false
  };

  let palette = HAUTE_PALETTES[state.paletteIndex];
  let cocoons: WishCocoonData[] = loadCocoons();
  let attachedCapsuleCocoonId: string | null = null;

  if (capsule?.n) {
    const incoming: WishCocoonData = {
      id: `capsule-${Date.now()}`,
      to: capsule.n.to,
      message: capsule.n.message,
      from: capsule.n.from,
      style: capsule.n.style,
      createdAt: Date.now()
    };
    cocoons = [incoming, ...cocoons];
    attachedCapsuleCocoonId = incoming.id;
  }

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  stageEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(palette.bgBottom);
  scene.fog = new THREE.FogExp2(palette.fog, 0.022);

  const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 140);

  const hemiLight = new THREE.HemisphereLight(palette.auroraA, palette.bgBottom, 1.15);
  const keyLight = new THREE.PointLight(palette.auroraC, 2.2, 24);
  keyLight.position.set(4.5, 9.2, 6.2);
  const rimLight = new THREE.PointLight(palette.auroraA, 1.8, 22);
  rimLight.position.set(-5.2, 4.0, -4.5);
  scene.add(hemiLight, keyLight, rimLight);

  const soundscape = new SoundscapeEngine();
  soundscape.setScale(state.scale);

  const textureBank = new SpriteTextureBank();

  let elapsedTime = 0;

  const worldStage = new WorldStage(palette, isMobile);
  worldStage.setDomeVisible(state.domeVisible);
  worldStage.syncCocoons(cocoons);
  scene.add(worldStage.group);

  let hud!: HudController;

  const ecosystem = new EcosystemEngine(palette, textureBank, {
    onPlayNote: (tier, hNorm, vel, pan) => soundscape.playSpiritNote(tier, hNorm, vel, pan),
    onTauntChirp: (pan, forceVoice) => soundscape.playTauntChirp(pan, Boolean(forceVoice)),
    onThanosRageVoice: (pan, forceVoice) => soundscape.playThanosRageVoice(pan, Boolean(forceVoice)),
    onFusionSound: (newTier) => {
      soundscape.playFusionChord(newTier);
      worldStage.pulseWave();
      const info = TIER_META[newTier];
      hud?.showToast(`魔性合体成功 ✦ 诞生「${info.nameZh} · ${info.roleZh}」`);
    },
    onInfinitySnapAudio: () => soundscape.playInfinitySnap(),
    onBeatPulse: () => soundscape.playBeatPulse(),
    onSplashRipple: (x, z, intensity) => worldStage.triggerRipple(x, z, intensity, elapsedTime),
    onCountsChanged: (counts, totalFusions) => {
      state.counts = counts;
      state.totalFusions = totalFusions;
      hud?.syncState(state, palette, true);
    },
    onRageChanged: (rage, snapCount, dustingActive) => {
      state.rageLevel = rage;
      state.snapCount = snapCount;
      state.dustingActive = dustingActive;
      hud?.syncState(state, palette);
    },
    onSnapFlash: () => {
      hud?.triggerSnapFlash();
      worldStage.pulseWave();
    },
    onToast: (msg) => hud?.showToast(msg)
  });
  scene.add(ecosystem.group);
  ecosystem.seedPopulation(state.counts, state.mode);

  const micAnalyzer = new MicResonanceAnalyzer({
    onBreath: (strength) => {
      worldStage.pulseBreeze(strength);
      ecosystem.applyBreeze(strength * 3.8);
      soundscape.playBreezeChime();
    },
    onTone: (pitchNorm, energy) => ecosystem.triggerMicResonance(pitchNorm, energy),
    onEnergy: (level) => worldStage.setMicEnergy(level),
    onStateChange: (active, msg) => {
      state.micEnabled = active;
      hud.syncState(state, palette);
      if (msg) hud.showToast(msg);
    }
  });

  const camState = {
    azimuth: 0.25,
    polar: LENS_PRESETS.standard.polar,
    radius: LENS_PRESETS.standard.radius,
    targetY: LENS_PRESETS.standard.targetY,
    targetAzimuth: 0.25,
    targetPolar: LENS_PRESETS.standard.polar,
    targetRadius: LENS_PRESETS.standard.radius,
    targetLookY: LENS_PRESETS.standard.targetY,
    targetFov: LENS_PRESETS.standard.fov
  };

  let userMutedAudio = false;
  const ensureAudioAwake = () => {
    if (!state.audioEnabled && !userMutedAudio) {
      if (soundscape.unlock()) {
        state.audioEnabled = true;
        hud.syncState(state, palette);
      }
    }
  };

  const applyPalette = (idx: number, silent = false) => {
    state.paletteIndex = ((idx % HAUTE_PALETTES.length) + HAUTE_PALETTES.length) % HAUTE_PALETTES.length;
    palette = HAUTE_PALETTES[state.paletteIndex];
    scene.background = new THREE.Color(palette.bgBottom);
    (scene.fog as THREE.FogExp2).color.set(palette.fog);
    hemiLight.color.set(palette.auroraA);
    hemiLight.groundColor.set(palette.bgBottom);
    keyLight.color.set(palette.auroraC);
    rimLight.color.set(palette.auroraA);

    worldStage.setPalette(palette);
    ecosystem.setPalette(palette);
    hud.syncState(state, palette);
    if (!silent) hud.showToast(`灯光主题切换 · ${palette.nameZh}`);
  };

  const copyText = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  };

  hud = new HudController(hudRoot, {
    onSelectPalette: (idx) => {
      state.autoSymphony = false;
      applyPalette(idx);
    },
    onToggleAutoSymphony: () => {
      state.autoSymphony = !state.autoSymphony;
      hud.syncState(state, palette);
      hud.showToast(state.autoSymphony ? '自动霓虹蹦迪灯光已开启 ✦' : '已定格当前灯光主题');
    },
    onSelectMode: (mode) => {
      ensureAudioAwake();
      state.mode = mode;
      worldStage.pulseWave();
      hud.syncState(state, palette);
      const labelMap = {
        tree: '闸口神树 · 佩德罗小浣熊包围紫薯灭霸',
        orbit: '星轨蹦迪 · 旋转光针扫过自动发声',
        vortex: '佩德罗漩涡 · 全员魔性旋转升空',
        heart: '灭霸比心 · 反差萌心跳共鸣阵',
        lake: '镜湖对峙 · 贴水泛起声波涟漪'
      };
      hud.showToast(labelMap[mode]);
    },
    onSelectMood: (mood) => {
      state.mood = mood;
      hud.syncState(state, palette);
    },
    onSelectLens: (lens) => {
      state.lens = lens;
      const p = LENS_PRESETS[lens];
      camState.targetRadius = p.radius;
      camState.targetPolar = p.polar;
      camState.targetLookY = p.targetY;
      camState.targetFov = p.fov;
      hud.syncState(state, palette);
    },
    onSelectScale: (scale) => {
      ensureAudioAwake();
      state.scale = scale;
      soundscape.setScale(scale);
      hud.syncState(state, palette);
      ecosystem.triggerHarmonicWave(false);
      hud.showToast(`BGM 风格切换 · ${SCALES[scale].nameZh}`);
    },
    onSelectAtmosphere: (atmo) => {
      state.atmosphere = atmo;
      hud.syncState(state, palette);
    },
    onToggleDome: () => {
      state.domeVisible = !state.domeVisible;
      worldStage.setDomeVisible(state.domeVisible);
      hud.syncState(state, palette);
    },
    onToggleChorus: () => {
      state.ambientChorus = !state.ambientChorus;
      hud.syncState(state, palette);
      hud.showToast(state.ambientChorus ? '佩德罗蹦迪节拍已恢复' : '已暂停自动节拍');
    },
    onChangeElasticity: (val) => {
      state.elasticity = val;
    },
    onChangeTempo: (val) => {
      state.tempo = val;
    },
    onChangeBrilliance: (val) => {
      state.brilliance = val;
    },
    onChangeGather: (val) => {
      state.gatherAmount = val;
    },
    onDispenseOne: () => {
      ensureAudioAwake();
      hud.hideGestureWhisper();
      worldStage.pulsePipette();
      ecosystem.dispenseFromNozzle(Math.random() < 0.4 ? 2 : 1, '空投！闸口~ ♡');
    },
    onDispenseCascade: () => {
      ensureAudioAwake();
      hud.hideGestureWhisper();
      for (let i = 0; i < 6; i++) {
        window.setTimeout(() => {
          worldStage.pulsePipette();
          ecosystem.dispenseFromNozzle(i % 2 === 0 ? 1 : 2, i === 0 ? '小浣熊空降！闸口闸口！' : undefined);
        }, i * 155);
      }
      hud.showToast('空投 6 只魔性小浣熊支援嘲讽 ✦');
    },
    onHarmonicWave: () => {
      ensureAudioAwake();
      hud.hideGestureWhisper();
      worldStage.pulseWave();
      const fused = ecosystem.triggerHarmonicWave(true);
      if (fused === 0) hud.showToast('全树齐喊「闸口~闸口~♡」✦');
    },
    onTriggerBreeze: () => {
      ensureAudioAwake();
      worldStage.pulseBreeze(1.15);
      ecosystem.applyBreeze(4.4);
      soundscape.playBreezeChime();
    },
    onTriggerSnap: () => {
      ensureAudioAwake();
      hud.hideGestureWhisper();
      ecosystem.triggerInfinitySnap();
    },
    onToggleVoice: () => {
      ensureAudioAwake();
      const next = soundscape.toggleVoice();
      state.voiceEnabled = next;
      hud.syncState(state, palette);
      hud.showToast(next ? '「闸口闸口」魔性语音喊麦已开启 ✦' : '已关闭语音喊麦');
    },
    onToggleMic: () => {
      ensureAudioAwake();
      void micAnalyzer.toggle();
    },
    onToggleAudio: () => {
      const next = soundscape.toggle();
      state.audioEnabled = next;
      userMutedAudio = !next;
      hud.syncState(state, palette);
      hud.showToast(next ? '佩德罗电音与响指音效已开启 ✦' : '已静音');
    },
    onCapturePoster: () => {
      renderer.render(scene, camera);
      return renderCommemorativePoster(renderer.domElement, state, palette);
    },
    onCopyCapsuleLink: async (note) => {
      const payload = buildCapsulePayload(state, note);
      const url = encodeCapsuleUrl(payload);
      window.history.replaceState(null, '', `#capsule=${url.split('#capsule=')[1]}`);
      const ok = await copyText(url);
      hud.showToast(
        ok
          ? '「闸口生态胶囊」链接已复制！对方打开即可复现此刻阵营与电音'
          : '生态胶囊链接已写入地址栏，可直接复制分享'
      );
    },
    onCreateCocoon: (data) => {
      const item: WishCocoonData = { ...data, id: `user-${Date.now()}`, createdAt: Date.now() };
      cocoons = saveUserCocoon(item, cocoons);
      worldStage.syncCocoons(cocoons);
      hud.setCocoons(cocoons);
      return item;
    },
    onUploadSprite: (tier, file) => textureBank.setCustomFile(tier, file),
    onResetSprites: () => textureBank.resetAll(),
    getSpritePreview: (tier) => textureBank.getPreviewUrl(tier),
    onUploadVoice: (faction, file) => {
      ensureAudioAwake();
      return soundscape.setCustomVoiceFile(faction, file);
    },
    onResetVoices: () => soundscape.resetCustomVoices(),
    getVoiceLabel: (faction) => soundscape.getVoiceLabel(faction)
  });

  hud.setCocoons(cocoons);
  hud.syncState(state, palette);

  if (capsule) {
    hud.showToast('已解封「闸口灭霸树」生态胶囊 ✦');
    if (attachedCapsuleCocoonId) {
      window.setTimeout(() => {
        if (attachedCapsuleCocoonId) hud.openCocoonViewer(attachedCapsuleCocoonId);
      }, 1200);
    }
  }

  // Interactive 3D Pointer, Raycasting, Orbit, Face-Taunt & Drag-to-Fuse
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const dragPlane = new THREE.Plane();
  const lakePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hitPoint = new THREE.Vector3();

  let pointerMode: 'none' | 'orbit' | 'spirit' = 'none';
  let activeSpirit: SpiritAgent | null = null;
  let prevX = 0;
  let prevY = 0;
  let movedDistance = 0;
  let spiritDragging = false;
  let lastInteractionAt = 0;

  const setNdc = (clientX: number, clientY: number) => {
    pointerNdc.x = (clientX / window.innerWidth) * 2 - 1;
    pointerNdc.y = -(clientY / window.innerHeight) * 2 + 1;
  };

  renderer.domElement.addEventListener('pointerdown', (e) => {
    ensureAudioAwake();
    lastInteractionAt = elapsedTime;
    setNdc(e.clientX, e.clientY);
    prevX = e.clientX;
    prevY = e.clientY;
    movedDistance = 0;
    spiritDragging = false;

    raycaster.setFromCamera(pointerNdc, camera);

    const cocoonHits = raycaster.intersectObjects(worldStage.getCocoonHitMeshes(), false);
    if (cocoonHits.length > 0) {
      const cid = cocoonHits[0].object.userData.cocoonId as string | undefined;
      if (cid) {
        hud.hideGestureWhisper();
        hud.openCocoonViewer(cid);
        return;
      }
    }

    const spiritHits = raycaster.intersectObjects(ecosystem.getHitMeshes(), false);
    if (spiritHits.length > 0) {
      const sid = spiritHits[0].object.userData.spiritId as number | undefined;
      const found = sid !== undefined ? ecosystem.getSpiritById(sid) : undefined;
      if (found) {
        pointerMode = 'spirit';
        activeSpirit = found;
        const camDir = new THREE.Vector3();
        camera.getWorldDirection(camDir);
        dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), found.position);
        renderer.domElement.setPointerCapture(e.pointerId);
        return;
      }
    }

    pointerMode = 'orbit';
    renderer.domElement.setPointerCapture(e.pointerId);
    if (raycaster.ray.intersectPlane(lakePlane, hitPoint) && hitPoint.length() < 12) {
      worldStage.triggerRipple(hitPoint.x, hitPoint.z, 0.72, elapsedTime);
    }
  });

  renderer.domElement.addEventListener('pointermove', (e) => {
    setNdc(e.clientX, e.clientY);
    const dx = e.clientX - prevX;
    const dy = e.clientY - prevY;
    prevX = e.clientX;
    prevY = e.clientY;

    if (pointerMode === 'spirit' && activeSpirit) {
      movedDistance += Math.hypot(dx, dy);
      if (movedDistance > 6 && !spiritDragging) {
        spiritDragging = true;
        hud.hideGestureWhisper();
        stageEl.classList.add('dragging-spirit');
        ecosystem.startDrag(activeSpirit);
      }
      if (spiritDragging) {
        raycaster.setFromCamera(pointerNdc, camera);
        if (raycaster.ray.intersectPlane(dragPlane, hitPoint)) {
          ecosystem.moveDrag(hitPoint);
        }
      }
      return;
    }

    if (pointerMode === 'orbit') {
      lastInteractionAt = elapsedTime;
      movedDistance += Math.hypot(dx, dy);
      camState.targetAzimuth -= dx * 0.0065;
      camState.targetPolar = THREE.MathUtils.clamp(camState.targetPolar - dy * 0.0055, 0.45, 1.54);
      if (movedDistance > 25) hud.hideGestureWhisper();
      return;
    }

    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(ecosystem.getHitMeshes(), false);
    if (hits.length > 0) {
      const sid = hits[0].object.userData.spiritId as number;
      ecosystem.setHoveredSpirit(sid);
      stageEl.classList.add('hover-spirit');
      if (Math.hypot(dx, dy) > 12) ecosystem.strumAlongPoint(hits[0].point);
    } else {
      ecosystem.setHoveredSpirit(null);
      stageEl.classList.remove('hover-spirit');
    }
  });

  const endPointer = (e: PointerEvent) => {
    if (pointerMode === 'spirit' && activeSpirit) {
      stageEl.classList.remove('dragging-spirit');
      if (spiritDragging) {
        ecosystem.endDrag();
      } else {
        hud.hideGestureWhisper();
        ecosystem.pokeSpirit(activeSpirit);
      }
    }
    pointerMode = 'none';
    activeSpirit = null;
    spiritDragging = false;
    if (renderer.domElement.hasPointerCapture(e.pointerId)) {
      renderer.domElement.releasePointerCapture(e.pointerId);
    }
  };

  renderer.domElement.addEventListener('pointerup', endPointer);
  renderer.domElement.addEventListener('pointercancel', endPointer);

  renderer.domElement.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      lastInteractionAt = elapsedTime;
      camState.targetRadius = THREE.MathUtils.clamp(camState.targetRadius + e.deltaY * 0.008, 6.0, 22.0);
    },
    { passive: false }
  );

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  let lastFrameMs = performance.now();
  let lastSymphonySwitch = 0;

  const animate = (nowMs: number) => {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (nowMs - lastFrameMs) / 1000);
    lastFrameMs = nowMs;
    elapsedTime += dt;

    if (pointerMode !== 'orbit' && elapsedTime - lastInteractionAt > 2.2) {
      camState.targetAzimuth += dt * 0.12;
    }

    if (state.autoSymphony && elapsedTime - lastSymphonySwitch > 10) {
      lastSymphonySwitch = elapsedTime;
      applyPalette(state.paletteIndex + 1, true);
    }

    const damp = 1 - Math.exp(-dt * 5.2);
    camState.azimuth = THREE.MathUtils.lerp(camState.azimuth, camState.targetAzimuth, damp);
    camState.polar = THREE.MathUtils.lerp(camState.polar, camState.targetPolar, damp);
    camState.radius = THREE.MathUtils.lerp(camState.radius, camState.targetRadius, damp);
    camState.targetY = THREE.MathUtils.lerp(camState.targetY, camState.targetLookY, damp);

    if (Math.abs(camera.fov - camState.targetFov) > 0.05) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, camState.targetFov, damp);
      camera.updateProjectionMatrix();
    }

    camera.position.set(
      Math.sin(camState.polar) * Math.sin(camState.azimuth) * camState.radius,
      camState.targetY + Math.cos(camState.polar) * camState.radius,
      Math.sin(camState.polar) * Math.cos(camState.azimuth) * camState.radius
    );
    camera.position.y = Math.max(0.75, camera.position.y);
    camera.lookAt(0, camState.targetY, 0);

    micAnalyzer.sample(nowMs);
    worldStage.update(dt, elapsedTime, state.brilliance, state.atmosphere);
    ecosystem.update(dt, elapsedTime, state, camera.position);

    renderer.render(scene, camera);
  };

  requestAnimationFrame(animate);
}

bootstrap();
