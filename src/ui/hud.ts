import type {
  AppState,
  AtmosphereMode,
  CocoonStyle,
  LensKey,
  MoodKey,
  PaletteConfig,
  ScaleKey,
  SpatialMode,
  WishCocoonData
} from '../types';
import { HAUTE_PALETTES, INSPIRE_QUOTES, SCALES } from '../config/palettes';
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
  onToggleMic: () => void;
  onToggleAudio: () => void;
  onCapturePoster: () => string;
  onCopyCapsuleLink: (note?: WishCocoonData) => Promise<void>;
  onCreateCocoon: (data: Omit<WishCocoonData, 'id' | 'createdAt'>) => WishCocoonData;
}

export class HudController {
  private root: HTMLElement;
  private actions: HudActions;
  private cocoons: WishCocoonData[] = [];
  private activeCocoonIdx = 0;
  private selectedCocoonStyle: CocoonStyle = 'emerald';
  private inspireCursor = 0;

  private tooltipEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private toastTimer = 0;
  private idleTimer = 0;
  private whisperEl!: HTMLElement;

  // Dynamic elements updated on state changes
  private totalCountEl!: HTMLElement;
  private tierEls: HTMLElement[] = [];
  private cocoonBadgeEl!: HTMLElement;
  private audioBtn!: HTMLButtonElement;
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
  private posterImg!: HTMLImageElement;
  private latestPosterDataUrl = '';

  constructor(root: HTMLElement, actions: HudActions) {
    this.root = root;
    this.actions = actions;
    this.renderShell();
    this.wireTooltips();
    this.wireIdleFade();
  }

