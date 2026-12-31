import * as THREE from 'three';

/**
 * INTERACTIVE FULL-SCREEN GOTHAM + BEACH + OCEAN TACTICAL MAP ([Tab])
 * + NATIVE XBOX / PLAYSTATION GAMEPAD & HAPTIC RUMBLE CONTROLLER!
 */
export class WorldMapAndGamepad {
  constructor(game) {
    this.game = game;
    this.open = false;
    this.customWaypoint = null;

    this.modalEl = document.getElementById('world-map-modal');
    this.canvas = document.getElementById('world-map-canvas');
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.coordsEl = document.getElementById('world-map-coords');
    this.statsEl = document.getElementById('world-map-stats');

    this.worldMinX = -220;
    this.worldMaxX = 220;
    this.worldMinZ = -200;
    this.worldMaxZ = 270;

    this._prevButtons = {};
    this._bindMapEvents();
  }

  _worldToCanvas(wx, wz) {
    if (!this.canvas) return { x: 0, y: 0 };
    const u = (wx - this.worldMinX) / (this.worldMaxX - this.worldMinX);
    const v = (wz - this.worldMinZ) / (this.worldMaxZ - this.worldMinZ);
    return { x: u * this.canvas.width, y: v * this.canvas.height };
  }

  _canvasToWorld(cx, cy) {
    const rect = this.canvas.getBoundingClientRect();
    const u = THREE.MathUtils.clamp((cx - rect.left) / rect.width, 0, 1);
    const v = THREE.MathUtils.clamp((cy - rect.top) / rect.height, 0, 1);
    return new THREE.Vector3(
      this.worldMinX + u * (this.worldMaxX - this.worldMinX),
      0,
      this.worldMinZ + v * (this.worldMaxZ - this.worldMinZ)
    );
  }

  _bindMapEvents() {
    if (!this.canvas) return;
    this.canvas.addEventListener('click', (e) => {
      const wp = this._canvasToWorld(e.clientX, e.clientY);
      wp.y = this.game.city.getGroundHeight(wp.x, wp.z, 20) + 0.5;
      this.customWaypoint = wp;
      if (this.coordsEl) {
        this.coordsEl.textContent = `GPS WAYPOINT SET: (${Math.round(wp.x)}, ${Math.round(wp.z)}) — DOUBLE-CLICK OR PRESS FAST TRAVEL!`;
      }
      this.drawMap();
    });

    this.canvas.addEventListener('dblclick', (e) => {
      const wp = this._canvasToWorld(e.clientX, e.clientY);
      this.fastTravelTo(wp);
    });

    const btnFt = document.getElementById('btn-map-fast-travel');
    if (btnFt) {
      btnFt.addEventListener('click', () => {
        if (this.customWaypoint) this.fastTravelTo(this.customWaypoint);
      });
    }
    const btnClose = document.getElementById('btn-close-map');
    if (btnClose) {
      btnClose.addEventListener('click', () => this.toggle(false));
    }
  }

  toggle(forceState) {
    if (!this.modalEl) return false;
    this.open = forceState !== undefined ? forceState : !this.open;
    this.modalEl.classList.toggle('open', this.open);
    this.game.paused = this.open;
    if (this.open) {
      if (document.pointerLockElement) document.exitPointerLock();
      this.drawMap();
    } else if (this.game.started) {
      this.game._requestPointerLockSafe();
    }
    return this.open;
  }

