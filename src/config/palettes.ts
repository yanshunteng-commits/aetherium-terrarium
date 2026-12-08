import type { PaletteConfig, ScaleKey, SpiritTier, WishCocoonData } from '../types';

export const HAUTE_PALETTES: PaletteConfig[] = [
  {
    id: 'titan-infinity',
    nameZh: '泰坦紫金 · 无限响指',
    nameEn: 'Titan Infinity Gold',
    swatch: ['#a855f7', '#ffd166'],
    bgBottom: '#070312',
    bgTop: '#240c3f',
    fog: '#120624',
    auroraA: '#b26bff',
    auroraB: '#48c6ff',
    auroraC: '#ffd166',
    foliageBase: '#381563',
    foliageTip: '#c084fc',
    foliageAccent: '#ffe082',
    trunkGlow: '#ffd166',
    lakeTint: '#160829',
    domeRim: '#d8b4fe',
    tierColors: {
      1: { core: '#fff5dc', body: '#67e8f9', rim: '#c4f8ff' },
      2: { core: '#ffe4f7', body: '#ff66c4', rim: '#7ef9ff' },
      3: { core: '#ffd1dc', body: '#a855f7', rim: '#ff5277' },
      4: { core: '#ffffff', body: '#ffd166', rim: '#c084fc' }
    },
    uiAccent: '#d48aff',
    uiAccentSoft: 'rgba(212, 138, 255, 0.25)'
  },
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
      3: { core: '#fff0c2', body: '#b388ff', rim: '#ff6b8b' },
      4: { core: '#ffffff', body: '#ffd175', rim: '#52ffd5' }
    },
    uiAccent: '#4ff7d2',
    uiAccentSoft: 'rgba(79, 247, 210, 0.22)'
  },
  {
    id: 'zako-neon-club',
    nameZh: '闸口霓虹蹦迪夜',
    nameEn: 'Zako Cyber Disco',
    swatch: ['#ff47a3', '#38f8ff'],
    bgBottom: '#080312',
    bgTop: '#290a36',
    fog: '#140520',
    auroraA: '#ff47a3',
    auroraB: '#38f8ff',
    auroraC: '#ffe66d',
    foliageBase: '#4d115e',
    foliageTip: '#ff66c4',
    foliageAccent: '#52f8ff',
    trunkGlow: '#ff7ad9',
    lakeTint: '#170724',
    domeRim: '#7ef9ff',
    tierColors: {
      1: { core: '#ffffff', body: '#52f8ff', rim: '#d9feff' },
      2: { core: '#ffe0f5', body: '#ff47a3', rim: '#52f8ff' },
      3: { core: '#ffd6e0', body: '#c06bff', rim: '#ff4d6d' },
      4: { core: '#ffffff', body: '#ffe66d', rim: '#ff47a3' }
    },
    uiAccent: '#ff6bc1',
    uiAccentSoft: 'rgba(255, 107, 193, 0.25)'
  },
  {
    id: 'vermilion-rage',
    nameZh: '紫薯红温炼狱',
    nameEn: 'Crimson Meltdown',
    swatch: ['#ff4d6d', '#ffd166'],
    bgBottom: '#120307',
    bgTop: '#380915',
    fog: '#1c050a',
    auroraA: '#ff4769',
    auroraB: '#ff9248',
    auroraC: '#ffe08a',
    foliageBase: '#691326',
    foliageTip: '#ff7088',
    foliageAccent: '#ffe08a',
    trunkGlow: '#ffb378',
    lakeTint: '#260710',
    domeRim: '#ffb899',
    tierColors: {
      1: { core: '#fff5d6', body: '#ff9e7a', rim: '#ffe7b3' },
      2: { core: '#ffe2a8', body: '#ff5277', rim: '#ffcf99' },
      3: { core: '#ffffff', body: '#ff3b5c', rim: '#ffd166' },
      4: { core: '#ffffff', body: '#ffe082', rim: '#ff4769' }
    },
    uiAccent: '#ff6b81',
    uiAccentSoft: 'rgba(255, 107, 129, 0.25)'
  },
  {
    id: 'nordic-celadon',
    nameZh: '冰川青瓷冷战',
    nameEn: 'Nordic Glacier',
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
      3: { core: '#ffffff', body: '#b39cff', rim: '#d6fff2' },
      4: { core: '#ffffff', body: '#ffe8a3', rim: '#82ffd8' }
    },
    uiAccent: '#8cecff',
    uiAccentSoft: 'rgba(140, 236, 255, 0.24)'
  },
  {
    id: 'kyoto-kinpaku',
    nameZh: '流金琥珀圣殿',
    nameEn: 'Golden Sanctuary',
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
      3: { core: '#ffffff', body: '#c06bff', rim: '#ffde8a' },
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
    roleZh: string;
    faction: 'raccoon' | 'thanos';
    radius: number;
    baseScale: number;
  }
> = {
  1: { nameZh: '白丝佩德罗浣熊', nameEn: 'White-Silk Pedro', roleZh: '白丝蹦迪浣熊', faction: 'raccoon', radius: 0.36, baseScale: 0.98 },
  2: { nameZh: '白丝闸口浣熊', nameEn: 'White-Silk Zako', roleZh: '墨镜白丝嘲讽王', faction: 'raccoon', radius: 0.44, baseScale: 1.20 },
  3: { nameZh: '女仆红温灭霸', nameEn: 'Maid Salty Thanos', roleZh: '女仆装紫薯精', faction: 'thanos', radius: 0.54, baseScale: 1.42 },
  4: { nameZh: '女仆响指灭霸', nameEn: 'Maid Infinity Thanos', roleZh: '女仆装无限手套', faction: 'thanos', radius: 0.66, baseScale: 1.66 }
};

