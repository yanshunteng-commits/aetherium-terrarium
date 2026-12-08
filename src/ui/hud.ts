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

  private tooltipEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private toastTimer = 0;
  private idleTimer = 0;
  private whisperEl!: HTMLElement;
  private snapFlashEl: HTMLElement | null = null;

  private totalCountEl!: HTMLElement;
  private tierEls: HTMLElement[] = [];
  private cocoonBadgeEl!: HTMLElement;
  private rageFillEl!: HTMLElement;
  private ragePctEl!: HTMLElement;
  private snapBtn!: HTMLButtonElement;
  private audioBtn!: HTMLButtonElement;
  private voiceBtn!: HTMLButtonElement;
  private micBtn!: HTMLButtonElement;
  private symphonyBtn!: HTMLButtonElement;
  private studioBtn!: HTMLButtonElement;
  private studioPopover!: HTMLElement;
  private domeChip!: HTMLButtonElement;
  private chorusChip!: HTMLButtonElement;
  private swatchBtns: HTMLButtonElement[] = [];
  private modeBtns = new Map<SpatialMode, HTMLButtonElement>();
  private moodBtns = new Map<MoodKey, HTMLButtonElement>();
  private lensBtns = new Map<LensKey, HTMLButtonElement>();
  private scaleBtns = new Map<ScaleKey, HTMLButtonElement>();
  private atmoBtns = new Map<AtmosphereMode, HTMLButtonElement>();

  // Modals
  private composeModal!: HTMLElement;
  private viewerModal!: HTMLElement;
  private posterModal!: HTMLElement;
  private uploadModal!: HTMLElement;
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
      <div class="brand-whisper collapsible-hud" aria-hidden="true">
        <span class="brand-whisper-zh">闸口灭霸树</span>
        <span class="brand-whisper-dot"></span>
        <span class="brand-whisper-en">Zako Thanos &amp; Raccoon</span>
      </div>

      <!-- Purple Thanos Red-Temp Rage Meter & Instant Infinity Snap Trigger -->
      <div class="glass-pill rage-hud collapsible-hud" aria-label="灭霸紫薯红温槽与打响指">
        <span class="rage-label">紫薯红温</span>
        <div class="rage-track" data-tip="拖拽小浣熊撞向灭霸贴脸嘲讽，满 100% 触发无限手套打响指！">
          <div class="rage-fill" id="rage-fill"></div>
        </div>
        <span class="rage-pct" id="rage-pct">22%</span>
        <button class="snap-btn" id="btn-snap" data-tip="立即触发灭霸无限手套打响指！50% 小浣熊当场灰飞烟灭">
          ${ICONS.snap}<span>打响指</span>
        </button>
      </div>

      <!-- Top-Left Species & Choreography Pill -->
      <header class="glass-pill top-left-bar" aria-label="阵营与整活控制">
        <button class="icon-btn" id="btn-collapse" data-tip="隐藏 / 显示悬浮面板">${ICONS.eyeHide}</button>
        <div class="species-counter collapsible-hud" data-tip="阵营实时计数：佩德罗萌新 · 闸口浣熊 · 红温灭霸 · 响指灭霸">
          <span class="total-count" id="hud-total-count">37</span>
          <div class="tier-pips">
            <span class="tier-pip"><i class="tier-dot" id="dot-t1"></i><b id="cnt-t1">0</b></span>
            <span class="tier-pip"><i class="tier-dot" id="dot-t2"></i><b id="cnt-t2">0</b></span>
            <span class="tier-pip"><i class="tier-dot" id="dot-t3"></i><b id="cnt-t3">0</b></span>
            <span class="tier-pip"><i class="tier-dot" id="dot-t4"></i><b id="cnt-t4">0</b></span>
          </div>
        </div>
        <button class="icon-btn collapsible-hud" id="btn-wave" data-tip="全树闸口齐喊波 · 触发蹦迪爬音并合体相邻同阶角色">${ICONS.wave}</button>
        <button class="icon-btn collapsible-hud" id="btn-breeze" data-tip="狂风掀浪 · 吹飞小浣熊与星尘">${ICONS.breeze}</button>
      </header>

      <!-- Top-Right Action Cluster -->
      <div class="top-right-bar collapsible-hud" aria-label="创意与分享工具">
        <button class="icon-btn standalone" id="btn-upload" data-tip="换图 & 换声工坊 · 自定义抖音角色图或导入抖音小浣熊/灭霸原声 MP3">${ICONS.upload}</button>
        <button class="icon-btn standalone" id="btn-compose" data-tip="封存整活光茧 · 写下寄语挂入生态舱">
          ${ICONS.cocoonWrite}
          <span class="btn-badge" id="cocoon-badge">4</span>
        </button>
        <button class="icon-btn standalone" id="btn-read" data-tip="阅览漂浮整活光茧">${ICONS.cocoonRead}</button>
        <button class="icon-btn standalone" id="btn-capsule" data-tip="复制「生态胶囊」分享链接 · 还原此刻阵营与电音">${ICONS.capsuleShare}</button>
        <button class="icon-btn standalone" id="btn-studio" data-tip="弹性、节奏、BGM 风格与氛围面板">${ICONS.studio}</button>
        <button class="icon-btn standalone" id="btn-voice" data-tip="开启 / 关闭抖音风小浣熊与灭霸语音包（已内置 8 条原声，可在工坊导入自定义音频）">${ICONS.voice}</button>
        <button class="icon-btn standalone" id="btn-mic" data-tip="麦克风声控 · 吹气起风 / 喊闸口触发全场同频蹦迪">${ICONS.mic}</button>
        <button class="icon-btn standalone" id="btn-poster" data-tip="截取高清纪念梗图海报 PNG">${ICONS.camera}</button>
        <button class="icon-btn standalone" id="btn-audio" data-tip="开启 / 静音佩德罗电音与响指音效">${ICONS.audioOff}</button>
      </div>

      <!-- Left Haute Palettes -->
      <aside class="glass-pill left-palette-bar collapsible-hud" id="palette-bar" aria-label="高定生物发光色盘"></aside>

      <!-- Right Luminous Pipette Dispenser -->
      <aside class="glass-pill right-dispenser-bar collapsible-hud" aria-label="小浣熊空投滴管">
        <div class="lever-track" id="lever-track" data-tip="下拉滴管拉杆 · 空投一只新小浣熊继续嘲讽灭霸">
          <div class="lever-fill" id="lever-fill"></div>
          <div class="lever-knob" id="lever-knob"></div>
        </div>
        <button class="icon-btn" id="btn-dispense-one" data-tip="空投 1 只佩德罗小浣熊">${ICONS.dropOne}</button>
        <button class="icon-btn" id="btn-dispense-cascade" data-tip="空投 6 只闸口小浣熊大军">${ICONS.cascade}</button>
      </aside>

      <!-- Studio Controls Popover -->
      <section class="studio-popover" id="studio-popover" aria-label="流变与声学参数">
        <div class="popover-title">
          <span>流变与电音 · Studio</span>
          <button class="icon-btn" id="btn-studio-close" style="width:26px;height:26px">${ICONS.close}</button>
        </div>

        <div class="slider-row">
          <div class="slider-head"><span>软体 Q 弹 · Elasticity</span><span class="slider-val" id="val-elasticity">84</span></div>
          <input class="studio-range" id="rng-elasticity" type="range" min="20" max="100" value="84" />
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>蹦迪节奏 · Tempo</span><span class="slider-val" id="val-tempo">72</span></div>
          <input class="studio-range" id="rng-tempo" type="range" min="20" max="100" value="72" />
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>霓虹辉光 · Brilliance</span><span class="slider-val" id="val-brilliance">88</span></div>
          <input class="studio-range" id="rng-brilliance" type="range" min="30" max="100" value="88" />
        </div>

        <div class="popover-title" style="margin-top:2px"><span>魔性声景 · BGM Mode</span></div>
        <div class="chip-grid" id="scale-grid"></div>

        <div class="popover-title" style="margin-top:2px"><span>微粒氛围 · Atmosphere</span></div>
        <div class="chip-grid" id="atmo-grid"></div>

        <div class="chip-grid">
          <button class="chip-btn active" id="chip-dome">玻璃穹顶 · Dome</button>
          <button class="chip-btn active" id="chip-chorus">自动蹦迪 · Beat</button>
        </div>
      </section>

      <!-- Bottom Spatial Dock -->
      <div class="bottom-dock-wrap collapsible-hud">
        <div class="glass-pill gather-pill" data-tip="拉近阵营距离，全员挤在一起互相嘲讽">
          <span style="display:inline-flex;width:15px;height:15px;color:var(--accent)">${ICONS.gather}</span>
          <input class="gather-slider" id="rng-gather" type="range" min="0" max="100" value="0" aria-label="阵营贴脸度" />
        </div>

        <nav class="glass-pill bottom-dock" aria-label="空间队形与镜头控制">
          <div class="dock-group" id="mode-group"></div>
          <span class="dock-sep hide-mobile"></span>
          <div class="dock-group hide-mobile" id="mood-group"></div>
          <span class="dock-sep hide-mobile"></span>
          <div class="dock-group hide-mobile" id="lens-group"></div>
        </nav>
      </div>

      <!-- Subtle First-Visit Interaction Whisper -->
      <div class="gesture-whisper" id="gesture-whisper">
        戳小浣熊听「闸口~闸口~♡」 · 拖小浣熊撞灭霸暴击涨红温 · 满 100% 触发无限手套打响指 50% 化灰
      </div>

      <!-- Custom Character Sprite & Voice Upload Workshop Modal -->
      <div class="modal-backdrop" id="modal-upload" role="dialog" aria-label="换图与语音工坊">
        <div class="modal-card">
          <div class="modal-head">
            <span class="modal-title">换图 &amp; 语音工坊 · Custom Studio</span>
            <button class="icon-btn" id="close-upload">${ICONS.close}</button>
          </div>
          <div style="font-size:12px;color:var(--text-secondary);line-height:1.55;">
            点击角色卡片可替换任意图片；下方还可直接导入你收藏的抖音小浣熊 / 灭霸原声音频（MP3 / M4A / WAV）。
          </div>
          <div class="upload-grid" id="upload-grid"></div>
          <div class="voice-upload-row" id="voice-upload-row"></div>
          <div class="modal-actions" style="justify-content:space-between;">
            <button class="ghost-btn" id="btn-reset-sprites">恢复默认白丝图 &amp; 语音</button>
            <button class="primary-btn" id="btn-done-upload">完成设置</button>
          </div>
        </div>
      </div>

      <!-- Compose Wish Cocoon Modal -->
      <div class="modal-backdrop" id="modal-compose" role="dialog" aria-label="封存整活光茧">
        <div class="modal-card">
          <div class="modal-head">
            <span class="modal-title">封存整活光茧 · Wish Cocoon</span>
            <button class="icon-btn" id="close-compose">${ICONS.close}</button>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <div class="style-dots" id="cocoon-style-dots">
              <button class="style-dot" data-style="emerald" style="background:linear-gradient(135deg,#2df2c8,#a8ffef)" data-tip="翡翠微光"></button>
              <button class="style-dot active" data-style="blush" style="background:linear-gradient(135deg,#ff66c4,#ffd6eb)" data-tip="闸口霓虹粉"></button>
              <button class="style-dot" data-style="amber" style="background:linear-gradient(135deg,#ffb552,#fff0b8)" data-tip="无限手套金"></button>
              <button class="style-dot" data-style="starlight" style="background:linear-gradient(135deg,#a855f7,#e0f4ff)" data-tip="泰坦星云紫"></button>
            </div>
            <button class="ghost-btn" id="btn-inspire" style="padding:6px 12px;font-size:12px">随机整活梗 ✦</button>
          </div>
          <input class="glass-input" id="inp-to" placeholder="致 · 收件人（例如：红温紫薯灭霸）" maxlength="48" />
          <textarea class="glass-textarea" id="inp-msg" placeholder="写下一句闸口闸口嘲讽或祝福语……" maxlength="260"></textarea>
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
            <span class="modal-title">光茧阅览 · Cocoon <span id="viewer-index" style="font-family:var(--font-mono);font-size:13px;color:var(--accent)">1/4</span></span>
            <button class="icon-btn" id="close-viewer">${ICONS.close}</button>
          </div>
          <div class="cocoon-paper" id="viewer-paper" data-style="blush">
            <div class="cocoon-to" id="viewer-to"></div>
            <div class="cocoon-msg" id="viewer-msg"></div>
            <div class="cocoon-from" id="viewer-from"></div>
          </div>
          <div class="modal-actions" style="justify-content:space-between;">
            <div style="display:flex;gap:6px;">
              <button class="icon-btn standalone" id="viewer-prev" style="width:36px;height:36px">${ICONS.prev}</button>
              <button class="icon-btn standalone" id="viewer-next" style="width:36px;height:36px">${ICONS.next}</button>
            </div>
            <button class="primary-btn" id="viewer-share">打包为胶囊链接分享</button>
          </div>
        </div>
      </div>

      <!-- Commemorative Poster Modal -->
      <div class="modal-backdrop" id="modal-poster" role="dialog" aria-label="高清纪念海报">
        <div class="modal-card wide">
          <div class="modal-head">
            <span class="modal-title">纪念海报 · Meme Exhibition Frame</span>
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
    this.whisperEl = this.q('#gesture-whisper');
    this.totalCountEl = this.q('#hud-total-count');
    this.tierEls = [this.q('#cnt-t1'), this.q('#cnt-t2'), this.q('#cnt-t3'), this.q('#cnt-t4')];
    this.cocoonBadgeEl = this.q('#cocoon-badge');
    this.rageFillEl = this.q('#rage-fill');
    this.ragePctEl = this.q('#rage-pct');
    this.snapBtn = this.q('#btn-snap') as HTMLButtonElement;
    this.audioBtn = this.q('#btn-audio') as HTMLButtonElement;
    this.voiceBtn = this.q('#btn-voice') as HTMLButtonElement;
    this.micBtn = this.q('#btn-mic') as HTMLButtonElement;
    this.studioBtn = this.q('#btn-studio') as HTMLButtonElement;
    this.studioPopover = this.q('#studio-popover');
    this.domeChip = this.q('#chip-dome') as HTMLButtonElement;
    this.chorusChip = this.q('#chip-chorus') as HTMLButtonElement;
    this.composeModal = this.q('#modal-compose');
    this.viewerModal = this.q('#modal-viewer');
    this.posterModal = this.q('#modal-poster');
    this.uploadModal = this.q('#modal-upload');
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
        <img class="upload-thumb" id="thumb-t${tier}" src="${this.actions.getSpritePreview(tier)}" alt="${meta.nameZh}" />
        <span class="upload-name">T${tier} · ${meta.nameZh}</span>
        <span class="upload-hint">点击替换图片</span>
        <input type="file" accept="image/*" style="display:none" />
      `;
      const input = slot.querySelector('input') as HTMLInputElement;
      input.addEventListener('change', async () => {
        const file = input.files?.[0];
        if (!file) return;
        const preview = await this.actions.onUploadSprite(tier, file);
        const img = slot.querySelector('img') as HTMLImageElement;
        img.src = preview;
        this.showToast(`已替换 T${tier}「${meta.nameZh}」角色图 ✦`);
        input.value = '';
      });
      grid.appendChild(slot);
    });

    const voiceRow = this.q('#voice-upload-row');
    voiceRow.innerHTML = '';
    const factions: Array<{ key: 'raccoon' | 'thanos'; title: string }> = [
      { key: 'raccoon', title: '小浣熊抖音原声' },
      { key: 'thanos', title: '灭霸抖音原声' }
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
    div.className = 'palette-divider';
    paletteBar.appendChild(div);

    this.symphonyBtn = document.createElement('button');
    this.symphonyBtn.className = 'icon-btn';
    this.symphonyBtn.innerHTML = ICONS.symphony;
    this.symphonyBtn.setAttribute('data-tip', '自动色彩交响 · 循环切换六套灯光主题');
    this.symphonyBtn.addEventListener('click', () => this.actions.onToggleAutoSymphony());
    paletteBar.appendChild(this.symphonyBtn);

    const modeGroup = this.q('#mode-group');
    const modes: Array<{ key: SpatialMode; icon: string; tip: string }> = [
      { key: 'tree', icon: ICONS.tree, tip: '闸口神树 · 小浣熊包围灭霸螺旋攀附' },
      { key: 'orbit', icon: ICONS.orbit, tip: '星轨蹦迪 · 旋转光针扫过触发魔性电音' },
      { key: 'vortex', icon: ICONS.vortex, tip: '佩德罗漩涡 · 全员螺旋升天蹦迪' },
      { key: 'heart', icon: ICONS.heart, tip: '灭霸比心 · 反差萌心跳共鸣球' },
      { key: 'lake', icon: ICONS.lake, tip: '镜湖对峙 · 贴水滑行泛起实时涟漪' }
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

    const moodGroup = this.q('#mood-group');
    const moods: Array<{ key: MoodKey; label: string; tip: string }> = [
      { key: 'curious', label: '嘲讽', tip: '常规写实灯光质感' },
      { key: 'joyful', label: '蹦迪', tip: '开启霓虹迪斯科流光滤镜' },
      { key: 'serene', label: '冷战', tip: '深海冷月光反差滤镜' }
    ];
    for (const md of moods) {
      const btn = document.createElement('button');
      btn.className = 'text-pill-btn';
      btn.textContent = md.label;
      btn.setAttribute('data-tip', md.tip);
      btn.addEventListener('click', () => this.actions.onSelectMood(md.key));
      moodGroup.appendChild(btn);
      this.moodBtns.set(md.key, btn);
    }

    const lensGroup = this.q('#lens-group');
    const lenses: Array<{ key: LensKey; label: string; tip: string }> = [
      { key: 'standard', label: '全景', tip: '标准展陈视角' },
      { key: 'low', label: '仰拍', tip: '镜湖仰望穹顶视角' },
      { key: 'macro', label: '贴脸', tip: '超近微距贴脸看灭霸红温' }
    ];
    for (const l of lenses) {
      const btn = document.createElement('button');
      btn.className = 'text-pill-btn';
      btn.textContent = l.label;
      btn.setAttribute('data-tip', l.tip);
      btn.addEventListener('click', () => this.actions.onSelectLens(l.key));
      lensGroup.appendChild(btn);
      this.lensBtns.set(l.key, btn);
    }

    const scaleGrid = this.q('#scale-grid');
    (Object.keys(SCALES) as ScaleKey[]).forEach((k) => {
      const sc = SCALES[k];
      const btn = document.createElement('button');
      btn.className = 'chip-btn';
      btn.textContent = sc.nameZh;
      btn.setAttribute('data-tip', `${sc.nameZh} · ${sc.nameEn}`);
      btn.addEventListener('click', () => this.actions.onSelectScale(k));
      scaleGrid.appendChild(btn);
      this.scaleBtns.set(k, btn);
    });

    const atmoGrid = this.q('#atmo-grid');
    const atmos: Array<{ key: AtmosphereMode; label: string }> = [
      { key: 'motes', label: '紫金星尘' },
      { key: 'snow', label: '静夜星雪' },
      { key: 'fireflies', label: '迪斯科光斑' },
      { key: 'flurry', label: '灭霸狂风' }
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
    this.snapBtn.addEventListener('click', () => this.actions.onTriggerSnap());
    this.q('#btn-dispense-one').addEventListener('click', () => this.actions.onDispenseOne());
    this.q('#btn-dispense-cascade').addEventListener('click', () => this.actions.onDispenseCascade());
    this.voiceBtn.addEventListener('click', () => this.actions.onToggleVoice());
    this.micBtn.addEventListener('click', () => this.actions.onToggleMic());
    this.audioBtn.addEventListener('click', () => this.actions.onToggleAudio());
    this.q('#btn-capsule').addEventListener('click', () => void this.actions.onCopyCapsuleLink());

    this.studioBtn.addEventListener('click', () => {
      const open = this.studioPopover.classList.toggle('open');
      this.studioBtn.classList.toggle('active', open);
      this.root.classList.toggle('studio-open', open);
      this.tooltipEl.classList.remove('visible');
    });
    this.q('#btn-studio-close').addEventListener('click', () => {
      this.studioPopover.classList.remove('open');
      this.studioBtn.classList.remove('active');
      this.root.classList.remove('studio-open');
    });

    this.domeChip.addEventListener('click', () => this.actions.onToggleDome());
    this.chorusChip.addEventListener('click', () => this.actions.onToggleChorus());

    // Upload Workshop Modal
    this.q('#btn-upload').addEventListener('click', () => {
      this.buildUploadSlots();
      this.uploadModal.classList.add('open');
    });
    const closeUpload = () => this.uploadModal.classList.remove('open');
    this.q('#close-upload').addEventListener('click', closeUpload);
    this.q('#btn-done-upload').addEventListener('click', closeUpload);
    this.uploadModal.addEventListener('click', (e) => {
      if (e.target === this.uploadModal) closeUpload();
    });
    this.q('#btn-reset-sprites').addEventListener('click', () => {
      this.actions.onResetSprites();
      this.actions.onResetVoices();
      this.buildUploadSlots();
      this.showToast('已恢复默认白丝小浣熊/灭霸图与内置抖音风语音');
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

    // Compose Cocoon Modal
    const inpTo = this.q('#inp-to') as HTMLInputElement;
    const inpMsg = this.q('#inp-msg') as HTMLTextAreaElement;
    const inpFrom = this.q('#inp-from') as HTMLInputElement;

    this.q('#btn-compose').addEventListener('click', () => this.composeModal.classList.add('open'));
    this.q('#close-compose').addEventListener('click', () => this.composeModal.classList.remove('open'));
    this.composeModal.addEventListener('click', (e) => {
      if (e.target === this.composeModal) this.composeModal.classList.remove('open');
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
        this.showToast('请先写下一句整活寄语');
        inpMsg.focus();
        return;
      }
      const created = this.actions.onCreateCocoon({
        to: inpTo.value.trim() || '紫薯精灭霸',
        message: msg,
        from: inpFrom.value.trim() || '佩德罗小浣熊',
        style: this.selectedCocoonStyle
      });
      inpTo.value = '';
      inpMsg.value = '';
      inpFrom.value = '';
      this.composeModal.classList.remove('open');
      if (share) await this.actions.onCopyCapsuleLink(created);
      else this.showToast('整活光茧已挂入生态舱 ✦');
    };

    this.q('#btn-hang-only').addEventListener('click', () => void submitCocoon(false));
    this.q('#btn-hang-share').addEventListener('click', () => void submitCocoon(true));

    // Viewer Modal
    this.q('#btn-read').addEventListener('click', () => this.openCocoonViewer(0));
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

    // Poster Capture Modal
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
      this.showToast('高清梗图海报 PNG 已保存');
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
      const maxTravel = Math.max(20, rect.height - 34);
      const norm = Math.max(0, Math.min(1, (clientY - rect.top - 16) / maxTravel));
      knob.style.top = `${4 + norm * maxTravel}px`;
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
      knob.style.top = '4px';
      fill.style.height = '0%';
    };
    track.addEventListener('pointerup', release);
    track.addEventListener('pointercancel', release);
  }

  private wireTooltips(): void {
    this.root.addEventListener('pointerover', (e) => {
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-tip]');
      if (!target) return;
      const tip = target.getAttribute('data-tip');
      if (!tip) return;
      this.tooltipEl.textContent = tip;
      const rect = target.getBoundingClientRect();
      const tx = Math.min(window.innerWidth - 280, Math.max(12, rect.left + rect.width / 2 - 90));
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
  }

  private wireIdleFade(): void {
    const wake = () => {
      this.root.classList.remove('hud-idle');
      window.clearTimeout(this.idleTimer);
      this.idleTimer = window.setTimeout(() => this.root.classList.add('hud-idle'), 7000);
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
    this.whisperEl.classList.add('hidden');
  }

  showToast(message: string): void {
    this.toastEl.textContent = message;
    this.toastEl.classList.add('visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('visible'), 3200);
  }

  setCocoons(list: WishCocoonData[]): void {
    this.cocoons = list;
    this.cocoonBadgeEl.textContent = String(list.length);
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

    const total = state.counts.reduce((a, b) => a + b, 0);
    this.totalCountEl.textContent = String(total);
    if (bumpCount) {
      this.totalCountEl.classList.remove('bump');
      void this.totalCountEl.offsetWidth;
      this.totalCountEl.classList.add('bump');
    }

    const tierKeys = [1, 2, 3, 4] as const;
    tierKeys.forEach((t, i) => {
      this.tierEls[i].textContent = String(state.counts[i]);
      const dot = this.root.querySelector(`#dot-t${t}`) as HTMLElement | null;
      if (dot) dot.style.background = palette.tierColors[t].body;
    });

    const pct = Math.round(state.rageLevel);
    this.rageFillEl.style.width = `${pct}%`;
    this.ragePctEl.textContent = `${pct}%`;
    this.snapBtn.classList.toggle('hot', pct >= 70 || state.dustingActive);

    this.swatchBtns.forEach((b, i) => b.classList.toggle('active', i === state.paletteIndex));
    this.symphonyBtn.classList.toggle('active', state.autoSymphony);

    this.modeBtns.forEach((b, k) => b.classList.toggle('active', k === state.mode));
    this.moodBtns.forEach((b, k) => b.classList.toggle('active', k === state.mood));
    this.lensBtns.forEach((b, k) => b.classList.toggle('active', k === state.lens));
    this.scaleBtns.forEach((b, k) => b.classList.toggle('active', k === state.scale));
    this.atmoBtns.forEach((b, k) => b.classList.toggle('active', k === state.atmosphere));

    this.domeChip.classList.toggle('active', state.domeVisible);
    this.chorusChip.classList.toggle('active', state.ambientChorus);

    this.audioBtn.innerHTML = state.audioEnabled ? ICONS.audioOn : ICONS.audioOff;
    this.audioBtn.classList.toggle('active', state.audioEnabled);

    this.voiceBtn.classList.toggle('active', state.voiceEnabled);
    this.micBtn.classList.toggle('active', state.micEnabled);
    this.micBtn.classList.toggle('mic-pulse', state.micEnabled);

    (this.q('#rng-elasticity') as HTMLInputElement).value = String(state.elasticity);
    this.q('#val-elasticity').textContent = String(state.elasticity);
    (this.q('#rng-tempo') as HTMLInputElement).value = String(state.tempo);
    this.q('#val-tempo').textContent = String(state.tempo);
    (this.q('#rng-brilliance') as HTMLInputElement).value = String(state.brilliance);
    this.q('#val-brilliance').textContent = String(state.brilliance);
  }
}