  fastTravelTo(worldPos) {
    const g = this.game;
    // Exit active vehicle cleanly before teleporting if needed
    if (g.batmobile && g.batmobile.driving) g.batmobile.toggleOrSummon(g.player, g.roster);
    if (g.vehicles && g.vehicles.batwing.piloting) g.vehicles.toggleBatwing(g.player, g.roster, g.batmobile);
    if (g.vehicles && g.vehicles.boat.piloting) g.vehicles.toggleBoat(g.player, g.roster);

    const gy = g.city.getGroundHeight(worldPos.x, worldPos.z, 80);
    const inOcean = worldPos.z > 164 && !(Math.abs(worldPos.x) < 6 && worldPos.z < 196);
    const dropY = inOcean ? -2.2 : Math.max(gy + 0.25, 0.25);

    g.player.position.set(worldPos.x, dropY, worldPos.z);
    g.player.velocity.set(0, 0, 0);
    g.player.state = inOcean ? 'swim' : 'idle';
    g.player.grounded = !inOcean;
    g.player.activeGrapple = null;
    this.toggle(false);
    g.hud.showBanner(`FAST TRAVELED TO ${g.city.getDistrictName(g.player.position).toUpperCase()}`);
  }

  drawMap() {
    if (!this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const g = this.game;

    // Background: dark Gotham concrete north, golden beach band, deep blue Atlantic Ocean south!
    ctx.fillStyle = '#070e18';
    ctx.fillRect(0, 0, w, h);

    const beachY = this._worldToCanvas(0, 114).y;
    const waterY = this._worldToCanvas(0, 158).y;
    ctx.fillStyle = '#2e291e';
    ctx.fillRect(0, beachY, w, waterY - beachY);
    ctx.fillStyle = '#072238';
    ctx.fillRect(0, waterY, w, h - waterY);

    // Subtle grid lines
    ctx.strokeStyle = 'rgba(88, 213, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let x = -200; x <= 200; x += 40) {
      const p = this._worldToCanvas(x, 0);
      ctx.beginPath(); ctx.moveTo(p.x, 0); ctx.lineTo(p.x, h); ctx.stroke();
    }
    for (let z = -160; z <= 240; z += 40) {
      const p = this._worldToCanvas(0, z);
      ctx.beginPath(); ctx.moveTo(0, p.y); ctx.lineTo(w, p.y); ctx.stroke();
    }

    // Gotham City Buildings
    const sx = w / (this.worldMaxX - this.worldMinX);
    const sy = h / (this.worldMaxZ - this.worldMinZ);
    for (const b of g.city.buildingsForMap) {
      const p = this._worldToCanvas(b.x, b.z);
      ctx.fillStyle = b.variant === 'wayne' ? 'rgba(88, 213, 255, 0.55)' : 'rgba(105, 136, 172, 0.34)';
      ctx.fillRect(p.x - b.w * sx * 0.5, p.y - b.d * sy * 0.5, b.w * sx, b.d * sy);
    }

    // Wooden Gotham Pier
    const pierTop = this._worldToCanvas(0, 114);
    ctx.fillStyle = '#8b6a48';
    ctx.fillRect(pierTop.x - 5 * sx, pierTop.y, 10 * sx, 82 * sy);

    // Key Landmarks & Secret Locations!
    const pins = [
      { x: 0, z: -86, label: 'WAYNE TOWER', col: '#58d5ff' },
      { x: -86, z: -20, label: 'GCPD', col: '#60a8ff' },
      { x: 0, z: -8, label: 'CRIME ALLEY', col: '#f5b342' },
      { x: 96, z: -34, label: 'ACE CHEMICALS', col: '#ff8a38' },
      { x: 66, z: 76, label: 'FALCONE DOCKS', col: '#ff5268' },
      { x: -114, z: 126, label: 'SECRET BATCAVE', col: '#48ffe0' },
      { x: -86, z: 156, label: 'LIGHTHOUSE', col: '#ffe088' },
      { x: 0, z: 148, label: 'GOTHAM BEACH & PIER', col: '#78e8ff' },
      { x: 30, z: 132, label: '🎡 FERRIS WHEEL', col: '#ff70a8' },
      { x: 148, z: 178, label: '🌉 SUSPENSION BRIDGE', col: '#ffd268' },
      { x: 24, z: 214, label: '🔱 SUNKEN ATLANTIS', col: '#38ffe4' },
      { x: -12, z: 228, label: '🐉 OCEAN LEVIATHAN', col: '#48ffe0' },
    ];
    ctx.font = 'bold 10px Consolas, monospace';
    ctx.textAlign = 'center';
    for (const pin of pins) {
      const p = this._worldToCanvas(pin.x, pin.z);
      ctx.fillStyle = pin.col;
      ctx.beginPath(); ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillText(pin.label, p.x, p.y - 7);
    }

    // Live World Bosses (Doomsday, Doctor Doom, Black Adam)
    if (g.dcChars && g.dcChars.bosses) {
      for (const b of g.dcChars.bosses) {
        if (b.claimed || b.state === 'DEFEATED') continue;
        const p = this._worldToCanvas(b.pos.x, b.pos.z);
        ctx.fillStyle = b.auraHex ? `#${b.auraHex.toString(16).padStart(6, '0')}` : '#ffcc22';
        ctx.strokeStyle = '#ff2438';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(`⚡ ${b.name}`, p.x, p.y + 16);
      }
    }

    // Vehicles (Batmobile, Batwing, Speedboat)
    if (g.batmobile) {
      const p = this._worldToCanvas(g.batmobile.pos.x, g.batmobile.pos.z);
      ctx.fillStyle = '#58e2ff'; ctx.fillRect(p.x - 5, p.y - 3, 10, 6);
      ctx.fillText('BATMOBILE', p.x, p.y + 12);
    }
    if (g.vehicles) {
      const pb = this._worldToCanvas(g.vehicles.batwing.pos.x, g.vehicles.batwing.pos.z);
      ctx.fillStyle = '#a8e4ff'; ctx.fillText('✈ BATWING', pb.x, pb.y - 4);
      const ps = this._worldToCanvas(g.vehicles.boat.pos.x, g.vehicles.boat.pos.z);
      ctx.fillStyle = '#48ffe0'; ctx.fillText('🚤 BOAT', ps.x, ps.y + 12);
    }

    // Uncollected Emerald Riddler Trophies & Live GCPD Blimp / Fuel Convoy!
    if (g.riddlerSandbox) {
      ctx.fillStyle = '#28ff72';
      for (const tr of g.riddlerSandbox.trophies) {
        if (tr.collected) continue;
        const p = this._worldToCanvas(tr.pos.x, tr.pos.z);
        ctx.fillText('?', p.x, p.y + 3);
      }
    }
    if (g.airshipConvoy && g.airshipConvoy.blimp) {
      const bp = this._worldToCanvas(g.airshipConvoy.blimp.group.position.x, g.airshipConvoy.blimp.group.position.z);
      ctx.fillStyle = '#88e2ff';
      ctx.fillText('🛸 BLIMP', bp.x, bp.y);
    }

    // Active Crime Siren
    if (g.streetCrimes && g.streetCrimes.activeCrime) {
      const p = this._worldToCanvas(g.streetCrimes.activeCrime.pos.x, g.streetCrimes.activeCrime.pos.z);
      ctx.fillStyle = '#ff2438';
      ctx.beginPath(); ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillText('🚨 CRIME', p.x, p.y - 9);
    }

    // Custom GPS Waypoint
    if (this.customWaypoint) {
      const p = this._worldToCanvas(this.customWaypoint.x, this.customWaypoint.z);
      ctx.strokeStyle = '#48ffe0';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#48ffe0';
      ctx.fillText('★ GPS WAYPOINT', p.x, p.y - 12);
    }

    // Player Current Marker
    const pp = this._worldToCanvas(g.player.position.x, g.player.position.z);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#58d5ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(pp.x, pp.y, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Career Stats Bar
    if (this.statsEl && g.battleSystem) {
      const st = g.battleSystem.stats;
      this.statsEl.textContent =
        `BEST COMBO: ${st.bestCombo}x  |  BOSSES DEFEATED: ${st.bossesDefeated}  |  CRIMES STOPPED: ${st.crimesStopped}  |  ATLANTIS RELICS: ${st.relicsFound}`;
    }
  }

