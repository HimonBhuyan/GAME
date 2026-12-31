import * as THREE from 'three';

const UPGRADE_SAVE_KEY = 'batman_gotham_xp_upgrades_v1';

/**
 * TIMED GOTHAM STUNT CHALLENGES + PERSISTENT WAYNE-TECH XP UPGRADE BENCH!
 * - [4] GOTHAM SKY-RING FLIGHT RACE (10 giant neon sky rings weaving Wayne Tower -> Lighthouse -> under Suspension Bridge -> Pier!)
 * - [5] BvS BATMOBILE MIDNIGHT BEACH DRIFT TIME-TRIAL (8 neon checkpoint arches from Wayne Plaza -> Crime Alley -> Gotham Pier!)
 * - [6] WAYNE-TECH XP UPGRADE BENCH (Spend earned Gotham XP on 5 permanent skill tiers saved in localStorage!)
 */
export class ChallengesAndUpgrades {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.activeRace = null;
    this.ringMeshes = [];
    this.modalOpen = false;

    this.data = this._loadData();
    this._bindUpgradeModal();
  }

  _loadData() {
    const def = {
      xp: 350, // Starter Wayne-Tech tactical XP so player can test an upgrade immediately!
      levels: { damage: 0, armor: 0, cooldown: 0, turbo: 0, superRate: 0 },
      bestSkyTime: null,
      bestDriveTime: null,
    };
    try {
      const raw = localStorage.getItem(UPGRADE_SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return { ...def, ...parsed, levels: { ...def.levels, ...(parsed.levels || {}) } };
      }
    } catch (_) {}
    return def;
  }

  saveData() {
    try { localStorage.setItem(UPGRADE_SAVE_KEY, JSON.stringify(this.data)); } catch (_) {}
  }

  addXP(amount, reason = '') {
    this.data.xp += Math.round(amount);
    this.saveData();
    if (reason && this.game.hud) {
      this.game.hud.showBanner(`+${Math.round(amount)} XP // ${reason} (TOTAL: ${this.data.xp} XP)`, 2.8);
    }
    if (this.modalOpen) this.renderUpgradeUI();
  }

  getDamageMult()   { return 1.0 + this.data.levels.damage * 0.15; }
  getMaxArmor()     { return 100 + this.data.levels.armor * 25; }
  getCooldownMult() { return Math.max(0.45, 1.0 - this.data.levels.cooldown * 0.10); }
  getTurboMult()    { return 1.0 + this.data.levels.turbo * 0.10; }
  getSuperMult()    { return 1.0 + this.data.levels.superRate * 0.20; }

  applyToPlayer() {
    const p = this.game.player;
    if (!p) return;
    const prevMax = p.maxHealth;
    p.maxHealth = this.getMaxArmor();
    if (p.maxHealth > prevMax) p.health = Math.min(p.maxHealth, p.health + (p.maxHealth - prevMax));
  }

  _bindUpgradeModal() {
    const btnClose = document.getElementById('btn-close-upgrades');
    if (btnClose) btnClose.addEventListener('click', () => this.toggleUpgradeModal(false));
  }

  toggleUpgradeModal(forceState) {
    const modal = document.getElementById('upgrade-modal');
    if (!modal) return false;
    this.modalOpen = forceState !== undefined ? forceState : !this.modalOpen;
    modal.classList.toggle('open', this.modalOpen);
    this.game.paused = this.modalOpen;
    if (this.modalOpen) {
      if (document.pointerLockElement) document.exitPointerLock();
      this.renderUpgradeUI();
    } else if (this.game.started) {
      this.game._requestPointerLockSafe();
    }
    return this.modalOpen;
  }

  renderUpgradeUI() {
    const xpEl = document.getElementById('upgrade-xp-val');
    const grid = document.getElementById('upgrade-grid');
    if (xpEl) xpEl.textContent = `${this.data.xp} GOTHAM XP`;
    if (!grid) return;

    const specs = [
      { key: 'damage',    name: 'COMBAT GAUNTLETS',    desc: '+15% Melee & Superpower Damage per rank',  val: `+${this.data.levels.damage * 15}%` },
      { key: 'armor',     name: 'CARBON-KEVLAR ARMOR', desc: '+25 Max Suit Armor Health per rank',       val: `${this.getMaxArmor()} HP` },
      { key: 'cooldown',  name: 'WAYNE CAPACITOR',     desc: '-10% Superpower Cooldown Time per rank',   val: `-${this.data.levels.cooldown * 10}%` },
      { key: 'turbo',     name: 'TURBINE AFTERBURNER', desc: '+10% Batmobile, Flying Fox & Boat Speed',  val: `+${this.data.levels.turbo * 10}%` },
      { key: 'superRate', name: 'ADRENALINE SURGE',    desc: '+20% Faster Super-Meter [3] Charge Rate',  val: `+${this.data.levels.superRate * 20}%` },
    ];

    grid.innerHTML = '';
    for (const s of specs) {
      const lvl = this.data.levels[s.key] || 0;
      const maxed = lvl >= 5;
      const cost = 150 + lvl * 120;
      const canBuy = !maxed && this.data.xp >= cost;

      const card = document.createElement('div');
      card.className = 'upgrade-card';
      card.innerHTML = `
        <div class="upgrade-top">
          <span class="upgrade-name">${s.name}</span>
          <span class="upgrade-lvl">RANK ${lvl} / 5 (${s.val})</span>
        </div>
        <div class="upgrade-desc">${s.desc}</div>
        <button class="btn-secondary upgrade-buy" ${canBuy ? '' : 'disabled'}>
          ${maxed ? 'MAXED OUT' : `UPGRADE (${cost} XP)`}
        </button>
      `;
      const btn = card.querySelector('button');
      if (canBuy) {
        btn.addEventListener('click', () => {
          this.data.xp -= cost;
          this.data.levels[s.key]++;
          this.saveData();
          this.applyToPlayer();
          this.game.audio.playObjectiveChime();
          this.renderUpgradeUI();
        });
      }
      grid.appendChild(card);
    }
  }

  _clearRaceMeshes() {
    for (const m of this.ringMeshes) this.root.remove(m);
    this.ringMeshes = [];
  }

  /**
   * [4] GOTHAM SKY-RING FLIGHT RACE (Flying Fox Batwing or Superman / Flying Heroes!)
   */
  startSkyRingRace() {
    this._clearRaceMeshes();
    const g = this.game;

    const checkpoints = [
      new THREE.Vector3(0, 66, -54),
      new THREE.Vector3(0, 54, -8),
      new THREE.Vector3(-42, 46, 36),
      new THREE.Vector3(-82, 38, 112),
      new THREE.Vector3(-86, 34, 156), // Over Gotham Lighthouse!
      new THREE.Vector3(-24, 24, 178),
      new THREE.Vector3(44, 18, 178),
      new THREE.Vector3(148, 6.2, 178), // Sweeps LOW right UNDER the Suspension Bridge arch!
      new THREE.Vector3(96, 22, 140),
      new THREE.Vector3(0, 14, 155),   // Finish over Gotham Pier!
    ];

    // If on foot, auto-launch into Flying Fox Batwing above Wayne Tower so race starts seamlessly!
    if (g.player.state !== 'batwing' && g.player.state !== 'fly') {
      if (g.batmobile && g.batmobile.driving) g.batmobile.toggleOrSummon(g.player, g.roster);
      g.player.position.set(0, 72, -82);
      g.player.yaw = 0;
      g.vehicles.batwing.pos.set(0, 72, -82);
      g.vehicles.batwing.yaw = 0;
      g.vehicles.toggleBatwing(g.player, g.roster, g.batmobile);
    }

    this._buildRaceTrack('sky', 'GOTHAM SKY-RING RACE', checkpoints, 0x38e2ff, 6.2, 10.5);
  }

  /**
   * [5] BvS BATMOBILE MIDNIGHT BEACH DRIFT TIME-TRIAL!
   */
  startBatmobileTrial() {
    this._clearRaceMeshes();
    const g = this.game;

    const checkpoints = [
      new THREE.Vector3(0, 1.5, -36),
      new THREE.Vector3(0, 1.5, 4),
      new THREE.Vector3(0, 1.5, 48),
      new THREE.Vector3(0, 1.5, 92),
      new THREE.Vector3(0, 1.5, 114), // Down Gotham Seawall onto Pier!
      new THREE.Vector3(0, 2.5, 148),
      new THREE.Vector3(0, 2.5, 184), // Pier Turnaround / Beach Sprint Finish!
    ];

    // Auto-seat player into the real BvS Batmobile at Wayne Plaza Start Line!
    if (g.vehicles && g.vehicles.isPilotingAny()) {
      if (g.vehicles.batwing.piloting) g.vehicles.toggleBatwing(g.player, g.roster, g.batmobile);
      if (g.vehicles.boat.piloting) g.vehicles.toggleBoat(g.player, g.roster);
    }
    g.batmobile.pos.set(0, 0.1, -64);
    g.batmobile.yaw = 0;
    g.batmobile.speed = 0;
    g.player.position.set(0, 0.2, -62);
    if (!g.batmobile.driving) g.batmobile._enterBatmobile(g.player, g.roster);

    this._buildRaceTrack('drive', 'BATMOBILE BEACH DRIFT TRIAL', checkpoints, 0xffb838, 5.4, 8.8);
  }

  _buildRaceTrack(kind, title, points, hex, ringRadius, hitRadius) {
    for (let i = 0; i < points.length; i++) {
      const mesh = new THREE.Mesh(
        new THREE.TorusGeometry(ringRadius, 0.32, 10, 32),
        new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: i === 0 ? 0.95 : 0.32, blending: THREE.AdditiveBlending })
      );
      mesh.position.copy(points[i]);
      if (i < points.length - 1) mesh.lookAt(points[i + 1]);
      this.root.add(mesh);
      this.ringMeshes.push(mesh);
    }

    this.activeRace = {
      kind,
      title,
      points,
      idx: 0,
      time: 0,
      hitRadius,
    };

    this.game.audio.playObjectiveChime();
    this.game.hud.showBanner(`🏁 ${title} STARTED — HIT ALL ${points.length} NEON GATES!`, 3.6);
  }

  update(dt, time, player) {
    if (!this.activeRace) return;
    const r = this.activeRace;
    r.time += dt;

    // Spin & pulse the active target gate brightly!
    for (let i = 0; i < this.ringMeshes.length; i++) {
      const m = this.ringMeshes[i];
      if (i < r.idx) {
        m.visible = false;
      } else if (i === r.idx) {
        m.visible = true;
        m.scale.setScalar(1 + Math.sin(time * 7) * 0.08);
        m.material.opacity = 0.96;
      } else {
        m.visible = true;
        m.material.opacity = 0.25;
      }
    }

    const target = r.points[r.idx];
    if (player.position.distanceTo(target) < r.hitRadius) {
      r.idx++;
      this.game.audio.playObjectiveChime();
      if (r.idx >= r.points.length) {
        const finalTime = r.time.toFixed(1);
        const bestKey = r.kind === 'sky' ? 'bestSkyTime' : 'bestDriveTime';
        const prevBest = this.data[bestKey];
        const isRecord = !prevBest || r.time < prevBest;
        if (isRecord) this.data[bestKey] = +finalTime;
        this.saveData();
        this._clearRaceMeshes();
        this.activeRace = null;
        this.addXP(450, `${r.title} COMPLETE (${finalTime}s${isRecord ? ' NEW RECORD!' : ''})`);
      } else {
        this.game.hud.showBanner(`GATE ${r.idx} / ${r.points.length} — ${r.time.toFixed(1)}s`, 1.4);
      }
    }
  }
}
