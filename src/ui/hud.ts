import type {
  AppState,
  AtmosphereMode,
  CocoonStyle,
  LensKey,
  MoodKey,
  PaletteConfig,
  ScaleKey,
  SpatialMode,
  SpiritTier,
  WishCocoonData
} from '../types';
import { HAUTE_PALETTES, INSPIRE_QUOTES, SCALES, TIER_META } from '../config/palettes';
import { ICONS } from './icons';

const STONE_COLORS = ['#38bdf8', '#facc15', '#f43f5e', '#a855f7', '#34d399', '#fb923c'];
const MOOD_ORDER: MoodKey[] = ['curious', 'joyful', 'serene'];
const MOOD_LABELS: Record<MoodKey, string> = {
  curious: '氛围滤镜 · 写实光影（点击切换）',
  joyful: '氛围滤镜 · 霓虹蹦迪（点击切换）',
  serene: '氛围滤镜 · 深海月光（点击切换）'
};
const LENS_ORDER: LensKey[] = ['standard', 'low', 'macro'];
const LENS_LABELS: Record<LensKey, string> = {
  standard: '镜头焦段 · 全景展陈（点击切换）',
  low: '镜头焦段 · 镜湖仰拍（点击切换）',
  macro: '镜头焦段 · 贴脸微距（点击切换）'
};

export interface HudActions {
  onSelectPalette: (idx: number) => void;
  onToggleAutoSymphony: () => void;
  onSelectMode: (mode: SpatialMode) => void;
  onSelectMood: (mood: MoodKey) => void;
  onSelectLens: (lens: LensKey) => void;
  onSelectScale: (scale: ScaleKey) => void;
  onSelectAtmosphere: (atmo: AtmosphereMode) => void;
  onToggleDome: () => void;
  onToggleChorus: () => void;
  onChangeElasticity: (val: number) => void;
  onChangeTempo: (val: number) => void;
  onChangeBrilliance: (val: number) => void;
  onChangeGather: (val: number) => void;
  onDispenseOne: () => void;
  onDispenseCascade: () => void;
  onHarmonicWave: () => void;
  onTriggerBreeze: () => void;
  onTriggerSnap: () => void;
  onToggleVoice: () => void;
  onToggleMic: () => void;
  onToggleAudio: () => void;
  onCapturePoster: () => string;
  onCopyCapsuleLink: (note?: WishCocoonData) => Promise<void>;
  onCreateCocoon: (data: Omit<WishCocoonData, 'id' | 'createdAt'>) => WishCocoonData;
  onUploadSprite: (tier: SpiritTier, file: File) => Promise<string>;
  onResetSprites: () => void;
  getSpritePreview: (tier: SpiritTier) => string;
  onUploadVoice: (faction: 'raccoon' | 'thanos', file: File) => Promise<string>;
  onResetVoices: () => void;
  getVoiceLabel: (faction: 'raccoon' | 'thanos') => string;
}

export class HudController {
  private root: HTMLElement;
  private actions: HudActions;
  private cocoons: WishCocoonData[] = [];
  private activeCocoonIdx = 0;
  private selectedCocoonStyle: CocoonStyle = 'blush';
  private inspireCursor = 0;
  private currentMood: MoodKey = 'curious';
  private currentLens: LensKey = 'standard';

  private tooltipEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private toastTimer = 0;
  private idleTimer = 0;
  private snapFlashEl: HTMLElement | null = null;

  private totalCountEl!: HTMLElement;
  private infinityHaloEl!: HTMLElement;
  private stoneEls: HTMLElement[] = [];
  private audioBtn!: HTMLButtonElement;
  private studioBtn!: HTMLButtonElement;
  private drawerEl!: HTMLElement;
  private symphonyBtn!: HTMLButtonElement;
  private moodCycleBtn!: HTMLButtonElement;
  private lensCycleBtn!: HTMLButtonElement;

  private domeChip!: HTMLButtonElement;
  private chorusChip!: HTMLButtonElement;
  private voiceChip!: HTMLButtonElement;
  private micChip!: HTMLButtonElement;
  private swatchBtns: HTMLButtonElement[] = [];
  private modeBtns = new Map<SpatialMode, HTMLButtonElement>();
  private scaleBtns = new Map<ScaleKey, HTMLButtonElement>();
  private atmoBtns = new Map<AtmosphereMode, HTMLButtonElement>();

  // Modals
  private composeModal!: HTMLElement;
  private viewerModal!: HTMLElement;
  private posterModal!: HTMLElement;
  private posterImg!: HTMLImageElement;
  private latestPosterDataUrl = '';

  constructor(root: HTMLElement, actions: HudActions) {
    this.root = root;
    this.actions = actions;
    this.snapFlashEl = document.getElementById('snap-flash');
    this.renderShell();
    this.wireTooltips();
    this.wireIdleFade();
  }

