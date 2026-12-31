import * as THREE from 'three';

/**
 * Drives the AAA Arkham-inspired HUD:
 * - Rotating compass + objective direction marker
 * - Tactical real-time Gotham radar minimap (buildings, Batman view cone, enemies, waypoint)
 * - World-to-screen projected Grapple Reticle, Enemy Counter Bolts, Health Bars & Objective Marker
 * - Vitals, traversal mode readout, combo streak, radio comms, and context prompts
 */
export class HUDController {
  constructor() {
    this.hudEl = document.getElementById('hud');
    this.missionTitleEl = document.getElementById('mission-title');
    this.missionDescEl = document.getElementById('mission-desc');
    this.missionProgressEl = document.getElementById('mission-progress');
    this.districtLabelEl = document.getElementById('district-label');
    this.fpsEl = document.getElementById('hud-fps');
    this.altEl = document.getElementById('hud-alt');
    this.timeEl = document.getElementById('hud-time');
    this.xpEl = document.getElementById('hud-xp');
    this.riddlerEl = document.getElementById('hud-riddler');

    this.healthFillEl = document.getElementById('health-fill');
    this.healthValEl = document.getElementById('health-val');
    this.stateLabelEl = document.getElementById('state-label');
    this.speedLabelEl = document.getElementById('speed-label');
    this.stealthLabelEl = document.getElementById('stealth-label');

    this.comboWrapEl = document.getElementById('combo-display');
    this.comboCountEl = document.getElementById('combo-count');
    this.comboRankEl = document.getElementById('combo-rank');
    this.superFillEl = document.getElementById('super-fill');
    this.superValEl = document.getElementById('super-val');

    this.commsBoxEl = document.getElementById('comms-box');
    this.commsSpeakerEl = document.getElementById('comms-speaker');
    this.commsTextEl = document.getElementById('comms-text');
    this.commsTimer = 0;

    this.contextPromptEl = document.getElementById('context-prompt');
    this.bannerToastEl = document.getElementById('banner-toast');
    this.bannerTimer = 0;

    this.damageFlashEl = document.getElementById('damage-flash');
    this.damageArcEl = document.getElementById('damage-arc');
    this.damageArcTimer = 0;
    this.photoModeBarEl = document.getElementById('photo-mode-bar');
    this.cockpitHudEl = document.getElementById('cockpit-hud');
    this.cockpitHorizonEl = document.getElementById('cockpit-horizon');
    this.cockpitReadoutEl = document.getElementById('cockpit-readout');
    this.pointerHintEl = document.getElementById('pointer-hint');

    this.markersLayer = document.getElementById('markers-layer');
    this.grappleReticle = document.getElementById('grapple-reticle');
    this.grappleTag = document.getElementById('grapple-tag');

    this.compassStrip = document.getElementById('compass-strip');
    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.minimapCtx = this.minimapCanvas.getContext('2d');

    this.slotDetective = document.getElementById('slot-detective');
    this.slotGrapple = document.getElementById('slot-grapple');
    this.powerSlots = [
      document.getElementById('slot-power-0'),
      document.getElementById('slot-power-1'),
      document.getElementById('slot-power-2'),
    ];
    this.powerNames = [
      document.getElementById('slot-power-name-0'),
      document.getElementById('slot-power-name-1'),
      document.getElementById('slot-power-name-2'),
    ];
    this.vitalsHeroName = document.getElementById('vitals-hero-name');

    this.bossBarWrap = document.getElementById('boss-bar-wrap');
    this.bossBarFill = document.getElementById('boss-bar-fill');
    this.bossBarName = document.getElementById('boss-bar-name');

    this.missionCompleteModal = document.getElementById('mission-complete-modal');

    this.dynamicMarkers = [];
    this._projVec = new THREE.Vector3();
    this._buildCompassTicks();
  }

