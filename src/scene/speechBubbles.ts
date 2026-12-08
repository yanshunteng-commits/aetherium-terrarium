import * as THREE from 'three';

interface FloatingBubble {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  tex: THREE.CanvasTexture;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
}

/**
 * Renders crisp 3D neon meme speech bubbles ("闸口~ 闸口~ ♡", "别逼我打响指!", "不要啊~闸口——")
 * that float organically upward in 3D space above characters.
 */
export class SpeechBubbleSystem {
  readonly group = new THREE.Group();
  private bubbles: FloatingBubble[] = [];
  private readonly maxBubbles = 16;

  spawn(
    worldPos: THREE.Vector3,
    text: string,
    kind: 'zako' | 'rage' | 'dust' | 'snap' = 'zako'
  ): void {
    if (this.bubbles.length >= this.maxBubbles) {
      const oldest = this.bubbles.shift();
      if (oldest) this.disposeOne(oldest);
    }

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 148;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const palette =
      kind === 'rage'
        ? { bg: 'rgba(56, 8, 22, 0.88)', border: '#ff4d6d', text: '#ffe6eb', glow: 'rgba(255,77,109,0.65)' }
        : kind === 'snap'
          ? { bg: 'rgba(42, 16, 68, 0.92)', border: '#ffd166', text: '#fff5cc', glow: 'rgba(255,209,102,0.85)' }
          : kind === 'dust'
            ? { bg: 'rgba(26, 18, 36, 0.78)', border: '#c084fc', text: '#e9d5ff', glow: 'rgba(192,132,252,0.55)' }
            : { bg: 'rgba(14, 18, 42, 0.86)', border: '#ff66c4', text: '#fff0fb', glow: 'rgba(255,102,196,0.72)' };

    // Rounded neon glass pill
    ctx.save();
    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = 22;
    this.roundRect(ctx, 26, 22, 460, 96, 48);
    ctx.fillStyle = palette.bg;
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = palette.border;
    ctx.stroke();
    ctx.restore();

    // Crisp Chinese + emoji meme typography
    ctx.fillStyle = palette.text;
    ctx.font = '700 38px "PingFang SC", "Microsoft YaHei", "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 72, 428);

    const tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      depthTest: false
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(worldPos);
    sprite.position.y += 0.65;
    sprite.renderOrder = 18;
    const wScale = kind === 'snap' ? 2.5 : 1.85;
    sprite.scale.set(wScale, wScale * (148 / 512), 1);

    this.group.add(sprite);
    this.bubbles.push({
      sprite,
      mat,
      tex,
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.45, kind === 'snap' ? 1.15 : 0.85, (Math.random() - 0.5) * 0.45),
      age: 0,
      maxAge: kind === 'snap' ? 2.4 : 1.75
    });
  }

  update(dt: number): void {
    const safeDt = Math.min(dt, 0.05);
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.age += safeDt;
      if (b.age >= b.maxAge) {
        this.disposeOne(b);
        this.bubbles.splice(i, 1);
        continue;
      }
      const p = b.age / b.maxAge;
      b.sprite.position.addScaledVector(b.vel, safeDt);
      b.vel.multiplyScalar(Math.pow(0.45, safeDt));
      // Pop-in elastic scale then smooth fade out
      const pop = p < 0.14 ? 0.55 + (p / 0.14) * 0.55 : 1.1 - Math.max(0, p - 0.14) * 0.12;
      const baseW = b.maxAge > 2.0 ? 2.5 : 1.85;
      b.sprite.scale.set(baseW * pop, baseW * (148 / 512) * pop, 1);
      b.mat.opacity = p < 0.72 ? 1.0 : Math.max(0, 1 - (p - 0.72) / 0.28);
    }
  }

  private disposeOne(b: FloatingBubble): void {
    this.group.remove(b.sprite);
    b.mat.dispose();
    b.tex.dispose();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