  private renderShell(): void {
    this.root.innerHTML = `
      <div class="brand-whisper collapsible-hud" aria-hidden="true">
        <span class="brand-whisper-zh">霓光声境</span>
        <span class="brand-whisper-dot"></span>
        <span class="brand-whisper-en">Aetherium</span>
      </div>

      <!-- Top-Left Species & Choreography Pill -->
      <header class="glass-pill top-left-bar" aria-label="生态与合奏控制">
        <button class="icon-btn" id="btn-collapse" data-tip="隐藏 / 显示悬浮面板">${ICONS.eyeHide}</button>
        <div class="species-counter collapsible-hud" data-tip="当前活体精灵总数与四阶演化分布（光芽孢·水母·羽精灵·共鸣母体）">
          <span class="total-count" id="hud-total-count">42</span>
          <div class="tier-pips">
            <span class="tier-pip"><i class="tier-dot" id="dot-t1"></i><b id="cnt-t1">0</b></span>
            <span class="tier-pip"><i class="tier-dot" id="dot-t2"></i><b id="cnt-t2">0</b></span>
            <span class="tier-pip"><i class="tier-dot" id="dot-t3"></i><b id="cnt-t3">0</b></span>
            <span class="tier-pip"><i class="tier-dot" id="dot-t4"></i><b id="cnt-t4">0</b></span>
          </div>
        </div>
        <button class="icon-btn collapsible-hud" id="btn-wave" data-tip="共鸣进化波 · 触发全场爬音并融合相邻同阶精灵">${ICONS.wave}</button>
        <button class="icon-btn collapsible-hud" id="btn-breeze" data-tip="拂过微风 · 掀起极光星雪与风铃余韵">${ICONS.breeze}</button>
      </header>

      <!-- Top-Right Action Cluster -->
      <div class="top-right-bar collapsible-hud" aria-label="创意与分享工具">
        <button class="icon-btn standalone" id="btn-compose" data-tip="封存许愿光茧 · 写下寄语挂入生态舱">
          ${ICONS.cocoonWrite}
          <span class="btn-badge" id="cocoon-badge">4</span>
        </button>
        <button class="icon-btn standalone" id="btn-read" data-tip="阅览漂浮光茧">${ICONS.cocoonRead}</button>
        <button class="icon-btn standalone" id="btn-capsule" data-tip="复制「生态声景胶囊」分享链接 · 还原此刻整座生态与旋律">${ICONS.capsuleShare}</button>
        <button class="icon-btn standalone" id="btn-studio" data-tip="流变物理、调式音阶与氛围面板">${ICONS.studio}</button>
        <button class="icon-btn standalone" id="btn-mic" data-tip="麦克风声场共振 · 吹气起风 / 哼唱拍手触发精灵合唱">${ICONS.mic}</button>
        <button class="icon-btn standalone" id="btn-poster" data-tip="截取高清纪念画框 PNG">${ICONS.camera}</button>
        <button class="icon-btn standalone" id="btn-audio" data-tip="开启 / 静音空间声景">${ICONS.audioOff}</button>
      </div>

      <!-- Left Haute Palettes -->
      <aside class="glass-pill left-palette-bar collapsible-hud" id="palette-bar" aria-label="高定生物发光色盘"></aside>

      <!-- Right Luminous Pipette Dispenser -->
      <aside class="glass-pill right-dispenser-bar collapsible-hud" aria-label="光露滴管挤出器">
        <div class="lever-track" id="lever-track" data-tip="下拉光露滴管拉杆 · 挤出全新光芽孢">
          <div class="lever-fill" id="lever-fill"></div>
          <div class="lever-knob" id="lever-knob"></div>
        </div>
        <button class="icon-btn" id="btn-dispense-one" data-tip="单滴挤出一枚光芽孢">${ICONS.dropOne}</button>
        <button class="icon-btn" id="btn-dispense-cascade" data-tip="星露瀑布 · 连续释放 6 枚光芽孢">${ICONS.cascade}</button>
      </aside>

      <!-- Studio Controls Popover -->
      <section class="studio-popover" id="studio-popover" aria-label="流变与声学参数">
        <div class="popover-title">
          <span>流变与声学 · Studio</span>
          <button class="icon-btn" id="btn-studio-close" style="width:26px;height:26px">${ICONS.close}</button>
        </div>

        <div class="slider-row">
          <div class="slider-head"><span>软体弹性 · Elasticity</span><span class="slider-val" id="val-elasticity">82</span></div>
          <input class="studio-range" id="rng-elasticity" type="range" min="20" max="100" value="82" />
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>生态律动 · Tempo</span><span class="slider-val" id="val-tempo">66</span></div>
          <input class="studio-range" id="rng-tempo" type="range" min="20" max="100" value="66" />
        </div>
        <div class="slider-row">
          <div class="slider-head"><span>棱镜辉光 · Brilliance</span><span class="slider-val" id="val-brilliance">86</span></div>
          <input class="studio-range" id="rng-brilliance" type="range" min="30" max="100" value="86" />
        </div>

        <div class="popover-title" style="margin-top:2px"><span>和声调式 · Scale</span></div>
        <div class="chip-grid" id="scale-grid"></div>

        <div class="popover-title" style="margin-top:2px"><span>微粒氛围 · Atmosphere</span></div>
        <div class="chip-grid" id="atmo-grid"></div>

        <div class="chip-grid">
          <button class="chip-btn active" id="chip-dome">玻璃穹顶 · Dome</button>
          <button class="chip-btn active" id="chip-chorus">自主和声 · Chorus</button>
        </div>
      </section>

      <!-- Bottom Spatial Dock -->
      <div class="bottom-dock-wrap collapsible-hud">
        <div class="glass-pill gather-pill" data-tip="滑动调节精灵向心聚集度">
          <span style="display:inline-flex;width:15px;height:15px;color:var(--accent)">${ICONS.gather}</span>
          <input class="gather-slider" id="rng-gather" type="range" min="0" max="100" value="0" aria-label="聚集度" />
        </div>

        <nav class="glass-pill bottom-dock" aria-label="空间形态与镜头控制">
          <div class="dock-group" id="mode-group"></div>
          <span class="dock-sep hide-mobile"></span>
          <div class="dock-group hide-mobile" id="mood-group"></div>
          <span class="dock-sep hide-mobile"></span>
          <div class="dock-group hide-mobile" id="lens-group"></div>
        </nav>
      </div>

      <!-- Subtle First-Visit Interaction Whisper -->
      <div class="gesture-whisper" id="gesture-whisper">
        点击任意精灵发声 · 拖拽两只同阶精灵相撞即可融合进化 · 拖动空白处环游星海
      </div>

      <!-- Compose Wish Cocoon Modal -->
      <div class="modal-backdrop" id="modal-compose" role="dialog" aria-label="封存许愿光茧">
        <div class="modal-card">
          <div class="modal-head">
            <span class="modal-title">封存许愿光茧 · Wish Cocoon</span>
            <button class="icon-btn" id="close-compose">${ICONS.close}</button>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <div class="style-dots" id="cocoon-style-dots">
              <button class="style-dot active" data-style="emerald" style="background:linear-gradient(135deg,#2df2c8,#a8ffef)" data-tip="翡翠微光"></button>
              <button class="style-dot" data-style="blush" style="background:linear-gradient(135deg,#ff94cb,#ffd6eb)" data-tip="樱云流光"></button>
              <button class="style-dot" data-style="amber" style="background:linear-gradient(135deg,#ffb552,#fff0b8)" data-tip="琥珀金箔"></button>
              <button class="style-dot" data-style="starlight" style="background:linear-gradient(135deg,#7ac8ff,#e0f4ff)" data-tip="星海冰晶"></button>
            </div>
            <button class="ghost-btn" id="btn-inspire" style="padding:6px 12px;font-size:12px">灵感诗签 ✦</button>
          </div>
          <input class="glass-input" id="inp-to" placeholder="致 · 收件人（例如：远方的旅伴）" maxlength="48" />
          <textarea class="glass-textarea" id="inp-msg" placeholder="写下你想封存在玻璃生态舱里的一句话……" maxlength="260"></textarea>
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
          <div class="cocoon-paper" id="viewer-paper" data-style="emerald">
            <div class="cocoon-to" id="viewer-to"></div>
            <div class="cocoon-msg" id="viewer-msg"></div>
            <div class="cocoon-from" id="viewer-from"></div>
          </div>
          <div class="modal-actions" style="justify-content:space-between;">
            <div style="display:flex;gap:6px;">
              <button class="icon-btn standalone" id="viewer-prev" style="width:36px;height:36px">${ICONS.prev}</button>
              <button class="icon-btn standalone" id="viewer-next" style="width:36px;height:36px">${ICONS.next}</button>
            </div>
            <button class="primary-btn" id="viewer-share">打包此光茧为胶囊链接</button>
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
          <img class="poster-preview" id="poster-img" alt="霓光声境高清截帧预览" />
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
    this.audioBtn = this.q('#btn-audio') as HTMLButtonElement;
    this.micBtn = this.q('#btn-mic') as HTMLButtonElement;
    this.studioBtn = this.q('#btn-studio') as HTMLButtonElement;
    this.studioPopover = this.q('#studio-popover');
    this.domeChip = this.q('#chip-dome') as HTMLButtonElement;
    this.chorusChip = this.q('#chip-chorus') as HTMLButtonElement;
    this.composeModal = this.q('#modal-compose');
    this.viewerModal = this.q('#modal-viewer');
    this.posterModal = this.q('#modal-poster');
    this.posterImg = this.q('#poster-img') as HTMLImageElement;

    this.buildDynamicGroups();
    this.wireControls();
    this.wirePipetteLever();
  }

  private q(sel: string): HTMLElement {
    const el = this.root.querySelector(sel);
    if (!el) throw new Error(`HUD element missing: ${sel}`);
    return el as HTMLElement;
  }

  private buildDynamicGroups(): void {
    // 1. Left Palette Swatches + Auto Symphony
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
    this.symphonyBtn.setAttribute('data-tip', '自动色彩交响 · 缓慢流转六套高定极光');
    this.symphonyBtn.addEventListener('click', () => this.actions.onToggleAutoSymphony());
    paletteBar.appendChild(this.symphonyBtn);

    // 2. Bottom Spatial Modes
    const modeGroup = this.q('#mode-group');
    const modes: Array<{ key: SpatialMode; icon: string; tip: string }> = [
      { key: 'tree', icon: ICONS.tree, tip: '世界树 · 螺旋栖息与分层和声' },
      { key: 'orbit', icon: ICONS.orbit, tip: '星轨八音盒 · 旋转光针实时扫描谱曲' },
      { key: 'vortex', icon: ICONS.vortex, tip: '潮汐漩涡 · 深海上升荧光洋流' },
      { key: 'heart', icon: ICONS.heart, tip: '心跳共鸣球 · 随律动脉动聚散' },
      { key: 'lake', icon: ICONS.lake, tip: '镜湖栖息 · 贴水滑行泛起实时波纹' }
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

    // 3. Bottom Moods
    const moodGroup = this.q('#mood-group');
    const moods: Array<{ key: MoodKey; label: string; tip: string }> = [
      { key: 'curious', label: '好奇', tip: '精灵凝视 · 灵动追光大眼' },
      { key: 'joyful', label: '愉悦', tip: '精灵凝视 · 笑眼与微醺光晕' },
      { key: 'serene', label: '静谧', tip: '精灵凝视 · 半闭冥想休眠' }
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

    // 4. Bottom Lenses
    const lensGroup = this.q('#lens-group');
    const lenses: Array<{ key: LensKey; label: string; tip: string }> = [
      { key: 'standard', label: '全景', tip: '标准展陈视角' },
      { key: 'low', label: '仰拍', tip: '镜湖仰望穹顶视角' },
      { key: 'macro', label: '微距', tip: '近距观赏软体精灵与眼球细节' }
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

    // 5. Studio Scales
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

    // 6. Studio Atmospheres
    const atmoGrid = this.q('#atmo-grid');
    const atmos: Array<{ key: AtmosphereMode; label: string }> = [
      { key: 'motes', label: '浮光微尘' },
      { key: 'snow', label: '静夜星雪' },
      { key: 'fireflies', label: '流萤漫舞' },
      { key: 'flurry', label: '极光风雪' }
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
    this.q('#btn-collapse').addEventListener('click', () => {
      this.root.classList.toggle('hud-collapsed');
    });
    this.q('#btn-wave').addEventListener('click', () => this.actions.onHarmonicWave());
    this.q('#btn-breeze').addEventListener('click', () => this.actions.onTriggerBreeze());
    this.q('#btn-dispense-one').addEventListener('click', () => this.actions.onDispenseOne());
    this.q('#btn-dispense-cascade').addEventListener('click', () => this.actions.onDispenseCascade());
    this.q('#btn-mic').addEventListener('click', () => this.actions.onToggleMic());
    this.q('#btn-audio').addEventListener('click', () => this.actions.onToggleAudio());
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

    // Sliders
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

    this.q('#btn-compose').addEventListener('click', () => {
      this.composeModal.classList.add('open');
    });
    this.q('#close-compose').addEventListener('click', () => {
      this.composeModal.classList.remove('open');
    });
    this.composeModal.addEventListener('click', (e) => {
      if (e.target === this.composeModal) this.composeModal.classList.remove('open');
    });

    this.root.querySelectorAll<HTMLButtonElement>('#cocoon-style-dots .style-dot').forEach((dot) => {
      dot.addEventListener('click', () => {
        this.selectedCocoonStyle = (dot.dataset.style as CocoonStyle) || 'emerald';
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
        to: inpTo.value.trim() || '星海来客',
        message: msg,
        from: inpFrom.value.trim() || '匿名守林人',
        style: this.selectedCocoonStyle
      });
      inpTo.value = '';
      inpMsg.value = '';
      inpFrom.value = '';
      this.composeModal.classList.remove('open');
      if (share) {
        await this.actions.onCopyCapsuleLink(created);
      } else {
        this.showToast('光茧已悬入玻璃生态舱 ✦');
      }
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
      a.download = `aetherium-terrarium-${Date.now()}.png`;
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
      if (!dragging) return;
      updatePull(e.clientY);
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
      const tx = Math.min(window.innerWidth - 260, Math.max(12, rect.left + rect.width / 2 - 80));
      const ty = rect.top > 72 ? rect.top - 36 : rect.bottom + 10;
      this.tooltipEl.style.left = `${tx}px`;
      this.tooltipEl.style.top = `${ty}px`;
      this.tooltipEl.classList.add('visible');
    });
    this.root.addEventListener('pointerout', (e) => {
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-tip]');
      if (target) this.tooltipEl.classList.remove('visible');
    });
    this.root.addEventListener('pointerdown', () => {
      this.tooltipEl.classList.remove('visible');
    });
  }

  private wireIdleFade(): void {
    const wake = () => {
      this.root.classList.remove('hud-idle');
      window.clearTimeout(this.idleTimer);
      this.idleTimer = window.setTimeout(() => {
        this.root.classList.add('hud-idle');
      }, 6500);
    };
    window.addEventListener('pointermove', wake, { passive: true });
    window.addEventListener('pointerdown', wake, { passive: true });
    wake();
  }

  hideGestureWhisper(): void {
    this.whisperEl.classList.add('hidden');
  }

  showToast(message: string): void {
    this.toastEl.textContent = message;
    this.toastEl.classList.add('visible');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.classList.remove('visible');
    }, 3200);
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

    this.micBtn.classList.toggle('active', state.micEnabled);
    this.micBtn.classList.toggle('mic-pulse', state.micEnabled);

    // Sync slider values (e.g., when restored from Capsule URL)
    (this.q('#rng-elasticity') as HTMLInputElement).value = String(state.elasticity);
    this.q('#val-elasticity').textContent = String(state.elasticity);
    (this.q('#rng-tempo') as HTMLInputElement).value = String(state.tempo);
    this.q('#val-tempo').textContent = String(state.tempo);
    (this.q('#rng-brilliance') as HTMLInputElement).value = String(state.brilliance);
    this.q('#val-brilliance').textContent = String(state.brilliance);
  }
}