  _buildCompassTicks() {
    this.compassLabels = [
      { deg: 0, text: 'N', cardinal: true },
      { deg: 45, text: 'NE', cardinal: false },
      { deg: 90, text: 'E', cardinal: true },
      { deg: 135, text: 'SE', cardinal: false },
      { deg: 180, text: 'S', cardinal: true },
      { deg: 225, text: 'SW', cardinal: false },
      { deg: 270, text: 'W', cardinal: true },
      { deg: 315, text: 'NW', cardinal: false },
    ];
    this.compassTickEls = this.compassLabels.map((item) => {
      const el = document.createElement('div');
      el.className = 'compass-tick' + (item.cardinal ? ' cardinal' : '');
      el.textContent = item.text;
      this.compassStrip.appendChild(el);
      return { el, deg: item.deg };
    });
    this.compassWaypointEl = document.createElement('div');
    this.compassWaypointEl.id = 'compass-waypoint';
    this.compassWaypointEl.textContent = '◆';
    this.compassStrip.appendChild(this.compassWaypointEl);
  }

  showHUD(visible) {
    this.hudEl.classList.toggle('visible', visible);
  }

  setMission(title, desc, progress = '') {
    this.missionTitleEl.textContent = title;
    this.missionDescEl.textContent = desc;
    this.missionProgressEl.textContent = progress;
  }

  setActiveHeroProfile(prof) {
    if (!prof) return;
    if (this.vitalsHeroName) {
      this.vitalsHeroName.textContent = prof.name;
      this.vitalsHeroName.style.color = prof.color || '#58d5ff';
    }
    if (prof.powers) {
      for (let i = 0; i < 3; i++) {
        if (this.powerNames[i] && prof.powers[i]) {
          this.powerNames[i].textContent = prof.powers[i].name;
        }
      }
    }
  }

  setMissionProgress(text) {
    this.missionProgressEl.textContent = text;
  }

  showComms(speaker, text, duration = 6.5) {
    this.commsSpeakerEl.textContent = speaker;
    this.commsTextEl.textContent = text;
    this.commsBoxEl.classList.add('show');
    this.commsTimer = duration;
  }

  showBanner(text, duration = 3.2) {
    this.bannerToastEl.textContent = text;
    this.bannerToastEl.classList.add('show');
    this.bannerTimer = duration;
  }

  flashDamage(attackerPos = null, playerPos = null, cameraYaw = 0) {
    this.damageFlashEl.classList.add('hit');
    setTimeout(() => this.damageFlashEl.classList.remove('hit'), 260);
    if (this.damageArcEl && attackerPos && playerPos) {
      const dx = attackerPos.x - playerPos.x;
      const dz = attackerPos.z - playerPos.z;
      const worldAng = Math.atan2(dx, -dz);
      const relDeg = ((worldAng + cameraYaw) * 180) / Math.PI;
      this.damageArcEl.style.transform = `translate(-50%, -50%) rotate(${relDeg}deg)`;
      this.damageArcEl.classList.add('show');
      this.damageArcTimer = 0.85;
    }
  }

  setPhotoMode(active) {
    if (this.photoModeBarEl) this.photoModeBarEl.classList.toggle('show', active);
    this.hudEl.style.opacity = active ? '0' : '';
  }

  setContextPrompt(text) {
    if (text) {
      this.contextPromptEl.textContent = text;
      this.contextPromptEl.classList.add('show');
    } else {
      this.contextPromptEl.classList.remove('show');
    }
  }

  setPointerHint(locked) {
    this.pointerHintEl.style.display = locked ? 'none' : 'block';
  }

  showMissionCompleteModal() {
    if (document.pointerLockElement) document.exitPointerLock();
    this.missionCompleteModal.classList.add('open');
  }

  _projectToScreen(worldPos, camera) {
    this._projVec.copy(worldPos).project(camera);
    if (this._projVec.z > 1) return null; // Behind camera
    const x = (this._projVec.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-this._projVec.y * 0.5 + 0.5) * window.innerHeight;
    if (x < -40 || x > window.innerWidth + 40 || y < -40 || y > window.innerHeight + 40) return null;
    return { x, y };
  }

