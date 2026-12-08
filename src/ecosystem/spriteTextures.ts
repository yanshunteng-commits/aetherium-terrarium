import * as THREE from 'three';
import type { SpiritTier } from '../types';
import { DEFAULT_CHARACTER_SPRITES } from '../assets/characterSprites';

const CUSTOM_SPRITE_STORAGE_PREFIX = 'zako_thanos_custom_t';

export class SpriteTextureBank {
  private textures = new Map<SpiritTier, THREE.Texture>();
  private currentUrls = new Map<SpiritTier, string>();

  constructor() {
    ([1, 2, 3, 4] as SpiritTier[]).forEach((tier) => {
      const tex = new THREE.Texture();
      tex.colorSpace = THREE.NoColorSpace;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      this.textures.set(tier, tex);

      const saved = this.loadSavedCustom(tier);
      this.loadImageIntoTexture(tier, saved || DEFAULT_CHARACTER_SPRITES[tier], Boolean(saved));
    });
  }

  getTexture(tier: SpiritTier): THREE.Texture {
    return this.textures.get(tier)!;
  }

  getPreviewUrl(tier: SpiritTier): string {
    return this.currentUrls.get(tier) || DEFAULT_CHARACTER_SPRITES[tier];
  }

  private loadSavedCustom(tier: SpiritTier): string | null {
    try {
      return window.localStorage.getItem(`${CUSTOM_SPRITE_STORAGE_PREFIX}${tier}`);
    } catch {
      return null;
    }
  }

  private loadImageIntoTexture(tier: SpiritTier, dataUrl: string, applySoftMask: boolean): void {
    this.currentUrls.set(tier, dataUrl);
    const tex = this.textures.get(tier);
    if (!tex) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!applySoftMask) {
        tex.image = img;
        tex.needsUpdate = true;
        return;
      }

      // Convert user-uploaded square photo into a sleek circular/soft-feathered portrait cutout
      const size = 384;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        tex.image = img;
        tex.needsUpdate = true;
        return;
      }

      const side = Math.min(img.naturalWidth || size, img.naturalHeight || size);
      const sx = ((img.naturalWidth || size) - side) / 2;
      const sy = ((img.naturalHeight || size) - side) / 2;

      ctx.save();
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size * 0.455, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
      ctx.restore();

      // Luminous soft edge polish
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size * 0.452, 0, Math.PI * 2);
      ctx.stroke();

      tex.image = canvas;
      tex.needsUpdate = true;
    };
    img.src = dataUrl;
  }

  async setCustomFile(tier: SpiritTier, file: File): Promise<string> {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('读取图片失败'));
      reader.readAsDataURL(file);
    });

    // Compress uploaded image to <= 384px WebP/PNG so localStorage stays lightweight
    const compressed = await this.compressImage(dataUrl);
    try {
      window.localStorage.setItem(`${CUSTOM_SPRITE_STORAGE_PREFIX}${tier}`, compressed);
    } catch {
      // Ignore quota exceeded
    }
    const isPngWithTransparency = file.type === 'image/png' || file.type === 'image/webp';
    this.loadImageIntoTexture(tier, compressed, !isPngWithTransparency);
    return compressed;
  }

  resetAll(): void {
    ([1, 2, 3, 4] as SpiritTier[]).forEach((tier) => {
      try {
        window.localStorage.removeItem(`${CUSTOM_SPRITE_STORAGE_PREFIX}${tier}`);
      } catch {
        // Ignore
      }
      this.loadImageIntoTexture(tier, DEFAULT_CHARACTER_SPRITES[tier], false);
    });
  }

  private compressImage(srcUrl: string): Promise<string> {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const size = 384;
        const c = document.createElement('canvas');
        c.width = size;
        c.height = size;
        const ctx = c.getContext('2d');
        if (!ctx) {
          resolve(srcUrl);
          return;
        }
        const side = Math.min(img.naturalWidth || size, img.naturalHeight || size);
        const sx = ((img.naturalWidth || size) - side) / 2;
        const sy = ((img.naturalHeight || size) - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(c.toDataURL('image/webp', 0.84));
      };
      img.onerror = () => resolve(srcUrl);
      img.src = srcUrl;
    });
  }
}