  private renderShell(): void {
    this.root.innerHTML = `
      <!-- Top-Center Restrained Exhibition Signature + 6-Stone Infinity Halo -->
      <div class="top-center-crown collapsible-hud">
        <div class="brand-whisper" aria-hidden="true">
          <span class="brand-whisper-zh">闸口灭霸树</span>
          <span class="brand-whisper-dot"></span>
          <span class="brand-whisper-en">Zako · Titan</span>
        </div>

        <div class="liquid-glass infinity-halo-pill" id="infinity-halo" role="button" tabindex="0"
             data-tip="无限六宝石 · 拖拽白丝浣熊贴脸点亮，点击打响指">
          <div class="stone-row" id="stone-row">
            ${STONE_COLORS.map((c, i) => `<span class="stone-orb" data-idx="${i}" style="--stone-color:${c}"></span>`).join('')}
          </div>
          <button class="snap-sigil-btn" id="btn-snap" aria-label="打响指">${ICONS.snap}</button>
        </div>
      </div>

      <!-- Top-Left Ultra-Compact Stage Capsule -->
      <header class="liquid-glass top-left-bar" aria-label="舞台控制">
        <button class="icon-btn" id="btn-collapse" data-tip="隐藏 / 展开悬浮界面">${ICONS.eyeHide}</button>
        <div class="species-count-pill collapsible-hud" data-tip="当前生态舱内活体角色总数">
          <span class="count-orb"></span>
          <span class="total-count" id="hud-total-count">32</span>
        </div>
        <button class="icon-btn collapsible-hud" id="btn-wave" data-tip="全场闸口齐喊波 · 触发爬音与相邻合体">${ICONS.wave}</button>
        <button class="icon-btn collapsible-hud" id="btn-breeze" data-tip="拂过微风 · 吹起星尘涟漪">${ICONS.breeze}</button>
      </header>

      <!-- Top-Right Sculptural 4-Orb Cluster (Clean, Uncluttered VisionOS Discipline) -->
      <div class="top-right-bar collapsible-hud" aria-label="核心功能">
        <button class="icon-btn orb" id="btn-audio" data-tip="开启 / 静音抖音原声与电音">${ICONS.audioOff}</button>
        <button class="icon-btn orb" id="btn-cocoon" data-tip="整活光茧寄语 & 一键生态胶囊分享">
          ${ICONS.cocoonWrite}
          <span class="btn-dot-badge"></span>
        </button>
        <button class="icon-btn orb" id="btn-poster" data-tip="截取高清纪念画框 PNG">${ICONS.camera}</button>
        <button class="icon-btn orb" id="btn-studio" data-tip="调音台、角色换图 & 自定义抖音原声抽屉">${ICONS.studio}</button>
      </div>

      <!-- Left Slender Jewel Palette Rail -->
      <aside class="liquid-glass left-palette-bar collapsible-hud" id="palette-bar" aria-label="极光色盘"></aside>

      <!-- Right Slender Optical Glass Pipette Dispenser -->
      <aside class="liquid-glass right-dispenser-bar collapsible-hud" aria-label="白丝小浣熊空投滴管">
        <div class="lever-track" id="lever-track" data-tip="下拉玻璃滴管 · 空投一只白丝小浣熊">
          <div class="lever-fill" id="lever-fill"></div>
          <div class="lever-knob" id="lever-knob"></div>
        </div>
        <button class="icon-btn" id="btn-dispense-one" data-tip="空投 1 只白丝小浣熊">${ICONS.dropOne}</button>
        <button class="icon-btn" id="btn-dispense-cascade" data-tip="星露瀑布 · 空投 6 只白丝小浣熊">${ICONS.cascade}</button>
      </aside>

      <!-- Bottom Icon-Only Floating Spatial Dock -->
      <div class="bottom-dock-wrap collapsible-hud">
        <div class="liquid-glass gather-rail-wrap" data-tip="滑动拉近阵营距离，全员贴脸互怼">
          <input class="gather-slider" id="rng-gather" type="range" min="0" max="100" value="0" aria-label="聚集度" />
        </div>

        <nav class="liquid-glass bottom-dock" aria-label="空间队形与视角">
          <div style="display:flex;align-items:center;gap:2px" id="mode-group"></div>
          <span class="dock-sep"></span>
          <button class="icon-btn" id="btn-mood-cycle" data-tip="${MOOD_LABELS.curious}">${ICONS.mood}</button>
          <button class="icon-btn" id="btn-lens-cycle" data-tip="${LENS_LABELS.standard}">${ICONS.lens}</button>
        </nav>
      </div>

      <!-- Apple VisionOS Frosted Slide-Over Studio & Custom Drawer -->
      <aside class="studio-drawer" id="studio-drawer" aria-label="声景与自定义工坊">
        <div class="drawer-header">
          <div class="segmented-tabs" role="tablist">
            <button class="seg-tab active" data-tab="studio">声景调校</button>
            <button class="seg-tab" data-tab="custom">换图 &amp; 换声</button>
          </div>
          <button class="icon-btn" id="btn-drawer-close" style="width:28px;height:28px">${ICONS.close}</button>
        </div>

        <div class="drawer-body">
          <!-- Tab 1: Studio & Acoustics -->
          <div class="drawer-panel active" id="panel-studio">
            <div class="slider-row">
              <div class="slider-head"><span>软体 Q 弹 · Elasticity</span><span class="slider-val" id="val-elasticity">84</span></div>
              <input class="studio-range" id="rng-elasticity" type="range" min="20" max="100" value="84" />
            </div>
            <div class="slider-row">
              <div class="slider-head"><span>蹦迪节奏 · Tempo</span><span class="slider-val" id="val-tempo">72</span></div>
              <input class="studio-range" id="rng-tempo" type="range" min="20" max="100" value="72" />
            </div>
            <div class="slider-row">
              <div class="slider-head"><span>光学辉光 · Brilliance</span><span class="slider-val" id="val-brilliance">88</span></div>
              <input class="studio-range" id="rng-brilliance" type="range" min="30" max="100" value="88" />
            </div>

            <div class="section-kicker">声景风格 · Soundscape</div>
            <div class="chip-grid" id="scale-grid"></div>

            <div class="section-kicker">微粒氛围 · Atmosphere</div>
            <div class="chip-grid" id="atmo-grid"></div>

            <div class="section-kicker">环境与语音 · Controls</div>
            <div class="chip-grid">
              <button class="chip-btn active" id="chip-voice">视频原声语音</button>
              <button class="chip-btn active" id="chip-chorus">佩德罗节拍</button>
              <button class="chip-btn active" id="chip-dome">折射玻璃穹顶</button>
              <button class="chip-btn" id="chip-mic">麦克风声控</button>
            </div>

            <div style="display:flex;gap:8px;padding-top:4px;">
              <button class="ghost-btn" id="btn-drawer-share" style="flex:1">复制生态胶囊链接</button>
              <button class="ghost-btn" id="btn-drawer-read" style="flex:1">阅览光茧</button>
            </div>
          </div>

          <!-- Tab 2: Custom Sprites & Audio Upload -->
          <div class="drawer-panel" id="panel-custom">
            <div class="section-kicker">四阶角色换装 · 点击卡片上传图片</div>
            <div class="upload-grid" id="upload-grid"></div>

            <div class="section-kicker">抖音原声导入 · 支持 MP3 / M4A / WAV</div>
            <div class="voice-stack" id="voice-upload-row"></div>

            <button class="ghost-btn" id="btn-reset-sprites" style="width:100%;margin-top:2px">恢复默认白丝图 &amp; 视频声线</button>
          </div>
        </div>
      </aside>

      <!-- Compose Wish Cocoon Modal -->
      <div class="modal-backdrop" id="modal-compose" role="dialog" aria-label="封存整活光茧">
        <div class="modal-card">
          <div class="modal-head">
            <span class="modal-title">光茧寄语 · Wish Cocoon</span>
            <button class="icon-btn" id="close-compose">${ICONS.close}</button>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <div class="style-dots" id="cocoon-style-dots">
              <button class="style-dot" data-style="emerald" style="background:linear-gradient(135deg,#2df2c8,#a8ffef)"></button>
              <button class="style-dot active" data-style="blush" style="background:linear-gradient(135deg,#ff66c4,#ffd6eb)"></button>
              <button class="style-dot" data-style="amber" style="background:linear-gradient(135deg,#ffb552,#fff0b8)"></button>
              <button class="style-dot" data-style="starlight" style="background:linear-gradient(135deg,#a855f7,#e0f4ff)"></button>
            </div>
            <div style="display:flex;gap:6px;">
              <button class="ghost-btn" id="btn-open-viewer" style="padding:5px 11px;font-size:11.5px">阅览全部</button>
              <button class="ghost-btn" id="btn-inspire" style="padding:5px 11px;font-size:11.5px">随机梗签 ✦</button>
            </div>
          </div>
          <input class="glass-input" id="inp-to" placeholder="致 · 收件人（例如：红温紫薯灭霸）" maxlength="48" />
          <textarea class="glass-textarea" id="inp-msg" placeholder="写下一句想封存进玻璃生态舱的寄语……" maxlength="260"></textarea>
          <input class="glass-input" id="inp-from" placeholder="署名 · 寄信人" maxlength="48" />
          <div class="modal-actions">
            <button class="ghost-btn" id="btn-hang-only">挂入生态舱</button>
            <button class="primary-btn" id="btn-hang-share">挂入并复制胶囊链接</button>
          </div>
        </div>
      </div>

      <!-- Cocoon Viewer Modal -->
      <div class="modal-backdrop" id="modal-viewer" role="dialog" aria-label="阅览光茧">
        <div class="modal-card">
          <div class="modal-head">
            <span class="modal-title">光茧阅览 <span id="viewer-index" style="font-family:var(--font-mono);font-size:12px;color:var(--accent)">1/4</span></span>
            <button class="icon-btn" id="close-viewer">${ICONS.close}</button>
          </div>
          <div class="cocoon-paper" id="viewer-paper" data-style="blush">
            <div class="cocoon-to" id="viewer-to"></div>
            <div class="cocoon-msg" id="viewer-msg"></div>
            <div class="cocoon-from" id="viewer-from"></div>
          </div>
          <div class="modal-actions" style="justify-content:space-between;">
            <div style="display:flex;gap:6px;">
              <button class="icon-btn orb" id="viewer-prev" style="width:34px;height:34px">${ICONS.prev}</button>
              <button class="icon-btn orb" id="viewer-next" style="width:34px;height:34px">${ICONS.next}</button>
            </div>
            <button class="primary-btn" id="viewer-share">复制此生态胶囊链接</button>
          </div>
        </div>
      </div>

      <!-- Commemorative Poster Modal -->
      <div class="modal-backdrop" id="modal-poster" role="dialog" aria-label="高清纪念画框">
        <div class="modal-card wide">
          <div class="modal-head">
            <span class="modal-title">纪念画框 · Exhibition Frame</span>
            <button class="icon-btn" id="close-poster">${ICONS.close}</button>
          </div>
          <img class="poster-preview" id="poster-img" alt="闸口灭霸树高清截帧预览" />
          <div class="modal-actions">
            <button class="ghost-btn" id="btn-poster-capsule">同时复制胶囊分享链接</button>
            <button class="primary-btn" id="btn-poster-download">下载高清 PNG</button>
          </div>
        </div>
      </div>

      <div class="hud-tooltip" id="hud-tooltip"></div>
      <div class="hud-toast" id="hud-toast"></div>
    `;

    this.tooltipEl = this.q('#hud-tooltip');
    this.toastEl = this.q('#hud-toast');
    this.totalCountEl = this.q('#hud-total-count');
    this.infinityHaloEl = this.q('#infinity-halo');
    this.stoneEls = Array.from(this.root.querySelectorAll<HTMLElement>('#stone-row .stone-orb'));
    this.audioBtn = this.q('#btn-audio') as HTMLButtonElement;
    this.studioBtn = this.q('#btn-studio') as HTMLButtonElement;
    this.drawerEl = this.q('#studio-drawer');
    this.moodCycleBtn = this.q('#btn-mood-cycle') as HTMLButtonElement;
    this.lensCycleBtn = this.q('#btn-lens-cycle') as HTMLButtonElement;

    this.domeChip = this.q('#chip-dome') as HTMLButtonElement;
    this.chorusChip = this.q('#chip-chorus') as HTMLButtonElement;
    this.voiceChip = this.q('#chip-voice') as HTMLButtonElement;
    this.micChip = this.q('#chip-mic') as HTMLButtonElement;
    this.composeModal = this.q('#modal-compose');
    this.viewerModal = this.q('#modal-viewer');
    this.posterModal = this.q('#modal-poster');
    this.posterImg = this.q('#poster-img') as HTMLImageElement;

    this.buildDynamicGroups();
    this.buildUploadSlots();
    this.wireControls();
    this.wirePipetteLever();
  }

