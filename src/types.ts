export type SpiritTier = 1 | 2 | 3 | 4;

export type SpatialMode = 'tree' | 'orbit' | 'vortex' | 'heart' | 'lake';

export type ScaleKey = 'pentatonic' | 'lydian' | 'dorian' | 'luminous';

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
  p: number; // palette index
  m: SpatialMode;
  s: ScaleKey;
  c: [number, number, number, number]; // counts of tiers 1..4
  e: number; // elasticity 0..100
  t: number; // tempo 0..100
  g: number; // brilliance 0..100
  d: boolean; // crystal dome visible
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
  gatherAmount: number; // 0..1
  elasticity: number; // 20..100
  tempo: number; // 20..100
  brilliance: number; // 30..100
  audioEnabled: boolean;
  ambientChorus: boolean;
  micEnabled: boolean;
  hudCollapsed: boolean;
  counts: [number, number, number, number];
  totalFusions: number;
}
