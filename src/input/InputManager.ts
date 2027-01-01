import type { InputState } from '../types';

export interface InputCallbacks {
  onFirstInteraction?: () => void;
  onPauseToggle?: () => void;
}

/**
 * Landscape Mobile-First + Desktop Input Manager:
 * - Left half of screen (dynamic thumb anchor): horizontal drag => steer / spin / rail balance (-1..1)
 * - Right half of screen: hold => crouch / backflip+grab; release => Ollie / auto-level
 * - Dedicated Boost button hook + Desktop keyboard fallback (A/D or Left/Right, Space, Shift, Esc)
 */
export class InputManager {
  private readonly targetEl: HTMLElement;
  private readonly callbacks: InputCallbacks;

  // Touch / Pointer state
  private leftTouchId: number | null = null;
  private leftOriginX = 0;
  private touchSteer = 0;

  private rightTouchId: number | null = null;
  private touchActionHeld = false;

  // Keyboard state
  private keyLeft = false;
  private keyRight = false;
  private keyActionHeld = false;
  private smoothKeySteer = 0;

  // Edge triggers
  private prevActionHeld = false;
  private queuedBoost = false;
  private enabled = true;

  // Visual touch feedback indicators (optional subtle ring)
  private onLeftTouchFeedback?: (active: boolean, x: number, y: number, steer: number) => void;

  constructor(targetEl: HTMLElement, callbacks: InputCallbacks = {}) {
    this.targetEl = targetEl;
    this.callbacks = callbacks;
    this.bindEvents();
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.resetInputState();
    }
  }

  public setLeftTouchFeedbackHandler(
    handler: (active: boolean, x: number, y: number, steer: number) => void
  ): void {
    this.onLeftTouchFeedback = handler;
  }

  public triggerBoost(): void {
    this.callbacks.onFirstInteraction?.();
    this.queuedBoost = true;
  }

  public resetInputState(): void {
    this.leftTouchId = null;
    this.rightTouchId = null;
    this.touchSteer = 0;
    this.touchActionHeld = false;
    this.keyLeft = false;
    this.keyRight = false;
    this.keyActionHeld = false;
    this.smoothKeySteer = 0;
    this.prevActionHeld = false;
    this.queuedBoost = false;
    this.onLeftTouchFeedback?.(false, 0, 0, 0);
  }

  private isInteractiveUIElement(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest('button, input, textarea, select, a, [data-ui-interactive="true"]'));
  }

  private bindEvents(): void {
    // Use Pointer Events on the canvas/container for unified mobile multi-touch + desktop
    this.targetEl.addEventListener('pointerdown', this.handlePointerDown, { passive: false });
    window.addEventListener('pointermove', this.handlePointerMove, { passive: false });
    window.addEventListener('pointerup', this.handlePointerUp, { passive: false });
    window.addEventListener('pointercancel', this.handlePointerUp, { passive: false });

    // Prevent Safari double-tap / scroll / gesture zoom inside play surface
    this.targetEl.addEventListener('touchstart', this.preventTouchDefault, { passive: false });
    this.targetEl.addEventListener('touchmove', this.preventTouchDefault, { passive: false });

    // Desktop keyboard
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  private preventTouchDefault = (e: TouchEvent): void => {
    if (!this.isInteractiveUIElement(e.target)) {
      e.preventDefault();
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.callbacks.onFirstInteraction?.();
    if (!this.enabled) return;
    if (this.isInteractiveUIElement(e.target)) return;
    // Only bind mouse left-button or touch/pen
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    e.preventDefault();
    const halfWidth = window.innerWidth * 0.5;

    if (e.clientX < halfWidth) {
      if (this.leftTouchId === null) {
        this.leftTouchId = e.pointerId;
        this.leftOriginX = e.clientX;
        this.touchSteer = 0;
        this.onLeftTouchFeedback?.(true, e.clientX, e.clientY, 0);
      }
    } else {
      if (this.rightTouchId === null) {
        this.rightTouchId = e.pointerId;
        this.touchActionHeld = true;
      }
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.enabled) return;
    if (e.pointerId === this.leftTouchId) {
      e.preventDefault();
      // Full steer reached at ~68px drag (scales slightly with viewport)
      const maxDrag = Math.max(54, Math.min(95, window.innerWidth * 0.11));
      const dx = e.clientX - this.leftOriginX;
      this.touchSteer = Math.max(-1, Math.min(1, dx / maxDrag));
      // Softly drag anchor if player slides very far beyond maxDrag so reversing direction is instant
      if (Math.abs(dx) > maxDrag * 1.25) {
        this.leftOriginX = e.clientX - Math.sign(dx) * maxDrag * 1.25;
      }
      this.onLeftTouchFeedback?.(true, this.leftOriginX, e.clientY, this.touchSteer);
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerId === this.leftTouchId) {
      this.leftTouchId = null;
      this.touchSteer = 0;
      this.onLeftTouchFeedback?.(false, 0, 0, 0);
    }
    if (e.pointerId === this.rightTouchId) {
      this.rightTouchId = null;
      this.touchActionHeld = false;
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.callbacks.onFirstInteraction?.();

    // Ignore game hotkeys when typing a nickname in an input field
    if (
      document.activeElement &&
      (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')
    ) {
      return;
    }

    if (e.code === 'Escape') {
      e.preventDefault();
      this.callbacks.onPauseToggle?.();
      return;
    }

    if (!this.enabled) return;

    switch (e.code) {
      case 'KeyA':
      case 'ArrowLeft':
        e.preventDefault();
        this.keyLeft = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        e.preventDefault();
        this.keyRight = true;
        break;
      case 'Space':
        e.preventDefault();
        this.keyActionHeld = true;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        e.preventDefault();
        this.queuedBoost = true;
        break;
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    switch (e.code) {
      case 'KeyA':
      case 'ArrowLeft':
        this.keyLeft = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        this.keyRight = false;
        break;
      case 'Space':
        this.keyActionHeld = false;
        break;
    }
  };

  private handleBlur = (): void => {
    this.resetInputState();
  };

  public poll(dt: number): InputState {
    // Smooth keyboard steering for buttery carving feel
    const rawKeySteer = (this.keyRight ? 1 : 0) - (this.keyLeft ? 1 : 0);
    const rate = rawKeySteer !== 0 ? 11.5 : 13.5;
    const alpha = 1 - Math.exp(-rate * dt);
    this.smoothKeySteer += (rawKeySteer - this.smoothKeySteer) * alpha;
    if (Math.abs(this.smoothKeySteer) < 0.01 && rawKeySteer === 0) {
      this.smoothKeySteer = 0;
    }

    const steer = this.leftTouchId !== null ? this.touchSteer : this.smoothKeySteer;
    const actionHeld = this.touchActionHeld || this.keyActionHeld;
    const actionJustPressed = actionHeld && !this.prevActionHeld;
    const actionJustReleased = !actionHeld && this.prevActionHeld;
    this.prevActionHeld = actionHeld;

    const boostRequested = this.queuedBoost;
    this.queuedBoost = false;

    return {
      steer,
      actionHeld,
      actionJustPressed,
      actionJustReleased,
      boostRequested,
    };
  }

  public dispose(): void {
    this.targetEl.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    this.targetEl.removeEventListener('touchstart', this.preventTouchDefault);
    this.targetEl.removeEventListener('touchmove', this.preventTouchDefault);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
  }
}