  /**
   * Native Xbox / PlayStation Controller Haptic Rumble!
   */
  rumble(strong = 0.6, weak = 0.4, duration = 180) {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const gp = pads && pads[0];
    if (gp && gp.vibrationActuator && typeof gp.vibrationActuator.playEffect === 'function') {
      gp.vibrationActuator.playEffect('dual-rumble', {
        startDelay: 0,
        duration,
        weakMagnitude: weak,
        strongMagnitude: strong,
      }).catch(() => {});
    }
  }

  /**
   * Polls connected Xbox / PlayStation Gamepad smoothly every frame.
   */
  pollGamepad(realDt) {
    if (!navigator.getGamepads || this.game.paused || !this.game.started) return;
    const pads = navigator.getGamepads();
    const gp = pads && pads[0];
    if (!gp) return;

    const p = this.game.player;
    const dead = 0.22;
    const lx = Math.abs(gp.axes[0] || 0) > dead ? gp.axes[0] : 0;
    const ly = Math.abs(gp.axes[1] || 0) > dead ? gp.axes[1] : 0;
    const rx = Math.abs(gp.axes[2] || 0) > dead ? gp.axes[2] : 0;
    const ry = Math.abs(gp.axes[3] || 0) > dead ? gp.axes[3] : 0;

    // Right Stick smooth camera look
    if (rx !== 0) this.game.cameraCtrl.yaw -= rx * realDt * 2.5;
    if (ry !== 0) this.game.cameraCtrl.pitch = THREE.MathUtils.clamp(this.game.cameraCtrl.pitch + ry * realDt * 1.9, -0.58, 1.12);

    // Left Stick -> WASD virtual drive/move
    p.keys['KeyW'] = ly < -dead;
    p.keys['KeyS'] = ly > dead;
    p.keys['KeyA'] = lx < -dead;
    p.keys['KeyD'] = lx > dead;

    const btn = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const just = (i) => {
      const cur = btn(i);
      const prev = !!this._prevButtons[i];
      this._prevButtons[i] = cur;
      return cur && !prev;
    };

    // RT (7) = Sprint / Boost
    p.keys['ShiftLeft'] = btn(7);

    if (just(0)) p.justPressed['Space'] = true;         // A / Cross -> Jump / Glide / Fly / Eject
    if (just(1)) p.justPressed['KeyC'] = true;          // B / Circle -> Crouch / Dive
    if (just(2)) {                                      // X / Square -> Melee / Vehicle Cannon
      if (this.game.batmobile && this.game.batmobile.driving) this.game.batmobile.fireRiotCannon(this.game.camera);
      else if (this.game.vehicles && this.game.vehicles.batwing.piloting) this.game.vehicles.fireBatwingMissiles(this.game.camera);
      else this.game.player.handleMouseAction(0);
    }
    if (just(3)) p.justPressed['KeyR'] = true;          // Y / Triangle -> Counter
    if (just(4)) p.justPressed['KeyQ'] = true;          // LB -> Power [Q]
    if (just(5)) p.justPressed['Digit1'] = true;        // RB -> Power [1]
    if (just(6)) p.justPressed['KeyF'] = true;          // LT -> Grapple
    if (just(12)) this.game.batmobile.toggleOrSummon(p, this.game.roster); // D-Pad Up -> Batmobile
    if (just(13)) this.game.vehicles.toggleBatwing(p, this.game.roster, this.game.batmobile); // D-Pad Down -> Batwing
    if (just(14)) this.game.dcChars.callAllyBackup(p.position);            // D-Pad Left -> League Backup
    if (just(15)) this.game.roster.cycleNext(p.position, 1);               // D-Pad Right -> Next Hero
  }
}
