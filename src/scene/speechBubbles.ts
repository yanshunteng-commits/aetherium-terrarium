import * as THREE from 'three';

interface FloatingBubble {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  tex: THREE.CanvasTexture;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  baseWidth: number;
}

/**
 * Refined translucent optical-glass floating kinetic lyric whispers in 3D space.
 * Replaces bulky opaque stickers with delicate hairline frosted-glass ribbons & luminous serif/sans type.
 */
export class SpeechBubbleSystem {
  readonly group = new THREE.Group();
  private bubbles: FloatingBubble[] = [];
  private readonly maxBubbles = 10;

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
    canvas.width = 640;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const theme =
      kind === 'rage'
        ? {
            bgA: 'rgba(38, 8, 18, 0.64)',
            bgB: 'rgba(20, 6, 16, 0.44)',
            rim: 'rgba(255, 118, 146, 0.62)',
            dot: '#ff6482',
            text: '#fff2f5',
            glow: 'rgba(255, 90, 128, 0.35)'
          }
        : kind === 'snap'
          ? {
              bgA: 'rgba(36, 20, 56, 0.72)',
              bgB: 'rgba(22, 12, 42, 0.50)',
              rim: 'rgba(255, 218, 128, 0.82)',
              dot: '#ffd166',
              text: '#fff9e6',
              glow: 'rgba(255, 209, 102, 0.48)'
            }
          : kind === 'dust'
            ? {
                bgA: 'rgba(20, 14, 34, 0.56)',
                bgB: 'rgba(12, 8, 24, 0.36)',
                rim: 'rgba(206, 168, 255, 0.50)',
                dot: '#d4a6ff',
                text: '#f3e8ff',
                glow: 'rgba(192, 132, 252, 0.32)'
              }
            : {
                bgA: 'rgba(14, 14, 34, 0.58)',
                bgB: 'rgba(8, 10, 26, 0.38)',
                rim: 'rgba(255, 168, 224, 0.55)',
                dot: '#ff8fd4',
                text: '#fff7fc',
                glow: 'rgba(255, 140, 212, 0.32)'
              };

    // Measure text so pill hugs text elegantly instead of a fixed bulky rectangle!
    ctx.font = '500 32px "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
    const textW = Math.min(520, Math.max(150, ctx.measureText(text).width));
    const pillW = textW + 76;
    const pillH = 68;
    const px = (640 - pillW) * 0.5;
    const py = (128 - pillH) * 0.5;

    ctx.save();
    ctx.shadowColor = theme.glow;
    ctx.shadowBlur = 24;
    this.roundRect(ctx, px, py, pillW, pillH, pillH * 0.5);
    const fillGrad = ctx.createLinearGradient(px, py, px, py + pillH);
    fillGrad.addColorStop(0, theme.bgA);
    fillGrad.addColorStop(1, theme.bgB);
    ctx.fillStyle = fillGrad;
    ctx.fill();
    ctx.restore();

    // Hairline optical top bevel border
    this.roundRect(ctx, px, py, pillW, pillH, pillH * 0.5);
    const rimGrad = ctx.createLinearGradient(px, py, px, py + pillH);
    rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    rimGrad.addColorStop(0.5, theme.rim);
    rimGrad.addColorStop(1, 'rgba(255, 255, 255, 0.12)');
    ctx.lineWidth = 1.75;
    ctx.strokeStyle = rimGrad;
    ctx.stroke();

    // Small glowing accent jewel on left
    ctx.beginPath();
    ctx.arc(px + 26, 64, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = theme.dot;
    ctx.fill();

    // Crisp floating typography
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 320 + 8, 65, 510);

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
    sprite.position.y += 0.72;
    sprite.renderOrder = 18;
    const baseWidth = kind === 'snap' ? 2.65 : 2.1;
    sprite.scale.set(baseWidth, baseWidth * (128 / 640), 1);

    this.group.add(sprite);
    this.bubbles.push({
      sprite,
      mat,
      tex,
      vel: new THREE.Vector3(
        (Math.random() - 0.5) * 0.32,
        kind === 'snap' ? 0.95 : 0.72,
        (Math.random() - 0.5) * 0.32
      ),
      age: 0,
      maxAge: kind === 'snap' ? 2.5 : 1.9,
      baseWidth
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
      b.vel.multiplyScalar(Math.pow(0.42, safeDt));
      const easeIn = p < 0.16 ? 0.78 + Math.sin((p / 0.16) * Math.PI * 0.5) * 0.24 : 1.02 - (p - 0.16) * 0.06;
      b.sprite.scale.set(b.baseWidth * easeIn, b.baseWidth * (128 / 640) * easeIn, 1);
      const fadeIn = Math.min(1, p / 0.12);
      const fadeOut = p < 0.72 ? 1.0 : Math.max(0, 1 - (p - 0.72) / 0.28);
      b.mat.opacity = fadeIn * fadeOut;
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
