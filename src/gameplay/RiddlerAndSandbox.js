import * as THREE from 'three';

const RIDDLER_SAVE_KEY = 'batman_gotham_riddler_v1';

/**
 * 20 HIDDEN GLOWING EMERALD RIDDLER TROPHIES + REAL-TIME GOTHAM SANDBOX DIRECTOR ([8])
 * + OPTIONAL WEB SPEECH BATCOMPUTER TACTICAL VOICE ALERTS!
 */
export class RiddlerAndSandbox {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.trophies = [];
    this.collectedIds = this._loadCollected();
    this.sandboxOpen = false;

    // Live Sandbox Modifiers toggled via [8] Sandbox Director!
    this.mods = {
      lowGravity: false,
      godMode: false,
      matrixSlowMo: false,
      voiceAlerts: true,
    };

    this._riddlerQuotes = [
      'Riddle me this, Dark Knight: how did a brute like you even find that one?',
      'Impressive… for a man dressed as a flying rodent. Nineteen more await your tiny brain!',
      'Did the Batcomputer hand-hold you to that trophy, or was it blind luck?',
      'Stop breaking my puzzles!! Nobody outsmarts Edward Nygma!',
      'Look at you scouring rooftops and beaches—obsessive much, Batman?',
    ];

    this._spawn20RiddlerTrophies();
    this._bindSandboxUI();
  }

  _loadCollected() {
    try {
      const raw = localStorage.getItem(RIDDLER_SAVE_KEY);
      if (raw) return new Set(JSON.parse(raw));
    } catch (_) {}
    return new Set();
  }

  _saveCollected() {
    try {
      localStorage.setItem(RIDDLER_SAVE_KEY, JSON.stringify([...this.collectedIds]));
    } catch (_) {}
  }

  /**
   * Optional crisp Web Speech API Batcomputer Tactical Voice Alerts (100% browser-safe!).
   */
  speak(text) {
    if (!this.mods.voiceAlerts || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.08;
      u.pitch = 0.82;
      u.volume = Math.min(0.65, this.game.audio ? this.game.audio.volume : 0.6);
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  _createTrophyMesh() {
    const g = new THREE.Group();
    const emeraldMat = new THREE.MeshStandardMaterial({
      color: 0x24ff68,
      emissive: new THREE.Color(0x1eff60),
      emissiveIntensity: 2.2,
      roughness: 0.18,
      metalness: 0.5,
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.22, 12), new THREE.MeshStandardMaterial({ color: 0x161d26, metalness: 0.8, roughness: 0.3 }));
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.45, 8), emeraldMat);
    stem.position.y = 0.42;
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.075, 8, 18, Math.PI * 1.45), emeraldMat);
    hook.position.set(0, 0.85, 0);
    hook.rotation.z = -0.35;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), emeraldMat);
    dot.position.set(0, 0.2, 0);
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.55, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x28ff72, side: THREE.DoubleSide, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending })
    );
    halo.position.y = 0.05;
    // Detective Vision X-Ray wireframe beacon visible through walls!
    const xrayMat = new THREE.MeshBasicMaterial({ color: 0x28ff72, wireframe: true, transparent: true, opacity: 0, depthTest: false });
    const xray = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), xrayMat);
    xray.position.y = 0.65;
    xray.renderOrder = 998;
    g.add(base, stem, hook, dot, halo, xray);
    return { group: g, xrayMat };
  }

  _spawn20RiddlerTrophies() {
    const spots = [
      ['rt_01',   0, 68.4, -77, 'Wayne Tower South Gargoyle'],
      ['rt_02',  10, 68.4, -95, 'Wayne Tower East Spire'],
      ['rt_03',   0,  0.4,  -6, 'Crime Alley Memorial'],
      ['rt_04', -86, 22.4, -18, 'GCPD Precinct 4 Roof'],
      ['rt_05', -80,  0.4,  -6, 'GCPD Street Cruiser'],
      ['rt_06',  96, 18.4, -34, 'Ace Chemicals Roof'],
      ['rt_07',  82,  0.4, -12, 'Ace Chemicals Plaza'],
      ['rt_08', -42,  0.4,  42, 'Gotham Underground Tunnel'],
      ['rt_09',  66, 15.4,  76, 'Falcone Warehouse Roof'],
      ['rt_10',  66,  0.4,  82, 'Falcone Docks Vault'],
      ['rt_11', -28,  0.4, -48, 'Midtown Plaza Rift'],
      ['rt_12',  42,  0.4, -22, 'Midtown East Corner'],
      ['rt_13', -114, 0.4, 118, 'Secret Batcave Cavern'],
      ['rt_14', -84, 28.8, 156, 'Gotham Lighthouse Gallery'],
      ['rt_15', -32,  0.2, 140, 'Beach Bonfire Cove'],
      ['rt_16',   0,  1.8, 193, 'Gotham Pier Overlook'],
      ['rt_17',  30, 14.2, 132, 'Boardwalk Ferris Wheel'],
      ['rt_18',  48,  6.8, 136, 'Lifeguard Watchtower'],
      ['rt_19', 148, 13.0, 178, 'Gotham Suspension Bridge'],
      ['rt_20',  24, -3.5, 214, 'Sunken Atlantis Temple'],
    ];

    for (const [id, x, y, z, label] of spots) {
      const collected = this.collectedIds.has(id);
      const built = this._createTrophyMesh();
      built.group.position.set(x, y, z);
      built.group.visible = !collected;
      this.root.add(built.group);
      this.trophies.push({ id, label, pos: new THREE.Vector3(x, y, z), group: built.group, xrayMat: built.xrayMat, collected });
    }
  }

  getCollectedCount() {
    return this.collectedIds.size;
  }

  _bindSandboxUI() {
    const bindBtn = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', fn);
    };

    bindBtn('btn-close-sandbox', () => this.toggleSandboxModal(false));

    bindBtn('sb-low-grav', () => {
      this.mods.lowGravity = !this.mods.lowGravity;
      this._syncSandboxLabels();
      this.game.hud.showBanner(this.mods.lowGravity ? '🌙 LOW-GRAVITY MOON MODE ENABLED!' : 'STANDARD EARTH GRAVITY RESTORED');
      this.speak(this.mods.lowGravity ? 'Low gravity mode activated.' : 'Standard gravity restored.');
    });

    bindBtn('sb-god-mode', () => {
      this.mods.godMode = !this.mods.godMode;
      this._syncSandboxLabels();
      this.game.hud.showBanner(this.mods.godMode ? '⚡ ZERO-COOLDOWN GOD MODE ACTIVE!' : 'GOD MODE DISABLED');
      this.speak(this.mods.godMode ? 'Unlimited power mode online.' : 'Power limiters restored.');
    });

    bindBtn('sb-matrix', () => {
      this.mods.matrixSlowMo = !this.mods.matrixSlowMo;
      this._syncSandboxLabels();
      this.game.hud.showBanner(this.mods.matrixSlowMo ? '⏱️ MATRIX CINEMATIC SLOW-MO (0.35x)!' : 'NORMAL TIME FLOW RESTORED');
    });

    bindBtn('sb-voice', () => {
      this.mods.voiceAlerts = !this.mods.voiceAlerts;
      this._syncSandboxLabels();
      this.game.hud.showBanner(this.mods.voiceAlerts ? '🎙️ BATCOMPUTER VOICE ALERTS ON' : 'BATCOMPUTER VOICE ALERTS OFF');
    });

    bindBtn('sb-spawn-drones', () => {
      this.toggleSandboxModal(false);
      this.game.aerialCombat.spawnInvasionWave(this.game.player.position, 6);
    });

    bindBtn('sb-hero-war', () => {
      this.toggleSandboxModal(false);
      this.game.battleSystem.toggleSuperheroWar(this.game.player);
    });

    bindBtn('sb-respawn-bosses', () => {
      for (const b of this.game.dcChars.bosses) {
        if (b.claimed) continue;
        b.hp = b.maxHp; b.phase = 1; b.state = 'IDLE_HOVER';
        b.group.rotation.x = 0; b.pos.copy(b.homePos); b.group.position.copy(b.homePos);
      }
      if (this.game.aerialCombat && this.game.aerialCombat.leviathan) {
        const lv = this.game.aerialCombat.leviathan;
        lv.hp = lv.maxHp; lv.state = 'PATROL';
      }
      this.game.hud.showBanner('ALL 4 WORLD BOSSES RESPAWNED AT FULL HEALTH!');
      this.speak('All world boss targets reset.');
    });

    bindBtn('sb-grant-xp', () => {
      this.game.challenges.addXP(500, 'WAYNE-TECH LAB GRANT');
    });

    for (const preset of ['storm', 'sunset', 'blizzard', 'bloodmoon']) {
      bindBtn(`sb-weather-${preset}`, () => {
        this.game.atmosphere.weatherPreset = preset;
        if (preset === 'sunset') { this.game.atmosphere.rainIntensity = 0; this.game.atmosphere.timeOfDay = 0.27; }
        else if (preset === 'blizzard') { this.game.atmosphere.rainIntensity = 1.0; this.game.atmosphere.timeOfDay = 0.04; }
        else if (preset === 'bloodmoon') { this.game.atmosphere.rainIntensity = 0.45; this.game.atmosphere.timeOfDay = 0.02; }
        else { this.game.atmosphere.rainIntensity = 0.92; this.game.atmosphere.timeOfDay = 0.02; }
        this.game.hud.showBanner(`WEATHER // ${this.game.atmosphere.weatherLabels[preset]}`);
      });
    }
  }

  _syncSandboxLabels() {
    const setTxt = (id, label, on) => {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = `${label}: ${on ? 'ON' : 'OFF'}`;
        el.style.borderColor = on ? '#28ff72' : '';
      }
    };
    setTxt('sb-low-grav', 'LOW-GRAVITY MOON MODE', this.mods.lowGravity);
    setTxt('sb-god-mode', 'INFINITE POWER GOD MODE', this.mods.godMode);
    setTxt('sb-matrix', 'MATRIX SLOW-MO (0.35x)', this.mods.matrixSlowMo);
    setTxt('sb-voice', 'BATCOMPUTER VOICE SYNTH', this.mods.voiceAlerts);
  }

  toggleSandboxModal(forceState) {
    const modal = document.getElementById('sandbox-modal');
    if (!modal) return false;
    this.sandboxOpen = forceState !== undefined ? forceState : !this.sandboxOpen;
    modal.classList.toggle('open', this.sandboxOpen);
    this.game.paused = this.sandboxOpen;
    if (this.sandboxOpen) {
      this._syncSandboxLabels();
      if (document.pointerLockElement) document.exitPointerLock();
    } else if (this.game.started) {
      this.game._requestPointerLockSafe();
    }
    return this.sandboxOpen;
  }

  update(dt, time, player, detectiveAmount) {
    // Apply Infinite Zero-Cooldown God Mode continuously when active!
    if (this.mods.godMode) {
      player.health = player.maxHealth;
      player.powerCooldowns = [0, 0, 0];
      if (this.game.battleSystem && this.game.battleSystem.superMeter < 100) {
        this.game.battleSystem.superMeter = 100;
      }
    }

    // Animate & detect collection of all 20 Hidden Emerald Riddler Trophies!
    for (const tr of this.trophies) {
      if (tr.collected) continue;
      tr.group.rotation.y += dt * 2.2;
      tr.group.position.y = tr.pos.y + Math.sin(time * 2.8 + tr.pos.x) * 0.18;
      tr.xrayMat.opacity = detectiveAmount * 0.9;

      if (player.position.distanceTo(tr.pos) < 3.0) {
        tr.collected = true;
        tr.group.visible = false;
        this.collectedIds.add(tr.id);
        this._saveCollected();
        const cnt = this.collectedIds.size;

        this.game.audio.playObjectiveChime();
        this.game.challenges.addXP(150, `RIDDLER TROPHY ${cnt}/20 — ${tr.label}`);
        this.speak(`Riddler trophy ${cnt} of 20 acquired.`);
        this.game.hud.showComms(
          'THE RIDDLER // HIJACKED FREQUENCY',
          this._riddlerQuotes[cnt % this._riddlerQuotes.length],
          6.2
        );
      }
    }
  }
}
