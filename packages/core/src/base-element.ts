import { onReducedMotionChange, prefersReducedMotion } from './motion.js';
import {
  ACTIVE_STATES,
  type AgentState,
  DEFAULT_STATE,
  STATE_LABELS,
  TERMINAL_STATES,
  toAgentState,
} from './state.js';

/** Per-frame information handed to {@link OrbuxElement.frame}. */
export interface OrbuxFrameInfo {
  /** Seconds since the previous frame. */
  dt: number;
  /** Seconds accumulated across render-loop pauses for this element. */
  elapsed: number;
  /** Current agent state. */
  state: AgentState;
  /** Progress 0..1, or null if not set. */
  progress: number | null;
  /** Animation speed multiplier (1 = default). */
  speed: number;
  /**
   * Recent data-activity level, 0..1. Driven by {@link OrbuxElement.pulse}
   * (e.g. one call per streamed token) and decays back to 0. Loaders can use
   * it to track real throughput instead of a fixed time-based animation.
   */
  activity: number;
}

/** Detail payload for the `orbux:statechange` event. */
export interface OrbuxStateChangeDetail {
  /** The state the loader moved to. */
  state: AgentState;
  /** The state the loader moved from. */
  previous: AgentState;
}

/** Styles applied to every loader's shadow root before its own styles. */
const BASE_STYLES = /* css */ `
:host {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  inline-size: var(--orbux-width, var(--orbux-size, 48px));
  block-size: var(--orbux-height, var(--orbux-size, 48px));
  color: var(--orbux-color, #6366f1);
  /* layout + style only: paint containment clips soft glows/shadows to the
     rectangular host box, which makes circular loaders look square. */
  contain: layout style;
  overflow: visible;
  --orbux-speed-scale: 1;
  --orbux-activity: 0;
}
:host([hidden]) { display: none; }
* { box-sizing: border-box; }

/* Neutral, quiet halt for a user-initiated stop. A universal baseline so every
   loader distinguishes \`cancelled\` from \`done\`/\`error\`; individual loaders may
   override it with higher specificity. */
:host([data-state="cancelled"]) {
  opacity: 0.5;
  filter: grayscale(0.7);
}
/* A stop must actually stop: once settled, no loader may keep looping. */
:host([data-state="cancelled"][data-settled="true"]) *,
:host([data-state="cancelled"][data-settled="true"]) *::before,
:host([data-state="cancelled"][data-settled="true"]) *::after {
  animation: none !important;
}

/* Optional visible caption (opt-in via the \`show-label\` attribute). The visual
   is wrapped in .orbux-frame the first time a label is shown; until then the
   wrapper is display:contents and the host renders exactly as before. */
.orbux-frame { display: contents; }
.orbux-label { display: none; }
:host([show-label]) {
  flex-direction: column;
  gap: var(--orbux-label-gap, 0.55em);
  inline-size: auto;
  block-size: auto;
}
:host([show-label]) .orbux-frame {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
  inline-size: var(--orbux-width, var(--orbux-size, 48px));
  block-size: var(--orbux-height, var(--orbux-size, 48px));
}
:host([show-label]) .orbux-label {
  display: block;
  max-inline-size: max(var(--orbux-width, var(--orbux-size, 48px)), 16ch);
  color: var(--orbux-label-color, var(--orbux-color, currentColor));
  font: var(--orbux-label-font, 600 var(--orbux-label-size, 0.78em) / 1.2 system-ui, sans-serif);
  text-align: center;
}
`;

/** Accessors that may be assigned on an element before its class is defined. */
const UPGRADABLE_PROPERTIES = ['state', 'progress', 'speed', 'label', 'paused', 'quiet'] as const;

/**
 * Base class for all OrbUX loaders.
 *
 * Handles the shared component contract so individual loaders only implement
 * their visuals:
 *  - reactive `state` / `progress` / `size` / `speed` / `label` / `paused`
 *  - accessibility (`role="status"`, `aria-live`, `aria-label`, `data-state`)
 *  - `prefers-reduced-motion`
 *  - automatic pause when offscreen or the tab is hidden
 *  - an optional requestAnimationFrame loop (for Canvas / WebGL loaders)
 */