  update(realDt, {
    player,
    camera,
    cameraYaw,
    city,
    combatAI,
    dcChars,
    mission,
    atmosphere,
    batmobile,
    streetCrimes,
    battleSystem,
    worldMap,
    aerialCombat,
    cameraCtrl,
    vehicles,
    riddlerSandbox,
    challenges,
    airshipConvoy,
    fps,
  }) {
    if (this.damageArcTimer > 0) {
      this.damageArcTimer -= realDt;
      if (this.damageArcTimer <= 0 && this.damageArcEl) this.damageArcEl.classList.remove('show');
    }
    // Timers for banners & comms
    if (this.commsTimer > 0) {
      this.commsTimer -= realDt;
      if (this.commsTimer <= 0) this.commsBoxEl.classList.remove('show');
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= realDt;
      if (this.bannerTimer <= 0) this.bannerToastEl.classList.remove('show');
    }

    // Vitals & Telemetry
    const hpPct = Math.round((player.health / player.maxHealth) * 100);
    this.healthFillEl.style.width = `${hpPct}%`;
    this.healthFillEl.classList.toggle('low', hpPct < 30);
    this.healthValEl.textContent = `${hpPct}%`;

    const stateNames = {
      idle: player.isCrouching ? 'STEALTH CROUCH' : 'READY',
      move: player.isCrouching ? 'STEALTH STALK' : (player.velocity.length() > 16 ? 'SUPER-SPEED' : 'RUNNING'),
      jump: 'AIRBORNE',
      fall: 'FREEFALL',
      glide: 'BAT-GLIDING',
      fly: 'SUPERHERO FLIGHT',
      grapple: 'GRAPPLING',
      climb: 'WALL CLIMBING',
      dodge: 'COMBAT ROLL',
      takedown: 'SILENT TAKEDOWN',
      swim: player.isUnderwater ? 'ATLANTIS DIVING' : 'OCEAN SWIMMING',
      batmobile: 'BATMOBILE PURSUIT',
      batwing: 'BATWING STEALTH JET',
      boat: 'HARBOR SPEEDBOAT',
    };
    this.stateLabelEl.textContent = stateNames[player.state] || player.state.toUpperCase();
    const spdVal = player.velocity.length();
    this.speedLabelEl.textContent = (player.state === 'batmobile' || player.state === 'batwing' || player.state === 'boat')
      ? `${Math.round(spdVal * 3.6)} KM/H`
      : `SPD ${spdVal.toFixed(1)} m/s`;
    this.stealthLabelEl.textContent = combatAI.isPlayerInCombat()
      ? 'STATUS: COMBAT'
      : (player.isCrouching ? 'STATUS: HIDDEN' : 'STATUS: UNSEEN');

    this.districtLabelEl.textContent = city.getDistrictName(player.position);
    this.fpsEl.textContent = Math.round(fps);
    this.altEl.textContent = `${Math.max(0, Math.round(player.position.y))}m`;
    this.timeEl.textContent = atmosphere.getTimeOfDayLabel();
    if (this.xpEl && challenges) this.xpEl.textContent = `${challenges.data.xp}`;
    if (this.riddlerEl && riddlerSandbox) this.riddlerEl.textContent = `${riddlerSandbox.getCollectedCount()}/20`;

    // Gadget active slots + all 3 live Super Ability slots ([Q], [1], [2] Ultimate!)
    this.slotDetective.classList.toggle('active', player.detectiveVision);
    this.slotGrapple.classList.toggle('active', !!player.bestGrappleTarget || player.state === 'grapple');
    const prof = player.character.getActiveProfile ? player.character.getActiveProfile() : null;
    for (let i = 0; i < 3; i++) {
      const cd = player.powerCooldowns ? player.powerCooldowns[i] : 0;
      if (this.powerSlots[i]) this.powerSlots[i].classList.toggle('active', cd <= 0.05);
      if (this.powerNames[i] && prof && prof.powers && prof.powers[i]) {
        this.powerNames[i].textContent = cd > 0.05 ? `${cd.toFixed(1)}s` : prof.powers[i].name;
      }
    }

    // Combo Counter + Arkham Style Rank Badge (D -> SSS DARK KNIGHT) + Super-Meter Bar!
    if (player.comboCount > 0) {
      this.comboWrapEl.classList.add('show');
      this.comboCountEl.textContent = `${player.comboCount}x`;
      if (this.comboRankEl && battleSystem && battleSystem.currentRank) {
        const rk = battleSystem.currentRank;
        this.comboRankEl.textContent = rk.grade ? `${rk.grade} // ${rk.title}` : '';
        this.comboRankEl.style.color = rk.color;
      }
    } else {
      this.comboWrapEl.classList.remove('show');
    }
    if (this.superFillEl && battleSystem) {
      const pct = Math.round(battleSystem.superMeter);
      this.superFillEl.style.width = `${pct}%`;
      this.superFillEl.classList.toggle('ready', pct >= 100);
      if (this.superValEl) this.superValEl.textContent = pct >= 100 ? '[3] READY!' : `${pct}%`;
    }

    // Grapple Lock-On Reticle Projection
    if (player.bestGrappleTarget && player.state !== 'grapple') {
      const sp = this._projectToScreen(player.bestGrappleTarget.pos, camera);
      if (sp) {
        this.grappleReticle.classList.add('visible');
        this.grappleReticle.style.left = `${sp.x}px`;
        this.grappleReticle.style.top = `${sp.y}px`;
        this.grappleTag.textContent = `[F] ${player.bestGrappleTarget.label}`;
      } else {
        this.grappleReticle.classList.remove('visible');
      }
    } else {
      this.grappleReticle.classList.remove('visible');
    }

    // Update Compass Bar
    const headingDeg = (((-cameraYaw * 180) / Math.PI) % 360 + 360) % 360;
    const stripW = this.compassStrip.clientWidth || 420;
    const pxPerDeg = stripW / 140;

    for (const tk of this.compassTickEls) {
      let diff = ((tk.deg - headingDeg + 540) % 360) - 180;
      const x = stripW * 0.5 + diff * pxPerDeg;
      tk.el.style.left = `${x}px`;
      tk.el.style.opacity = Math.abs(diff) < 68 ? '1' : '0';
    }

    const activeTarget = (worldMap && worldMap.customWaypoint) ? worldMap.customWaypoint : mission.getCurrentTarget();
    const missionTarget = activeTarget;
    if (missionTarget) {
      const dx = missionTarget.x - player.position.x;
      const dz = missionTarget.z - player.position.z;
      const targetDeg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
      let diff = ((targetDeg - headingDeg + 540) % 360) - 180;
      const clampedDiff = THREE.MathUtils.clamp(diff, -66, 66);
      this.compassWaypointEl.style.left = `${stripW * 0.5 + clampedDiff * pxPerDeg}px`;
      this.compassWaypointEl.style.display = 'block';
    } else {
      this.compassWaypointEl.style.display = 'none';
    }

    // Update First-Person Fighter Cockpit HUD Overlay ([F1] in Flying Fox or Batmobile!)
    if (this.cockpitHudEl && cameraCtrl) {
      const showCockpit = cameraCtrl.cockpitMode && (player.state === 'batwing' || player.state === 'batmobile');
      this.cockpitHudEl.classList.toggle('show', showCockpit);
      if (showCockpit) {
        const kmh = Math.round(player.velocity.length() * 3.6);
        const mach = (player.velocity.length() / 340).toFixed(2);
        const alt = Math.max(0, Math.round(player.position.y));
        const hdg = Math.round(((((-cameraYaw * 180) / Math.PI) % 360) + 360) % 360);
        const rollDeg = (player.state === 'batwing' && vehicles) ? (-vehicles.batwing.roll * 57.3) : 0;
        const pitchPx = (player.state === 'batwing' && vehicles) ? (vehicles.batwing.pitch * 65) : 0;
        if (this.cockpitHorizonEl) {
          this.cockpitHorizonEl.style.transform = `translate(-50%, calc(-50% + ${pitchPx.toFixed(1)}px)) rotate(${rollDeg.toFixed(1)}deg)`;
        }
        if (this.cockpitReadoutEl) {
          this.cockpitReadoutEl.textContent = player.state === 'batwing'
            ? `FLYING FOX COCKPIT // SPD ${kmh} KM/H (MACH ${mach}) // ALT ${alt}m // HDG ${hdg}° // MISSILES ARMED`
            : `BvS BATMOBILE COCKPIT // SPD ${kmh} KM/H // HDG ${hdg}° // 60MM NOSE TURRET ARMED`;
        }
      }
    }

    // Update Super-Villain Boss Bar (World Bosses OR Offshore Atlantean Leviathan!)
    if (this.bossBarWrap && dcChars && dcChars.boss && dcChars.isBossActive()) {
      const b = dcChars.boss;
      this.bossBarWrap.classList.add('show');
      this.bossBarName.textContent = `${b.name} // ${b.subtitle}`;
      this.bossBarFill.style.width = `${Math.max(0, (b.hp / b.maxHp) * 100)}%`;
    } else if (this.bossBarWrap && aerialCombat && aerialCombat.leviathan && aerialCombat.leviathan.state === 'COMBAT') {
      const lv = aerialCombat.leviathan;
      this.bossBarWrap.classList.add('show');
      this.bossBarName.textContent = `${lv.name} // ${lv.subtitle}`;
      this.bossBarFill.style.width = `${Math.max(0, (lv.hp / lv.maxHp) * 100)}%`;
    } else if (this.bossBarWrap) {
      this.bossBarWrap.classList.remove('show');
    }

    // Render 2D World-Space Markers
    this._updateWorldMarkers(camera, player, combatAI, dcChars, missionTarget, streetCrimes, aerialCombat);

    // Render Tactical Radar Minimap
    this._drawMinimap(player, cameraYaw, city, combatAI, dcChars, missionTarget, batmobile, streetCrimes, aerialCombat, riddlerSandbox, airshipConvoy);
  }

