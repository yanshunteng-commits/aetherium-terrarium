import type { AppState, PaletteConfig } from '../types';
import { SCALES } from '../config/palettes';

const MODE_LABELS: Record<AppState['mode'], string> = {
  tree: '闸口神树 · TREE',
  orbit: '星轨蹦迪 · ORBIT',
  vortex: '佩德罗漩涡 · VORTEX',
  heart: '灭霸比心 · HEART',
  lake: '镜湖对峙 · MIRROR LAKE'
};

export function renderCommemorativePoster(
  webglCanvas: HTMLCanvasElement,
  state: AppState,
  palette: PaletteConfig
): string {
  const out = document.createElement('canvas');
  const w = Math.max(1280, Math.min(2400, webglCanvas.width));
  const h = Math.max(720, Math.min(1600, webglCanvas.height));
  out.width = w;
  out.height = h;

  const ctx = out.getContext('2d');
  if (!ctx) return webglCanvas.toDataURL('image/png');

  ctx.drawImage(webglCanvas, 0, 0, w, h);

  const grad = ctx.createLinearGradient(0, h * 0.78, 0, h);
  grad.addColorStop(0, 'rgba(6, 3, 14, 0)');
  grad.addColorStop(1, 'rgba(6, 3, 14, 0.76)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, h * 0.78, w, h * 0.22);

  const pad = Math.round(Math.min(w, h) * 0.032);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = Math.max(1, Math.round(w / 1400));
  ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

  const cornerLen = Math.round(pad * 0.6);
  ctx.strokeStyle = palette.uiAccent;
  ctx.lineWidth = Math.max(1.5, Math.round(w / 900));
  const corners: Array<[number, number, number, number]> = [
    [pad, pad, 1, 1],
    [w - pad, pad, -1, 1],
    [pad, h - pad, 1, -1],
    [w - pad, h - pad, -1, -1]
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * cornerLen);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * cornerLen, cy);
    ctx.stroke();
  }

  const titleSize = Math.round(Math.max(22, w * 0.022));
  const subSize = Math.round(Math.max(12, w * 0.01));
  const textX = pad + Math.round(pad * 0.75);
  const textY = h - pad - Math.round(pad * 0.65);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.font = `600 ${titleSize}px "Cormorant Garamond", "Noto Serif SC", Georgia, serif`;
  ctx.fillText('闸口灭霸树 · ZAKO THANOS & RACCOON', textX, textY - subSize * 1.45);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.70)';
  ctx.font = `400 ${subSize}px "Plus Jakarta Sans", "PingFang SC", sans-serif`;
  const scaleInfo = SCALES[state.scale];
  ctx.fillText(
    `${palette.nameZh} · ${MODE_LABELS[state.mode]} · ${scaleInfo.nameZh} · 紫薯红温 ${Math.round(state.rageLevel)}% · 已打响指 ×${state.snapCount}`,
    textX,
    textY
  );

  const rightX = w - pad - Math.round(pad * 0.75);
  ctx.textAlign = 'right';
  ctx.fillStyle = palette.uiAccent;
  ctx.font = `600 ${subSize}px ui-monospace, SFMono-Regular, monospace`;
  ctx.fillText(
    `浣熊 ${state.counts[0] + state.counts[1]}  VS  灭霸 ${state.counts[2] + state.counts[3]}`,
    rightX,
    textY
  );

  return out.toDataURL('image/png');
}
