import type {
  GameMode,
  GameSnapshot,
  LeaderboardEntry,
  LeaderboardResponse,
  QualityLevel,
  TrickCallout,
  ZoneType,
} from '../types';
import { getInstructorById, INSTRUCTORS, ZONE_META } from '../game/constants';
import { formatMonthLabel, LeaderboardService } from '../services/LeaderboardService';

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
  private readonly leaderboardService: LeaderboardService;

  // HUD elements
  private hudEl!: HTMLElement;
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

  // Leaderboard & Wipeout
  private startLbList!: HTMLElement;
  private startLbMonth!: HTMLElement;
  private wipeoutScoreEl!: HTMLElement;
  private wipeoutDistEl!: HTMLElement;
  private wipeoutComboEl!: HTMLElement;
  private wipeoutReasonEl!: HTMLElement;
  private wipeoutStudentRow!: HTMLElement;
  private wipeoutLbList!: HTMLElement;
  private wipeoutLbMonth!: HTMLElement;
  private nickInput!: HTMLInputElement;
  private submitBtn!: HTMLButtonElement;
  private submitFeedbackEl!: HTMLElement;

  // Pause controls
  private qualityHighBtn!: HTMLButtonElement;
  private qualityLowBtn!: HTMLButtonElement;
  private mutePauseBtn!: HTMLButtonElement;

  private lastFinalSnapshot: GameSnapshot | null = null;
  private scoreSubmitted = false;
  private zoneBannerTimer: number | null = null;
  private selectedInstructorId: string;
  private selectedMode: GameMode;

  constructor(
    root: HTMLElement,
    speedLinesEl: HTMLElement,
    leaderboardService: LeaderboardService,
    actions: UIActions,
    initialMuted: boolean,
    initialQuality: QualityLevel,
    initialInstructorId: string,
    initialMode: GameMode
  ) {
    this.root = root;
    this.speedLinesEl = speedLinesEl;
    this.leaderboardService = leaderboardService;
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
    this.refreshLeaderboard();
  }

  private renderMarkup(): void {
    this.root.innerHTML = `
      <div id="touch-ring" class="touch-ring hidden" aria-hidden="true">
        <div id="touch-dot" class="touch-dot"></div>
      </div>

      <!-- IN-GAME ALPINE ACADEMY HUD -->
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
              <span id="hud-student-title" class="student-title">Biała Gwiazdka • Pług</span>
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
            <!-- Sielana Double-Ring Circular Mountain Badge Header -->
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

            <!-- 2 Instructors (Marysia & Karol) + Mode Selector + CTA -->
            <div class="start-bottom-card panel">
              <div class="selector-head">
                <span class="selector-label">WYBIERZ INSTRUKTORA</span>
                <span id="instructor-bio" class="instructor-bio">...</span>
              </div>
              <div id="roster-grid" class="roster-grid two-col" data-ui-interactive="true"></div>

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

          <!-- Right Column: Monthly Top 20 + Trick & Control Cheat Sheet -->
          <div class="start-right-col">
            <div class="start-board panel">
              <div class="board-header">
                <h2>🏆 TABELA MIESIĄCA</h2>
                <span id="start-lb-month" class="month-chip">...</span>
              </div>
              <div id="start-lb-list" class="lb-list"></div>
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

      <!-- WIPEOUT / LESSON SUMMARY OVERLAY -->
      <div id="wipeout-overlay" class="overlay hidden">
        <div class="wipeout-layout">
          <div class="wipeout-summary panel">
            <div class="wipeout-head">
              <h2>KONIEC ZJAZDU!</h2>
              <span id="wipeout-reason" class="wipeout-reason">Gleba na stoku</span>
            </div>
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

            <form id="score-form" class="score-form" data-ui-interactive="true">
              <input
                id="nick-input"
                type="text"
                minlength="2"
                maxlength="16"
                placeholder="Twój nick (2–16 znaków)"
                autocomplete="nickname"
                data-ui-interactive="true"
              />
              <button id="btn-save-score" class="secondary-btn" type="submit" data-ui-interactive="true">
                Zapisz wynik
              </button>
            </form>
            <div id="submit-feedback" class="submit-feedback"></div>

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
              <h2>🏆 TOP 20 MIESIĄCA</h2>
              <span id="wo-lb-month" class="month-chip">...</span>
            </div>
            <div id="wo-lb-list" class="lb-list"></div>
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

    this.startLbList = this.root.querySelector('#start-lb-list')!;
    this.startLbMonth = this.root.querySelector('#start-lb-month')!;
    this.wipeoutScoreEl = this.root.querySelector('#wo-score')!;
    this.wipeoutDistEl = this.root.querySelector('#wo-dist')!;
    this.wipeoutComboEl = this.root.querySelector('#wo-combo')!;
    this.wipeoutReasonEl = this.root.querySelector('#wipeout-reason')!;
    this.wipeoutStudentRow = this.root.querySelector('#wo-student-row')!;
    this.wipeoutLbList = this.root.querySelector('#wo-lb-list')!;
    this.wipeoutLbMonth = this.root.querySelector('#wo-lb-month')!;
    this.nickInput = this.root.querySelector('#nick-input')!;
    this.submitBtn = this.root.querySelector('#btn-save-score')!;
    this.submitFeedbackEl = this.root.querySelector('#submit-feedback')!;

    this.qualityHighBtn = this.root.querySelector('#btn-qual-high')!;
    this.qualityLowBtn = this.root.querySelector('#btn-qual-low')!;
    this.mutePauseBtn = this.root.querySelector('#btn-pause-mute')!;

    this.nickInput.value = this.leaderboardService.getSavedNick();
  }

  private renderRoster(): void {
    const active = getInstructorById(this.selectedInstructorId);
    this.instructorBioEl.textContent = `${active.role} • ${active.tagline}`;

    this.rosterGridEl.innerHTML = INSTRUCTORS.map((inst) => {
      const selected = inst.id === this.selectedInstructorId ? ' active' : '';
      const icon = inst.discipline === 'SKI' ? '⛷️' : '🏂';
      const gearTag = inst.discipline === 'SKI' ? 'Narty' : 'Snowboard';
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
      this.refreshLeaderboard();
    });
    this.root.querySelector('#btn-play-again')!.addEventListener('click', () => {
      this.actions.onRestartRun();
    });
    this.root.querySelector('#btn-wo-menu')!.addEventListener('click', () => {
      this.actions.onMainMenu();
      this.refreshLeaderboard();
    });

    const form = this.root.querySelector('#score-form') as HTMLFormElement;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      await this.handleScoreSubmit();
    });
  }

  private async handleScoreSubmit(): Promise<void> {
    if (this.scoreSubmitted || !this.lastFinalSnapshot) return;
    const sanitized = this.leaderboardService.sanitizeNick(this.nickInput.value);
    this.nickInput.value = sanitized;

    if (sanitized.length < 2) {
      this.submitFeedbackEl.textContent = 'Wpisz nick (2–16 znaków: litery, cyfry, spacja, -, _).';
      this.submitFeedbackEl.className = 'submit-feedback error';
      return;
    }

    this.submitBtn.disabled = true;
    this.submitBtn.textContent = 'Zapisywanie...';
    this.submitFeedbackEl.textContent = '';

    try {
      const result = await this.leaderboardService.submitScore({
        nick: sanitized,
        score: this.lastFinalSnapshot.score,
        maxCombo: this.lastFinalSnapshot.bestCombo,
        distance: this.lastFinalSnapshot.distanceM,
      });
      this.scoreSubmitted = true;
      this.submitBtn.textContent = 'Zapisano ✓';
      const rankMsg = result.rank ? `Miejsce #${result.rank} w tym miesiącu!` : 'Wynik zapisany!';
      const modeNote = result.source === 'local' ? ' (tryb lokalny)' : '';
      this.submitFeedbackEl.textContent = `${rankMsg}${modeNote}`;
      this.submitFeedbackEl.className = 'submit-feedback success';
      this.renderLeaderboard(result, result.rank ?? null);
    } catch (err) {
      this.submitBtn.disabled = false;
      this.submitBtn.textContent = 'Zapisz wynik';
      this.submitFeedbackEl.textContent = err instanceof Error ? err.message : 'Nie udało się zapisać wyniku.';
      this.submitFeedbackEl.className = 'submit-feedback error';
    }
  }

  public async refreshLeaderboard(): Promise<void> {
    const res = await this.leaderboardService.fetchMonthlyLeaderboard();
    this.renderLeaderboard(res, null);
  }

  private renderLeaderboard(res: LeaderboardResponse, highlightRank: number | null): void {
    const label = formatMonthLabel(res.month) + (res.source === 'local' ? ' • Lokalnie' : '');
    this.startLbMonth.textContent = label;
    this.wipeoutLbMonth.textContent = label;

    const buildRows = (entries: LeaderboardEntry[]) => {
      if (entries.length === 0) {
        return `<div class="lb-empty">Brak wyników w tym miesiącu. Bądź pierwszy!</div>`;
      }
      return entries
        .map((entry, idx) => {
          const rank = idx + 1;
          const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `#${rank}`;
          const isHighlight = highlightRank === rank ? ' highlight' : '';
          return `
            <div class="lb-row${isHighlight}">
              <span class="lb-rank">${medal}</span>
              <span class="lb-nick">${escapeHtml(entry.nick)}</span>
              <span class="lb-meta">${formatNumber(entry.distance)}m</span>
              <span class="lb-score">${formatNumber(entry.score)}</span>
            </div>
          `;
        })
        .join('');
    };

    const html = buildRows(res.entries);
    this.startLbList.innerHTML = html;
    this.wipeoutLbList.innerHTML = html;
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

    if (this.zoneBadgeEl.dataset.zone !== snap.zone) {
      this.zoneBadgeEl.dataset.zone = snap.zone;
      const meta = ZONE_META[snap.zone];
      this.zoneBadgeEl.textContent = meta.label;
      this.zoneBadgeEl.style.background = meta.bannerColor;
    }

    // Student learning progress bar in LESSON mode
    const showStudent = snap.mode === 'LESSON';
    this.studentHudPill.classList.toggle('hidden', !showStudent);
    if (showStudent) {
      this.studentDotEl.style.background = snap.studentBadgeHex;
      this.studentTitleEl.textContent = `UCZEŃ LVL ${snap.studentLevel} • ${snap.studentTitle}`;
      this.studentBarFillEl.style.transform = `scaleX(${Math.max(0.03, snap.studentProgress)})`;
    }

    if (snap.comboPoints > 0) {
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
    this.boostLabelEl.textContent = snap.boostActive ? 'BOOST!' : isReady ? 'BOOST' : 'FLOW';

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
    this.lastFinalSnapshot = snap;
    this.scoreSubmitted = false;
    this.wipeoutScoreEl.textContent = formatNumber(snap.score);
    this.wipeoutDistEl.textContent = `${formatNumber(snap.distanceM)} m`;
    this.wipeoutComboEl.textContent = formatNumber(snap.bestCombo);
    this.wipeoutReasonEl.textContent = snap.wipeoutReason || 'Koniec przejazdu';

    if (snap.mode === 'LESSON') {
      this.wipeoutStudentRow.classList.remove('hidden');
      this.wipeoutStudentRow.innerHTML = `
        <span class="student-dot" style="background:${snap.studentBadgeHex}"></span>
        <span>Postęp ucznia: <b>Poziom ${snap.studentLevel} — ${escapeHtml(snap.studentTitle)}</b></span>
      `;
    } else {
      this.wipeoutStudentRow.classList.add('hidden');
    }

    this.submitBtn.disabled = false;
    this.submitBtn.textContent = 'Zapisz wynik';
    this.submitFeedbackEl.textContent = '';
    this.submitFeedbackEl.className = 'submit-feedback';
    this.nickInput.value = this.leaderboardService.getSavedNick();
    this.wipeoutOverlay.classList.remove('hidden');
    this.refreshLeaderboard();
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
      .catch(() => {
        // Ignore on browsers that disallow fullscreen or orientation lock (e.g. iOS Safari non-PWA)
      });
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
