import type { PaletteConfig, ScaleKey, SpiritTier, WishCocoonData } from '../types';

export const HAUTE_PALETTES: PaletteConfig[] = [
  {
    id: 'abyssal-emerald',
    nameZh: '深海极光翡翠',
    nameEn: 'Abyssal Emerald',
    swatch: ['#2df2c8', '#ffd98e'],
    bgBottom: '#02090d',
    bgTop: '#062328',
    fog: '#031318',
    auroraA: '#1be6b8',
    auroraB: '#38a3ff',
    auroraC: '#ffd98a',
    foliageBase: '#0b5c54',
    foliageTip: '#53ffd6',
    foliageAccent: '#ffe3a3',
    trunkGlow: '#7af5d8',
    lakeTint: '#062028',
    domeRim: '#7fffe4',
    tierColors: {
      1: { core: '#fff7d4', body: '#66ffd8', rim: '#c4fff0' },
      2: { core: '#ffe89e', body: '#31e8c4', rim: '#a8ffef' },
      3: { core: '#fff0c2', body: '#70c8ff', rim: '#ffdf9e' },
      4: { core: '#ffffff', body: '#ffd175', rim: '#52ffd5' }
    },
    uiAccent: '#4ff7d2',
    uiAccentSoft: 'rgba(79, 247, 210, 0.22)'
  },
  {
    id: 'prismatic-aurora',
    nameZh: '棱镜虹彩极昼',
    nameEn: 'Prismatic Aurora',
    swatch: ['#76d6ff', '#ff94dc'],
    bgBottom: '#050514',
    bgTop: '#1a1142',
    fog: '#0d0924',
    auroraA: '#70d6ff',
    auroraB: '#c77dff',
    auroraC: '#ff85d0',
    foliageBase: '#2c2b7d',
    foliageTip: '#8be8ff',
    foliageAccent: '#ffa6e8',
    trunkGlow: '#b89eff',
    lakeTint: '#110d2e',
    domeRim: '#b5e8ff',
    tierColors: {
      1: { core: '#ffffff', body: '#80e5ff', rim: '#e0f7ff' },
      2: { core: '#ffe0f7', body: '#b78cff', rim: '#8ceeff' },
      3: { core: '#fff2cc', body: '#ff8cd9', rim: '#99f3ff' },
      4: { core: '#ffffff', body: '#a8ffcb', rim: '#ff96e4' }
    },
    uiAccent: '#90dcff',
    uiAccentSoft: 'rgba(144, 220, 255, 0.24)'
  },
  {
    id: 'vermilion-coral',
    nameZh: '赤红珊瑚金箔',
    nameEn: 'Vermilion Coral',
    swatch: ['#ff5a72', '#ffd27d'],
    bgBottom: '#100307',
    bgTop: '#330a15',
    fog: '#1b050b',
    auroraA: '#ff4f6e',
    auroraB: '#ff9a5a',
    auroraC: '#ffe094',
    foliageBase: '#691529',
    foliageTip: '#ff7a8f',
    foliageAccent: '#ffe094',
    trunkGlow: '#ffb782',
    lakeTint: '#240710',
    domeRim: '#ffbe9c',
    tierColors: {
      1: { core: '#fff5d6', body: '#ff9e7a', rim: '#ffe7b3' },
      2: { core: '#ffe2a8', body: '#ff5d78', rim: '#ffcf99' },
      3: { core: '#ffffff', body: '#ffb86b', rim: '#ff7e9b' },
      4: { core: '#ffffff', body: '#ffe085', rim: '#ff617b' }
    },
    uiAccent: '#ff8596',
    uiAccentSoft: 'rgba(255, 133, 150, 0.24)'
  },
  {
    id: 'sakura-nebula',
    nameZh: '樱粉水母星云',
    nameEn: 'Sakura Nebula',
    swatch: ['#ff9ec9', '#b8a3ff'],
    bgBottom: '#0d0612',
    bgTop: '#281132',
    fog: '#170a1f',
    auroraA: '#ff96c5',
    auroraB: '#b494ff',
    auroraC: '#e8f5ff',
    foliageBase: '#572459',
    foliageTip: '#ffb8da',
    foliageAccent: '#e6eeff',
    trunkGlow: '#f2b8ff',
    lakeTint: '#1b0c24',
    domeRim: '#ffd4ec',
    tierColors: {
      1: { core: '#ffffff', body: '#ffc2df', rim: '#fff0f8' },
      2: { core: '#ffeaf5', body: '#ff8ec7', rim: '#d9c7ff' },
      3: { core: '#fff6ff', body: '#b79cff', rim: '#ffc4e1' },
      4: { core: '#ffffff', body: '#ffe0b8', rim: '#ffa8d8' }
    },
    uiAccent: '#ffaad1',
    uiAccentSoft: 'rgba(255, 170, 209, 0.24)'
  },
  {
    id: 'nordic-celadon',
    nameZh: '北欧冰川青瓷',
    nameEn: 'Nordic Celadon',
    swatch: ['#7aeaff', '#b0f5d4'],
    bgBottom: '#030a10',
    bgTop: '#0b2534',
    fog: '#061620',
    auroraA: '#72e6ff',
    auroraB: '#a4f5d2',
    auroraC: '#e8faff',
    foliageBase: '#164c5c',
    foliageTip: '#8ef0ff',
    foliageAccent: '#d6fff0',
    trunkGlow: '#b8f3ff',
    lakeTint: '#071c28',
    domeRim: '#c7f6ff',
    tierColors: {
      1: { core: '#ffffff', body: '#9cf0ff', rim: '#ecfcff' },
      2: { core: '#e8fff7', body: '#75e8d0', rim: '#c4f5ff' },
      3: { core: '#ffffff', body: '#a8d4ff', rim: '#d6fff2' },
      4: { core: '#ffffff', body: '#d4f7ff', rim: '#82ffd8' }
    },
    uiAccent: '#8cecff',
    uiAccentSoft: 'rgba(140, 236, 255, 0.24)'
  },
  {
    id: 'kyoto-kinpaku',
    nameZh: '京都流金琥珀',
    nameEn: 'Kyoto Kinpaku',
    swatch: ['#ffae4f', '#ffe6a3'],
    bgBottom: '#0e0703',
    bgTop: '#2b1608',
    fog: '#180c04',
    auroraA: '#ff9d3b',
    auroraB: '#ff6647',
    auroraC: '#ffebb0',
    foliageBase: '#5c2d0e',
    foliageTip: '#ffc168',
    foliageAccent: '#fff0bd',
    trunkGlow: '#ffd38a',
    lakeTint: '#1f1006',
    domeRim: '#ffe0a8',
    tierColors: {
      1: { core: '#fff9e0', body: '#ffd37a', rim: '#fff2c2' },
      2: { core: '#ffefc2', body: '#ff9c42', rim: '#ffe099' },
      3: { core: '#ffffff', body: '#ff7b59', rim: '#ffde8a' },
      4: { core: '#ffffff', body: '#ffe89e', rim: '#ff9f43' }
    },
    uiAccent: '#ffca73',
    uiAccentSoft: 'rgba(255, 202, 115, 0.24)'
  }
];

