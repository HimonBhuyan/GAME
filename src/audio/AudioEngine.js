/**
 * 100% Procedural Web Audio API AAA Gotham Soundscape & SFX Engine.
 * Synthesizes:
 * - Heavy rainfall & altitude-reactive rooftop storm wind
 * - Dynamic thunderclaps & sub-bass rumbles
 * - Brooding dark orchestral Gotham score + adaptive combat war drums
 * - Wet footsteps, cape cloth whoosh/snap, grapple gun, Batarang, punches, counters,
 *   slow-mo finisher bass drop, Detective Vision pulse, explosions & distant sirens.
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.initialized = false;
    this.muted = false;
    this.volume = 0.72;

    this.rainGain = null;
    this.windGain = null;
    this.windFilter = null;
    this.musicGain = null;
    this.combatIntensity = 0;
    this.bossIntensity = 0;
    this.nextBeatTime = 0;
    this.beatStep = 0;
    this.noiseBuffer = null;

    // Continuous Batmobile V8/Jet Turbine synth nodes
    this.carOsc = null;
    this.carJetOsc = null;
    this.carGain = null;
    this.oceanGain = null;
    this.oceanFilter = null;
    this.chopperPhase = 0;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume;
    this.masterGain.connect(this.ctx.destination);

    // Generate 3-second reusable white/pink noise buffer
    const sr = this.ctx.sampleRate;
    const len = sr * 3;
    this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
    const data = this.noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.14) * 0.9;
    }

    this._startAmbientRainAndWind();
    this._startGothamDrone();
    this._initBatmobileEngine();
    this._initOceanSurf();
    this.nextBeatTime = this.ctx.currentTime + 0.4;
    this.initialized = true;
  }

  _initOceanSurf() {
    // Rhythmic Atlantic Ocean surf wash & crashing shoreline waves!
    const surfSrc = this.ctx.createBufferSource();
    surfSrc.buffer = this.noiseBuffer;
    surfSrc.loop = true;
    this.oceanFilter = this.ctx.createBiquadFilter();
    this.oceanFilter.type = 'lowpass';
    this.oceanFilter.frequency.value = 460;
    this.oceanGain = this.ctx.createGain();
    this.oceanGain.gain.value = 0.0001;
    surfSrc.connect(this.oceanFilter);
    this.oceanFilter.connect(this.oceanGain);
    this.oceanGain.connect(this.masterGain);
    surfSrc.start();
  }

  _initBatmobileEngine() {
    this.carGain = this.ctx.createGain();
    this.carGain.gain.value = 0.0001;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    this.carOsc = this.ctx.createOscillator();
    this.carOsc.type = 'sawtooth';
    this.carOsc.frequency.value = 46;
    this.carJetOsc = this.ctx.createOscillator();
    this.carJetOsc.type = 'triangle';
    this.carJetOsc.frequency.value = 180;
    const jetG = this.ctx.createGain();
    jetG.gain.value = 0.35;
    this.carOsc.connect(lp);
    this.carJetOsc.connect(jetG);
    jetG.connect(lp);
    lp.connect(this.carGain);
    this.carGain.connect(this.masterGain);
    this.carOsc.start();
    this.carJetOsc.start();
  }

  updateBatmobileEngine(active, speed = 0, boosting = false) {
    if (!this.initialized || !this.carGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (!active) {
      this.carGain.gain.setTargetAtTime(0.0001, now, 0.12);
      return;
    }
    const spdN = Math.min(1, speed / 42);
    this.carGain.gain.setTargetAtTime(0.09 + spdN * 0.16 + (boosting ? 0.08 : 0), now, 0.08);
    this.carOsc.frequency.setTargetAtTime(42 + spdN * 95 + (boosting ? 35 : 0), now, 0.07);
    this.carJetOsc.frequency.setTargetAtTime(160 + spdN * 420 + (boosting ? 260 : 0), now, 0.07);
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }

  _startAmbientRainAndWind() {
    // Rain steady hiss (band-passed noise)
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = this.noiseBuffer;
    rainSrc.loop = true;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = 1850;
    rainFilter.Q.value = 0.55;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.16;
    rainSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSrc.start();

    // Rooftop howling storm wind (resonant low/mid noise)
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;
    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 340;
    this.windFilter.Q.value = 2.4;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.12;
    windSrc.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.masterGain);
    windSrc.start();
  }

  _startGothamDrone() {
    // Brooding Hans-Zimmer-inspired minor sub-drone (D1 + A1 + F2 subtle shimmer)
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.13;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    this.musicGain.connect(lp);
    lp.connect(this.masterGain);

    const freqs = [36.71, 55.0, 73.42, 87.31]; // D1, A1, D2, F2 dark D-minor triad
    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = i < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.value = freqs[i];
      const g = this.ctx.createGain();
      g.gain.value = i < 2 ? 0.24 : 0.12;
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start();
    }
  }

  update(dt, { altitude = 0, speed = 0, rainIntensity = 0.9, inCombat = false, inBossFight = false, isGliding = false, chopperDist = 999, oceanProximity = 0 }) {
    if (!this.initialized || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Spatial Rolling Atlantic Ocean Surf Soundscape (fades in richly near Gotham Bay Beach & Pier!)
    if (this.oceanGain && this.oceanFilter) {
      const waveCycle = 0.5 + 0.5 * Math.sin(now * 0.72);
      const surfVol = oceanProximity > 0.01 ? (0.04 + waveCycle * 0.17) * oceanProximity : 0.0001;
      this.oceanGain.gain.setTargetAtTime(surfVol, now, 0.2);
      this.oceanFilter.frequency.setTargetAtTime(260 + waveCycle * 560, now, 0.2);
    }

    // Modulate rain & rooftop howling wind by altitude and gliding airspeed
    const altNorm = Math.min(1, altitude / 65);
    const spdNorm = Math.min(1, speed / 24);
    this.rainGain.gain.setTargetAtTime(0.18 * rainIntensity, now, 0.15);
    this.windGain.gain.setTargetAtTime(0.08 + altNorm * 0.16 + spdNorm * 0.22, now, 0.12);
    this.windFilter.frequency.setTargetAtTime(240 + altNorm * 260 + spdNorm * 480, now, 0.12);

    // 3D Spatial GCPD Helicopter Rotor Doppler Thump when overhead!
    if (chopperDist < 95) {
      this.chopperPhase += dt * 11.5;
      if (this.chopperPhase >= 1.0) {
        this.chopperPhase -= 1.0;
        const atten = Math.max(0, 1 - chopperDist / 95);
        const osc = this.ctx.createOscillator();
        osc.frequency.setValueAtTime(62 + atten * 24, now);
        osc.frequency.exponentialRampToValueAtTime(30, now + 0.07);
        const cg = this.ctx.createGain();
        cg.gain.setValueAtTime(atten * atten * 0.14, now);
        cg.gain.exponentialRampToValueAtTime(0.0005, now + 0.08);
        osc.connect(cg); cg.connect(this.masterGain);
        osc.start(now); osc.stop(now + 0.09);
      }
    }

    // 3-Tier Adaptive Zimmer / Arkham Score (Stealth/Glide -> Combat -> Boss Choir & Brass!)
    this.combatIntensity += ((inCombat ? 1 : 0) - this.combatIntensity) * Math.min(1, dt * 2.0);
    this.bossIntensity += ((inBossFight ? 1 : 0) - this.bossIntensity) * Math.min(1, dt * 1.8);
    if (now >= this.nextBeatTime) {
      const interval = this.bossIntensity > 0.35 ? 0.26 : (this.combatIntensity > 0.35 ? 0.34 : 0.72);
      this.nextBeatTime = now + interval;
      this._triggerScorePulse(now, this.beatStep++, this.combatIntensity, this.bossIntensity, isGliding);
    }
  }

  _triggerScorePulse(t, step, combat, boss = 0, isGliding = false) {
    // Low moody Batman cello/brass ostinato (D - E - F - E - D - C#)
    const notes = [73.42, 73.42, 82.41, 87.31, 82.41, 73.42, 69.3, 73.42];
    const freq = notes[step % notes.length];

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(220 + combat * 420 + boss * 380, t);
    const g = this.ctx.createGain();
    const peak = 0.045 + combat * 0.065 + boss * 0.045;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, t + (combat > 0.35 ? 0.26 : 0.62));
    osc.connect(filt);
    filt.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.68);

    // Tier 1 Glide/Rooftop Haunted Piano Bell Motif
    if (combat < 0.2 && isGliding && step % 4 === 0) {
      const bellNotes = [293.66, 349.23, 440.0, 329.63];
      const bf = bellNotes[(step >> 2) % bellNotes.length];
      const bell = this.ctx.createOscillator();
      bell.type = 'triangle';
      bell.frequency.setValueAtTime(bf, t);
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.032, t);
      bg.gain.exponentialRampToValueAtTime(0.0005, t + 1.3);
      bell.connect(bg); bg.connect(this.masterGain);
      bell.start(t); bell.stop(t + 1.35);
    }

    // Tier 2/3 War drum impact during combat & boss fights!
    if ((combat > 0.25 || boss > 0.2) && (step % 2 === 0 || step % 4 === 3)) {
      const kick = this.ctx.createOscillator();
      kick.frequency.setValueAtTime(115 + boss * 25, t);
      kick.frequency.exponentialRampToValueAtTime(30, t + 0.16);
      const kg = this.ctx.createGain();
      kg.gain.setValueAtTime(0.24 * Math.max(combat, boss), t);
      kg.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      kick.connect(kg);
      kg.connect(this.masterGain);
      kick.start(t);
      kick.stop(t + 0.24);
    }

    // Tier 3 Epic Boss Brass "BRAAAM" & Dark Choral Pad Swell every 8 beats!
    if (boss > 0.35 && step % 8 === 0) {
      for (const cf of [146.83, 220.0, 261.63]) {
        const horn = this.ctx.createOscillator();
        horn.type = 'sawtooth';
        horn.frequency.setValueAtTime(cf, t);
        const hlp = this.ctx.createBiquadFilter();
        hlp.type = 'lowpass';
        hlp.frequency.setValueAtTime(920, t);
        hlp.frequency.exponentialRampToValueAtTime(280, t + 1.5);
        const hg = this.ctx.createGain();
        hg.gain.setValueAtTime(0.001, t);
        hg.gain.linearRampToValueAtTime(0.042 * boss, t + 0.14);
        hg.gain.exponentialRampToValueAtTime(0.0008, t + 1.55);
        horn.connect(hlp); hlp.connect(hg); hg.connect(this.masterGain);
        horn.start(t); horn.stop(t + 1.6);
      }
    }

    // Occasional very distant Gotham police siren wail in the rain
    if (combat < 0.2 && step % 32 === 14) {
      const sir = this.ctx.createOscillator();
      sir.type = 'sine';
      sir.frequency.setValueAtTime(520, t);
      sir.frequency.linearRampToValueAtTime(760, t + 1.4);
      sir.frequency.linearRampToValueAtTime(510, t + 2.8);
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.0001, t);
      sg.gain.linearRampToValueAtTime(0.018, t + 0.6);
      sg.gain.exponentialRampToValueAtTime(0.0001, t + 3.0);
      sir.connect(sg);
      sg.connect(this.masterGain);
      sir.start(t);
      sir.stop(t + 3.1);
    }
  }

  playThunder(delaySec = 0.6, intensity = 0.9) {
    if (!this.initialized || !this.ctx) return;
    setTimeout(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, t);
      lp.frequency.exponentialRampToValueAtTime(55, t + 2.6);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.52 * intensity, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + 2.8);
      src.connect(lp);
      lp.connect(g);
      g.connect(this.masterGain);
      src.start(t);
      src.stop(t + 2.9);
    }, delaySec * 1000);
  }

  playFootstep(vol = 0.7) {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(750 + Math.random() * 450, t);
    bp.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.11 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.09);
  }

  playHardLanding() {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.25);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.45, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.3);
    this.playCapeWhoosh(0.8);
  }

  playCapeWhoosh(vol = 0.65) {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(260, t);
    bp.frequency.exponentialRampToValueAtTime(620, t + 0.14);
    bp.frequency.exponentialRampToValueAtTime(180, t + 0.32);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.22 * vol, t + 0.07);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.36);
  }

  playCapeSnap() {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.playCapeWhoosh(1.0);
    const osc = this.ctx.createOscillator();
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.26, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  playGrappleFire() {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    // Pneumatic launch thump + motorized winch whine
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(1250, t + 0.38);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.45);
  }

  playBatarangThrow() {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  playBatarangHit() {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1450, t);
    osc.frequency.exponentialRampToValueAtTime(380, t + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  playPunchImpact(heavy = false) {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.frequency.setValueAtTime(heavy ? 145 : 175, t);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 32 : 48, t + (heavy ? 0.22 : 0.12));
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(heavy ? 0.52 : 0.34, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.25 : 0.14));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.27);

    // Crisp crunch transient
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 950;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(heavy ? 0.32 : 0.2, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    src.connect(hp);
    hp.connect(ng);
    ng.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.1);
  }

  playCounterClang() {
    if (!this.initialized || !this.ctx) return;
    this.playPunchImpact(true);
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.22);
  }

  playFinisherBoom() {
    if (!this.initialized || !this.ctx) return;
    this.playPunchImpact(true);
    const t = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(92, t);
    sub.frequency.exponentialRampToValueAtTime(24, t + 0.85);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.58, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    sub.connect(g);
    g.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + 0.95);
  }

  playExplosion() {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(680, t);
    lp.frequency.exponentialRampToValueAtTime(48, t + 1.2);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.65, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 1.25);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + 1.3);
  }

  playDetectiveToggle(on) {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(on ? 440 : 880, t);
    osc.frequency.exponentialRampToValueAtTime(on ? 1120 : 320, t + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.26);
  }

  playObjectiveChime() {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = [440, 587.33, 880];
    notes.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + idx * 0.09);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, t + idx * 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.09 + 0.45);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t + idx * 0.09);
      osc.stop(t + idx * 0.09 + 0.48);
    });
  }

  playSonicBoom() {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(26, t + 0.45);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.42, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    osc.connect(g); g.connect(this.masterGain);
    osc.start(t); osc.stop(t + 0.52);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.setValueAtTime(1400, t); bp.frequency.exponentialRampToValueAtTime(260, t + 0.35);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.28, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    src.connect(bp); bp.connect(ng); ng.connect(this.masterGain);
    src.start(t); src.stop(t + 0.4);
  }

  playPoliceDispatch() {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    // Radio squelch static burst + dual GCPD alert tone
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 2.0;
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.14, t); sg.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    src.connect(bp); bp.connect(sg); sg.connect(this.masterGain);
    src.start(t); src.stop(t + 0.18);

    [980, 1280].forEach((f, idx) => {
      const o = this.ctx.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(f, t + 0.12 + idx * 0.11);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.07, t + 0.12 + idx * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22 + idx * 0.11);
      o.connect(g); g.connect(this.masterGain);
      o.start(t + 0.12 + idx * 0.11); o.stop(t + 0.24 + idx * 0.11);
    });
  }

  playBossTelegraph() {
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(110, t);
    o.frequency.exponentialRampToValueAtTime(340, t + 0.85);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 600;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.55);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
    o.connect(lp); lp.connect(g); g.connect(this.masterGain);
    o.start(t); o.stop(t + 0.95);
  }
}
