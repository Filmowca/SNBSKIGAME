import './style.css';
import { AudioEngine } from './audio/AudioEngine';
import { GameEngine } from './game/GameEngine';
import { InputManager } from './input/InputManager';
import { LeaderboardService } from './services/LeaderboardService';
import { UIManager } from './ui/UIManager';

function registerServiceWorker(): void {
  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // Ignore SW errors in unsupported webviews/Capacitor
      });
    });
  }
}

function bootstrap(): void {
  const appEl = document.getElementById('app')!;
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const speedLinesEl = document.getElementById('speed-lines')!;
  const uiRoot = document.getElementById('ui-root')!;

  const audio = new AudioEngine();
  const leaderboardService = new LeaderboardService();

  let engine: GameEngine;
  let ui: UIManager;

  const input = new InputManager(appEl, {
    onFirstInteraction: () => audio.unlock(),
    onPauseToggle: () => {
      if (engine.getPhase() === 'PLAYING') {
        engine.pause();
      } else if (engine.getPhase() === 'PAUSED') {
        engine.resume();
      }
    },
  });

  engine = new GameEngine(canvas, input, audio, {
    onSnapshot: (snap) => ui.updateSnapshot(snap),
    onCallout: (callout) => ui.showCallout(callout),
    onZoneBanner: (zone) => ui.showZoneBanner(zone),
    onWipeoutReady: (snap) => ui.showWipeoutModal(snap),
  });

  ui = new UIManager(
    uiRoot,
    speedLinesEl,
    leaderboardService,
    {
      onStartRun: () => engine.startRun(),
      onRestartRun: () => engine.startRun(),
      onPause: () => engine.pause(),
      onResume: () => engine.resume(),
      onMainMenu: () => engine.returnToMenu(),
      onToggleMute: () => audio.toggleMute(),
      onQualityChange: (quality) => engine.applyQuality(quality),
      onTriggerBoost: () => input.triggerBoost(),
      onSelectInstructor: (id) => engine.setInstructor(id),
      onSelectMode: (mode) => engine.setGameMode(mode),
    },
    audio.isMuted(),
    engine.getQuality(),
    engine.getInstructorId(),
    engine.getGameMode()
  );

  input.setLeftTouchFeedbackHandler((active, x, y, steer) => {
    ui.updateLeftTouchFeedback(active, x, y, steer);
  });

  input.setEnabled(false);
  engine.startLoop();

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && engine.getPhase() === 'PLAYING') {
      engine.pause();
    }
  });

  registerServiceWorker();
}

bootstrap();
