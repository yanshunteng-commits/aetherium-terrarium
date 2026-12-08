export type SpiritTier = 1 | 2 | 3 | 4;

export type SpatialMode = 'tree' | 'orbit' | 'vortex' | 'heart' | 'lake';

export type ScaleKey = 'pedro' | 'zako' | 'epic' | 'luminous';

export type MoodKey = 'curious' | 'joyful' | 'serene';

export type LensKey = 'standard' | 'low' | 'macro';

export type AtmosphereMode = 'motes' | 'snow' | 'fireflies' | 'flurry';

export type CocoonStyle = 'emerald' | 'blush' | 'amber' | 'starlight';

export interface PaletteConfig {
  id: string;
  nameZh: string;
  nameEn: string;
  swatch: [string, string];
  bgBottom: string;
  bgTop: string;
  fog: string;
  auroraA: string;
  auroraB: string;
  auroraC: string;
  foliageBase: string;
  foliageTip: string;
  foliageAccent: string;
  trunkGlow: string;
  lakeTint: string;
  domeRim: string;
  tierColors: Record<SpiritTier, { core: string; body: string; rim: string }>;
  uiAccent: string;
  uiAccentSoft: string;
}

export interface WishCocoonData {
  id: string;
  to: string;
  message: string;
  from: string;
  style: CocoonStyle;
  createdAt: number;
  builtIn?: boolean;
}

export interface CapsulePayload {
  v: 1;
  p: number;
  m: SpatialMode;
  s: ScaleKey;
  c: [number, number, number, number];
  e: number;
  t: number;
  g: number;
  d: boolean;
  a: AtmosphereMode;
  mood: MoodKey;
  n?: {
    to: string;
    message: string;
    from: string;
    style: CocoonStyle;
  };
}

export interface AppState {
  paletteIndex: number;
  autoSymphony: boolean;
  mode: SpatialMode;
  scale: ScaleKey;
  mood: MoodKey;
  lens: LensKey;
  atmosphere: AtmosphereMode;
  domeVisible: boolean;
  gatherAmount: number;
  elasticity: number;
  tempo: number;
  brilliance: number;
  audioEnabled: boolean;
  voiceEnabled: boolean;
  ambientChorus: boolean;
  micEnabled: boolean;
  hudCollapsed: boolean;
  counts: [number, number, number, number];
  totalFusions: number;
  rageLevel: number; // 0..100 Thanos red-temp meter
  snapCount: number;
  dustingActive: boolean;
}