export const TIER_META: Record<
  SpiritTier,
  {
    nameZh: string;
    nameEn: string;
    instrumentZh: string;
    radius: number;
    baseScale: number;
  }
> = {
  1: { nameZh: '光芽孢', nameEn: 'Spore', instrumentZh: '钢片琴星铃', radius: 0.22, baseScale: 0.24 },
  2: { nameZh: '麻薯水母', nameEn: 'Mochi Jelly', instrumentZh: '暖木马林巴', radius: 0.34, baseScale: 0.36 },
  3: { nameZh: '星铃羽精灵', nameEn: 'Aether Wing', instrumentZh: '泛音风铃弦', radius: 0.44, baseScale: 0.45 },
  4: { nameZh: '共鸣母体', nameEn: 'Resonance Core', instrumentZh: '水晶颂钵和声', radius: 0.56, baseScale: 0.56 }
};

export interface ScaleConfig {
  key: ScaleKey;
  nameZh: string;
  nameEn: string;
  /** Frequencies in Hz spanning low -> high octaves */
  freqs: number[];
}

export const SCALES: Record<ScaleKey, ScaleConfig> = {
  pentatonic: {
    key: 'pentatonic',
    nameZh: '东方五声',
    nameEn: 'Pentatonic',
    freqs: [
      130.81, 146.83, 164.81, 196.0, 220.0,
      261.63, 293.66, 329.63, 392.0, 440.0,
      523.25, 587.33, 659.25, 783.99, 880.0,
      1046.5, 1174.66, 1318.51
    ]
  },
  lydian: {
    key: 'lydian',
    nameZh: '利底亚梦境',
    nameEn: 'Lydian',
    freqs: [
      174.61, 196.0, 220.0, 246.94, 261.63, 293.66, 329.63,
      349.23, 392.0, 440.0, 493.88, 523.25, 587.33, 659.25,
      698.46, 783.99, 880.0, 987.77
    ]
  },
  dorian: {
    key: 'dorian',
    nameZh: '星海小调',
    nameEn: 'Dorian',
    freqs: [
      146.83, 164.81, 174.61, 196.0, 220.0, 246.94, 261.63,
      293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25,
      587.33, 659.25, 698.46, 783.99
    ]
  },
  luminous: {
    key: 'luminous',
    nameZh: '冬日颂歌',
    nameEn: 'Luminous Maj9',
    freqs: [
      130.81, 164.81, 196.0, 246.94, 293.66,
      261.63, 329.63, 392.0, 493.88, 587.33,
      523.25, 659.25, 783.99, 987.77, 1174.66,
      1046.5, 1318.51, 1567.98
    ]
  }
};