  private q(sel: string): HTMLElement {
    const el = this.root.querySelector(sel);
    if (!el) throw new Error(`HUD element missing: ${sel}`);
    return el as HTMLElement;
  }

  private buildUploadSlots(): void {
    const grid = this.q('#upload-grid');
    grid.innerHTML = '';
    ([1, 2, 3, 4] as SpiritTier[]).forEach((tier) => {
      const meta = TIER_META[tier];
      const slot = document.createElement('label');
      slot.className = 'upload-slot';
      slot.innerHTML = `
        <img class="upload-thumb" src="${this.actions.getSpritePreview(tier)}" alt="${meta.nameZh}" />
        <span class="upload-name">${meta.nameZh}</span>
        <input type="file" accept="image/*" style="display:none" />
      `;
      const input = slot.querySelector('input') as HTMLInputElement;
      input.addEventListener('change', async () => {
        const file = input.files?.[0];
        if (!file) return;
        const preview = await this.actions.onUploadSprite(tier, file);
        (slot.querySelector('img') as HTMLImageElement).src = preview;
        this.showToast(`已替换「${meta.nameZh}」角色图 ✦`);
        input.value = '';
      });
      grid.appendChild(slot);
    });

    const voiceRow = this.q('#voice-upload-row');
    voiceRow.innerHTML = '';
    const factions: Array<{ key: 'raccoon' | 'thanos'; title: string }> = [
      { key: 'raccoon', title: '小浣熊原声音轨' },
      { key: 'thanos', title: '灭霸原声音轨' }
    ];
    factions.forEach(({ key, title }) => {
      const box = document.createElement('label');
      box.className = 'voice-slot';
      box.innerHTML = `
        <span class="voice-slot-title">🎙 ${title}</span>
        <span class="voice-slot-status">${this.actions.getVoiceLabel(key)}</span>
        <input type="file" accept="audio/*" style="display:none" />
      `;
      const input = box.querySelector('input') as HTMLInputElement;
      input.addEventListener('change', async () => {
        const file = input.files?.[0];
        if (!file) return;
        try {
          const label = await this.actions.onUploadVoice(key, file);
          (box.querySelector('.voice-slot-status') as HTMLElement).textContent = label;
          this.showToast(`已导入自定义「${title}」并立即试听 ✦`);
        } catch {
          this.showToast('音频解码失败，请上传 MP3 / M4A / WAV 文件');
        }
        input.value = '';
      });
      voiceRow.appendChild(box);
    });
  }

