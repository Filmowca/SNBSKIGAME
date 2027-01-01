import type {
  GameMode,
  GameSnapshot,
  QualityLevel,
  RunHistoryEntry,
  TrickCallout,
  ZoneType,
} from '../types';
import { getInstructorById, INSTRUCTORS, ZONE_META } from '../game/constants';
import { RunHistoryService, type RunHistorySummary } from '../services/RunHistoryService';

export interface UIActions {
  onStartRun: () => void;
  onRestartRun: () => void;
  onPause: () => void;
  onResume: () => void;
  onMainMenu: () => void;
  onToggleMute: () => boolean;
  onQualityChange: (quality: QualityLevel) => void;
  onTriggerBoost: () => void;
  onSelectInstructor: (id: string) => void;
  onSelectMode: (mode: GameMode) => void;
}

function formatNumber(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}.${mm} ${hh}:${min}`;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export class UIManager {
  private readonly root: HTMLElement;
  private readonly speedLinesEl: HTMLElement;
  private readonly actions: UIActions;
  private readonly historyService: RunHistoryService;

  // HUD elements
  private hudEl!: HTMLElement;
  private scoreLabelEl!: HTMLElement;
  private scoreValEl!: HTMLElement;
  private comboWrapEl!: HTMLElement;
  private comboTextEl!: HTMLElement;
  private comboBarFillEl!: HTMLElement;
  private speedValEl!: HTMLElement;
  private distValEl!: HTMLElement;
  private zoneBadgeEl!: HTMLElement;
  private studentHudPill!: HTMLElement;
  private studentDotEl!: HTMLElement;
  private studentTitleEl!: HTMLElement;
  private studentBarFillEl!: HTMLElement;
  private fullscreenHudBtn!: HTMLButtonElement;
  private muteHudBtn!: HTMLButtonElement;
  private boostBtn!: HTMLButtonElement;
  private boostFillEl!: HTMLElement;
  private boostLabelEl!: HTMLElement;
  private crouchBarWrap!: HTMLElement;
  private crouchBarFill!: HTMLElement;
  private grindWrapEl!: HTMLElement;
  private grindMarkerEl!: HTMLElement;
  private calloutLayerEl!: HTMLElement;
  private zoneBannerEl!: HTMLElement;
  private touchRingEl!: HTMLElement;
  private touchDotEl!: HTMLElement;

  // Overlays
  private startOverlay!: HTMLElement;
  private pauseOverlay!: HTMLElement;
  private wipeoutOverlay!: HTMLElement;
  private rotateOverlay!: HTMLElement;

  // Start roster & mode controls
  private rosterGridEl!: HTMLElement;
  private instructorBioEl!: HTMLElement;
  private modeLessonBtn!: HTMLButtonElement;
  private modeSoloBtn!: HTMLButtonElement;
  private startPlayBtn!: HTMLButtonElement;

  // Personal run history & Wipeout
  private startBestEl!: HTMLElement;
  private startHistoryList!: HTMLElement;
  private wipeoutScoreEl!: HTMLElement;
  private wipeoutDistEl!: HTMLElement;
  private wipeoutComboEl!: HTMLElement;
  private wipeoutReasonEl!: HTMLElement;
  private wipeoutRecordBadge!: HTMLElement;
  private wipeoutStudentRow!: HTMLElement;
  private wipeoutBestEl!: HTMLElement;
  private wipeoutHistoryList!: HTMLElement;

  // Pause controls
  private qualityHighBtn!: HTMLButtonElement;
  private qualityLowBtn!: HTMLButtonElement;
  private mutePauseBtn!: HTMLButtonElement;

  private zoneBannerTimer: number | null = null;
  private selectedInstructorId: string;
  private selectedMode: GameMode;

  constructor(
    root: HTMLElement,
    speedLinesEl: HTMLElement,
    historyService: RunHistoryService,
    actions: UIActions,
    initialMuted: boolean,
    initialQuality: QualityLevel,
    initialInstructorId: string,
    initialMode: GameMode
  ) {
    this.root = root;
    this.speedLinesEl = speedLinesEl;
    this.historyService = historyService;
    this.actions = actions;
    this.selectedInstructorId = initialInstructorId;
    this.selectedMode = initialMode;

    this.renderMarkup();
    this.cacheElements();
    this.renderRoster();
    this.bindEvents();
    this.setMuteVisual(initialMuted);
    this.setQualityVisual(initialQuality);
    this.updateModeVisual(initialMode);
    this.updateOrientationLock();

    window.addEventListener('resize', this.updateOrientationLock);
    window.addEventListener('orientationchange', this.updateOrientationLock);
    window.visualViewport?.addEventListener('resize', this.updateOrientationLock);
    document.addEventListener('fullscreenchange', this.updateFullscreenIcon);

    this.updateFullscreenIcon();
    this.renderHistory(this.historyService.getHistory());
  }

  private renderMarkup(): void {
    this.root.innerHTML = `
      <div id="touch-ring" class="touch-ring hidden" aria-hidden="true">
        <div id="touch-dot" class="touch-dot"></div>
      </div>

      <!-- IN-GAME HUD -->
      <div id="hud" class="hud hidden">
        <div class="hud-left-stack">
          <div class="hud-top-left glass-pill">
            <div class="zone-badge" id="hud-zone" data-zone="STOK_GLOWNY">BŁĘKITNA TRASA</div>
            <div class="hud-metrics">
              <div class="metric"><span id="hud-speed">0</span><small>km/h</small></div>
              <div class="metric-sep"></div>
              <div class="metric"><span id="hud-dist">0</span><small>m</small></div>
            </div>
          </div>

          <!-- Student Learning Progress Pill (visible in LESSON mode) -->
          <div id="hud-student-pill" class="student-pill glass-pill hidden">
            <div class="student-pill-top">
              <span id="hud-student-dot" class="student-dot"></span>
              <span id="hud-student-title" class="student-title">Mój Pierwszy Raz • Pług</span>
            </div>
            <div class="student-bar-track">
              <div id="hud-student-fill" class="student-bar-fill"></div>
            </div>
          </div>
        </div>

        <div class="hud-top-center">
          <div class="score-pill glass-pill">
            <span class="score-label">WYNIK</span>
            <span class="score-value" id="hud-score">0</span>
          </div>
          <div class="combo-pill hidden" id="hud-combo-wrap">
            <span id="hud-combo-text">0 × 1</span>
            <div class="combo-timer-track"><div id="hud-combo-fill" class="combo-timer-fill"></div></div>
          </div>
        </div>

        <div class="hud-top-right">
          <button id="btn-hud-fs" class="icon-btn glass-pill" type="button" aria-label="Pełny ekran" data-ui-interactive="true"></button>
          <button id="btn-hud-mute" class="icon-btn glass-pill" type="button" aria-label="Wycisz dźwięk" data-ui-interactive="true"></button>
          <button id="btn-hud-pause" class="icon-btn glass-pill" type="button" aria-label="Pauza" data-ui-interactive="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1.5"/><rect x="14" y="4" width="4" height="16" rx="1.5"/></svg>
          </button>
        </div>

        <div id="callout-layer" class="callout-layer" aria-live="polite"></div>
        <div id="zone-banner" class="zone-banner hidden"></div>

        <div id="grind-wrap" class="grind-wrap hidden">
          <span class="grind-title">BALANS NA PORĘCZY</span>
          <div class="grind-track">
            <div class="grind-safe"></div>
            <div id="grind-marker" class="grind-marker"></div>
          </div>
        </div>

        <div id="crouch-wrap" class="crouch-wrap hidden">
          <div id="crouch-fill" class="crouch-fill"></div>
        </div>

        <div class="hud-bottom-right">
          <button id="btn-boost" class="boost-btn" type="button" data-ui-interactive="true">
            <div class="boost-bar-bg">
              <div id="boost-fill" class="boost-bar-fill"></div>
            </div>
            <span id="boost-label" class="boost-label">FLOW</span>
          </button>
        </div>
      </div>

      <!-- START SCREEN: SIELANA SNOW -->
      <div id="start-overlay" class="overlay start-overlay">
        <div class="start-layout">
          <div class="start-hero-stage">
            <div class="start-header-card panel">
              <div class="school-crest-row">
                <svg class="school-crest" viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
                  <circle cx="32" cy="32" r="29" fill="#eef1f5" stroke="#62687f" stroke-width="2.4"/>
                  <circle cx="32" cy="32" r="25" fill="none" stroke="#62687f" stroke-width="1.2" opacity="0.65"/>
                  <polyline points="14,29 24,16 30,23 39,12 50,29" fill="none" stroke="#62687f" stroke-width="2.2" stroke-linejoin="round"/>
                  <line x1="35" y1="17" x2="43" y2="17" stroke="#e04631" stroke-width="1.8"/>
                  <text x="32" y="39" text-anchor="middle" fill="#62687f" font-family="system-ui, sans-serif" font-weight="900" font-size="9.5" letter-spacing="0.8">SIELANA</text>
                  <path d="M16 46 Q24 41 32 46 Q40 51 48 46" fill="none" stroke="#e04631" stroke-width="2" stroke-linecap="round"/>
                </svg>
                <div>
                  <div class="brand-tag">SZKÓŁKA NARCIARSKA & SNOWBOARD • SIELANAA</div>
                  <h1 class="game-title">SIELANA <span>SNOW</span></h1>
                </div>
              </div>
              <p class="game-subtitle">Dawaj z nami na stok! 6 losowych tras • Wyciąg krzesełkowy • Tryb Lekcji z dzieckiem</p>
            </div>

            <div class="start-bottom-card panel">
              <div class="selector-head">
                <span class="selector-label">WYBIERZ INSTRUKTORA</span>
                <span id="instructor-bio" class="instructor-bio">...</span>
              </div>
              <div id="roster-grid" class="roster-grid four-col" data-ui-interactive="true"></div>

              <div class="mode-and-cta">
                <div class="mode-switch" data-ui-interactive="true">
                  <button id="btn-mode-lesson" type="button" class="mode-btn active" data-ui-interactive="true">
                    <span>🧒 + DZIECKO</span>
                    <small>Lekcja na lince</small>
                  </button>
                  <button id="btn-mode-solo" type="button" class="mode-btn" data-ui-interactive="true">
                    <span>⚡ SOLO</span>
                    <small>Pełny freestyle</small>
                  </button>
                </div>

                <button id="btn-start-play" class="primary-btn start-cta" type="button" data-ui-interactive="true">
                  DAWAJ NA STOK!
                </button>
              </div>
            </div>
          </div>

          <!-- Right Column: Personal Score History -->
          <div class="start-right-col">
            <div class="start-board panel">
              <div class="board-header">
                <h2>📊 TWOJE WYNIKI</h2>
                <span id="start-best-chip" class="month-chip">REKORD: 0</span>
              </div>
              <div id="start-history-list" class="lb-list"></div>
            </div>

            <div class="compact-controls panel">
              <div><b>👈 Lewy kciuk / A,D:</b> Slalom • Spin • +Trzymaj w locie = <b>Cork/Rodeo</b></div>
              <div><b>👉 Prawy / Spacja:</b> Progi = <b>Perfect Pop</b> • Klik w locie = <b>Grab</b> • Trzymaj = <b>Flip</b></div>
            </div>
          </div>
        </div>
      </div>

      <!-- PAUSE MENU -->
      <div id="pause-overlay" class="overlay hidden">
        <div class="modal-card panel">
          <h2>PAUZA</h2>
          <div class="setting-row">
            <span>Jakość grafiki</span>
            <div class="segmented" data-ui-interactive="true">
              <button id="btn-qual-high" type="button" class="seg-btn active" data-ui-interactive="true">High</button>
              <button id="btn-qual-low" type="button" class="seg-btn" data-ui-interactive="true">Low</button>
            </div>
          </div>
          <div class="setting-row">
            <span>Dźwięk i muzyka</span>
            <button id="btn-pause-mute" type="button" class="secondary-btn compact" data-ui-interactive="true">Włączony</button>
          </div>
          <div class="modal-actions">
            <button id="btn-pause-resume" class="primary-btn" type="button" data-ui-interactive="true">WZNÓW</button>
            <button id="btn-pause-restart" class="secondary-btn" type="button" data-ui-interactive="true">NOWA LOSOWA TRASA</button>
            <button id="btn-pause-menu" class="ghost-btn" type="button" data-ui-interactive="true">ZMIEŃ INSTRUKTORA / MENU</button>
          </div>
        </div>
      </div>

      <!-- WIPEOUT / RUN SUMMARY OVERLAY -->
      <div id="wipeout-overlay" class="overlay hidden">
        <div class="wipeout-layout">
          <div class="wipeout-summary panel">
            <div class="wipeout-head">
              <h2>KONIEC ZJAZDU!</h2>
              <span id="wipeout-reason" class="wipeout-reason">Gleba na stoku</span>
            </div>

            <div id="wo-record-badge" class="wo-record-badge hidden">🏆 NOWY REKORD ŻYCIOWY!</div>

            <div class="stats-grid">
              <div class="stat-box">
                <small>WYNIK</small>
                <strong id="wo-score">0</strong>
              </div>
              <div class="stat-box">
                <small>DYSTANS</small>
                <strong id="wo-dist">0 m</strong>
              </div>
              <div class="stat-box">
                <small>NAJLEPSZE COMBO</small>
                <strong id="wo-combo">0</strong>
              </div>
            </div>

            <div id="wo-student-row" class="wo-student-row hidden"></div>

            <div class="wipeout-cta-row">
              <button id="btn-play-again" class="primary-btn big-cta" type="button" data-ui-interactive="true">
                JEDŹ PONOWNIE
              </button>
              <button id="btn-wo-menu" class="secondary-btn" type="button" data-ui-interactive="true">
                INSTRUKTORZY
              </button>
            </div>
          </div>

          <div class="wipeout-board panel">
            <div class="board-header">
              <h2>📊 HISTORIA PRZEJAZDÓW</h2>
              <span id="wo-best-chip" class="month-chip">REKORD: 0</span>
            </div>
            <div id="wo-history-list" class="lb-list"></div>
          </div>
        </div>
      </div>

      <!-- PORTRAIT ORIENTATION BLOCKER -->
      <div id="rotate-overlay" class="rotate-overlay hidden" role="dialog" aria-modal="true">
        <div class="rotate-card">
          <div class="rotate-icon" aria-hidden="true">
            <svg viewBox="0 0 64 64" width="64" height="64" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="20" y="10" width="24" height="44" rx="5"/>
              <line x1="29" y1="47" x2="35" y2="47"/>
              <path d="M51 22a20 20 0 0 1 2 18"/>
              <polyline points="55 17 51 22 46 19"/>
            </svg>
          </div>
          <h2>Obróć telefon poziomo, aby grać</h2>
          <p>Sielana Snow działa w trybie panoramicznym (Landscape) z wygodnym sterowaniem dwoma kciukami.</p>
        </div>
      </div>
    `;
  }

  private cacheElements(): void {
    this.hudEl = this.root.querySelector('#hud')!;
    this.scoreLabelEl = this.root.querySelector('.score-label')!;
    this.scoreValEl = this.root.querySelector('#hud-score')!;
    this.comboWrapEl = this.root.querySelector('#hud-combo-wrap')!;
    this.comboTextEl = this.root.querySelector('#hud-combo-text')!;
    this.comboBarFillEl = this.root.querySelector('#hud-combo-fill')!;
    this.speedValEl = this.root.querySelector('#hud-speed')!;
    this.distValEl = this.root.querySelector('#hud-dist')!;
    this.zoneBadgeEl = this.root.querySelector('#hud-zone')!;
    this.studentHudPill = this.root.querySelector('#hud-student-pill')!;
    this.studentDotEl = this.root.querySelector('#hud-student-dot')!;
    this.studentTitleEl = this.root.querySelector('#hud-student-title')!;
    this.studentBarFillEl = this.root.querySelector('#hud-student-fill')!;
    this.fullscreenHudBtn = this.root.querySelector('#btn-hud-fs')!;
    this.muteHudBtn = this.root.querySelector('#btn-hud-mute')!;
    this.boostBtn = this.root.querySelector('#btn-boost')!;
    this.boostFillEl = this.root.querySelector('#boost-fill')!;
    this.boostLabelEl = this.root.querySelector('#boost-label')!;
    this.crouchBarWrap = this.root.querySelector('#crouch-wrap')!;
    this.crouchBarFill = this.root.querySelector('#crouch-fill')!;
    this.grindWrapEl = this.root.querySelector('#grind-wrap')!;
    this.grindMarkerEl = this.root.querySelector('#grind-marker')!;
    this.calloutLayerEl = this.root.querySelector('#callout-layer')!;
    this.zoneBannerEl = this.root.querySelector('#zone-banner')!;
    this.touchRingEl = this.root.querySelector('#touch-ring')!;
    this.touchDotEl = this.root.querySelector('#touch-dot')!;

    this.startOverlay = this.root.querySelector('#start-overlay')!;
    this.pauseOverlay = this.root.querySelector('#pause-overlay')!;
    this.wipeoutOverlay = this.root.querySelector('#wipeout-overlay')!;
    this.rotateOverlay = this.root.querySelector('#rotate-overlay')!;

    this.rosterGridEl = this.root.querySelector('#roster-grid')!;
    this.instructorBioEl = this.root.querySelector('#instructor-bio')!;
    this.modeLessonBtn = this.root.querySelector('#btn-mode-lesson')!;
    this.modeSoloBtn = this.root.querySelector('#btn-mode-solo')!;
    this.startPlayBtn = this.root.querySelector('#btn-start-play')!;

    this.startBestEl = this.root.querySelector('#start-best-chip')!;
    this.startHistoryList = this.root.querySelector('#start-history-list')!;
    this.wipeoutScoreEl = this.root.querySelector('#wo-score')!;
    this.wipeoutDistEl = this.root.querySelector('#wo-dist')!;
    this.wipeoutComboEl = this.root.querySelector('#wo-combo')!;
    this.wipeoutReasonEl = this.root.querySelector('#wipeout-reason')!;
    this.wipeoutRecordBadge = this.root.querySelector('#wo-record-badge')!;
    this.wipeoutStudentRow = this.root.querySelector('#wo-student-row')!;
    this.wipeoutBestEl = this.root.querySelector('#wo-best-chip')!;
    this.wipeoutHistoryList = this.root.querySelector('#wo-history-list')!;

    this.qualityHighBtn = this.root.querySelector('#btn-qual-high')!;
    this.qualityLowBtn = this.root.querySelector('#btn-qual-low')!;
    this.mutePauseBtn = this.root.querySelector('#btn-pause-mute')!;
  }

  private renderRoster(): void {
    const active = getInstructorById(this.selectedInstructorId);
    this.instructorBioEl.textContent = `${active.role} • ${active.tagline}`;
    this.startPlayBtn.textContent = active.isChessEasterEgg
      ? 'GRAJ W SZACHY ♟️'
      : active.isFiretruckEasterEgg
        ? 'NA SYGNALE! 🚒'
        : 'DAWAJ NA STOK!';

    this.rosterGridEl.innerHTML = INSTRUCTORS.map((inst) => {
      const selected = inst.id === this.selectedInstructorId ? ' active' : '';
      const icon = inst.isChessEasterEgg
        ? '♟️'
        : inst.isFiretruckEasterEgg
          ? '🚒'
          : inst.discipline === 'SKI'
            ? '⛷️'
            : '🏂';
      const gearTag = inst.isChessEasterEgg
        ? 'SNB • Szachy'
        : inst.isFiretruckEasterEgg
          ? 'Wóz • 0 pkt'
          : inst.discipline === 'SKI'
            ? 'Narty'
            : 'Snowboard';
      return `
        <button
          type="button"
          class="roster-card wide${selected}"
          data-instructor-id="${inst.id}"
          data-ui-interactive="true"
          style="--inst-accent:${inst.accentHex}"
        >
          <span class="rc-swatch"></span>
          <span class="rc-name">${escapeHtml(inst.name)}</span>
          <span class="rc-type">${icon} ${gearTag}</span>
        </button>
      `;
    }).join('');

    this.rosterGridEl.querySelectorAll<HTMLButtonElement>('.roster-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.instructorId;
        if (!id) return;
        this.selectedInstructorId = id;
        this.renderRoster();
        this.actions.onSelectInstructor(id);
      });
    });
  }

  private updateModeVisual(mode: GameMode): void {
    this.selectedMode = mode;
    this.modeLessonBtn.classList.toggle('active', mode === 'LESSON');
    this.modeSoloBtn.classList.toggle('active', mode === 'SOLO');
  }

  private bindEvents(): void {
    this.modeLessonBtn.addEventListener('click', () => {
      this.updateModeVisual('LESSON');
      this.actions.onSelectMode('LESSON');
    });
    this.modeSoloBtn.addEventListener('click', () => {
      this.updateModeVisual('SOLO');
      this.actions.onSelectMode('SOLO');
    });

    this.root.querySelector('#btn-start-play')!.addEventListener('click', () => {
      this.tryEnterMobileFullscreen();
      this.actions.onStartRun();
    });
    this.fullscreenHudBtn.addEventListener('click', () => {
      this.toggleFullscreen();
    });
    this.root.querySelector('#btn-hud-pause')!.addEventListener('click', () => {
      this.actions.onPause();
    });
    this.muteHudBtn.addEventListener('click', () => {
      this.setMuteVisual(this.actions.onToggleMute());
    });
    this.mutePauseBtn.addEventListener('click', () => {
      this.setMuteVisual(this.actions.onToggleMute());
    });
    this.boostBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.actions.onTriggerBoost();
    });

    this.qualityHighBtn.addEventListener('click', () => {
      this.actions.onQualityChange('HIGH');
      this.setQualityVisual('HIGH');
    });
    this.qualityLowBtn.addEventListener('click', () => {
      this.actions.onQualityChange('LOW');
      this.setQualityVisual('LOW');
    });

    this.root.querySelector('#btn-pause-resume')!.addEventListener('click', () => {
      this.actions.onResume();
    });
    this.root.querySelector('#btn-pause-restart')!.addEventListener('click', () => {
      this.actions.onRestartRun();
    });
    this.root.querySelector('#btn-pause-menu')!.addEventListener('click', () => {
      this.actions.onMainMenu();
      this.renderHistory(this.historyService.getHistory());
    });
    this.root.querySelector('#btn-play-again')!.addEventListener('click', () => {
      this.actions.onRestartRun();
    });
    this.root.querySelector('#btn-wo-menu')!.addEventListener('click', () => {
      this.actions.onMainMenu();
      this.renderHistory(this.historyService.getHistory());
    });
  }

  private renderHistory(summary: RunHistorySummary): void {
    const bestLabel = summary.bestRun
      ? `REKORD: ${formatNumber(summary.bestRun.score)}`
      : 'REKORD: —';
    this.startBestEl.textContent = bestLabel;
    this.wipeoutBestEl.textContent = bestLabel;

    const bestId = summary.bestRun?.id ?? null;

    const buildRows = (runs: RunHistoryEntry[]) => {
      if (runs.length === 0) {
        return `<div class="lb-empty">Brak zapisanych przejazdów.<br/>Wskakuj na stok i pobij pierwszy rekord!</div>`;
      }
      return runs
        .map((run) => {
          const icon = run.discipline === 'SKI' ? '⛷️' : '🏂';
          const modeTag = run.mode === 'LESSON' ? '🧒' : '⚡';
          const isBest = run.id === bestId;
          const isLatest = run.id === summary.latestId;
          const badge = isBest ? '🏆' : `${icon}`;
          const rowClass = isLatest ? ' highlight' : '';
          return `
            <div class="lb-row history-row${rowClass}">
              <span class="lb-rank">${badge}</span>
              <span class="lb-nick">${escapeHtml(run.instructorName)} ${modeTag} <small class="hist-date">${formatShortDate(run.createdAt)}</small></span>
              <span class="lb-meta">${formatNumber(run.distance)}m</span>
              <span class="lb-score">${formatNumber(run.score)}</span>
            </div>
          `;
        })
        .join('');
    };

    const html = buildRows(summary.runs);
    this.startHistoryList.innerHTML = html;
    this.wipeoutHistoryList.innerHTML = html;
  }

  public setMuteVisual(muted: boolean): void {
    this.muteHudBtn.innerHTML = muted
      ? `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`
      : `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
    this.mutePauseBtn.textContent = muted ? 'Wyciszony' : 'Włączony';
  }

  public setQualityVisual(quality: QualityLevel): void {
    this.qualityHighBtn.classList.toggle('active', quality === 'HIGH');
    this.qualityLowBtn.classList.toggle('active', quality === 'LOW');
  }

  public updateLeftTouchFeedback(active: boolean, x: number, y: number, steer: number): void {
    if (!active) {
      this.touchRingEl.classList.add('hidden');
      return;
    }
    this.touchRingEl.classList.remove('hidden');
    this.touchRingEl.style.left = `${x}px`;
    this.touchRingEl.style.top = `${y}px`;
    this.touchDotEl.style.transform = `translate(${steer * 26}px, 0)`;
  }

  public updateSnapshot(snap: GameSnapshot): void {
    const isStart = snap.phase === 'START';
    const isPlaying = snap.phase === 'PLAYING';
    const isPaused = snap.phase === 'PAUSED';
    const isWipeout = snap.phase === 'WIPEOUT';

    this.startOverlay.classList.toggle('hidden', !isStart);
    this.pauseOverlay.classList.toggle('hidden', !isPaused);
    this.hudEl.classList.toggle('hidden', !isPlaying && !isWipeout);
    if (!isWipeout) this.wipeoutOverlay.classList.add('hidden');

    if (snap.mode !== this.selectedMode) {
      this.updateModeVisual(snap.mode);
    }

    this.speedLinesEl.classList.toggle('active', isPlaying && snap.boostActive);
    if (!isPlaying && !isWipeout) return;

    this.scoreValEl.textContent = formatNumber(snap.score);
    this.speedValEl.textContent = String(snap.speedKmh);
    this.distValEl.textContent = formatNumber(snap.distanceM);

    const isChess = snap.instructorId === 'damian';
    const isFiretruck = snap.instructorId === 'artur';

    this.scoreLabelEl.textContent = isFiretruck ? 'BEZPUNKTOWY' : 'WYNIK';

    if (isChess) {
      if (this.zoneBadgeEl.dataset.zone !== 'CHESS') {
        this.zoneBadgeEl.dataset.zone = 'CHESS';
        this.zoneBadgeEl.textContent = 'KĄCIK SZACHOWY ♟️';
        this.zoneBadgeEl.style.background = '#10b981';
      }
    } else if (isFiretruck) {
      const ftKey = `FT_${snap.zone}`;
      if (this.zoneBadgeEl.dataset.zone !== ftKey) {
        this.zoneBadgeEl.dataset.zone = ftKey;
        this.zoneBadgeEl.textContent = `🚒 NA SYGNALE • ${ZONE_META[snap.zone].label}`;
        this.zoneBadgeEl.style.background = '#dc2626';
      }
    } else if (this.zoneBadgeEl.dataset.zone !== snap.zone) {
      this.zoneBadgeEl.dataset.zone = snap.zone;
      const meta = ZONE_META[snap.zone];
      this.zoneBadgeEl.textContent = meta.label;
      this.zoneBadgeEl.style.background = meta.bannerColor;
    }

    const showStudent = snap.mode === 'LESSON' && !isChess && !isFiretruck;
    this.studentHudPill.classList.toggle('hidden', !showStudent);
    if (showStudent) {
      this.studentDotEl.style.background = snap.studentBadgeHex;
      this.studentTitleEl.textContent = `UCZEŃ LVL ${snap.studentLevel} • ${snap.studentTitle}`;
      this.studentBarFillEl.style.transform = `scaleX(${Math.max(0.03, snap.studentProgress)})`;
    }

    this.boostBtn.classList.toggle('hidden', isChess);

    if (snap.comboPoints > 0 && !isFiretruck) {
      this.comboWrapEl.classList.remove('hidden');
      this.comboTextEl.textContent = `${formatNumber(snap.comboPoints)} × ${snap.comboMultiplier}`;
      this.comboBarFillEl.style.transform = `scaleX(${snap.comboTimerRatio > 0 ? snap.comboTimerRatio : 1})`;
    } else {
      this.comboWrapEl.classList.add('hidden');
    }

    const fillPct = snap.boostActive ? snap.boostRemainingRatio * 100 : snap.boostCharge * 100;
    this.boostFillEl.style.width = `${Math.max(0, Math.min(100, fillPct))}%`;
    const isReady = !snap.boostActive && snap.boostCharge >= 0.999;
    this.boostBtn.classList.toggle('ready', isReady);
    this.boostBtn.classList.toggle('active', snap.boostActive);
    this.boostLabelEl.textContent = isFiretruck
      ? snap.boostActive
        ? 'SYRENA!'
        : isReady
          ? 'SYRENA'
          : 'TURBO'
      : snap.boostActive
        ? 'BOOST!'
        : isReady
          ? 'BOOST'
          : 'FLOW';

    const showCrouch = isPlaying && snap.riderState === 'GROUND' && snap.crouchCharge > 0.05;
    this.crouchBarWrap.classList.toggle('hidden', !showCrouch);
    if (showCrouch) this.crouchBarFill.style.transform = `scaleX(${snap.crouchCharge})`;

    const showGrind = isPlaying && snap.riderState === 'GRIND';
    this.grindWrapEl.classList.toggle('hidden', !showGrind);
    if (showGrind) {
      const pct = 50 + Math.max(-1, Math.min(1, snap.grindBalance)) * 46;
      this.grindMarkerEl.style.left = `${pct}%`;
    }
  }

  public showWipeoutModal(snap: GameSnapshot): void {
    const inst = getInstructorById(snap.instructorId);
    const summary =
      inst.isChessEasterEgg || inst.isFiretruckEasterEgg
        ? this.historyService.getHistory()
        : this.historyService.recordRun({
            score: snap.score,
            distance: snap.distanceM,
            bestCombo: snap.bestCombo,
            instructorName: inst.name,
            discipline: snap.discipline,
            mode: snap.mode,
            studentLevel: snap.studentLevel,
          });

    this.wipeoutScoreEl.textContent = formatNumber(snap.score);
    this.wipeoutDistEl.textContent = `${formatNumber(snap.distanceM)} m`;
    this.wipeoutComboEl.textContent = formatNumber(snap.bestCombo);
    this.wipeoutReasonEl.textContent = snap.wipeoutReason || 'Koniec przejazdu';
    this.wipeoutRecordBadge.classList.toggle('hidden', !summary.isNewRecord);

    if (snap.mode === 'LESSON') {
      this.wipeoutStudentRow.classList.remove('hidden');
      this.wipeoutStudentRow.innerHTML = `
        <span class="student-dot" style="background:${snap.studentBadgeHex}"></span>
        <span>Postęp ucznia: <b>Poziom ${snap.studentLevel} — ${escapeHtml(snap.studentTitle)}</b></span>
      `;
    } else {
      this.wipeoutStudentRow.classList.add('hidden');
    }

    this.renderHistory(summary);
    this.wipeoutOverlay.classList.remove('hidden');
  }

  public showCallout(callout: TrickCallout): void {
    const el = document.createElement('div');
    el.className = `trick-callout color-${callout.color}`;
    el.innerHTML = `<div class="tc-main">${escapeHtml(callout.text)}</div>${
      callout.subtext ? `<div class="tc-sub">${escapeHtml(callout.subtext)}</div>` : ''
    }`;
    this.calloutLayerEl.appendChild(el);

    const maxVisible = window.innerHeight <= 480 || window.innerWidth <= 920 ? 2 : 3;
    while (this.calloutLayerEl.children.length > maxVisible) {
      this.calloutLayerEl.firstElementChild?.remove();
    }
    window.setTimeout(() => el.remove(), 1100);
  }

  public showZoneBanner(zone: ZoneType): void {
    const meta = ZONE_META[zone];
    this.zoneBannerEl.innerHTML = `
      <span class="zb-tag">SIELANA SNOW</span>
      <strong style="color:${meta.accentHex}">${meta.label}</strong>
      <small>${meta.subtitle}</small>
    `;
    this.zoneBannerEl.classList.remove('hidden');
    this.zoneBannerEl.classList.remove('animate');
    void this.zoneBannerEl.offsetWidth;
    this.zoneBannerEl.classList.add('animate');

    if (this.zoneBannerTimer !== null) clearTimeout(this.zoneBannerTimer);
    this.zoneBannerTimer = window.setTimeout(() => {
      this.zoneBannerEl.classList.add('hidden');
    }, 2400);
  }

  private isFullscreenSupported(): boolean {
    const doc = document as Document & { webkitFullscreenEnabled?: boolean };
    return Boolean(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
  }

  private isInFullscreen(): boolean {
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
  }

  private tryEnterMobileFullscreen(): void {
    const isTouch = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    if (!isTouch || this.isInFullscreen() || !this.isFullscreenSupported()) return;
    this.requestFullscreenAndLock();
  }

  private requestFullscreenAndLock(): void {
    const el = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    const req = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen?.();
    Promise.resolve(req)
      .then(() => {
        const orient = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
        return orient?.lock?.('landscape');
      })
      .catch(() => {});
  }

  private toggleFullscreen(): void {
    if (!this.isFullscreenSupported()) return;
    if (this.isInFullscreen()) {
      const doc = document as Document & { webkitExitFullscreen?: () => Promise<void> | void };
      const exit = doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.();
      Promise.resolve(exit).catch(() => {});
    } else {
      this.requestFullscreenAndLock();
    }
  }

  private updateFullscreenIcon = (): void => {
    if (!this.isFullscreenSupported()) {
      this.fullscreenHudBtn.classList.add('hidden');
      return;
    }
    this.fullscreenHudBtn.classList.remove('hidden');
    const active = this.isInFullscreen();
    this.fullscreenHudBtn.innerHTML = active
      ? `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`
      : `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`;
  };

  private updateOrientationLock = (): void => {
    const vv = window.visualViewport;
    const w = vv ? vv.width : window.innerWidth;
    const h = vv ? vv.height : window.innerHeight;
    const isPortrait = h > w;
    const isCoarsePointer =
      window.matchMedia('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      w <= 920;
    const shouldBlock = isPortrait && isCoarsePointer;
    this.rotateOverlay.classList.toggle('hidden', !shouldBlock);
  };

  public dispose(): void {
    window.removeEventListener('resize', this.updateOrientationLock);
    window.removeEventListener('orientationchange', this.updateOrientationLock);
    window.visualViewport?.removeEventListener('resize', this.updateOrientationLock);
    document.removeEventListener('fullscreenchange', this.updateFullscreenIcon);
  }
}