  _updateWorldMarkers(camera, player, combatAI, dcChars, missionTarget, streetCrimes, aerialCombat) {
    // Clear previous dynamic world markers cleanly
    for (let i = 0; i < this.dynamicMarkers.length; i++) {
      this.dynamicMarkers[i].remove();
    }
    this.dynamicMarkers.length = 0;

    const addMarker = (x, y, className, html) => {
      const el = document.createElement('div');
      el.className = `world-marker ${className}`;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.innerHTML = html;
      this.markersLayer.appendChild(el);
      this.dynamicMarkers.push(el);
    };

    // Fighter Missile Lock-On Reticle over airborne Doombots / Parademons / Ocean Leviathan!
    if (aerialCombat && aerialCombat.lockedDrone) {
      const lk = aerialCombat.lockedDrone;
      const sp = this._projectToScreen(lk.pos.clone().add(new THREE.Vector3(0, 1.8, 0)), camera);
      if (sp) {
        const dist = Math.round(player.position.distanceTo(lk.pos));
        addMarker(sp.x, sp.y, 'marker-lock', `⌖ LOCK // ${lk.name} (${dist}m)`);
      }
    }

    // Active GCPD Street Crime Beacon Marker!
    if (streetCrimes && streetCrimes.activeCrime) {
      const c = streetCrimes.activeCrime;
      const sp = this._projectToScreen(c.pos.clone().add(new THREE.Vector3(0, 3.2, 0)), camera);
      if (sp) {
        const dist = Math.round(player.position.distanceTo(c.pos));
        addMarker(sp.x, sp.y, 'marker-crime', `🚨 ${c.title} (${dist}m)`);
      }
    }

    // Objective Diamond + Distance
    if (missionTarget) {
      const sp = this._projectToScreen(missionTarget.clone().add(new THREE.Vector3(0, 2.5, 0)), camera);
      if (sp) {
        const dist = Math.round(player.position.distanceTo(missionTarget));
        addMarker(sp.x, sp.y, 'marker-objective', `<span class="diamond"></span>${dist}m`);
      }
    }

    // Justice League Allies & Black Adam Boss Nameplates / Counter Bolts
    if (dcChars) {
      for (const a of dcChars.allies) {
        if (a.claimed) continue;
        const dist = a.pos.distanceTo(player.position);
        if (dist > 34 && !player.detectiveVision) continue;
        const sp = this._projectToScreen(a.pos.clone().add(new THREE.Vector3(0, 2.35, 0)), camera);
        if (!sp) continue;
        addMarker(
          sp.x,
          sp.y,
          'marker-hero',
          `<span style="color:${a.colorHex || '#58d5ff'}">${a.name}</span><div style="font-size:9px;color:#9bb6d2">${Math.round(dist)}m</div>`
        );
      }

      if (dcChars.bosses) {
        for (const b of dcChars.bosses) {
          if (b.claimed || b.state === 'DEFEATED') continue;
          const dist = b.pos.distanceTo(player.position);
          if (dist < 62 || player.detectiveVision) {
            const yTop = b.id === 'doomsday' ? 3.05 : 2.65;
            const sp = this._projectToScreen(b.pos.clone().add(new THREE.Vector3(0, yTop, 0)), camera);
            if (sp) {
              if (b.state === 'WINDUP' && b.counterable) {
                addMarker(sp.x, sp.y - 16, 'marker-counter', `⚡ COUNTER ${b.name} [RMB / R]`);
              } else {
                const hexCss = b.auraHex ? `#${b.auraHex.toString(16).padStart(6, '0')}` : '#ffcc22';
                addMarker(sp.x, sp.y, 'marker-boss-tag', `<span style="color:${hexCss}">⚡ ${b.name} (${Math.round(dist)}m)</span>`);
              }
            }
          }
        }
      }
    }

    // Enemy Markers: Flashing Arkham Counter Bolt ⚡, Suspicion ?, Combat !, and Health Bar
    for (const e of combatAI.enemies) {
      if (e.state === 'KNOCKED_OUT') continue;
      const dist = e.pos.distanceTo(player.position);
      if (dist > 48 && !player.detectiveVision) continue;

      const headPos = e.pos.clone().add(new THREE.Vector3(0, e.type === 'enforcer' ? 2.65 : 2.2, 0));
      const sp = this._projectToScreen(headPos, camera);
      if (!sp) continue;

      if (e.state === 'WINDUP' && e.counterable) {
        addMarker(sp.x, sp.y - 16, 'marker-counter', '⚡ COUNTER [RMB / R]');
      } else if (e.state === 'COMBAT' || e.state === 'STUNNED' || e.hp < e.maxHp || player.detectiveVision) {
        const pct = Math.max(0, Math.round((e.hp / e.maxHp) * 100));
        const tag = e.state === 'SUSPICIOUS' ? '<div class="marker-alert" style="color:#f5b342">?</div>' :
                    e.state === 'COMBAT' ? '<div class="marker-alert" style="color:#ff4554">!</div>' :
                    (player.detectiveVision ? `<div style="color:#ff8438;font-size:9px">${e.name}</div>` : '');
        addMarker(
          sp.x,
          sp.y,
          '',
          `${tag}<div class="marker-enemy-bar"><div class="marker-enemy-fill" style="width:${pct}%"></div></div>`
        );
      } else if (e.state === 'SUSPICIOUS') {
        addMarker(sp.x, sp.y, '', '<div class="marker-alert" style="color:#f5b342">?</div>');
      }
    }
  }

