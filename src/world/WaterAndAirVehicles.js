import * as THREE from 'three';
import { ColladaLoader } from 'three/addons/loaders/ColladaLoader.js';

/**
 * DRIVABLE JUSTICE LEAGUE FLYING FOX BATWING ([Y]) + DRIVABLE HARBOR SPEEDBOAT ([E] at Pier)!
 * - Real 3D Flying Fox Batwing (`assets/batwing/model/model.dae`) w/ full 8-part, 40-map PBR textures
 *   (Albedo, Normal, Roughness, Metallic & AO across Body, Engines, Twin Wing Guns, Missiles & Windshield!)
 * - Press [Y] anywhere to summon/board or exit!
 *   [W/S] Thrust/VTOL Hover, [A/D] Bank & Yaw, Mouse aims nose pitch, [SHIFT] Mach 64 m/s Afterburner!
 *   [LMB / Q] Twin Guided Air-to-Ground Flying Fox Missiles!
 *   [SPACE] Dramatic Sky-Eject straight into high-altitude Bat-Glide or 3D Flight!
 * - Wayne-Tech Harbor Speedboat (moored beside Gotham Pier at X = 16, Z = 182):
 *   Press [E] nearby to pilot over the rolling 3D Atlantic Ocean waves (up to 42 m/s w/ Hydro-Boost)!
 */
export class WaterAndAirVehicles {
  constructor(scene, city, beachOcean, combatAI, dcChars, audio, cameraCtrl, hud, vfx) {
    this.scene = scene;
    this.city = city;
    this.beachOcean = beachOcean;
    this.combatAI = combatAI;
    this.dcChars = dcChars;
    this.audio = audio;
    this.cameraCtrl = cameraCtrl;
    this.hud = hud;
    this.vfx = vfx;

    this.missiles = [];
    this.wakes = [];
    this.missileCooldown = 0;
    this.aerialCombat = null; // Wired by main.js for missile homing & drone/Leviathan destruction!
    this.megaLandmarks = null; // Wired by main.js for smashable cars/hydrants!
    this.turboMult = 1.0;

    // Batwing state (parked initially on Gotham Beach Helipad near Pier at X = -28, Z = 128!)
    this.batwing = {
      root: new THREE.Group(),
      body: new THREE.Group(),
      pos: new THREE.Vector3(-28, 0.25, 126),
      yaw: 0.4,
      pitch: 0,
      roll: 0,
      speed: 0,
      piloting: false,
      boosting: false,
      flames: [],
      light: null,
    };

    // Drivable Harbor Speedboat moored beside Gotham Pier!
    this.boat = {
      root: new THREE.Group(),
      pos: new THREE.Vector3(16, -1.2, 182),
      yaw: 0.35,
      speed: 0,
      piloting: false,
      boosting: false,
      wakeTimer: 0,
    };

    this._buildBatwingMesh();
    this._buildSpeedboatMesh();
  }

  _makeFlyingFoxMaterial(matName, texLoader) {
    const known = ['Body', 'engine', 'gun_barrel', 'gun_body_1', 'gun_body_2', 'missile_1', 'missile_2', 'windshield'];
    const norm = (matName || '').trim().replace(/\s+/g, '_').toLowerCase();
    const key = known.find((k) => k.toLowerCase() === norm) || 'Body';
    const base = `./assets/batwing/model/textures/${key}`;

    const loadTex = (suffix, srgb = false) => {
      const t = texLoader.load(`${base}_${suffix}`);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };

    const aoMap = loadTex('AO.jpg', false);
    aoMap.channel = 0;

    const isGlass = key === 'windshield';
    const isEngine = key === 'engine';

    return new THREE.MeshStandardMaterial({
      map: loadTex('albedo.jpg', true),
      normalMap: loadTex('normal.png', false),
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: loadTex('roughness.jpg', false),
      metalnessMap: loadTex('metallic.jpg', false),
      aoMap,
      aoMapIntensity: 0.85,
      roughness: isGlass ? 0.18 : 0.88,
      metalness: isGlass ? 0.85 : 0.82,
      envMapIntensity: isGlass ? 1.75 : 1.35,
      emissive: new THREE.Color(isEngine ? 0x1e88e5 : (isGlass ? 0x0b324e : 0x000000)),
      emissiveIntensity: isEngine ? 0.95 : (isGlass ? 0.5 : 0),
    });
  }

