/**
 * 100% Procedural Web Audio API Engine:
 * - Dynamic snow carving noise (bandpass frequency & gain mapped to speed, carve angle & powder depth)
 * - Airborne wind rush
 * - Metallic raspy rail grind loop
 * - One-shot arcade SFX: Ollie, Gate chime, Near-Miss doppler whoosh, Ascending Combo chords, Boost ignition, Wipeout thud
 * - Looping synthwave/arcade sequencer (bassline + kick/snare/hi-hat + bright arpeggiator)
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  // Continuous loops
  private snowFilter: BiquadFilterNode | null = null;
  private snowGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private grindFilter: BiquadFilterNode | null = null;
  private grindGain: GainNode | null = null;
  private grindOscGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private unlocked = false;
  private muted = false;
  private musicTimer: number | null = null;
  private seqStep = 0;
  private isPlayingRun = false;

  constructor() {
    try {
      this.muted = localStorage.getItem('alpine_flow_muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    try {
      localStorage.setItem('alpine_flow_muted', mute ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.85, this.ctx.currentTime, 0.03);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.setupGraph();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    this.ensureSequencerRunning();
  }

  public setRunActive(active: boolean): void {
    this.isPlayingRun = active;
    if (!active && this.ctx) {
      const t = this.ctx.currentTime;
      this.snowGain?.gain.setTargetAtTime(0, t, 0.06);
      this.windGain?.gain.setTargetAtTime(0, t, 0.06);
      this.grindGain?.gain.setTargetAtTime(0, t, 0.04);
      this.grindOscGain?.gain.setTargetAtTime(0, t, 0.04);
      this.sirenGain?.gain.setTargetAtTime(0, t, 0.05);
    }
  }

  private setupGraph(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.85;
    this.masterGain.connect(ctx.destination);

    this.sfxGain = ctx.createGain();
    this.sfxGain.gain.value = 0.9;
    this.sfxGain.connect(this.masterGain);

    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = 0.34;
    this.musicGain.connect(this.masterGain);

    // 2 seconds of pink-ish noise buffer shared across continuous loops & bursts
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 2;
    this.noiseBuffer = ctx.createBuffer(1, length, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.4));
    }

    // 1. Snow carving continuous sound
    const snowSrc = ctx.createBufferSource();
    snowSrc.buffer = this.noiseBuffer;
    snowSrc.loop = true;
    this.snowFilter = ctx.createBiquadFilter();
    this.snowFilter.type = 'bandpass';
    this.snowFilter.frequency.value = 750;
    this.snowFilter.Q.value = 1.15;
    this.snowGain = ctx.createGain();
    this.snowGain.gain.value = 0;
    snowSrc.connect(this.snowFilter);
    this.snowFilter.connect(this.snowGain);
    this.snowGain.connect(this.sfxGain);
    snowSrc.start();

    // 2. Airborne wind rush
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 480;
    this.windFilter.Q.value = 2.0;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.sfxGain);
    windSrc.start();

    // 3. Metallic raspy rail grind loop (filtered noise + harsh metallic saw)
    const grindSrc = ctx.createBufferSource();
    grindSrc.buffer = this.noiseBuffer;
    grindSrc.loop = true;
    this.grindFilter = ctx.createBiquadFilter();
    this.grindFilter.type = 'bandpass';
    this.grindFilter.frequency.value = 2400;
    this.grindFilter.Q.value = 4.2;
    this.grindGain = ctx.createGain();
    this.grindGain.gain.value = 0;
    grindSrc.connect(this.grindFilter);
    this.grindFilter.connect(this.grindGain);
    this.grindGain.connect(this.sfxGain);
    grindSrc.start();

    const grindOsc = ctx.createOscillator();
    grindOsc.type = 'sawtooth';
    grindOsc.frequency.value = 165;
    const grindOscFilter = ctx.createBiquadFilter();
    grindOscFilter.type = 'bandpass';
    grindOscFilter.frequency.value = 1450;
    grindOscFilter.Q.value = 5.0;
    this.grindOscGain = ctx.createGain();
    this.grindOscGain.gain.value = 0;
    grindOsc.connect(grindOscFilter);
    grindOscFilter.connect(this.grindOscGain);
    this.grindOscGain.connect(this.sfxGain);
    grindOsc.start();

    // 4. Firetruck European two-tone emergency siren (Artur Easter Egg!)
    this.sirenOsc = ctx.createOscillator();
    this.sirenOsc.type = 'triangle';
    this.sirenOsc.frequency.value = 587.33;
    const sirenFilter = ctx.createBiquadFilter();
    sirenFilter.type = 'lowpass';
    sirenFilter.frequency.value = 1450;
    this.sirenGain = ctx.createGain();
    this.sirenGain.gain.value = 0;
    this.sirenOsc.connect(sirenFilter);
    sirenFilter.connect(this.sirenGain);
    this.sirenGain.connect(this.sfxGain);
    this.sirenOsc.start();
  }

  public updateContinuous(params: {
    speed: number;
    carveAbs: number;
    onGround: boolean;
    inAir: boolean;
    grinding: boolean;
    isPowder: boolean;
    boostActive: boolean;
    fireSirenActive?: boolean;
  }): void {
    if (!this.ctx || !this.unlocked || !this.isPlayingRun) return;
    const t = this.ctx.currentTime;
    const speedNorm = Math.min(1.3, Math.max(0, params.speed / 35));

    // Snow carving sound
    if (params.onGround && !params.grinding) {
      const baseFreq = params.isPowder ? 460 : 740;
      const targetFreq = baseFreq + speedNorm * 620 + params.carveAbs * (params.isPowder ? 520 : 1250);
      const targetGain = Math.min(0.45, 0.05 + speedNorm * 0.14 + params.carveAbs * (params.isPowder ? 0.24 : 0.22));
      this.snowFilter?.frequency.setTargetAtTime(targetFreq, t, 0.04);
      this.snowFilter?.Q.setTargetAtTime(params.isPowder ? 0.85 : 1.35 + params.carveAbs * 0.8, t, 0.04);
      this.snowGain?.gain.setTargetAtTime(targetGain, t, 0.04);
    } else {
      this.snowGain?.gain.setTargetAtTime(0, t, 0.05);
    }

    // Wind rush (airborne or high-speed boost)
    const windLevel = params.inAir
      ? Math.min(0.32, 0.08 + speedNorm * 0.18)
      : params.boostActive
        ? 0.18
        : Math.max(0, (speedNorm - 0.65) * 0.14);
    this.windFilter?.frequency.setTargetAtTime(360 + speedNorm * 520 + (params.boostActive ? 280 : 0), t, 0.07);
    this.windGain?.gain.setTargetAtTime(windLevel, t, 0.07);

    // Metallic rail grind
    if (params.grinding) {
      this.grindFilter?.frequency.setTargetAtTime(2100 + speedNorm * 950, t, 0.03);
      this.grindGain?.gain.setTargetAtTime(0.36, t, 0.025);
      this.grindOscGain?.gain.setTargetAtTime(0.085, t, 0.025);
    } else {
      this.grindGain?.gain.setTargetAtTime(0, t, 0.03);
      this.grindOscGain?.gain.setTargetAtTime(0, t, 0.03);
    }

    // Firetruck European two-tone siren (TI-TA / WEE-WOO)
    if (params.fireSirenActive) {
      const highTone = Math.floor(t / 0.44) % 2 === 0;
      this.sirenOsc?.frequency.setTargetAtTime(highTone ? 659.25 : 493.88, t, 0.025);
      this.sirenGain?.gain.setTargetAtTime(0.115, t, 0.04);
    } else {
      this.sirenGain?.gain.setTargetAtTime(0, t, 0.05);
    }
  }

  public playTruckSmash(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;

    // Chunky low bash thump
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.16);
    g.gain.setValueAtTime(0.36, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.2);

    // Debris crunch burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(980, t);
    filter.Q.value = 1.1;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.32, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    src.connect(filter);
    filter.connect(ng);
    ng.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.24);
  }

  public playOllie(isKicker: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isKicker ? 145 : 185, t);
    osc.frequency.exponentialRampToValueAtTime(isKicker ? 520 : 380, t + 0.14);

    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  public playGatePass(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const notes = [587.33, 880]; // D5 -> A5 crisp chime
    notes.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.055);
      g.gain.setValueAtTime(0.22, t + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.18);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.2);
    });
  }

  public playNearMiss(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;

    // Fast doppler whoosh
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(1400, t);
    filter.frequency.exponentialRampToValueAtTime(260, t + 0.22);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.01, t);
    g.gain.linearRampToValueAtTime(0.38, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.26);

    // Subtle high ping
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(987.77, t);
    osc.frequency.exponentialRampToValueAtTime(1318.5, t + 0.1);
    og.gain.setValueAtTime(0.16, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  public playComboChord(multiplier: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    // Ascending synthwave triad shifted upward by multiplier level
    const semitoneShift = Math.min(12, Math.max(0, multiplier - 1) * 2);
    const root = 261.63 * Math.pow(2, semitoneShift / 12); // C4 ascending
    const ratios = [1, 1.25, 1.5, 2];

    ratios.forEach((ratio, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sawtooth';
      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2200;

      const start = t + idx * 0.032;
      osc.frequency.setValueAtTime(root * ratio, start);
      g.gain.setValueAtTime(0.11, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.28);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain!);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  public playBoost(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(320, t);
    filter.frequency.exponentialRampToValueAtTime(3200, t + 0.35);

    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(440, t + 0.38);

    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.5);
  }

  public playWipeout(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;

    // Deep muffled impact thud
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.36);
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.42);

    // Snow crash burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, t);
    filter.frequency.exponentialRampToValueAtTime(220, t + 0.45);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.42, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    src.connect(filter);
    filter.connect(ng);
    ng.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.5);
  }

  private ensureSequencerRunning(): void {
    if (this.musicTimer !== null) return;
    // 124 BPM -> 16th note = 121ms
    const stepMs = 121;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || !this.musicGain || this.muted) return;
      this.playSequencerStep(this.seqStep);
      this.seqStep = (this.seqStep + 1) % 32;
    }, stepMs);
  }

  private playSequencerStep(step: number): void {
    if (!this.ctx || !this.musicGain) return;
    const t = this.ctx.currentTime + 0.01;
    const activeIntensity = this.isPlayingRun ? 1.0 : 0.45;

    // 4-bar chord progression in A minor / synthwave arcade: Am -> F -> C -> G
    const bar = Math.floor(step / 8);
    const bassRoots = [55.0, 43.65, 65.41, 49.0]; // A1, F1, C2, G1
    const arpChords = [
      [220, 261.63, 329.63, 440], // Am
      [174.61, 220, 261.63, 349.23], // F
      [261.63, 329.63, 392.0, 523.25], // C
      [196.0, 246.94, 293.66, 392.0], // G
    ];

    // Driving 8th-note synthwave bassline
    if (step % 2 === 0) {
      const bassOsc = this.ctx.createOscillator();
      const bassFilter = this.ctx.createBiquadFilter();
      const bassGain = this.ctx.createGain();

      bassOsc.type = 'sawtooth';
      const octavePop = step % 4 === 2 ? 2 : 1;
      bassOsc.frequency.setValueAtTime(bassRoots[bar] * octavePop, t);

      bassFilter.type = 'lowpass';
      bassFilter.frequency.setValueAtTime(520 * activeIntensity + 180, t);
      bassFilter.frequency.exponentialRampToValueAtTime(160, t + 0.19);

      bassGain.gain.setValueAtTime(0.24 * activeIntensity, t);
      bassGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);

      bassOsc.connect(bassFilter);
      bassFilter.connect(bassGain);
      bassGain.connect(this.musicGain);
      bassOsc.start(t);
      bassOsc.stop(t + 0.21);
    }

    // Crisp arcade arpeggiator (plays during run and gently on menu)
    const arpNotes = arpChords[bar];
    const arpFreq = arpNotes[step % arpNotes.length] * (step % 8 >= 4 ? 2 : 1);
    const arpOsc = this.ctx.createOscillator();
    const arpGain = this.ctx.createGain();
    arpOsc.type = 'triangle';
    arpOsc.frequency.setValueAtTime(arpFreq, t);
    arpGain.gain.setValueAtTime(0.075 * activeIntensity, t);
    arpGain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    arpOsc.connect(arpGain);
    arpGain.connect(this.musicGain);
    arpOsc.start(t);
    arpOsc.stop(t + 0.11);

    if (!this.isPlayingRun) return;

    // Kick on 0, 4, 8, 12...
    if (step % 4 === 0) {
      const kick = this.ctx.createOscillator();
      const kg = this.ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(138, t);
      kick.frequency.exponentialRampToValueAtTime(42, t + 0.11);
      kg.gain.setValueAtTime(0.42, t);
      kg.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      kick.connect(kg);
      kg.connect(this.musicGain);
      kick.start(t);
      kick.stop(t + 0.14);
    }

    // Snare on 4, 12, 20, 28
    if (step % 8 === 4 && this.noiseBuffer) {
      const snare = this.ctx.createBufferSource();
      snare.buffer = this.noiseBuffer;
      const sf = this.ctx.createBiquadFilter();
      sf.type = 'highpass';
      sf.frequency.value = 1100;
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.22, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      snare.connect(sf);
      sf.connect(sg);
      sg.connect(this.musicGain);
      snare.start(t);
      snare.stop(t + 0.13);
    }

    // Offbeat hi-hat on odd 8ths
    if (step % 2 === 1 && this.noiseBuffer) {
      const hat = this.ctx.createBufferSource();
      hat.buffer = this.noiseBuffer;
      const hf = this.ctx.createBiquadFilter();
      hf.type = 'highpass';
      hf.frequency.value = 6500;
      const hg = this.ctx.createGain();
      hg.gain.setValueAtTime(0.06, t);
      hg.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      hat.connect(hf);
      hf.connect(hg);
      hg.connect(this.musicGain);
      hat.start(t);
      hat.stop(t + 0.05);
    }
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}