  private buildDynamicGroups(): void {
    const paletteBar = this.q('#palette-bar');
    HAUTE_PALETTES.forEach((pal, idx) => {
      const btn = document.createElement('button');
      btn.className = 'swatch-btn';
      btn.style.background = `linear-gradient(135deg, ${pal.swatch[0]}, ${pal.swatch[1]})`;
      btn.setAttribute('data-tip', `${pal.nameZh} · ${pal.nameEn}`);
      btn.setAttribute('aria-label', pal.nameZh);
      btn.addEventListener('click', () => this.actions.onSelectPalette(idx));
      paletteBar.appendChild(btn);
      this.swatchBtns.push(btn);
    });

    const div = document.createElement('div');
    div.className = 'hairline-h';
    paletteBar.appendChild(div);

    this.symphonyBtn = document.createElement('button');
    this.symphonyBtn.className = 'icon-btn';
    this.symphonyBtn.style.width = '28px';
    this.symphonyBtn.style.height = '28px';
    this.symphonyBtn.innerHTML = ICONS.symphony;
    this.symphonyBtn.setAttribute('data-tip', '自动极光色彩交响');
    this.symphonyBtn.addEventListener('click', () => this.actions.onToggleAutoSymphony());
    paletteBar.appendChild(this.symphonyBtn);

    const modeGroup = this.q('#mode-group');
    const modes: Array<{ key: SpatialMode; icon: string; tip: string }> = [
      { key: 'tree', icon: ICONS.tree, tip: '闸口神树 · 螺旋生态' },
      { key: 'orbit', icon: ICONS.orbit, tip: '星轨八音盒 · 光针扫过发声' },
      { key: 'vortex', icon: ICONS.vortex, tip: '佩德罗漩涡 · 旋转升空' },
      { key: 'heart', icon: ICONS.heart, tip: '灭霸比心 · 心跳共鸣球' },
      { key: 'lake', icon: ICONS.lake, tip: '镜湖栖息 · 贴水泛起涟漪' }
    ];
    for (const m of modes) {
      const btn = document.createElement('button');
      btn.className = 'icon-btn';
      btn.innerHTML = m.icon;
      btn.setAttribute('data-tip', m.tip);
      btn.addEventListener('click', () => this.actions.onSelectMode(m.key));
      modeGroup.appendChild(btn);
      this.modeBtns.set(m.key, btn);
    }

    const scaleGrid = this.q('#scale-grid');
    (Object.keys(SCALES) as ScaleKey[]).forEach((k) => {
      const sc = SCALES[k];
      const btn = document.createElement('button');
      btn.className = 'chip-btn';
      btn.textContent = sc.nameZh;
      btn.addEventListener('click', () => this.actions.onSelectScale(k));
      scaleGrid.appendChild(btn);
      this.scaleBtns.set(k, btn);
    });

    const atmoGrid = this.q('#atmo-grid');
    const atmos: Array<{ key: AtmosphereMode; label: string }> = [
      { key: 'motes', label: '紫金星尘' },
      { key: 'snow', label: '静夜星雪' },
      { key: 'fireflies', label: '迪斯科流萤' },
      { key: 'flurry', label: '泰坦狂风' }
    ];
    for (const a of atmos) {
      const btn = document.createElement('button');
      btn.className = 'chip-btn';
      btn.textContent = a.label;
      btn.addEventListener('click', () => this.actions.onSelectAtmosphere(a.key));
      atmoGrid.appendChild(btn);
      this.atmoBtns.set(a.key, btn);
    }
  }