export const STARTER_COCOONS: WishCocoonData[] = [
  {
    id: 'builtin-1',
    to: '每一位路过星海的人',
    message: '把两只同阶发光精灵拖到一起，看它们在星尘里坍缩成全新的生命与和弦。',
    from: 'Aetherium 守林人',
    style: 'emerald',
    createdAt: 1796700000000,
    builtIn: true
  },
  {
    id: 'builtin-2',
    to: '今夜未眠的听风者',
    message: '切换到「星轨八音盒」模式，让旋转的光针扫过每一只精灵，听整座生态舱自己谱曲。',
    from: '声景观测站',
    style: 'starlight',
    createdAt: 1796700001000,
    builtIn: true
  },
  {
    id: 'builtin-3',
    to: '远方的朋友',
    message: '如果这片霓光恰好抚平了你的疲惫，可以把它封存成一颗「生态胶囊」链接寄给想念的人。',
    from: '微光邮局',
    style: 'amber',
    createdAt: 1796700002000,
    builtIn: true
  },
  {
    id: 'builtin-4',
    to: '未来的自己',
    message: '愿你永远保有对微弱光亮的好奇，就像玻璃穹顶里不断向上游弋的水母。',
    from: '此刻的你',
    style: 'blush',
    createdAt: 1796700003000,
    builtIn: true
  }
];

export const INSPIRE_QUOTES: Array<{ to: string; message: string; from: string }> = [
  {
    to: '此刻的你',
    message: '所有微小的光点靠近彼此，就会诞生整片银河的和声。',
    from: '霓光声境'
  },
  {
    to: '同频共振的人',
    message: '不必急着抵达岸边，先在镜面星湖上听完这一曲再出发。',
    from: '微光来信'
  },
  {
    to: '亲爱的旅伴',
    message: '我为你养了一整个玻璃穹顶的发光水母，打开链接就能听见它们的合唱。',
    from: '远方寄语'
  },
  {
    to: '新的一季',
    message: '愿每一次碰撞都不只是相遇，而是向更高维度的柔软进化。',
    from: 'Aetherium'
  }
];