  _drawMinimap(player, cameraYaw, city, combatAI, dcChars, missionTarget, batmobile, streetCrimes, aerialCombat, riddlerSandbox, airshipConvoy) {
    const ctx = this.minimapCtx;
    const w = this.minimapCanvas.width;
    const h = this.minimapCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const scale = 0.62; // pixels per meter

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#060c16';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(cx, cy);
    // Rotate minimap so "up" is camera forward direction!
    ctx.rotate(cameraYaw);

    // Subtle radar grid rings
    ctx.strokeStyle = 'rgba(88, 213, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.stroke();

    // Draw Southern Gotham Bay Beach Sand, Wooden Pier & Deep Atlantic Ocean on tactical minimap!
    const beachStartZ = (114 - player.position.z) * scale;
    const waterStartZ = (158 - player.position.z) * scale;
    if (beachStartZ < h) {
      ctx.fillStyle = 'rgba(184, 156, 108, 0.26)';
      ctx.fillRect(-w, beachStartZ, w * 2, Math.max(0, waterStartZ - beachStartZ));
      ctx.fillStyle = 'rgba(14, 78, 128, 0.45)';
      ctx.fillRect(-w, waterStartZ, w * 2, h * 2);
      // Gotham Pier strip
      const pierRx = (0 - player.position.x) * scale;
      ctx.fillStyle = 'rgba(165, 124, 82, 0.65)';
      ctx.fillRect(pierRx - 5 * scale, beachStartZ, 10 * scale, 82 * scale);
    }

    // Draw nearby Gotham buildings
    for (let i = 0; i < city.buildingsForMap.length; i++) {
      const b = city.buildingsForMap[i];
      const rx = (b.x - player.position.x) * scale;
      const rz = (b.z - player.position.z) * scale;
      if (Math.abs(rx) > w && Math.abs(rz) > h) continue;
      ctx.fillStyle = b.variant === 'wayne' ? 'rgba(88, 213, 255, 0.34)' : 'rgba(110, 140, 175, 0.24)';
      ctx.fillRect(rx - b.w * scale * 0.5, rz - b.d * scale * 0.5, b.w * scale, b.d * scale);
    }

    // Draw conscious enemies as crimson/amber blips
    for (const e of combatAI.enemies) {
      if (e.state === 'KNOCKED_OUT') continue;
      const ex = (e.pos.x - player.position.x) * scale;
      const ez = (e.pos.z - player.position.z) * scale;
      ctx.fillStyle = e.type === 'enforcer' ? '#ff2a40' : (e.state === 'COMBAT' ? '#ff5844' : '#f5a638');
      ctx.beginPath();
      ctx.arc(ex, ez, e.type === 'enforcer' ? 4.2 : 3.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw Justice League Allies (bright cyan) & Black Adam Boss (gold-crimson pulse) on radar!
    if (dcChars) {
      for (const a of dcChars.allies) {
        if (a.claimed) continue;
        const ax = (a.pos.x - player.position.x) * scale;
        const az = (a.pos.z - player.position.z) * scale;
        if (Math.abs(ax) > cx && Math.abs(az) > cy) continue;
        ctx.fillStyle = a.colorHex || '#4cd8ff';
        ctx.beginPath();
        ctx.arc(ax, az, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      if (dcChars.bosses) {
        for (const b of dcChars.bosses) {
          if (b.claimed || b.state === 'DEFEATED') continue;
          const bx = (b.pos.x - player.position.x) * scale;
          const bz = (b.pos.z - player.position.z) * scale;
          const hexCss = b.auraHex ? `#${b.auraHex.toString(16).padStart(6, '0')}` : '#ffcc22';
          ctx.fillStyle = hexCss;
          ctx.strokeStyle = '#ff2a40';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(bx, bz, 5.0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }

    // Draw Batmobile cyan icon & Active GCPD Street Crime pulsing siren blip on radar!
    if (batmobile) {
      const mx = (batmobile.pos.x - player.position.x) * scale;
      const mz = (batmobile.pos.z - player.position.z) * scale;
      if (Math.abs(mx) <= cx && Math.abs(mz) <= cy) {
        ctx.fillStyle = '#58e2ff';
        ctx.fillRect(mx - 3.5, mz - 2.2, 7, 4.4);
      }
    }
    if (streetCrimes && streetCrimes.activeCrime) {
      let sx = (streetCrimes.activeCrime.pos.x - player.position.x) * scale;
      let sz = (streetCrimes.activeCrime.pos.z - player.position.z) * scale;
      const sd = Math.hypot(sx, sz);
      if (sd > cx - 10) { sx = (sx / sd) * (cx - 10); sz = (sz / sd) * (cx - 10); }
      ctx.fillStyle = (Math.floor(performance.now() / 220) % 2 === 0) ? '#ff2438' : '#3296ff';
      ctx.beginPath();
      ctx.arc(sx, sz, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }

    if (aerialCombat) {
      for (const d of aerialCombat.drones) {
        if (d.state !== 'FLY') continue;
        const dx = (d.pos.x - player.position.x) * scale;
        const dz = (d.pos.z - player.position.z) * scale;
        if (Math.abs(dx) > cx || Math.abs(dz) > cy) continue;
        ctx.fillStyle = d.kind === 'doombot' ? '#28ff72' : '#ff5218';
        ctx.fillRect(dx - 2, dz - 2, 4, 4);
      }
      if (aerialCombat.leviathan && aerialCombat.leviathan.state !== 'DEFEATED') {
        const lx = (aerialCombat.leviathan.pos.x - player.position.x) * scale;
        const lz = (aerialCombat.leviathan.pos.z - player.position.z) * scale;
        if (Math.abs(lx) <= cx && Math.abs(lz) <= cy) {
          ctx.fillStyle = '#38ffe4';
          ctx.strokeStyle = '#ff2a40';
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(lx, lz, 5.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      }
    }

    if (riddlerSandbox) {
      ctx.fillStyle = '#28ff72';
      for (const tr of riddlerSandbox.trophies) {
        if (tr.collected) continue;
        const tx = (tr.pos.x - player.position.x) * scale;
        const tz = (tr.pos.z - player.position.z) * scale;
        if (Math.abs(tx) > cx || Math.abs(tz) > cy) continue;
        ctx.beginPath(); ctx.arc(tx, tz, 2.3, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (airshipConvoy && airshipConvoy.convoy && airshipConvoy.convoy.alive) {
      const kx = (airshipConvoy.convoy.pos.x - player.position.x) * scale;
      const kz = (airshipConvoy.convoy.pos.z - player.position.z) * scale;
      if (Math.abs(kx) <= cx && Math.abs(kz) <= cy) {
        ctx.fillStyle = '#ff6a18';
        ctx.fillRect(kx - 4, kz - 2.5, 8, 5);
      }
    }

    // Draw mission objective beacon (clamped to radar rim if far)
    if (missionTarget) {
      let tx = (missionTarget.x - player.position.x) * scale;
      let tz = (missionTarget.z - player.position.z) * scale;
      const d = Math.hypot(tx, tz);
      const maxR = cx - 9;
      if (d > maxR) {
        tx = (tx / d) * maxR;
        tz = (tz / d) * maxR;
      }
      ctx.fillStyle = '#ffd04c';
      ctx.beginPath();
      ctx.moveTo(tx, tz - 5);
      ctx.lineTo(tx + 5, tz);
      ctx.lineTo(tx, tz + 5);
      ctx.lineTo(tx - 5, tz);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();

    // Draw Batman center arrow + FOV vision cone
    ctx.fillStyle = 'rgba(88, 213, 255, 0.16)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 42, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#6be2ff';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx + 4.5, cy + 5);
    ctx.lineTo(cx, cy + 2.5);
    ctx.lineTo(cx - 4.5, cy + 5);
    ctx.closePath();
    ctx.fill();
  }
}