export interface ScaleConfig {
  key: ScaleKey;
  nameZh: string;
  nameEn: string;
  freqs: number[];
}

export const SCALES: Record<ScaleKey, ScaleConfig> = {
  pedro: {
    key: 'pedro',
    nameZh: '佩德罗蹦迪电音',
    nameEn: 'Pedro Bounce',
    freqs: [
      146.83, 164.81, 174.61, 196.0, 220.0, 246.94, 261.63,
      293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25,
      587.33, 659.25, 698.46, 783.99
    ]
  },
  zako: {
    key: 'zako',
    nameZh: '闸口鬼畜合成',
    nameEn: 'Zako Chiptune',
    freqs: [
      196.0, 220.0, 246.94, 261.63, 293.66, 329.63,
      392.0, 440.0, 493.88, 523.25, 587.33, 659.25,
      783.99, 880.0, 987.77, 1046.5, 1174.66, 1318.51
    ]
  },
  epic: {
    key: 'epic',
    nameZh: '无限响指史诗',
    nameEn: 'Titan Brass',
    freqs: [
      110.0, 123.47, 130.81, 146.83, 164.81, 174.61,
      220.0, 246.94, 261.63, 293.66, 329.63, 349.23,
      440.0, 493.88, 523.25, 587.33, 659.25, 698.46
    ]
  },
  luminous: {
    key: 'luminous',
    nameZh: '反差优雅八音盒',
    nameEn: 'High-Art Contrast',
    freqs: [
      130.81, 164.81, 196.0, 246.94, 293.66,
      261.63, 329.63, 392.0, 493.88, 587.33,
      523.25, 659.25, 783.99, 987.77, 1174.66,
      1046.5, 1318.51, 1567.98
    ]
  }
};

export const ZAKO_TAUNT_LINES = [
  '闸口~ 闸口~ ♡',
  '孩子们，灭霸穿女仆装啦~',
  '穿白丝你打不着~ ♡',
  '女仆紫薯精红温了~',
  '闸口闸口！神圣小浣熊♡',
  '唉，孩子们，灭霸是给角…',
  '这下小浣熊可惨了~',
  '女仆长大人打响指啊♡'
];

export const THANOS_RAGE_LINES = [
  '我真的特别爱你……',
  '别笑我的女仆装！',
  '这下小浣熊可惨了！',
  '女仆也是天命难违！',
  '闭嘴，白丝杂鱼小浣熊！'
];

export const DUST_FAREWELL_LINES = [
  '不要啊~ 闸口——',
  '我还会回来的~',
  '化灰也要喊闸口♡',
  '紫薯精玩不起！'
];

export const STARTER_COCOONS: WishCocoonData[] = [
  {
    id: 'builtin-1',
    to: '全宇宙最红温的紫薯精',
    message: '拖一只小浣熊怼到灭霸脸上，听它喊「闸口~闸口~♡」，把顶部紫薯红温槽拉满看全屏打响指化灰！',
    from: '嚣张佩德罗小浣熊',
    style: 'blush',
    createdAt: 1796700000000,
    builtIn: true
  },
  {
    id: 'builtin-2',
    to: '喜欢抽象整活的朋友',
    message: '点右上角「换图工坊」可以直接上传你相册里的抖音灭霸/小浣熊截图，一秒全树换脸！',
    from: '闸口生态观测站',
    style: 'emerald',
    createdAt: 1796700001000,
    builtIn: true
  },
  {
    id: 'builtin-3',
    to: '灭建国先生',
    message: '你儿子又在玻璃生态舱里被一群戴墨镜的干脆面气到打响指了，快来领人！',
    from: '星际居委会',
    style: 'amber',
    createdAt: 1796700002000,
    builtIn: true
  },
  {
    id: 'builtin-4',
    to: '同频发疯的搭子',
    message: '打开右上角「语音喊麦」再切到「星轨八音盒」，享受 360° 立体声闸口闸口洗脑循环。',
    from: '泰坦星 DJ',
    style: 'starlight',
    createdAt: 1796700003000,
    builtIn: true
  }
];

export const INSPIRE_QUOTES: Array<{ to: string; message: string; from: string }> = [
  {
    to: '紫薯精灭霸',
    message: '闸口~ 闸口~ ♡ 怎么又红温了，有本事再打一个响指呀！',
    from: '佩德罗干脆面'
  },
  {
    to: '全网整活搭子',
    message: '送你一棵关满灭霸和小浣熊的奢侈品玻璃生态树，点开就能听见闸口蹦迪！',
    from: '抽象艺术家'
  },
  {
    to: '今天的自己',
    message: '遇到烦心事就打个响指，让一半的烦恼像小浣熊一样随风化灰（三秒后再继续开心蹦迪）。',
    from: '六宝石持有者'
  },
  {
    to: '灭建国',
    message: '别问为什么，这棵树上已经长满了会喊闸口闸口的写实小浣熊。',
    from: '银河护卫队'
  }
];