  private wireControls(): void {
    this.q('#btn-collapse').addEventListener('click', () => this.root.classList.toggle('hud-collapsed'));
    this.q('#btn-wave').addEventListener('click', () => this.actions.onHarmonicWave());
    this.q('#btn-breeze').addEventListener('click', () => this.actions.onTriggerBreeze());
    this.infinityHaloEl.addEventListener('click', () => this.actions.onTriggerSnap());
    this.q('#btn-dispense-one').addEventListener('click', () => this.actions.onDispenseOne());
    this.q('#btn-dispense-cascade').addEventListener('click', () => this.actions.onDispenseCascade());
    this.audioBtn.addEventListener('click', () => this.actions.onToggleAudio());

    // Bottom icon-only cyclers for Mood & Lens
    this.moodCycleBtn.addEventListener('click', () => {
      const next = MOOD_ORDER[(MOOD_ORDER.indexOf(this.currentMood) + 1) % MOOD_ORDER.length];
      this.actions.onSelectMood(next);
      this.showToast(MOOD_LABELS[next].replace('（点击切换）', ''));
    });
    this.lensCycleBtn.addEventListener('click', () => {
      const next = LENS_ORDER[(LENS_ORDER.indexOf(this.currentLens) + 1) % LENS_ORDER.length];
      this.actions.onSelectLens(next);
      this.showToast(LENS_LABELS[next].replace('（点击切换）', ''));
    });

    // VisionOS Slide-Over Studio Drawer + Segmented Tabs
    const toggleDrawer = (force?: boolean) => {
      const open = force !== undefined ? force : !this.drawerEl.classList.contains('open');
      this.drawerEl.classList.toggle('open', open);
      this.studioBtn.classList.toggle('active', open);
      this.root.classList.toggle('drawer-open', open);
      if (open) this.buildUploadSlots();
    };
    this.studioBtn.addEventListener('click', () => toggleDrawer());
    this.q('#btn-drawer-close').addEventListener('click', () => toggleDrawer(false));

    this.root.querySelectorAll<HTMLButtonElement>('.seg-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        const target = tab.dataset.tab;
        this.root.querySelectorAll('.seg-tab').forEach((t) => t.classList.toggle('active', t === tab));
        this.q('#panel-studio').classList.toggle('active', target === 'studio');
        this.q('#panel-custom').classList.toggle('active', target === 'custom');
      });
    });

    this.domeChip.addEventListener('click', () => this.actions.onToggleDome());
    this.chorusChip.addEventListener('click', () => this.actions.onToggleChorus());
    this.voiceChip.addEventListener('click', () => this.actions.onToggleVoice());
    this.micChip.addEventListener('click', () => this.actions.onToggleMic());
    this.q('#btn-drawer-share').addEventListener('click', () => void this.actions.onCopyCapsuleLink());
    this.q('#btn-drawer-read').addEventListener('click', () => {
      toggleDrawer(false);
      this.openCocoonViewer(0);
    });

    this.q('#btn-reset-sprites').addEventListener('click', () => {
      this.actions.onResetSprites();
      this.actions.onResetVoices();
      this.buildUploadSlots();
      this.showToast('已恢复默认白丝角色与原声级语音包');
    });

    const bindRange = (id: string, valId: string | null, cb: (v: number) => void) => {
      const el = this.q(id) as HTMLInputElement;
      el.addEventListener('input', () => {
        const n = Number(el.value);
        if (valId) this.q(valId).textContent = String(n);
        cb(n);
      });
    };
    bindRange('#rng-elasticity', '#val-elasticity', (v) => this.actions.onChangeElasticity(v));
    bindRange('#rng-tempo', '#val-tempo', (v) => this.actions.onChangeTempo(v));
    bindRange('#rng-brilliance', '#val-brilliance', (v) => this.actions.onChangeBrilliance(v));
    bindRange('#rng-gather', null, (v) => this.actions.onChangeGather(v / 100));

    // Compose / View Cocoon Modals
    const inpTo = this.q('#inp-to') as HTMLInputElement;
    const inpMsg = this.q('#inp-msg') as HTMLTextAreaElement;
    const inpFrom = this.q('#inp-from') as HTMLInputElement;

    this.q('#btn-cocoon').addEventListener('click', () => this.composeModal.classList.add('open'));
    this.q('#close-compose').addEventListener('click', () => this.composeModal.classList.remove('open'));
    this.composeModal.addEventListener('click', (e) => {
      if (e.target === this.composeModal) this.composeModal.classList.remove('open');
    });
    this.q('#btn-open-viewer').addEventListener('click', () => {
      this.composeModal.classList.remove('open');
      this.openCocoonViewer(0);
    });

    this.root.querySelectorAll<HTMLButtonElement>('#cocoon-style-dots .style-dot').forEach((dot) => {
      dot.addEventListener('click', () => {
        this.selectedCocoonStyle = (dot.dataset.style as CocoonStyle) || 'blush';
        this.root
          .querySelectorAll('#cocoon-style-dots .style-dot')
          .forEach((d) => d.classList.toggle('active', d === dot));
      });
    });

    this.q('#btn-inspire').addEventListener('click', () => {
      const q = INSPIRE_QUOTES[this.inspireCursor % INSPIRE_QUOTES.length];
      this.inspireCursor++;
      inpTo.value = q.to;
      inpMsg.value = q.message;
      inpFrom.value = q.from;
    });

    const submitCocoon = async (share: boolean) => {
      const msg = inpMsg.value.trim();
      if (!msg) {
        this.showToast('请先写下一句光茧寄语');
        inpMsg.focus();
        return;
      }
      const created = this.actions.onCreateCocoon({
        to: inpTo.value.trim() || '紫薯精灭霸',
        message: msg,
        from: inpFrom.value.trim() || '白丝小浣熊',
        style: this.selectedCocoonStyle
      });
      inpTo.value = '';
      inpMsg.value = '';
      inpFrom.value = '';
      this.composeModal.classList.remove('open');
      if (share) await this.actions.onCopyCapsuleLink(created);
      else this.showToast('光茧已挂入玻璃生态舱 ✦');
    };

    this.q('#btn-hang-only').addEventListener('click', () => void submitCocoon(false));
    this.q('#btn-hang-share').addEventListener('click', () => void submitCocoon(true));

    this.q('#close-viewer').addEventListener('click', () => this.viewerModal.classList.remove('open'));
    this.viewerModal.addEventListener('click', (e) => {
      if (e.target === this.viewerModal) this.viewerModal.classList.remove('open');
    });
    this.q('#viewer-prev').addEventListener('click', () => {
      if (!this.cocoons.length) return;
      this.activeCocoonIdx = (this.activeCocoonIdx - 1 + this.cocoons.length) % this.cocoons.length;
      this.renderActiveCocoon();
    });
    this.q('#viewer-next').addEventListener('click', () => {
      if (!this.cocoons.length) return;
      this.activeCocoonIdx = (this.activeCocoonIdx + 1) % this.cocoons.length;
      this.renderActiveCocoon();
    });
    this.q('#viewer-share').addEventListener('click', () => {
      const item = this.cocoons[this.activeCocoonIdx];
      if (item) void this.actions.onCopyCapsuleLink(item);
    });

    this.q('#btn-poster').addEventListener('click', () => {
      this.latestPosterDataUrl = this.actions.onCapturePoster();
      this.posterImg.src = this.latestPosterDataUrl;
      this.posterModal.classList.add('open');
    });
    this.q('#close-poster').addEventListener('click', () => this.posterModal.classList.remove('open'));
    this.posterModal.addEventListener('click', (e) => {
      if (e.target === this.posterModal) this.posterModal.classList.remove('open');
    });
    this.q('#btn-poster-capsule').addEventListener('click', () => void this.actions.onCopyCapsuleLink());
    this.q('#btn-poster-download').addEventListener('click', () => {
      if (!this.latestPosterDataUrl) return;
      const a = document.createElement('a');
      a.href = this.latestPosterDataUrl;
      a.download = `zako-thanos-raccoon-${Date.now()}.png`;
      a.click();
      this.showToast('纪念画框 PNG 已保存');
    });
  }

  private wirePipetteLever(): void {
    const track = this.q('#lever-track');
    const fill = this.q('#lever-fill');
    const knob = this.q('#lever-knob');
    let dragging = false;
    let firedThisPull = false;

    const updatePull = (clientY: number) => {
      const rect = track.getBoundingClientRect();
      const maxTravel = Math.max(20, rect.height - 26);
      const norm = Math.max(0, Math.min(1, (clientY - rect.top - 12) / maxTravel));
      knob.style.top = `${3 + norm * maxTravel}px`;
      fill.style.height = `${Math.round(norm * 100)}%`;

      if (norm > 0.72 && !firedThisPull) {
        firedThisPull = true;
        this.actions.onDispenseOne();
      }
    };

    track.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      dragging = true;
      firedThisPull = false;
      track.classList.add('dragging');
      track.setPointerCapture(e.pointerId);
      updatePull(e.clientY);
    });
    track.addEventListener('pointermove', (e) => {
      if (dragging) updatePull(e.clientY);
    });
    const release = () => {
      if (!dragging) return;
      dragging = false;
      track.classList.remove('dragging');
      knob.style.top = '3px';
      fill.style.height = '0%';
    };
    track.addEventListener('pointerup', release);
    track.addEventListener('pointercancel', release);
  }

  private wireTooltips(): void {
    this.root.addEventListener('pointerover', (e) => {
      if (this.toastEl.classList.contains('visible')) return;
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-tip]');
      if (!target) return;
      const tip = target.getAttribute('data-tip');
      if (!tip) return;
      this.tooltipEl.textContent = tip;
      const rect = target.getBoundingClientRect();
      const tx = Math.min(window.innerWidth - 290, Math.max(12, rect.left + rect.width / 2 - 90));
      const ty = rect.top > 72 ? rect.top - 36 : rect.bottom + 10;
      this.tooltipEl.style.left = `${tx}px`;
      this.tooltipEl.style.top = `${ty}px`;
      this.tooltipEl.classList.add('visible');
    });
    this.root.addEventListener('pointerout', (e) => {
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-tip]');
      if (target) this.tooltipEl.classList.remove('visible');
    });
    this.root.addEventListener('pointerdown', () => this.tooltipEl.classList.remove('visible'));
    this.root.addEventListener('click', () => this.tooltipEl.classList.remove('visible'));
  }

  private wireIdleFade(): void {
    const wake = () => {
      this.root.classList.remove('hud-idle');
      window.clearTimeout(this.idleTimer);
      this.idleTimer = window.setTimeout(() => this.root.classList.add('hud-idle'), 6500);
    };
    window.addEventListener('pointermove', wake, { passive: true });
    window.addEventListener('pointerdown', wake, { passive: true });
    wake();
  }

  triggerSnapFlash(): void {
    if (!this.snapFlashEl) return;
    this.snapFlashEl.classList.remove('fade');
    this.snapFlashEl.classList.add('flash');
    window.setTimeout(() => {
      this.snapFlashEl?.classList.remove('flash');
      this.snapFlashEl?.classList.add('fade');
    }, 110);
  }

  hideGestureWhisper(): void {
    // Removed noisy permanent bottom banner; no-op kept for API stability
  }

  showToast(message: string): void {
    this.tooltipEl.classList.remove('visible');
    this.toastEl.textContent = message;
    this.toastEl.classList.add('visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('visible'), 3000);
  }

  setCocoons(list: WishCocoonData[]): void {
    this.cocoons = list;
  }

  openCocoonViewer(indexOrId: number | string): void {
    if (!this.cocoons.length) return;
    if (typeof indexOrId === 'string') {
      const found = this.cocoons.findIndex((c) => c.id === indexOrId);
      this.activeCocoonIdx = found >= 0 ? found : 0;
    } else {
      this.activeCocoonIdx = Math.max(0, Math.min(this.cocoons.length - 1, indexOrId));
    }
    this.renderActiveCocoon();
    this.viewerModal.classList.add('open');
  }

  private renderActiveCocoon(): void {
    const item = this.cocoons[this.activeCocoonIdx];
    if (!item) return;
    this.q('#viewer-index').textContent = `${this.activeCocoonIdx + 1}/${this.cocoons.length}`;
    this.q('#viewer-paper').setAttribute('data-style', item.style);
    this.q('#viewer-to').textContent = `致 · ${item.to}`;
    this.q('#viewer-msg').textContent = item.message;
    this.q('#viewer-from').textContent = `— ${item.from}`;
  }

  syncState(state: AppState, palette: PaletteConfig, bumpCount = false): void {
    document.documentElement.style.setProperty('--accent', palette.uiAccent);
    document.documentElement.style.setProperty('--accent-soft', palette.uiAccentSoft);

    this.currentMood = state.mood;
    this.currentLens = state.lens;
    this.moodCycleBtn.setAttribute('data-tip', MOOD_LABELS[state.mood]);
    this.moodCycleBtn.classList.toggle('active', state.mood !== 'curious');
    this.lensCycleBtn.setAttribute('data-tip', LENS_LABELS[state.lens]);
    this.lensCycleBtn.classList.toggle('active', state.lens !== 'standard');

    const total = state.counts.reduce((a, b) => a + b, 0);
    this.totalCountEl.textContent = String(total);
    if (bumpCount) {
      this.totalCountEl.classList.remove('bump');
      void this.totalCountEl.offsetWidth;
      this.totalCountEl.classList.add('bump');
    }

    // Light up the 6 Infinity Stones proportionally to rage (0..100%)
    const litCount = Math.min(6, Math.max(1, Math.ceil((state.rageLevel / 100) * 6)));
    this.stoneEls.forEach((el, idx) => {
      el.classList.toggle('lit', idx < litCount);
    });
    this.infinityHaloEl.classList.toggle('hot', state.rageLevel >= 70 || state.dustingActive);

    this.swatchBtns.forEach((b, i) => b.classList.toggle('active', i === state.paletteIndex));
    this.symphonyBtn.classList.toggle('active', state.autoSymphony);

    this.modeBtns.forEach((b, k) => b.classList.toggle('active', k === state.mode));
    this.scaleBtns.forEach((b, k) => b.classList.toggle('active', k === state.scale));
    this.atmoBtns.forEach((b, k) => b.classList.toggle('active', k === state.atmosphere));

    this.domeChip.classList.toggle('active', state.domeVisible);
    this.chorusChip.classList.toggle('active', state.ambientChorus);
    this.voiceChip.classList.toggle('active', state.voiceEnabled);
    this.micChip.classList.toggle('active', state.micEnabled);

    this.audioBtn.innerHTML = state.audioEnabled ? ICONS.audioOn : ICONS.audioOff;
    this.audioBtn.classList.toggle('active', state.audioEnabled);

    (this.q('#rng-elasticity') as HTMLInputElement).value = String(state.elasticity);
    this.q('#val-elasticity').textContent = String(state.elasticity);
    (this.q('#rng-tempo') as HTMLInputElement).value = String(state.tempo);
    this.q('#val-tempo').textContent = String(state.tempo);
    (this.q('#rng-brilliance') as HTMLInputElement).value = String(state.brilliance);
    this.q('#val-brilliance').textContent = String(state.brilliance);
  }
}
