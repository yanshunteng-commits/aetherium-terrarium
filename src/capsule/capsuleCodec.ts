import type {
  AppState,
  AtmosphereMode,
  CapsulePayload,
  CocoonStyle,
  MoodKey,
  ScaleKey,
  SpatialMode,
  WishCocoonData
} from '../types';
import { HAUTE_PALETTES, STARTER_COCOONS } from '../config/palettes';

const STORAGE_KEY = 'aetherium_cocoons_v1';

const VALID_MODES = new Set<SpatialMode>(['tree', 'orbit', 'vortex', 'heart', 'lake']);
const VALID_SCALES = new Set<ScaleKey>(['pentatonic', 'lydian', 'dorian', 'luminous']);
const VALID_ATMO = new Set<AtmosphereMode>(['motes', 'snow', 'fireflies', 'flurry']);
const VALID_MOODS = new Set<MoodKey>(['curious', 'joyful', 'serene']);
const VALID_STYLES = new Set<CocoonStyle>(['emerald', 'blush', 'amber', 'starlight']);

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function buildCapsulePayload(
  state: AppState,
  attachedNote?: WishCocoonData
): CapsulePayload {
  const payload: CapsulePayload = {
    v: 1,
    p: state.paletteIndex,
    m: state.mode,
    s: state.scale,
    c: [...state.counts] as [number, number, number, number],
    e: Math.round(state.elasticity),
    t: Math.round(state.tempo),
    g: Math.round(state.brilliance),
    d: state.domeVisible,
    a: state.atmosphere,
    mood: state.mood
  };

  if (attachedNote) {
    payload.n = {
      to: attachedNote.to.slice(0, 48),
      message: attachedNote.message.slice(0, 260),
      from: attachedNote.from.slice(0, 48),
      style: attachedNote.style
    };
  }
  return payload;
}

export function encodeCapsuleUrl(payload: CapsulePayload): string {
  const encoded = toBase64Url(JSON.stringify(payload));
  const base = window.location.href.split('#')[0];
  return `${base}#capsule=${encoded}`;
}

export function decodeCapsuleFromHash(hashStr: string): CapsulePayload | null {
  if (!hashStr || !hashStr.startsWith('#capsule=')) return null;
  try {
    const raw = fromBase64Url(hashStr.slice('#capsule='.length));
    const parsed = JSON.parse(raw) as Partial<CapsulePayload>;
    if (parsed.v !== 1) return null;

    const p =
      typeof parsed.p === 'number' && Number.isInteger(parsed.p)
        ? Math.max(0, Math.min(HAUTE_PALETTES.length - 1, parsed.p))
        : 0;
    const m = parsed.m && VALID_MODES.has(parsed.m) ? parsed.m : 'tree';
    const s = parsed.s && VALID_SCALES.has(parsed.s) ? parsed.s : 'pentatonic';
    const a = parsed.a && VALID_ATMO.has(parsed.a) ? parsed.a : 'motes';
    const mood = parsed.mood && VALID_MOODS.has(parsed.mood) ? parsed.mood : 'curious';

    const rawCounts = Array.isArray(parsed.c) && parsed.c.length === 4 ? parsed.c : [20, 14, 6, 2];
    const c: [number, number, number, number] = [
      clampInt(rawCounts[0], 0, 48, 18),
      clampInt(rawCounts[1], 0, 32, 12),
      clampInt(rawCounts[2], 0, 20, 6),
      clampInt(rawCounts[3], 0, 12, 2)
    ];

    const out: CapsulePayload = {
      v: 1,
      p,
      m,
      s,
      c,
      e: clampInt(parsed.e, 20, 100, 82),
      t: clampInt(parsed.t, 20, 100, 66),
      g: clampInt(parsed.g, 30, 100, 86),
      d: typeof parsed.d === 'boolean' ? parsed.d : true,
      a,
      mood
    };

    if (parsed.n && typeof parsed.n === 'object' && typeof parsed.n.message === 'string') {
      const style = VALID_STYLES.has(parsed.n.style as CocoonStyle)
        ? (parsed.n.style as CocoonStyle)
        : 'emerald';
      out.n = {
        to: String(parsed.n.to || '星海来客').slice(0, 48),
        message: String(parsed.n.message).slice(0, 260),
        from: String(parsed.n.from || '匿名守林人').slice(0, 48),
        style
      };
    }

    return out;
  } catch {
    return null;
  }
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function loadCocoons(): WishCocoonData[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [...STARTER_COCOONS];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...STARTER_COCOONS];
    const custom = parsed.filter(
      (x): x is WishCocoonData =>
        x &&
        typeof x === 'object' &&
        typeof x.id === 'string' &&
        typeof x.message === 'string' &&
        x.message.trim().length > 0
    );
    return [...custom, ...STARTER_COCOONS];
  } catch {
    return [...STARTER_COCOONS];
  }
}

export function saveUserCocoon(item: WishCocoonData, existing: WishCocoonData[]): WishCocoonData[] {
  const next = [item, ...existing];
  try {
    const customOnly = next.filter((c) => !c.builtIn).slice(0, 24);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(customOnly));
  } catch {
    // Ignore storage quota / private mode errors
  }
  return next;
}