export abstract class OrbuxElement extends HTMLElement {
  static readonly observedAttributes = [
    'state',
    'progress',
    'size',
    'speed',
    'label',
    'paused',
    'quiet',
    'show-label',
    'class',
    'style',
    'role',
    'aria-live',
  ];

  /**
   * Set to `true` by loaders that render via `requestAnimationFrame`
   * (Canvas / WebGL). CSS/SVG loaders leave this `false` and animate in CSS.
   */
  protected usesRenderLoop = false;

  protected readonly root: ShadowRoot;

  #state: AgentState = DEFAULT_STATE;
  #progress: number | null = null;
  #speed = 1;
  #explicitSpeed = false;
  #syncingHostStyle = false;
  #label: string | null = null;
  #paused = false;
  #quiet = false;

  /** Debounced screen-reader announcement of the active label. */
  #announceTimer: ReturnType<typeof setTimeout> | null = null;
  /** ms a state must hold before its label is announced (coalesces churn). */
  #announceDelay = 900;

  /** Decaying data-activity level 0..1, fed by {@link OrbuxElement.pulse}. */
  #activity = 0;
  #activityRaf = 0;
  #activityLast = 0;

  /** Lazily created only when `show-label` is first used. */
  #frame: HTMLElement | null = null;
  #labelEl: HTMLElement | null = null;

  #reducedMotion = false;
  /** False until IntersectionObserver reports (avoids offscreen rAF work). */
  #visible = typeof IntersectionObserver === 'undefined';
  #built = false;

  #rafId = 0;
  #lastTime = 0;
  #elapsed = 0;
  #settleDeadline = 0;
  #settleTimer: ReturnType<typeof setTimeout> | null = null;

  #autoRole = false;
  #autoLive = false;
  /** Ownership of role/aria-live is resolved once on first connect. */
  #a11yOwnershipResolved = false;
  #syncingA11y = false;

  #io: IntersectionObserver | null = null;
  #cleanup: Array<() => void> = [];

  constructor() {
    super();
    this.root = this.attachShadow({ mode: 'open' });
  }

  // ---------------------------------------------------------------- properties

