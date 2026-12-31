import * as THREE from 'three';
import { CONFIG } from './core/Config.js';
import { ProceduralTextures } from './rendering/ProceduralTextures.js';
import { AtmosphereSystem } from './rendering/AtmosphereSystem.js';
import { GothamCity } from './world/GothamCity.js';
import { BeachOceanSystem } from './world/BeachOceanSystem.js';
import { BatcaveAndAtlantis } from './world/BatcaveAndAtlantis.js';
import { CoastalMegaLandmarks } from './world/CoastalMegaLandmarks.js';
import { GothamAirshipAndConvoy } from './world/GothamAirshipAndConvoy.js';
import { WaterAndAirVehicles } from './world/WaterAndAirVehicles.js';
import { LivingGothamNPCs } from './world/LivingGothamNPCs.js';
import { DCCharactersManager } from './world/DCCharactersManager.js';
import { BatmobileSystem } from './world/BatmobileSystem.js';
import { VFXEnhancements } from './rendering/VFXEnhancements.js';
import { BatmanCharacter } from './character/BatmanCharacter.js';
import { PlayableRoster, HERO_ORDER, HERO_PROFILES } from './character/PlayableRoster.js';
import { PlayerController } from './character/PlayerController.js';
import { CombatAndAI } from './gameplay/CombatAndAI.js';
import { SuperAbilities } from './gameplay/SuperAbilities.js';
import { StreetCrimeSystem } from './gameplay/StreetCrimeSystem.js';
import { BattleRoyaleAndRanks } from './gameplay/BattleRoyaleAndRanks.js';
import { AerialAndOceanCombat } from './gameplay/AerialAndOceanCombat.js';
import { ChallengesAndUpgrades } from './gameplay/ChallengesAndUpgrades.js';
import { RiddlerAndSandbox } from './gameplay/RiddlerAndSandbox.js';
import { CinematicCamera } from './camera/CinematicCamera.js';
import { AudioEngine } from './audio/AudioEngine.js';
import { MissionSystem } from './gameplay/MissionSystem.js';
import { HUDController } from './ui/HUDController.js';
import { WorldMapAndGamepad } from './ui/WorldMapAndGamepad.js';

class BatmanGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.started = false;
    this.paused = false;
    this.elapsed = 0;
    this.fps = 60;
    this.fpsAccum = 0;
    this.fpsFrames = 0;

    this._initRendererAndScene();
    this._initSubsystems();
    this._bindUIEvents();

    // Expose safe debug hook for verification
    window.__BATMAN_GAME__ = this;

    // Start live animated Wayne Tower thunderstorm scene immediately behind the Title Screen!
    document.body.classList.add('cinematic-bars');
    document.getElementById('loading-status').textContent = 'LOADING ARMORED BATMAN 3D RIG & 4K PBR TEXTURES...';
    this.lastFrameTime = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _requestPointerLockSafe() {
    if (!this.canvas.requestPointerLock) return;
    try {
      const res = this.canvas.requestPointerLock();
      if (res && typeof res.catch === 'function') {
        res.catch(() => {});
      }
    } catch (_) {}
  }

  _initRendererAndScene() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(CONFIG.QUALITY.high.pixelRatio);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.15, 720);

    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.atmosphere.resize(w, h);
    });
  }

  _initSubsystems() {
    this.textures = new ProceduralTextures();
    this.audio = new AudioEngine();
    this.hud = new HUDController();
    this.atmosphere = new AtmosphereSystem(this.renderer, this.scene, this.camera, this.textures, 'high');
    this.city = new GothamCity(this.scene, this.textures);
    this.beachOcean = new BeachOceanSystem(this.scene, this.city, this.textures);
    this.city.beachOcean = this.beachOcean;
    this.secretWorlds = new BatcaveAndAtlantis(this.scene, this.city, this.beachOcean, this.audio, this.hud);
    this.npcs = new LivingGothamNPCs(this.scene, this.city);
    this.batman = new BatmanCharacter(this.scene, this.textures, () => {
      const el = document.getElementById('loading-status');
      if (el) el.textContent = 'ARMORED BATMAN RIG & GOTHAM ENGINE READY // CLICK PLAY TO ENTER';
    });
    this.cameraCtrl = new CinematicCamera(this.camera, this.canvas, this.city);
    this.dcChars = new DCCharactersManager(this.scene, this.city, this.audio, this.cameraCtrl, this.hud);
    this.roster = new PlayableRoster(this.scene, this.batman, this.dcChars, this.audio, this.hud);
    this.player = new PlayerController(this.city, this.roster, this.audio, this.cameraCtrl);
    this.combatAI = new CombatAndAI(this.scene, this.city, this.audio, this.cameraCtrl);
    this.combatAI.dcChars = this.dcChars;
    this.vfx = new VFXEnhancements(this.scene, this.city, this.audio, document.getElementById('markers-layer'));
    this.dcChars.combatAI = this.combatAI;
    this.dcChars.vfx = this.vfx;
    this.combatAI.vfx = this.vfx;
    this.superAbilities = new SuperAbilities(
      this.scene, this.city, this.combatAI, this.dcChars,
      this.audio, this.cameraCtrl, this.atmosphere, this.hud
    );
    this.superAbilities.vfx = this.vfx;
    this.batmobile = new BatmobileSystem(
      this.scene, this.city, this.combatAI, this.dcChars,
      this.audio, this.cameraCtrl, this.hud, this.vfx
    );
    this.vehicles = new WaterAndAirVehicles(
      this.scene, this.city, this.beachOcean, this.combatAI, this.dcChars,
      this.audio, this.cameraCtrl, this.hud, this.vfx
    );
    this.megaLandmarks = new CoastalMegaLandmarks(this.scene, this.city, this.audio, this.cameraCtrl, this.vfx);
    this.airshipConvoy = new GothamAirshipAndConvoy(
      this.scene, this.city, this.audio, this.cameraCtrl, this.atmosphere, this.hud, this.vfx
    );
    this.aerialCombat = new AerialAndOceanCombat(
      this.scene, this.city, this.beachOcean, this.audio, this.cameraCtrl, this.atmosphere, this.hud, this.vfx
    );
    this.streetCrimes = new StreetCrimeSystem(this.scene, this.city, this.combatAI, this.audio, this.hud);
    this.battleSystem = new BattleRoyaleAndRanks(
      this.scene, this.city, this.dcChars, this.combatAI,
      this.audio, this.cameraCtrl, this.atmosphere, this.hud, this.vfx
    );
    this.challenges = new ChallengesAndUpgrades(this);
    this.challenges.applyToPlayer();
    this.riddlerSandbox = new RiddlerAndSandbox(this);
    this.worldMap = new WorldMapAndGamepad(this);
    this.mission = new MissionSystem(this.scene, this.city, this.combatAI, this.audio, this.hud);

    // Wire cross-system combat, destructible props, aerial targets, Fuel Convoy & XP rewards!
    this.vehicles.aerialCombat = this.aerialCombat;
    this.vehicles.megaLandmarks = this.megaLandmarks;
    this.vehicles.airshipConvoy = this.airshipConvoy;
    this.batmobile.aerialCombat = this.aerialCombat;
    this.batmobile.megaLandmarks = this.megaLandmarks;
    this.batmobile.airshipConvoy = this.airshipConvoy;
    this.superAbilities.aerialCombat = this.aerialCombat;
    this.superAbilities.megaLandmarks = this.megaLandmarks;
    this.superAbilities.airshipConvoy = this.airshipConvoy;

    this.airshipConvoy.onConvoyDestroyed = () => {
      this.challenges.addXP(300, 'HIJACKED FUEL CONVOY DESTROYED');
      this.battleSystem.addSuperCharge(35 * this.challenges.getSuperMult());
      this.riddlerSandbox.speak('Black Mask fuel convoy destroyed.');
    };

    this.aerialCombat.onDroneDestroyed = (d) => {
      this.challenges.addXP(120, `${d.name} SHOT DOWN`);
      this.battleSystem.addSuperCharge(15 * this.challenges.getSuperMult());
      this.worldMap.rumble(0.7, 0.4, 180);
    };
    this.aerialCombat.onLeviathanDefeated = () => {
      this.challenges.addXP(600, 'ATLANTEAN LEVIATHAN DEFEATED');
      this.battleSystem.recordBossDefeated();
      this.npcs.triggerCelebrate();
    };
    this.dcChars.onBossEngaged = (boss) => {
      const hex = boss.auraHex ? `#${boss.auraHex.toString(16).padStart(6, '0')}` : '#ffd24c';
      this.aerialCombat.triggerBossIntro(boss.id, boss.name, boss.subtitle, hex);
      this.riddlerSandbox.speak(`Boss threat engaged: ${boss.name}.`);
    };
    this.dcChars.onBossDefeated = (boss) => {
      this.mission.onBossDefeated(boss);
      this.battleSystem.recordBossDefeated();
      this.challenges.addXP(600, `${boss.name} DEFEATED`);
      this.npcs.triggerCelebrate();
      this.worldMap.rumble(0.95, 0.7, 380);
    };

    this.roster.onCharacterChanged = (prof) => {
      this.hud.setActiveHeroProfile(prof);
      this.player.powerCooldowns = [0, 0, 0];
      this._refreshHeroSwitcherUI();
      if (this.player.state === 'fly' && !prof.canFly) {
        this.player.state = 'fall';
      }
    };

    this.dcChars.onLoaded = () => {
      this._populateHeroRosterUI();
      this._refreshHeroSwitcherUI();
    };

    // Wire cross-system callbacks
    this.atmosphere.onThunderCallback = (delay, intensity) => {
      this.audio.playThunder(delay, intensity);
      setTimeout(() => this.cameraCtrl.addShake(0.18 * intensity), delay * 1000);
    };

    this.roster.onFootstep = (vol) => {
      this.audio.playFootstep(vol);
      if (this.atmosphere.rainIntensity > 0.25 && this.vfx) {
        this.vfx.spawnWaterSplash(this.player.position, false);
      }
    };

    this.player.onHardLanding = (pos) => {
      if (this.vfx) this.vfx.spawnWaterSplash(pos, true);
    };

    this.player.onWaterSplash = (pos, heavy) => {
      if (this.vfx) this.vfx.spawnWaterSplash(pos, heavy);
    };

    this.city.onExplosion = (pos, radius, damage) => {
      this.audio.playExplosion();
      this.cameraCtrl.addShake(0.75);
      this.atmosphere.triggerImpactChroma(1.0);
      if (this.vfx) this.vfx.spawnScorchDecal(pos, 4.5, 0xff6218);
      this.combatAI.handleExplosionDamage(pos, radius, damage);
    };

    this.city.onJunctionDisabled = (disabled, total) => {
      this.audio.playObjectiveChime();
      this.mission.onJunctionProgress(disabled, total);
    };

    this.player.onToggleDetective = (enabled) => {
      this.atmosphere.setDetectiveVision(enabled);
      document.body.classList.toggle('detective-mode', enabled);
    };

    this.player.onThrowBatarang = (slotIndex = 0) => {
      this.superAbilities.trigger(this.player, this.camera, slotIndex);
    };

    this.player.onMeleeStrike = () => {
      this.combatAI.performMeleeStrike(this.player);
    };

    this.player.onCounter = () => {
      return this.combatAI.performCounter(this.player);
    };

    this.player.onPlayerDamaged = (_amt, _hp, attackerPos) => {
      this.hud.flashDamage(attackerPos, this.player.position, this.cameraCtrl.yaw);
      this.atmosphere.triggerImpactChroma(0.7);
      if (this.worldMap) this.worldMap.rumble(0.75, 0.45, 200);
    };

    this.player.onInteract = () => {
      // Priority 0: Board / Exit Drivable Harbor Speedboat at Gotham Pier!
      if (this.vehicles && this.vehicles.toggleBoat(this.player, this.roster)) return;
      // Priority 1: Silent or Ground Takedown
      const stealthTarget = this.combatAI.findStealthTakedownTarget(this.player.position);
      if (stealthTarget) {
        this.combatAI.performStealthTakedown(stealthTarget, this.player);
        this.battleSystem.addSuperCharge(22);
        return;
      }
      // Priority 2: Talk / Team-Up with nearby Justice League Hero!
      const nearAlly = this.dcChars.findNearestAlly(this.player.position, 4.8);
      if (nearAlly) {
        this.dcChars.interactWithAlly(nearAlly, this.player, this);
        return;
      }
      // Priority 3: Nearby interactable (Batcave Computer, Crime Alley beacon, Power Junction, Vault Terminal)
      const nearItem = this._findNearestInteractable();
      if (nearItem) {
        if (nearItem.id === 'batcave_computer') {
          this.secretWorlds.interactBatcaveComputer(this.player, this.battleSystem);
          this.challenges.toggleUpgradeModal(true);
          return;
        }
        if (nearItem.id === 'batsignal_switch') {
          this.airshipConvoy.toggleBatSignal();
          return;
        }
        this.mission.onInteractItem(nearItem);
      }
    };

    this.combatAI.onComboHit = (count, wasCounter) => {
      this.atmosphere.triggerImpactChroma(wasCounter ? 0.85 : 0.4);
      if (this.battleSystem) this.battleSystem.recordCombo(count);
      if (this.worldMap) this.worldMap.rumble(wasCounter ? 0.7 : 0.35, 0.25, 110);
    };

    this.combatAI.onFinisherTriggered = () => {
      this.atmosphere.triggerImpactChroma(1.0);
    };

    this.combatAI.onEnemyDefeated = (enemy) => {
      this.mission.onEnemyDefeated(enemy);
      if (this.challenges) this.challenges.addXP(35);
    };

    // Place Batman cleanly at initial spawn so intro shot frames him heroically with live cape!
    this.batman.update(0.016, 0, {
      position: this.player.position,
      yaw: this.player.yaw,
      velocity: this.player.velocity,
      state: 'idle',
      isCrouching: false,
      wind: this.atmosphere.wind,
      groundHeight: CONFIG.LANDMARKS.WAYNE_TOWER.height,
      wetness: 0.9,
      detectiveAmount: 0,
    });
    this._refreshHeroSwitcherUI();
  }

  _refreshHeroSwitcherUI() {
    const grid = document.getElementById('hero-switch-grid');
    if (!grid) return;
    grid.innerHTML = '';

    for (const id of HERO_ORDER) {
      const prof = HERO_PROFILES[id];
      const active = this.roster.activeId === id;
      const available = id === 'armored_batman' || (this.dcChars && this.dcChars.loaded);

      const card = document.createElement('button');
      card.className = 'hero-card' + (active ? ' active' : '');
      card.disabled = !available;
      card.innerHTML = `
        <div class="hero-card-top">
          <span class="hero-card-name" style="color:${prof.color}">${prof.name}</span>
          ${active ? '<span class="hero-active-pill">ACTIVE</span>' : ''}
        </div>
        <div class="hero-card-sub">${prof.subtitle}</div>
        <div class="hero-card-desc">
          <div><b>[Q]</b> ${prof.powers[0].name} — ${prof.powers[0].desc}</div>
          <div><b>[1]</b> ${prof.powers[1].name} — ${prof.powers[1].desc}</div>
          <div style="color:#ffd86b"><b>[2]</b> ${prof.powers[2].name} — ${prof.powers[2].desc}</div>
        </div>
        <div class="hero-card-tags">
          <span>${prof.canFly ? '3D FLIGHT' : (prof.canGlide ? 'GLIDE' : 'SUPER-SPEED')}</span>
          <span>3 UNIQUE POWERS</span>
        </div>
      `;
      card.addEventListener('click', () => {
        if (this.roster.switchTo(id, this.player.position)) {
          this.toggleHeroSwitchModal(false);
          if (this.started) this._requestPointerLockSafe();
        }
      });
      grid.appendChild(card);
    }
  }

  toggleHeroSwitchModal(forceState) {
    const modal = document.getElementById('hero-switch-modal');
    if (!modal) return;
    const isOpen = modal.classList.contains('open');
    const next = forceState !== undefined ? forceState : !isOpen;
    modal.classList.toggle('open', next);
    this.paused = next;
    if (next) {
      this._refreshHeroSwitcherUI();
      if (document.pointerLockElement) document.exitPointerLock();
    }
  }

  _populateHeroRosterUI() {
    const grid = document.getElementById('dc-roster-grid');
    if (!grid || !this.dcChars) return;
    grid.innerHTML = '';

    const entries = [
      {
        name: 'SECRET BATCAVE',
        sub: 'HIDDEN WATERFALL CAVERN & COMPUTER',
        color: '#48ffe0',
        pos: new THREE.Vector3(-114, 0.2, 122),
      },
      {
        name: 'SUNKEN ATLANTIS',
        sub: 'UNDERWATER RUINS // TRIDENT RELIC',
        color: '#38ffe4',
        pos: new THREE.Vector3(24, -2.5, 208),
      },
      {
        name: 'GOTHAM BAY BEACH',
        sub: 'WATERFRONT // SANDY BEACH & PIER',
        color: '#48e6ff',
        pos: new THREE.Vector3(6, 0.2, 134),
      },
      {
        name: 'GOTHAM LIGHTHOUSE',
        sub: 'COASTAL CLIFF // ATLANTIC OVERLOOK',
        color: '#ffe088',
        pos: new THREE.Vector3(-74, 0.2, 146),
      },
      ...this.dcChars.allies.map((a) => ({
        name: a.name,
        sub: a.title,
        color: a.colorHex,
        pos: a.pos,
      })),
    ];
    const bossLocations = {
      blackadam: 'BOSS ARENA // FALCONE DOCKS',
      doomsday: 'BOSS ARENA // ACE CHEMICALS',
      doctordoom: 'BOSS ARENA // MIDTOWN PLAZA',
    };
    if (this.dcChars.bosses) {
      for (const b of this.dcChars.bosses) {
        const hexCss = b.auraHex ? `#${b.auraHex.toString(16).padStart(6, '0')}` : '#ffcc38';
        entries.push({
          name: b.name,
          sub: bossLocations[b.id] || `WORLD BOSS // ${b.subtitle}`,
          color: hexCss,
          pos: b.homePos,
        });
      }
    }

    for (const ent of entries) {
      const btn = document.createElement('button');
      btn.className = 'roster-btn';
      btn.innerHTML = `<span class="roster-name" style="color:${ent.color}">${ent.name}</span><span class="roster-sub">${ent.sub}</span>`;
      btn.addEventListener('click', () => {
        const dropY = this.city.getGroundHeight(ent.pos.x + 2.8, ent.pos.z + 2.8, ent.pos.y + 8) + 0.15;
        this.player.position.set(ent.pos.x + 2.8, Math.max(dropY, ent.pos.y - 1.2), ent.pos.z + 2.8);
        this.player.velocity.set(0, 0, 0);
        this.player.state = 'idle';
        this.player.grounded = true;
        this.player.activeGrapple = null;
        this.togglePauseModal(false);
        this.hud.showBanner(`DEPLOYED NEAR ${ent.name}`);
        this._requestPointerLockSafe();
      });
      grid.appendChild(btn);
    }
  }

  _findNearestInteractable() {
    let best = null;
    let bestDist = 4.2;
    for (const it of this.city.interactables) {
      if (!it.active || it.completed) continue;
      const d = it.pos.distanceTo(this.player.position);
      if (d < bestDist) {
        bestDist = d;
        best = it;
      }
    }
    return best;
  }

  startGame() {
    if (this.started) return;
    this.started = true;
    this.audio.init();

    document.getElementById('title-screen').classList.add('hidden');
    document.body.classList.remove('cinematic-bars');
    this.hud.showHUD(true);
    this.cameraCtrl.startGameplay();
    this.mission.startMission();
    this.player.locked = true;

    // Trigger dramatic opening lightning flash over Gotham
    this.atmosphere.triggerLightning(true);

    // Request pointer lock cleanly for AAA mouse look (handles Promise rejection gracefully)
    this._requestPointerLockSafe();
  }

  togglePauseModal(forceState) {
    const modal = document.getElementById('pause-modal');
    const shouldOpen = forceState !== undefined ? forceState : !this.paused;
    this.paused = shouldOpen;
    if (shouldOpen) {
      document.getElementById('rng-time').value = this.atmosphere.timeOfDay.toFixed(2);
      document.getElementById('rng-rain').value = this.atmosphere.rainIntensity.toFixed(2);
    }
    modal.classList.toggle('open', shouldOpen);
    if (shouldOpen && document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  _bindUIEvents() {
    const btnPlay = document.getElementById('btn-play');
    const btnControlsTitle = document.getElementById('btn-controls-title');
    const btnResume = document.getElementById('btn-resume');
    const btnRespawn = document.getElementById('btn-respawn');
    const btnContinueRoam = document.getElementById('btn-continue-roam');
    const btnReplayMission = document.getElementById('btn-replay-mission');
    const btnCloseSwitcher = document.getElementById('btn-close-switcher');

    if (btnCloseSwitcher) {
      btnCloseSwitcher.addEventListener('click', () => {
        this.toggleHeroSwitchModal(false);
        if (this.started) this._requestPointerLockSafe();
      });
    }

    btnPlay.addEventListener('click', () => this.startGame());
    btnControlsTitle.addEventListener('click', () => {
      document.getElementById('pause-modal').classList.add('open');
    });
    btnResume.addEventListener('click', () => {
      this.togglePauseModal(false);
      if (this.started) this._requestPointerLockSafe();
    });
    btnRespawn.addEventListener('click', () => {
      this.player.resetToWayneTower();
      this.togglePauseModal(false);
    });
    btnContinueRoam.addEventListener('click', () => {
      document.getElementById('mission-complete-modal').classList.remove('open');
      this._requestPointerLockSafe();
    });
    btnReplayMission.addEventListener('click', () => window.location.reload());

    // Graphics Quality, Rain, Day/Night & Audio settings
    document.getElementById('sel-quality').addEventListener('change', (e) => {
      this.atmosphere.setQuality(e.target.value);
    });
    document.getElementById('rng-rain').addEventListener('input', (e) => {
      this.atmosphere.rainIntensity = parseFloat(e.target.value);
    });
    document.getElementById('rng-time').addEventListener('input', (e) => {
      this.atmosphere.timeOfDay = parseFloat(e.target.value);
    });
    document.getElementById('rng-volume').addEventListener('input', (e) => {
      this.audio.setVolume(parseFloat(e.target.value));
    });

    // Pointer lock & combat mouse input on canvas
    this.canvas.addEventListener('mousedown', (e) => {
      if (!this.started || this.paused) return;
      this.audio.init();
      if (document.pointerLockElement !== this.canvas && e.button === 0) {
        this._requestPointerLockSafe();
      }
      if (this.batmobile && this.batmobile.driving && e.button === 0) {
        this.batmobile.fireRiotCannon(this.camera);
        return;
      }
      if (this.vehicles && this.vehicles.batwing.piloting && e.button === 0) {
        this.vehicles.fireBatwingMissiles(this.camera);
        return;
      }
      this.player.handleMouseAction(e.button);
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.canvas;
      this.hud.setPointerHint(locked);
    });

    // Global utility hotkeys (H / Tab for Controls/Settings, T to advance Time of Day, P for Wide Skyline cam, M for Audio Mute)
    window.addEventListener('keydown', (e) => {
      if (!this.started) {
        if (e.code === 'Enter') this.startGame();
        return;
      }
      if (e.code === 'KeyH') {
        e.preventDefault();
        this.toggleHeroSwitchModal(false);
        if (this.worldMap) this.worldMap.toggle(false);
        this.togglePauseModal();
      } else if (e.code === 'Tab') {
        e.preventDefault();
        this.toggleHeroSwitchModal(false);
        this.togglePauseModal(false);
        if (this.worldMap) this.worldMap.toggle();
      } else if (e.code === 'KeyB') {
        e.preventDefault();
        this.togglePauseModal(false);
        this.toggleHeroSwitchModal();
      } else if (e.code === 'KeyN') {
        this.roster.cycleNext(this.player.position, 1);
      } else if (e.code === 'KeyG') {
        // Tag-team instant switch into the nearest Justice League Hero standing next to you!
        const nearAlly = this.dcChars.findNearestAlly(this.player.position, 6.5);
        if (nearAlly) {
          this.roster.switchTo(nearAlly.id, this.player.position);
        } else {
          this.roster.cycleNext(this.player.position, 1);
        }
      } else if (e.code === 'KeyT') {
        this.atmosphere.timeOfDay = (this.atmosphere.timeOfDay + 0.25) % 1.0;
        document.getElementById('rng-time').value = this.atmosphere.timeOfDay.toFixed(2);
        this.hud.showBanner(`GOTHAM TIME // ${this.atmosphere.getTimeOfDayLabel()}`);
      } else if (e.code === 'KeyP') {
        this.cameraCtrl.toggleWideSkyline();
        this.hud.showBanner(this.cameraCtrl.wideMode ? 'WIDE SKYLINE CAMERA' : 'STANDARD CAMERA');
      } else if (e.code === 'KeyM') {
        const muted = this.audio.toggleMute();
        this.hud.showBanner(muted ? 'AUDIO MUTED' : 'AUDIO ENABLED');
      } else if (e.code === 'KeyK') {
        if (!this.cameraCtrl.photoMode && this.batmobile) {
          this.batmobile.toggleOrSummon(this.player, this.roster);
        }
      } else if (e.code === 'KeyU') {
        if (!this.cameraCtrl.photoMode && this.dcChars) {
          this.dcChars.callAllyBackup(this.player.position);
        }
      } else if (e.code === 'KeyJ') {
        if (!this.cameraCtrl.photoMode && this.streetCrimes) {
          this.streetCrimes.dispatchNow(this.player.position);
        }
      } else if (e.code === 'KeyO') {
        const active = this.cameraCtrl.togglePhotoMode();
        this.hud.setPhotoMode(active);
        this.hud.showBanner(active ? 'PHOTO MODE ACTIVE // TIME FROZEN' : 'PHOTO MODE EXITED');
      } else if (e.code === 'F9' && this.cameraCtrl.photoMode) {
        e.preventDefault();
        this.atmosphere.render();
        const link = document.createElement('a');
        link.download = `gotham_photo_${Date.now()}.png`;
        link.href = this.canvas.toDataURL('image/png');
        link.click();
        this.hud.showBanner('PHOTO SAVED TO DOWNLOADS!');
      } else if (e.code === 'KeyY') {
        if (!this.cameraCtrl.photoMode && this.vehicles) {
          this.vehicles.toggleBatwing(this.player, this.roster, this.batmobile);
        }
      } else if (e.code === 'KeyI') {
        if (!this.cameraCtrl.photoMode && this.battleSystem) {
          this.battleSystem.toggleSuperheroWar(this.player);
        }
      } else if (e.code === 'KeyZ') {
        const label = this.atmosphere.cycleWeatherPreset();
        this.hud.showBanner(`WEATHER // ${label}`);
      } else if (e.code === 'Digit3') {
        if (!this.cameraCtrl.photoMode && this.battleSystem) {
          this.battleSystem.triggerSuperFinisher(this.player);
        }
      } else if (e.code === 'Digit4') {
        if (!this.cameraCtrl.photoMode && this.challenges) this.challenges.startSkyRingRace();
      } else if (e.code === 'Digit5') {
        if (!this.cameraCtrl.photoMode && this.challenges) this.challenges.startBatmobileTrial();
      } else if (e.code === 'Digit6') {
        if (this.challenges) {
          this.togglePauseModal(false);
          this.toggleHeroSwitchModal(false);
          if (this.worldMap) this.worldMap.toggle(false);
          this.challenges.toggleUpgradeModal();
        }
      } else if (e.code === 'Digit7') {
        if (!this.cameraCtrl.photoMode && this.aerialCombat) {
          this.aerialCombat.spawnInvasionWave(this.player.position, 6);
        }
      } else if (e.code === 'Digit8') {
        if (this.riddlerSandbox) {
          this.togglePauseModal(false);
          this.toggleHeroSwitchModal(false);
          if (this.worldMap) this.worldMap.toggle(false);
          if (this.challenges) this.challenges.toggleUpgradeModal(false);
          this.riddlerSandbox.toggleSandboxModal();
        }
      } else if (e.code === 'F1') {
        e.preventDefault();
        const on = this.cameraCtrl.toggleCockpitView();
        this.hud.showBanner(on ? 'FIRST-PERSON COCKPIT HUD ENABLED' : 'THIRD-PERSON CAMERA RESTORED');
      } else if (e.code === 'F2') {
        e.preventDefault();
        const dr = document.getElementById('hotkey-drawer');
        if (dr) dr.classList.toggle('hidden');
      } else if (e.code === 'KeyL') {
        this.atmosphere.triggerLightning(true);
      }
    });
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));

    const realDt = Math.min((now - this.lastFrameTime) / 1000, 0.05);
    this.lastFrameTime = now;

    // FPS tracking
    this.fpsAccum += realDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.45) {
      this.fps = this.fpsFrames / this.fpsAccum;
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (this.paused) {
      this.atmosphere.render();
      return;
    }

    // Photo Mode ([O]): Freezes world time completely while letting you fly free camera!
    if (this.cameraCtrl.photoMode) {
      this.cameraCtrl.updatePhotoCamera(realDt);
      this.atmosphere.render();
      return;
    }

    // Slow-motion finishing move, Speed Force Time Blitz, Matrix Sandbox Mode, OR Arkham Micro Hit-Stop!
    const inHitStop = this.vfx && this.vfx.hitStopTimer > 0;
    const inFinisherSlowMo = this.combatAI.slowMoTimer > 0;
    const inSpeedBlitz = this.superAbilities && this.superAbilities.isSpeedBlitzActive();
    const inMatrix = this.riddlerSandbox && this.riddlerSandbox.mods.matrixSlowMo;
    const worldScale = inHitStop ? 0.04 : (inFinisherSlowMo ? 0.24 : (inSpeedBlitz ? 0.22 : (inMatrix ? 0.35 : 1.0)));
    const dt = realDt * worldScale;
    const playerDt = inHitStop ? realDt * 0.04 : (inSpeedBlitz ? realDt * 1.15 : dt);
    this.elapsed += dt;

    this.atmosphere.setSlowMo(inFinisherSlowMo ? 1.0 : (inSpeedBlitz ? 0.65 : 0.0));
    document.body.classList.toggle('cinematic-bars', !this.started || inFinisherSlowMo);

    let groundY = this.city.getGroundHeight(this.player.position.x, this.player.position.z, this.player.position.y + 0.5);

    if (this.started) {
      if (this.worldMap) this.worldMap.pollGamepad(realDt);
      this.player.speedBuffMult = (this.dcChars ? this.dcChars.buffs.speedMult : 1.0) * (inSpeedBlitz ? 1.35 : 1.0);
      const stepRes = this.player.update(playerDt, realDt, this.camera, this.combatAI);
      groundY = stepRes.groundY;
      // Sync Wayne-Tech XP Upgrades & Sandbox Modifiers live!
      const turboM = this.challenges.getTurboMult();
      this.batmobile.turboMult = turboM;
      this.vehicles.turboMult = turboM;
      this.player.cooldownMult = this.challenges.getCooldownMult();
      this.player.gravityScale = (this.riddlerSandbox && this.riddlerSandbox.mods.lowGravity) ? 0.38 : 1.0;
      if (this.dcChars && this.dcChars.buffs.damageTimer <= 0) {
        this.dcChars.buffs.damageMult = this.challenges.getDamageMult();
      }

      this.batmobile.update(dt, this.elapsed, this.player, this.roster, this.camera);
      this.vehicles.update(dt, this.elapsed, this.player, this.roster, this.camera);
      this.megaLandmarks.update(dt, this.elapsed, this.player, this.batmobile);
      this.airshipConvoy.update(dt, this.elapsed, this.player, this.batmobile);
      this.aerialCombat.update(dt, realDt, this.elapsed, this.player, this.camera, this.vehicles);
      this.challenges.update(dt, this.elapsed, this.player);
      this.riddlerSandbox.update(dt, this.elapsed, this.player, this.atmosphere.detectiveAmount);
      this.combatAI.update(dt, realDt, this.elapsed, this.player, this.atmosphere.detectiveAmount);
      this.superAbilities.update(dt, realDt, this.player);
      this.dcChars.update(dt, this.elapsed, this.player, this.atmosphere.detectiveAmount, this.atmosphere);
      const prevCrimes = this.streetCrimes.crimesStopped;
      this.streetCrimes.update(dt, this.elapsed, this.player);
      if (this.streetCrimes.crimesStopped > prevCrimes) {
        this.battleSystem.recordCrimeStopped();
        this.challenges.addXP(220, 'GOTHAM STREET CRIME STOPPED');
        this.npcs.triggerCelebrate();
      }
      this.battleSystem.update(dt, this.elapsed, this.player);
      this.secretWorlds.update(dt, this.elapsed, this.player, this.dcChars, this.battleSystem);
      this.npcs.update(dt, this.elapsed, this.player, this.combatAI, this.dcChars);
      this.mission.update(dt, this.elapsed, this.player.position);

      // Clear custom GPS waypoint once reached!
      if (this.worldMap && this.worldMap.customWaypoint && this.player.position.distanceTo(this.worldMap.customWaypoint) < 12) {
        this.worldMap.customWaypoint = null;
        this.hud.showBanner('GPS WAYPOINT REACHED!');
      }

      // Underwater turquoise camera immersion!
      const camSubmerged = this.beachOcean && this.camera.position.z > 152 &&
        this.camera.position.y < this.beachOcean.getWaveHeight(this.camera.position.x, this.camera.position.z, this.elapsed);
      this.atmosphere.setUnderwater(!!camSubmerged || this.player.isUnderwater);

      // Update Context Action Prompt
      const stealthTarget = this.combatAI.findStealthTakedownTarget(this.player.position);
      const nearAlly = this.dcChars.findNearestAlly(this.player.position, 4.8);
      const nearBatmobile = !this.batmobile.driving && !this.vehicles.isPilotingAny() && this.batmobile.pos.distanceTo(this.player.position) < 6.5;
      const nearBoat = !this.vehicles.boat.piloting && !this.batmobile.driving && this.vehicles.boat.pos.distanceTo(this.player.position) < 8.5;
      if (this.vehicles.batwing.piloting) {
        this.hud.setContextPrompt('[W/S] THRUST  |  [A/D] BANK  |  [SHIFT] MACH AFTERBURNER  |  [LMB/Q] MISSILES  |  [SPACE] SKY-EJECT');
      } else if (this.vehicles.boat.piloting) {
        this.hud.setContextPrompt('[W/A/S/D] PILOT SPEEDBOAT  |  [SHIFT] HYDRO-BOOST  |  [E] EXIT BOAT');
      } else if (this.batmobile.driving) {
        this.hud.setContextPrompt('[W/A/S/D] DRIVE  |  [SHIFT] AFTERBURNER  |  [LMB/Q] 60MM CANNON  |  [SPACE] EJECT GLIDE  |  [K] EXIT');
      } else if (nearBoat) {
        this.hud.setContextPrompt('[E] BOARD WAYNE-TECH HARBOR SPEEDBOAT');
      } else if (stealthTarget) {
        const label = stealthTarget.kind === 'ground' ? 'GROUND TAKEDOWN' : 'SILENT TAKEDOWN';
        this.hud.setContextPrompt(`[E] ${label} — ${stealthTarget.enemy.name}`);
      } else if (nearBatmobile) {
        this.hud.setContextPrompt('[K] ENTER BvS BATMOBILE   |   [Y] SUMMON BATWING JET');
      } else if (nearAlly) {
        this.hud.setContextPrompt(`[E] TALK TO ${nearAlly.name}   |   [G] SWITCH TO ${nearAlly.name}`);
      } else {
        const nearIt = this._findNearestInteractable();
        if (nearIt) {
          this.hud.setContextPrompt(nearIt.label);
        } else if (this.player.state === 'swim') {
          this.hud.setContextPrompt(this.player.isUnderwater
            ? '[W/A/S/D] EXPLORE ATLANTIS  |  [SPACE] SWIM UP  |  FIND GOLDEN TRIDENT RELIC'
            : '[W/A/S/D] SWIM  |  [C] DIVE TO ATLANTIS  |  [SHIFT] FAST SWIM  |  [SPACE] BREACH / FLY');
        } else if (this.player.state === 'fly') {
          this.hud.setContextPrompt('[W/A/S/D] FLY  |  [SHIFT] SUPERSONIC MACH  |  [SPACE] UP  |  [C] DOWN  |  [X] LAND');
        } else if (this.player.state === 'grapple') {
          this.hud.setContextPrompt('[SPACE] GRAPNEL BOOST LAUNCH');
        } else if (this.player.state === 'glide') {
          this.hud.setContextPrompt('[W/SHIFT] DIVE  |  [S] PULL UP  |  [K] BATMOBILE  |  [Y] BATWING  |  [SPACE] DROP');
        } else {
          this.hud.setContextPrompt('');
        }
      }
    } else if (this.dcChars && this.dcChars.loaded) {
      // Animate Superman & Wayne Tower Armory live even behind the Title Screen!
      this.dcChars.update(dt, this.elapsed, this.player, 0, this.atmosphere);
    }

    // Update active Playable Hero skeletal animation (skip while inside vehicle cockpit)
    if (!this.batmobile.driving && !this.vehicles.isPilotingAny()) {
      this.roster.update(playerDt, this.elapsed, {
        position: this.player.position,
        yaw: this.player.yaw,
        velocity: this.player.velocity,
        state: this.started ? this.player.state : 'idle',
        isCrouching: this.player.isCrouching,
        bank: this.player.glideBank,
        pitch: this.player.glidePitch,
        wind: this.atmosphere.wind,
        groundHeight: groundY,
        wetness: this.atmosphere.rainIntensity,
        detectiveAmount: this.atmosphere.detectiveAmount,
      });
    }

    // Update City dynamic traffic, neon flicker, debris & Detective Vision highlights
    this.city.update(dt, this.elapsed, this.player.position, this.atmosphere.detectiveAmount);

    // Update Gotham Bay Beach, Animated GLSL Atlantic Ocean Waves, Lighthouse & Bonfire!
    if (this.beachOcean) {
      this.beachOcean.update(dt, this.elapsed, this.atmosphere);
    }

    // Update Next-Gen VFX (Wet Puddles, Wind Debris, Supersonic Mach Cone, Hologram, Scorch Decals, Damage Popups)
    this.vfx.update(dt, realDt, this.elapsed, this.player, this.camera, this.atmosphere);

    // Update Cinematic Camera
    const inBossFight = this.dcChars && this.dcChars.isBossActive();
    const inCombat = this.combatAI.isPlayerInCombat() || inBossFight;
    this.cameraCtrl.update(realDt, this.elapsed, this.player, inCombat);

    // Update Sky, Volumetric Fog, Rain, Puddle Ripples, Lightning & Post-Processing
    this.atmosphere.update(
      dt,
      realDt,
      this.player.position,
      (x, z, maxY) => this.city.getGroundHeight(x, z, maxY)
    );

    // Update 3-Tier Adaptive Zimmer Score & Spatial Gotham Audio (including Ocean Surf!)
    const chopperDist = (this.city.policeChopper && this.city.policeChopper.group)
      ? this.city.policeChopper.group.position.distanceTo(this.player.position)
      : 999;
    const oceanProximity = THREE.MathUtils.clamp((this.player.position.z - 88) / 72, 0, 1);
    this.audio.update(realDt, {
      altitude: this.player.position.y,
      speed: this.player.velocity.length(),
      rainIntensity: this.atmosphere.rainIntensity,
      inCombat,
      inBossFight,
      isGliding: this.player.state === 'glide' || this.player.state === 'fly' || this.player.position.y > 40,
      chopperDist,
      oceanProximity,
    });

    // Update HUD & Tactical Minimap
    if (this.started) {
      this.hud.update(realDt, {
        player: this.player,
        camera: this.camera,
        cameraYaw: this.cameraCtrl.yaw,
        city: this.city,
        combatAI: this.combatAI,
        dcChars: this.dcChars,
        mission: this.mission,
        atmosphere: this.atmosphere,
        batmobile: this.batmobile,
        streetCrimes: this.streetCrimes,
        battleSystem: this.battleSystem,
        worldMap: this.worldMap,
        aerialCombat: this.aerialCombat,
        cameraCtrl: this.cameraCtrl,
        vehicles: this.vehicles,
        riddlerSandbox: this.riddlerSandbox,
        challenges: this.challenges,
        airshipConvoy: this.airshipConvoy,
        fps: this.fps,
      });
    }

    // Render full post-processed AAA frame
    this.atmosphere.render();
  }
}

new BatmanGame();