  _buildBatwingMesh() {
    const bw = this.batwing;
    bw.root.add(bw.body);

    // Twin Rear VTOL Afterburner Jet Thruster Flames aligned to the Flying Fox `engine` exhaust ports!
    for (const sx of [-0.78, 0.78]) {
      const flameGroup = new THREE.Group();
      flameGroup.position.set(sx, 0.78, -3.55);
      const outer = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, 3.6, 14).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x38d8ff, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending })
      );
      outer.position.z = -1.8;
      const core = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 2.3, 10).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xffe8a8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
      );
      core.position.z = -1.15;
      flameGroup.add(outer, core);
      flameGroup.visible = false;
      bw.body.add(flameGroup);
      bw.flames.push(flameGroup);
    }

    // Belly Tactical Searchlight illuminating Gotham skyscrapers & ocean waves below!
    const spot = new THREE.SpotLight(0x98e0ff, 30, 82, 0.56, 0.5, 1.1);
    spot.position.set(0, 0.45, 2.4);
    const spotT = new THREE.Object3D();
    spotT.position.set(0, -18, 24);
    bw.body.add(spot, spotT);
    spot.target = spotT;

    bw.light = new THREE.PointLight(0x42c8ff, 0, 26);
    bw.light.position.set(0, 0.9, -4.6);
    bw.body.add(bw.light);

    // Load Real 3D Justice League Flying Fox Batwing (`assets/batwing/model/model.dae`) + all 40 PBR maps!
    const loader = new ColladaLoader();
    const texLoader = new THREE.TextureLoader();
    const matCache = new Map();

    loader.load(
      './assets/batwing/model/model.dae',
      (collada) => {
        const dae = collada.scene;
        dae.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(dae);
        const sz = new THREE.Vector3();
        const cen = new THREE.Vector3();
        box.getSize(sz);
        box.getCenter(cen);

        // Normalize to commanding 14.8m Flying Fox wingspan, centered at (0,0), belly resting at Y = 0!
        const wrap = new THREE.Group();
        const scale = 14.8 / (sz.x || 1);
        dae.position.set(-cen.x, -box.min.y, -cen.z);
        wrap.add(dae);
        wrap.scale.setScalar(scale);

        // Bind all 8 real 5-map PBR materials cleanly!
        dae.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = true;
          o.receiveShadow = true;
          o.frustumCulled = false;

          const bindOne = (oldM) => {
            const name = oldM && oldM.name ? oldM.name : 'Body';
            if (!matCache.has(name)) {
              matCache.set(name, this._makeFlyingFoxMaterial(name, texLoader));
            }
            return matCache.get(name);
          };
          o.material = Array.isArray(o.material) ? o.material.map(bindOne) : bindOne(o.material);
        });

        bw.body.add(wrap);
      },
      undefined,
      (err) => {
        console.warn('[WaterAndAirVehicles] Failed to load Flying Fox Batwing DAE:', err);
      }
    );

    bw.pos.y = this.city.getGroundHeight(bw.pos.x, bw.pos.z, 10) + 0.1;
    bw.root.position.copy(bw.pos);
    bw.root.rotation.y = bw.yaw;
    this.scene.add(bw.root);
  }

  _buildSpeedboatMesh() {
    const bt = this.boat;
    const matHull = new THREE.MeshStandardMaterial({ color: 0x111824, roughness: 0.22, metalness: 0.72, envMapIntensity: 1.5 });
    const matDeck = new THREE.MeshStandardMaterial({ color: 0xcfd9e6, roughness: 0.35, metalness: 0.2 });
    const matGlass = new THREE.MeshStandardMaterial({ color: 0x0a253c, emissive: new THREE.Color(0x0c3450), emissiveIntensity: 0.5, roughness: 0.1, metalness: 0.9 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 6.2), matHull);
    hull.position.y = 0.25;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.5, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), matHull);
    bow.position.set(0, 0.3, 4.3);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.18, 5.4), matDeck);
    deck.position.set(0, 0.72, 0.1);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.65, 1.3), matGlass);
    windshield.position.set(0, 1.08, 0.8); windshield.rotation.x = -0.35;
    const ledBar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.1), new THREE.MeshBasicMaterial({ color: 0x48e8ff }));
    ledBar.position.set(0, 0.78, 3.15);
    const headlight = new THREE.SpotLight(0x98e4ff, 20, 42, 0.6, 0.5);
    headlight.position.set(0, 0.9, 3.2);
    const hlT = new THREE.Object3D(); hlT.position.set(0, -0.5, 18);
    bt.root.add(hull, bow, deck, windshield, ledBar, headlight, hlT);
    headlight.target = hlT;

    bt.root.position.copy(bt.pos);
    bt.root.rotation.y = bt.yaw;
    this.scene.add(bt.root);
  }

  isPilotingAny() {
    return this.batwing.piloting || this.boat.piloting;
  }

  _setHeroVisible(roster, visible) {
    if (roster.activeId === 'armored_batman') {
      roster.batman.root.visible = visible;
      roster.batman.cape.mesh.visible = visible;
      if (visible) roster.batman.cape.initialized = false;
    } else if (roster.activeDCHero) {
      roster.activeDCHero.group.visible = visible;
    }
  }

  /**
   * Press [Y] anywhere to summon & board the Batwing Stealth Jet (or exit/eject)!
   */
  toggleBatwing(player, roster, batmobile) {
    if (batmobile && batmobile.driving) return;
    if (this.boat.piloting) this.toggleBoat(player, roster);

    const bw = this.batwing;
    if (bw.piloting) {
      this._exitBatwing(player, roster, false);
      return;
    }

    // If far away, swoop Batwing right to player's altitude & position immediately!
    if (bw.pos.distanceTo(player.position) > 16) {
      bw.pos.copy(player.position).add(new THREE.Vector3(0, 1.5, 0));
      bw.yaw = player.yaw;
    }
    bw.piloting = true;
    bw.speed = Math.max(16, bw.speed);
    player.state = 'batwing';
    player.grounded = false;
    this._setHeroVisible(roster, false);
    this.audio.playCapeSnap();
    this.hud.showBanner('BATWING STEALTH JET // [SHIFT] MACH AFTERBURNER · [LMB/Q] MISSILES · [SPACE] SKY-EJECT');
  }

  _exitBatwing(player, roster, eject = false) {
    const bw = this.batwing;
    bw.piloting = false;
    bw.boosting = false;
    for (const fl of bw.flames) fl.visible = false;
    bw.light.intensity = 0;
    this._setHeroVisible(roster, true);

    const fwd = new THREE.Vector3(Math.sin(bw.yaw), 0, Math.cos(bw.yaw));
    player.position.copy(bw.pos).add(new THREE.Vector3(0, eject ? 2.5 : -0.4, 0));
    player.yaw = bw.yaw;
    player.grounded = false;
    const prof = roster.getActiveProfile ? roster.getActiveProfile() : null;
    player.velocity.set(fwd.x * Math.max(18, bw.speed * 0.6), eject ? 15 : 2, fwd.z * Math.max(18, bw.speed * 0.6));
    player.state = (prof && prof.canFly) ? 'fly' : 'glide';
    player.glideSpeed = 22;
    this.audio.playCapeSnap();
    if (eject) this.hud.showBanner('BATWING SKY-EJECT INTO GLIDE!');
    else this.hud.showBanner('EXITED BATWING');
  }

  /**
   * Press [E] near the Pier Speedboat (or while piloting it) to board/exit!
   */
  toggleBoat(player, roster) {
    const bt = this.boat;
    if (bt.piloting) {
      bt.piloting = false;
      bt.boosting = false;
      this._setHeroVisible(roster, true);
      player.position.copy(bt.pos).add(new THREE.Vector3(0, 1.4, 0));
      player.velocity.set(0, 9.5, 0);
      player.state = 'jump';
      this.hud.showBanner('EXITED HARBOR SPEEDBOAT');
      return true;
    }
    if (bt.pos.distanceTo(player.position) < 9.0) {
      bt.piloting = true;
      player.state = 'boat';
      player.grounded = false;
      this._setHeroVisible(roster, false);
      this.audio.playObjectiveChime();
      this.hud.showBanner('HARBOR SPEEDBOAT // [W/A/S/D] PILOT · [SHIFT] HYDRO-BOOST · [E] EXIT');
      return true;
    }
    return false;
  }

  fireBatwingMissiles(camera) {
    if (!this.batwing.piloting || this.missileCooldown > 0) return;
    this.missileCooldown = 0.35;

    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir).normalize();
    const right = new THREE.Vector3(Math.cos(this.batwing.yaw), 0, -Math.sin(this.batwing.yaw));
    const lock = this.aerialCombat ? this.aerialCombat.lockedDrone : null;
    this.audio.playGrappleFire();
    this.cameraCtrl.addShake(0.28);

    for (const sx of [-1.45, 1.45]) {
      const start = this.batwing.pos.clone().addScaledVector(right, sx).addScaledVector(dir, 3.2);
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x58e2ff, blending: THREE.AdditiveBlending })
      );
      m.position.copy(start);
      this.scene.add(m);
      this.missiles.push({ mesh: m, pos: start, vel: dir.clone().multiplyScalar(88), lock, life: 2.5 });
    }
  }

  update(dt, time, player, roster, camera) {
    this.missileCooldown = Math.max(0, this.missileCooldown - dt);

    // 1. Update Batwing Homing Missiles (can shoot down flying Doombots, Parademons & the Ocean Leviathan!)
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const ms = this.missiles[i];
      ms.life -= dt;
      if (ms.lock && ms.lock.state !== 'DEAD' && ms.lock.state !== 'CRASHING' && ms.lock.state !== 'DEFEATED') {
        const desired = ms.lock.pos.clone().sub(ms.pos).normalize().multiplyScalar(92);
        ms.vel.lerp(desired, Math.min(1, dt * 8.5));
      }
      ms.pos.addScaledVector(ms.vel, dt);
      ms.mesh.position.copy(ms.pos);

      const gy = this.city.getGroundHeight(ms.pos.x, ms.pos.z, ms.pos.y + 1);
      let hit = ms.life <= 0 || ms.pos.y <= gy + 0.3;
      if (!hit && this.aerialCombat) {
        for (const d of this.aerialCombat.drones) {
          if (d.state === 'FLY' && d.pos.distanceTo(ms.pos) < 4.5) { hit = true; break; }
        }
        if (!hit && this.aerialCombat.leviathan && this.aerialCombat.leviathan.state !== 'DEFEATED' &&
            this.aerialCombat.leviathan.pos.distanceTo(ms.pos) < 9.5) {
          hit = true;
        }
      }
      if (!hit && this.dcChars && this.dcChars.bosses) {
        for (const b of this.dcChars.bosses) {
          if (!b.claimed && b.state !== 'DEFEATED' && b.pos.distanceTo(ms.pos) < 3.0) { hit = true; break; }
        }
      }
      if (!hit && this.combatAI) {
        for (const e of this.combatAI.enemies) {
          if (e.state !== 'KNOCKED_OUT' && e.pos.distanceTo(ms.pos) < 2.5) { hit = true; break; }
        }
      }
      if (hit) {
        this.audio.playExplosion();
        this.cameraCtrl.addShake(0.45);
        if (this.vfx) this.vfx.spawnScorchDecal(ms.pos, 4.8, 0x58e2ff);
        if (this.aerialCombat) this.aerialCombat.damageAerialAndOcean(ms.pos, 10.5, 72, this.batwing.pos);
        if (this.megaLandmarks) this.megaLandmarks.damageArea(ms.pos, 9.0);
        if (this.airshipConvoy) this.airshipConvoy.damageConvoy(ms.pos, 10.0, 62);
        if (this.combatAI) {
          this.combatAI._spawnSparks(ms.pos, 0x58e2ff, 16);
          this.combatAI.handleExplosionDamage(ms.pos, 10.5, 68);
        }
        this.scene.remove(ms.mesh);
        this.missiles.splice(i, 1);
      }
    }

    // 2. Update Batwing Stealth Jet Flight!
    const bw = this.batwing;
    if (bw.piloting) {
      if (player.consumeJustPressed('Space')) {
        this._exitBatwing(player, roster, true);
        return;
      }
      if (player.consumeJustPressed('KeyQ')) this.fireBatwingMissiles(camera);

      const fwdIn = (player.keys['KeyW'] || player.keys['ArrowUp'] ? 1 : 0) - (player.keys['KeyS'] || player.keys['ArrowDown'] ? 1 : 0);
      const bankIn = (player.keys['KeyD'] || player.keys['ArrowRight'] ? 1 : 0) - (player.keys['KeyA'] || player.keys['ArrowLeft'] ? 1 : 0);
      bw.boosting = !!(player.keys['ShiftLeft'] || player.keys['ShiftRight']);

      const targetSpd = (bw.boosting ? 64.0 : (fwdIn > 0 ? 36.0 : (fwdIn < 0 ? 4.0 : 18.0))) * this.turboMult;
      bw.speed = THREE.MathUtils.lerp(bw.speed, targetSpd, Math.min(1, dt * 3.5));

      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir).normalize();
      const targetYaw = Math.atan2(camDir.x, camDir.z);
      let dy = ((targetYaw - bw.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (dy < -Math.PI) dy += Math.PI * 2;
      bw.yaw += dy * Math.min(1, dt * 4.5) - bankIn * dt * 1.4;
      bw.pitch = THREE.MathUtils.lerp(bw.pitch, -camDir.y * 0.65, Math.min(1, dt * 5));
      bw.roll = THREE.MathUtils.lerp(bw.roll, -bankIn * 0.62 - dy * 0.55, Math.min(1, dt * 6));

      const flyDir = new THREE.Vector3(Math.sin(bw.yaw) * Math.cos(bw.pitch), -Math.sin(bw.pitch), Math.cos(bw.yaw) * Math.cos(bw.pitch)).normalize();
      if (player.keys['KeyE']) flyDir.y += 0.45;
      if (player.keys['KeyC']) flyDir.y -= 0.45;

      bw.pos.addScaledVector(flyDir, bw.speed * dt);
      bw.pos.x = THREE.MathUtils.clamp(bw.pos.x, -260, 260);
      bw.pos.z = THREE.MathUtils.clamp(bw.pos.z, -240, 320);
      const minY = this.city.getGroundHeight(bw.pos.x, bw.pos.z, bw.pos.y + 4) + 3.0;
      bw.pos.y = THREE.MathUtils.clamp(bw.pos.y, Math.max(2.0, minY), 190);

      player.position.copy(bw.pos);
      player.yaw = bw.yaw;
      player.velocity.copy(flyDir).multiplyScalar(bw.speed);

      const showFlame = bw.speed > 10;
      for (const fl of bw.flames) {
        fl.visible = showFlame;
        if (showFlame) {
          const s = (bw.boosting ? 1.35 : 0.72) + Math.sin(time * 55) * 0.2;
          fl.scale.set(s * 0.8, s * 0.8, s * 1.25);
        }
      }
      bw.light.intensity = bw.boosting ? 24 : (showFlame ? 10 : 0);
      bw.root.position.copy(bw.pos);
      bw.root.rotation.set(bw.pitch, bw.yaw, bw.roll, 'YXZ');
      if (this.audio.updateBatmobileEngine) this.audio.updateBatmobileEngine(true, bw.speed * 0.8, bw.boosting);
    }

    // 3. Update Drivable Harbor Speedboat on Rolling Atlantic Waves!
    const bt = this.boat;
    if (bt.piloting) {
      const throttle = (player.keys['KeyW'] || player.keys['ArrowUp'] ? 1 : 0) - (player.keys['KeyS'] || player.keys['ArrowDown'] ? 1 : 0);
      const steer = (player.keys['KeyA'] || player.keys['ArrowLeft'] ? 1 : 0) - (player.keys['KeyD'] || player.keys['ArrowRight'] ? 1 : 0);
      bt.boosting = !!(player.keys['ShiftLeft'] || player.keys['ShiftRight']);

      const maxSpd = (bt.boosting ? 42.0 : 24.0) * this.turboMult;
      if (throttle > 0 || bt.boosting) bt.speed = Math.min(maxSpd, bt.speed + 24 * dt);
      else if (throttle < 0) bt.speed = Math.max(-10, bt.speed - 20 * dt);
      else bt.speed *= Math.max(0, 1 - dt * 2.2);

      bt.yaw += steer * 1.85 * THREE.MathUtils.clamp(Math.abs(bt.speed) / 5, 0.2, 1) * dt;
      const fwd = new THREE.Vector3(Math.sin(bt.yaw), 0, Math.cos(bt.yaw));
      bt.pos.addScaledVector(fwd, bt.speed * dt);
      bt.pos.x = THREE.MathUtils.clamp(bt.pos.x, -260, 260);
      bt.pos.z = THREE.MathUtils.clamp(bt.pos.z, 166, 360);

      player.position.copy(bt.pos);
      player.yaw = bt.yaw;
      player.velocity.copy(fwd).multiplyScalar(bt.speed);

      // Spawn frothy white water wakes behind stern!
      bt.wakeTimer -= dt;
      if (bt.wakeTimer <= 0 && Math.abs(bt.speed) > 4) {
        bt.wakeTimer = bt.boosting ? 0.06 : 0.12;
        const wake = new THREE.Mesh(
          new THREE.RingGeometry(0.45, 0.95, 14).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: 0xd8f4ff, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
        );
        wake.position.copy(bt.pos).addScaledVector(fwd, -3.2);
        wake.position.y += 0.06;
        this.scene.add(wake);
        this.wakes.push({ mesh: wake, life: 0.85, maxLife: 0.85 });
      }
      if (this.audio.updateBatmobileEngine) this.audio.updateBatmobileEngine(true, Math.abs(bt.speed) * 0.75, bt.boosting);
    } else {
      bt.speed *= Math.max(0, 1 - dt * 3);
    }

    // Bob speedboat realistically on live 3D Atlantic ocean waves!
    if (this.beachOcean) {
      const wy = this.beachOcean.getWaveHeight(bt.pos.x, bt.pos.z, time);
      const wyF = this.beachOcean.getWaveHeight(bt.pos.x + Math.sin(bt.yaw) * 2.5, bt.pos.z + Math.cos(bt.yaw) * 2.5, time);
      bt.pos.y = wy + 0.12;
      bt.root.position.copy(bt.pos);
      bt.root.rotation.set((wy - wyF) * 0.35 - Math.max(0, bt.speed) * 0.005, bt.yaw, 0, 'YXZ');
    }

    // Animate boat wake rings
    for (let i = this.wakes.length - 1; i >= 0; i--) {
      const wk = this.wakes[i];
      wk.life -= dt;
      if (wk.life <= 0) {
        this.scene.remove(wk.mesh);
        this.wakes.splice(i, 1);
      } else {
        const p = 1 - wk.life / wk.maxLife;
        wk.mesh.scale.setScalar(1 + p * 4.5);
        wk.mesh.material.opacity = (1 - p) * 0.62;
      }
    }
  }
}