  get state(): AgentState {
    return this.#state;
  }
  set state(value: AgentState) {
    const next = toAgentState(value);
    const prev = this.#state;
    if (next === prev && this.#built) return;
    this.#state = next;
    this.#syncA11y();
    if (!this.#built) return;
    // Theme colors may be inherited from a state-specific ancestor. Clear the
    // tier caches before the loader samples its targets for the new state.
    this.onThemeChange();
    this.onStateChange(next, prev);
    this.#beginTerminalSettle();
    this.#reconcileLoop();
    if (next !== prev) {
      // One event for every transition, so surrounding UI (status text, sounds,
      // telemetry) can track the loader without duplicating state.
      this.dispatchEvent(
        new CustomEvent<OrbuxStateChangeDetail>('orbux:statechange', {
          detail: { state: next, previous: prev },
          bubbles: true,
          composed: true,
        }),
      );
      // Convenience events for the terminal outcomes (done / error / cancelled).
      if (TERMINAL_STATES.has(next)) {
        this.dispatchEvent(new CustomEvent(`orbux:${next}`, { bubbles: true, composed: true }));
      }
    }
  }

  get progress(): number | null {
    return this.#progress;
  }
  set progress(value: number | null) {
    this.#progress = value == null || Number.isNaN(value) ? null : Math.min(1, Math.max(0, value));
    this.#syncA11y();
    if (this.#built) {
      this.onProgressChange(this.#progress);
      this.#reconcileLoop();
    }
  }

  get speed(): number {
    return this.#speed;
  }
  set speed(value: number) {
    this.#setSpeed(value, true);
  }

  get paused(): boolean {
    return this.#paused;
  }
  set paused(value: boolean) {
    const next = Boolean(value);
    // A no-op assignment must not replay an already settled terminal cue.
    if (next === this.#paused) return;
    this.#paused = next;
    if (this.#built) {
      this.#beginTerminalSettle();
      this.#reconcileLoop();
    }
    this.#reflectRunState();
  }

  /** The effective accessible label (explicit `label`, else derived from state). */
  get label(): string {
    return this.#label ?? STATE_LABELS[this.#state];
  }
  set label(value: string | null) {
    this.#label = value && value.length > 0 ? value : null;
    this.#syncA11y();
  }

  get reducedMotion(): boolean {
    return this.#reducedMotion;
  }

  /**
   * When true, the loader stops announcing state changes through its ARIA live
   * region (its accessible name still stays current). Useful when a nearby
   * status message already narrates the agent, so the two do not both speak.
   */
  get quiet(): boolean {
    return this.#quiet;
  }
  set quiet(value: boolean) {
    this.#quiet = Boolean(value);
    this.#syncA11y();
  }

  /**
   * Current data-activity level, 0..1. Rises when {@link OrbuxElement.pulse}
   * is called and decays back to 0. Exposed to render-loop loaders via
   * {@link OrbuxFrameInfo.activity} and to CSS as `--orbux-activity`.
   */
  get activity(): number {
    return this.#activity;
  }

  /**
   * Register a burst of real activity, call it once per streamed token or
   * chunk to make a loader visibly track throughput instead of animating on a
   * fixed timer. `intensity` (0..1) accumulates and then decays smoothly.
   */
  pulse(intensity = 1): void {
    const amount = Number.isFinite(intensity) ? Math.min(1, Math.max(0, intensity)) : 1;
    this.#activity = Math.min(1, this.#activity + amount);
    this.#applyActivity();
    this.#startActivityDecay();
  }

  // ----------------------------------------------------------------- lifecycle

  connectedCallback(): void {
    if (!this.#built) {
      this.#upgradeProperties();
      this.#injectBaseStyles();
      this.build();
      this.#built = true;
    }

    // Wrap the visual and render the caption if the loader mounted with the
    // attribute already set.
    if (this.hasAttribute('show-label')) this.#ensureFramed();

    // Resolve ARIA ownership only on first connect so reconnect does not treat
    // Orbux-written role/aria-live as consumer-owned.
    if (!this.#a11yOwnershipResolved) {
      this.#autoRole = !this.hasAttribute('role');
      this.#autoLive = !this.hasAttribute('aria-live');
      this.#a11yOwnershipResolved = true;
    }
    this.#syncA11y();

    this.#reducedMotion = prefersReducedMotion();
    this.setAttribute('data-reduced-motion', String(this.#reducedMotion));
    this.#cleanup.push(
      onReducedMotionChange((reduced) => {
        this.#reducedMotion = reduced;
        this.setAttribute('data-reduced-motion', String(reduced));
        this.onReducedMotionChange(reduced);
        this.#beginTerminalSettle();
        this.#reconcileLoop();
      }),
    );

    const onThemeChange = (): void => this.refreshTheme();
    window.addEventListener('orbux:themechange', onThemeChange);
    this.#cleanup.push(() => window.removeEventListener('orbux:themechange', onThemeChange));

    if (!this.#explicitSpeed) this.#syncSpeedToken();

    if (typeof IntersectionObserver !== 'undefined') {
      // Assume offscreen until the first observer callback.
      this.#visible = false;
      this.#io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) this.#visible = entry.isIntersecting;
          this.#reconcileLoop();
          this.#reflectRunState();
        },
        { threshold: 0 },
      );
      this.#io.observe(this);
    } else {
      this.#visible = true;
    }

    const onVisibility = (): void => {
      this.#reconcileLoop();
      this.#reflectRunState();
    };
    document.addEventListener('visibilitychange', onVisibility);
    this.#cleanup.push(() => document.removeEventListener('visibilitychange', onVisibility));

    // Reconnecting can place an element beneath a different themed ancestor.
    this.onThemeChange();
    this.onStateChange(this.#state, this.#state);
    this.onProgressChange(this.#progress);
    this.#beginTerminalSettle();
    this.#reflectRunState();
    this.#reconcileLoop();
  }

  disconnectedCallback(): void {
    this.#stopLoop();
    this.#clearSettleTimer();
    this.#clearAnnounceTimer();
    this.#stopActivityDecay();
    this.#io?.disconnect();
    this.#io = null;
    for (const dispose of this.#cleanup) dispose();
    this.#cleanup = [];
  }

  /**
   * Properties assigned before the element was defined live on the instance and
   * shadow the accessors. Replay them through the setters so they take effect.
   */
  #upgradeProperties(): void {
    for (const name of UPGRADABLE_PROPERTIES) {
      if (!Object.hasOwn(this, name)) continue;
      const value = this[name];
      delete (this as Record<string, unknown>)[name];
      Object.assign(this, { [name]: value });
    }
  }

  attributeChangedCallback(name: string, _old: string | null, value: string | null): void {
    switch (name) {
      case 'state':
        this.state = toAgentState(value);
        break;
      case 'progress':
        this.progress = value == null || value === '' ? null : Number(value);
        break;
      case 'size':
        this.style.setProperty('--orbux-size', value ?? '');
        break;
      case 'speed':
        if (value == null) {
          this.#explicitSpeed = false;
          this.#syncSpeedToken();
        } else {
          this.#setSpeed(Number(value), true);
        }
        break;
      case 'label':
        this.label = value;
        break;
      case 'paused':
        this.paused = value != null && value !== 'false';
        break;
      case 'quiet':
        this.quiet = value != null && value !== 'false';
        break;
      case 'show-label':
        if (this.#built && this.isConnected && value != null) this.#ensureFramed();
        this.#updateLabelText();
        break;
      case 'class':
      case 'style':
        if (this.#syncingHostStyle) break;
        if (!this.#explicitSpeed) this.#syncSpeedToken();
        this.onThemeChange();
        this.#reconcileLoop();
        break;
      case 'role':
        if (this.#syncingA11y) break;
        this.#autoRole = value == null;
        this.#syncA11y();
        break;
      case 'aria-live':
        if (this.#syncingA11y) break;
        this.#autoLive = value == null;
        this.#syncA11y();
        break;
    }
  }

  // ------------------------------------------------------------- render loop

  #wantsAnimation(): boolean {
    if (!this.usesRenderLoop || !this.#built) return false;
    if (!this.renderLoopReady()) return false;
    if (this.#paused || this.#reducedMotion || !this.#visible) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    if (ACTIVE_STATES.has(this.#state)) return true;
    if (TERMINAL_STATES.has(this.#state) && performance.now() < this.#settleDeadline) return true;
    return this.keepAnimating(this.#state);
  }

  /** Subclasses may call this after changing readiness (e.g. WebGL context restore). */
  protected reconcileLoop(): void {
    this.#reconcileLoop();
  }

  #reconcileLoop(): void {
    if (this.#wantsAnimation()) {
      this.#startLoop();
    } else {
      this.#stopLoop();
      // Draw a single frame so canvas/WebGL loaders don't show a blank surface
      // while paused, offscreen, or in reduced-motion mode.
      if (this.usesRenderLoop && this.#built && this.renderLoopReady()) this.renderStatic();
    }
  }

  #startLoop(): void {
    if (this.#rafId) return;
    this.#lastTime = 0;
    const tick = (now: number): void => {
      if (this.#lastTime === 0) {
        this.#lastTime = now;
      }
      const dt = (now - this.#lastTime) / 1000;
      this.#lastTime = now;
      this.#elapsed += dt;
      this.frame({
        dt,
        elapsed: this.#elapsed,
        state: this.#state,
        progress: this.#progress,
        speed: this.#speed,
        activity: this.#activity,
      });
      if (this.#wantsAnimation()) {
        this.#rafId = requestAnimationFrame(tick);
      } else {
        this.#rafId = 0;
        if (this.usesRenderLoop) this.renderStatic();
      }
    };
    this.#rafId = requestAnimationFrame(tick);
  }

  #stopLoop(): void {
    if (this.#rafId) cancelAnimationFrame(this.#rafId);
    this.#rafId = 0;
  }

  // ------------------------------------------------------------------ helpers

  #reflectRunState(): void {
    const stopped =
      this.#paused || !this.#visible || (typeof document !== 'undefined' && document.hidden);
    this.setAttribute('data-paused', String(stopped));
  }

  #syncA11y(): void {
    this.#syncingA11y = true;
    try {
      this.setAttribute('data-state', this.#state);
      this.setAttribute('aria-busy', String(ACTIVE_STATES.has(this.#state)));

      if (this.#progress != null) {
        if (this.#autoRole) this.setAttribute('role', 'progressbar');
        if (this.#autoLive) this.setAttribute('aria-live', 'off');
        this.setAttribute('aria-valuemin', '0');
        this.setAttribute('aria-valuemax', '100');
        this.setAttribute('aria-valuenow', String(Math.round(this.#progress * 100)));
      } else {
        if (this.#autoRole) this.setAttribute('role', 'status');
        if (this.#autoLive) this.setAttribute('aria-live', this.#quiet ? 'off' : 'polite');
        this.removeAttribute('aria-valuemin');
        this.removeAttribute('aria-valuemax');
        this.removeAttribute('aria-valuenow');
      }
    } finally {
      this.#syncingA11y = false;
    }
    this.#syncLabel();
  }

  /**
   * Announce the current label through the live region, coalescing rapid
   * active-state churn (thinking → tool-calling → streaming …) into a single
   * announcement so screen readers are not spammed mid-turn. Terminal and quiet
   * states, progress, explicit labels, and reduced motion update immediately.
   */
  #syncLabel(): void {
    const label = this.label;
    this.#updateLabelText();
    const immediate =
      !this.#built ||
      this.#quiet ||
      this.#reducedMotion ||
      this.#progress != null ||
      this.#label != null ||
      !ACTIVE_STATES.has(this.#state);
    if (immediate) {
      this.#clearAnnounceTimer();
      this.setAttribute('aria-label', label);
      return;
    }
    // Keep an accessible name present, but defer the *change* (what a live
    // region actually speaks) until the state has held for a moment.
    if (!this.hasAttribute('aria-label')) this.setAttribute('aria-label', label);
    this.#clearAnnounceTimer();
    this.#announceTimer = setTimeout(() => {
      this.#announceTimer = null;
      this.setAttribute('aria-label', this.label);
    }, this.#announceDelay);
  }

  #clearAnnounceTimer(): void {
    if (this.#announceTimer != null) clearTimeout(this.#announceTimer);
    this.#announceTimer = null;
  }

  #updateLabelText(): void {
    if (this.#labelEl) this.#labelEl.textContent = this.label;
  }

  // -------------------------------------------------------------- activity

  #applyActivity(): void {
    this.#syncingHostStyle = true;
    this.style.setProperty('--orbux-activity', this.#activity.toFixed(3));
    this.#syncingHostStyle = false;
    this.toggleAttribute('data-pulsing', this.#activity > 0.02);
  }

  #startActivityDecay(): void {
    if (typeof requestAnimationFrame === 'undefined') {
      this.#activity = 0;
      this.#applyActivity();
      return;
    }
    if (this.#activityRaf) return;
    this.#activityLast = 0;
    const step = (now: number): void => {
      if (this.#activityLast === 0) this.#activityLast = now;
      const dt = (now - this.#activityLast) / 1000;
      this.#activityLast = now;
      // Exponential decay with a ~0.28s time constant.
      this.#activity *= Math.exp(-dt / 0.28);
      if (this.#activity < 0.01) {
        this.#activity = 0;
        this.#applyActivity();
        this.#activityRaf = 0;
        return;
      }
      this.#applyActivity();
      this.#activityRaf = requestAnimationFrame(step);
    };
    this.#activityRaf = requestAnimationFrame(step);
  }

  #stopActivityDecay(): void {
    if (this.#activityRaf) cancelAnimationFrame(this.#activityRaf);
    this.#activityRaf = 0;
    // Nothing decays the signal while detached, so a stale burst would otherwise
    // still be showing after a reconnect.
    if (this.#activity > 0) {
      this.#activity = 0;
      this.#applyActivity();
    }
  }

  // ---------------------------------------------------------- visible label

  /** Wrap the built visual in .orbux-frame and add the caption element once. */
  #ensureFramed(): void {
    if (this.#frame) {
      this.#updateLabelText();
      return;
    }
    const frame = document.createElement('span');
    frame.className = 'orbux-frame';
    frame.setAttribute('part', 'frame');
    // Move the loader's rendered content (everything except <style> nodes,
    // which apply regardless of nesting) into the frame so a fixed-size visual
    // and a caption can stack in a column.
    for (const node of [...this.root.childNodes]) {
      // nodeType 1 === ELEMENT_NODE; keep <style> nodes at the root.
      if (node.nodeType === 1 && (node as Element).tagName === 'STYLE') continue;
      frame.append(node);
    }
    const label = document.createElement('span');
    label.className = 'orbux-label';
    label.setAttribute('part', 'label');
    // The host already carries an accessible name; the caption is decorative.
    label.setAttribute('aria-hidden', 'true');
    this.root.append(frame, label);
    this.#frame = frame;
    this.#labelEl = label;
    this.#updateLabelText();
  }

  #beginTerminalSettle(): void {
    this.#clearSettleTimer();
    this.#settleDeadline = 0;
    if (!TERMINAL_STATES.has(this.#state)) {
      this.removeAttribute('data-settled');
      return;
    }

    const duration =
      this.#reducedMotion || this.#paused ? 0 : this.terminalSettleDuration(this.#state);
    if (duration <= 0) {
      this.setAttribute('data-settled', 'true');
      return;
    }

    this.removeAttribute('data-settled');
    this.#settleDeadline = performance.now() + duration;
    this.#settleTimer = setTimeout(() => {
      this.#settleTimer = null;
      this.#settleDeadline = 0;
      if (!TERMINAL_STATES.has(this.#state)) return;
      this.setAttribute('data-settled', 'true');
      this.#reconcileLoop();
    }, duration);
  }

  #clearSettleTimer(): void {
    if (this.#settleTimer != null) clearTimeout(this.#settleTimer);
    this.#settleTimer = null;
  }

  #injectBaseStyles(): void {
    const style = document.createElement('style');
    style.textContent = BASE_STYLES;
    this.root.appendChild(style);
  }

  #setSpeed(value: number, explicit: boolean): void {
    this.#speed = Number.isFinite(value) && value > 0 ? value : 1;
    this.#explicitSpeed = explicit;
    this.#syncingHostStyle = true;
    // CSS loaders multiply their durations and delays by this scale.
    this.style.setProperty('--orbux-speed-scale', String(1 / this.#speed));
    this.#syncingHostStyle = false;
  }

  #syncSpeedToken(): void {
    if (typeof getComputedStyle === 'undefined' || !this.isConnected) return;
    const token = Number.parseFloat(getComputedStyle(this).getPropertyValue('--orbux-speed'));
    this.#setSpeed(token, false);
  }

  /**
   * Invalidate inherited theme tokens and redraw immediately.
   * Theme controllers can either call this method or dispatch
   * `orbux:themechange` on `window` after changing ancestor styles/classes.
   */
  refreshTheme(): void {
    if (!this.#explicitSpeed) this.#syncSpeedToken();
    this.onThemeChange();
    if (this.#built) {
      this.onStateChange(this.#state, this.#state);
      this.onProgressChange(this.#progress);
      if (this.usesRenderLoop) this.renderStatic();
      this.#reconcileLoop();
    }
    this.dispatchEvent(new CustomEvent('orbux:themerefresh', { bubbles: true, composed: true }));
  }

  // -------------------------------------------------------- subclass overrides

  /** Build the shadow DOM once, on first connect. Required. */
  protected abstract build(): void;

  /** Called on each animation frame. Only runs when `usesRenderLoop` is true. */
  protected frame(_info: OrbuxFrameInfo): void {}

  /** Draw a single static frame (paused / reduced-motion / offscreen). */
  protected renderStatic(): void {}

  /** React to a state change (e.g. swap classes, retarget colors). */
  protected onStateChange(_next: AgentState, _prev: AgentState): void {}

  /** React to a progress change. */
  protected onProgressChange(_progress: number | null): void {}

  /** React to a reduced-motion preference change. */
  protected onReducedMotionChange(_reduced: boolean): void {}

  /** React when host classes or inline theme styles change. */
  protected onThemeChange(): void {}

  /** Duration of the one-shot terminal transition before a loader becomes static. */
  protected terminalSettleDuration(_state: AgentState): number {
    return 240;
  }

  /**
   * For non-active states, return `true` to keep the render loop running
   * (e.g. a WebGL orb that stays gently alive while `idle`). Defaults to false.
   * Canvas/WebGL bases override this for idle/waiting calm motion.
   */
  protected keepAnimating(_state: AgentState): boolean {
    return false;
  }

  /**
   * Gate for the rAF loop. Return false when the render surface is unavailable
   * (e.g. WebGL context lost) so the loop does not spin empty frames.
   */
  protected renderLoopReady(): boolean {
    return true;
  }
}
