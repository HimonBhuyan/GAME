import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

/**
 * Drivable Real 3D Batman v Superman Batmobile (`assets/batmobile/bvs_batmobile.fbx`)!
 * - Real 169,034-tri 10-mesh BvS Batmobile upgraded with dark-knight weathered gunmetal PBR,
 *   metallic titanium hydraulics, glowing LED headlights, amber markers & crimson cockpit console!
 * - Articulated real FBX parts:
 *     * `front_wheel` & `back_wheel` physically roll at accurate axle speeds
 *     * `turret` (front nose twin cannon) actively swivels to track your aim & fires 60mm plasma blasts
 *     * `door` & `door1` (iconic BvS split gull-wing butterfly doors) smoothly swing open when entering/exiting
 *     * Rear `engine` nozzle blasts dynamic blue-cyan jet afterburner flames & glow under [SHIFT] boost!
 * - Controls:
 *     * [K] Summon remotely from anywhere / Enter & Exit Batmobile
 *     * [W/S] Accelerate & Reverse, [A/D] Steer & Drift, [SHIFT] Afterburner Jet Boost (44 m/s)
 *     * [SPACE] Arkham Eject Launch (catapults hero 22m skyward directly into Bat-Glide or 3D Flight!)
 *     * [LMB / Q] Fire Front Nose Twin Turret 60mm Riot Plasma Shells
 */
export class BatmobileSystem {
  constructor(scene, city, combatAI, dcChars, audio, cameraCtrl, hud, vfx) {
    this.scene = scene;
    this.city = city;
    this.combatAI = combatAI;
    this.dcChars = dcChars;
    this.audio = audio;
    this.cameraCtrl = cameraCtrl;
    this.hud = hud;
    this.vfx = vfx;

    this.root = new THREE.Group();
    this.chassis = new THREE.Group();
    this.root.add(this.chassis);

    this.loaded = false;
    this.frontWheelMesh = null;
    this.backWheelMesh = null;
    this.turretMesh = null;
    this.doorL = null;
    this.doorR = null;
    this.doorBaseRotX = -Math.PI / 2;
    this.doorOpenAmount = 0; // 0 = sealed, 1 = gull-wing open!
    this.doorOpenTimer = 0;
    this.shells = [];

    // Park initially along the Gotham Avenue plaza just south of Wayne Tower!
    this.pos = new THREE.Vector3(14, 0.05, -52);
    this.yaw = 0;
    this.speed = 0;
    this.bodyRoll = 0;
    this.turretYaw = 0;

    this.driving = false;
    this.summoning = false;
    this.summonTarget = new THREE.Vector3();
    this.cannonCooldown = 0;
    this.boosting = false;
    this.turboMult = 1.0;
    this.megaLandmarks = null;
    this.aerialCombat = null;

    this._buildLightsAndAfterburner();
    this._loadBvSBatmobile();

    this.root.position.copy(this.pos);
    this.scene.add(this.root);
  }

  _buildLightsAndAfterburner() {
    // Real twin LED Headlight SpotLight cutting cleanly through Gotham rain & fog!
    this.headlight = new THREE.SpotLight(0xa8e4ff, 30, 56, 0.65, 0.48, 1.15);
    this.headlight.position.set(0, 0.78, 2.75);
    this.headlightTarget = new THREE.Object3D();
    this.headlightTarget.position.set(0, 0.15, 22);
    this.chassis.add(this.headlight, this.headlightTarget);
    this.headlight.target = this.headlightTarget;

    // Subtle warm-amber tail & cyan underbody rim accent lights
    this.tailGlow = new THREE.PointLight(0xff4218, 5.5, 9.5);
    this.tailGlow.position.set(0, 0.85, -2.85);
    this.chassis.add(this.tailGlow);

    // Real Rear Jet-Turbine Afterburner Flame & Light positioned at the BvS `engine` nozzle (z ≈ -2.35)
    this.afterburnerGroup = new THREE.Group();
    this.afterburnerGroup.position.set(0, 0.69, -2.42);

    const outerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.34, 2.5, 14),
      new THREE.MeshBasicMaterial({ color: 0x38c8ff, transparent: true, opacity: 0.86, blending: THREE.AdditiveBlending })
    );
    outerFlame.rotation.x = -Math.PI / 2;
    outerFlame.position.z = -1.25;

    const innerCore = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 1.65, 10),
      new THREE.MeshBasicMaterial({ color: 0xffe4a8, transparent: true, opacity: 0.94, blending: THREE.AdditiveBlending })
    );
    innerCore.rotation.x = -Math.PI / 2;
    innerCore.position.z = -0.82;

    this.afterburnerGroup.add(outerFlame, innerCore);
    this.afterburnerGroup.visible = false;

    this.afterburnerLight = new THREE.PointLight(0x46c8ff, 0, 18);
    this.afterburnerLight.position.set(0, 0.72, -3.1);
    this.chassis.add(this.afterburnerGroup, this.afterburnerLight);

    // Front Nose Turret Muzzle Flash Light
    this.muzzleLight = new THREE.PointLight(0x62e4ff, 0, 14);
    this.muzzleLight.position.set(0, 0.72, 3.15);
    this.chassis.add(this.muzzleLight);
  }

  _upgradeMaterial(oldMat, meshName) {
    const colHex = oldMat && oldMat.color ? oldMat.color.getHex() : 0x202020;
    const isTire = meshName === 'back_wheel' || (meshName === 'front_wheel' && colHex < 0x060606);
    const isInterior = meshName === 'interior';

    // Emissive LED Headlights (#e8e8e8)
    if (colHex >= 0xdcdcdc) {
      return new THREE.MeshStandardMaterial({
        color: 0xe8f6ff,
        emissive: new THREE.Color(0xa8e2ff),
        emissiveIntensity: 3.6,
        roughness: 0.12,
        metalness: 0.2,
      });
    }
    // Emissive Amber/Orange Accent & Tail Lights (#ff7200 / #ff3c00)
    if (colHex === 0xff7200 || colHex === 0xff3c00) {
      return new THREE.MeshStandardMaterial({
        color: colHex,
        emissive: new THREE.Color(colHex),
        emissiveIntensity: isInterior ? 2.8 : 3.2,
        roughness: 0.18,
        metalness: 0.25,
      });
    }
    // Cockpit crimson consoles (#8d0000)
    if (colHex === 0x8d0000) {
      return new THREE.MeshStandardMaterial({
        color: 0xaa1018,
        emissive: new THREE.Color(0xff2230),
        emissiveIntensity: 2.2,
        roughness: 0.25,
        metalness: 0.4,
      });
    }
    // Brushed Titanium / Chrome Hydraulics, Exhaust & Hubs (#969696 / #cdcdcd)
    if (colHex >= 0x808080) {
      return new THREE.MeshStandardMaterial({
        color: colHex === 0xcdcdcd ? 0x9aa4b2 : 0x626b78,
        roughness: 0.24,
        metalness: 0.90,
        envMapIntensity: 1.6,
      });
    }
    // Oversized Armored Off-Road Rubber Tires
    if (isTire) {
      return new THREE.MeshStandardMaterial({
        color: 0x0d0f13,
        roughness: 0.72,
        metalness: 0.10,
        envMapIntensity: 0.85,
      });
    }
    // Deep Obsidian Frame / Suspension / Tinted Glass (#080808 / #0c0c0c / #0f0f0f)
    if (colHex <= 0x101010) {
      return new THREE.MeshStandardMaterial({
        color: 0x101319,
        roughness: 0.36,
        metalness: 0.65,
        envMapIntensity: 1.35,
      });
    }
    // Main Weathered Gunmetal Armored BvS Batmobile Hull (#202020)
    return new THREE.MeshStandardMaterial({
      color: 0x20252e,
      roughness: 0.32,
      metalness: 0.78,
      envMapIntensity: 1.5,
    });
  }

  _loadBvSBatmobile() {
    const loader = new FBXLoader();
    loader.load(
      './assets/batmobile/bvs_batmobile.fbx',
      (fbx) => {
        // Orient real BvS Batmobile cleanly:
        // Original FBX nose (`turret`) is at -X -> rotateY(+PI/2) faces +Z forward!
        // Movie-accurate 6.01m length × 3.43m width × 1.53m height (`scale = 0.068`).
        const modelWrap = new THREE.Group();
        const scale = 0.068;
        fbx.scale.setScalar(scale);
        fbx.rotation.y = Math.PI / 2;
        fbx.position.set(0, -0.04 * scale, 0);
        modelWrap.add(fbx);

        fbx.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = true;
          o.receiveShadow = true;
          o.frustumCulled = false;

          if (Array.isArray(o.material)) {
            o.material = o.material.map((m) => this._upgradeMaterial(m, o.name));
          } else {
            o.material = this._upgradeMaterial(o.material, o.name);
          }

          if (o.name === 'front_wheel') this.frontWheelMesh = o;
          else if (o.name === 'back_wheel') this.backWheelMesh = o;
          else if (o.name === 'turret') this.turretMesh = o;
          else if (o.name === 'door') {
            this.doorL = o;
            this.doorBaseRotX = o.rotation.x;
          } else if (o.name === 'door1') {
            this.doorR = o;
          }
        });

        this.chassis.add(modelWrap);
        this.loaded = true;
      },
      undefined,
      (err) => {
        console.warn('[BatmobileSystem] Failed to load bvs_batmobile.fbx:', err);
      }
    );
  }

  /**
   * Press [K]:
   * - If currently driving -> exit cleanly beside Batmobile (opens butterfly gull-wing doors)!
   * - If standing within 8m -> swing doors open, climb inside and drive!
   * - If further away -> remotely summon Batmobile to roar in beside you!
   */
  toggleOrSummon(player, roster) {
    if (this.driving) {
      this._exitBatmobile(player, roster, false);
      return;
    }

    const dist = this.pos.distanceTo(player.position);
    if (dist < 8.2 && Math.abs(player.position.y - this.pos.y) < 3.8) {
      this._enterBatmobile(player, roster);
    } else {
      const fwd = new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw));
      const side = new THREE.Vector3(fwd.z, 0, -fwd.x);
      const dest = player.position.clone().addScaledVector(side, 4.8);
      dest.y = this.city.getGroundHeight(dest.x, dest.z, 12);

      if (dest.y > 4.0) {
        dest.set(player.position.x + 14, 0.05, player.position.z + 14);
        dest.y = this.city.getGroundHeight(dest.x, dest.z, 6);
      }

      this.summonTarget.copy(dest);
      if (this.pos.distanceTo(dest) > 55) {
        const approach = dest.clone().addScaledVector(fwd, -38);
        approach.y = this.city.getGroundHeight(approach.x, approach.z, 10);
        this.pos.copy(approach);
      }
      this.summoning = true;
      this.doorOpenTimer = 0;
      this.audio.playGrappleFire();
      this.hud.showBanner('BvS BATMOBILE REMOTE SUMMON // EN ROUTE');
    }
  }

  _enterBatmobile(player, roster) {
    this.driving = true;
    this.summoning = false;
    this.doorOpenTimer = 0.75; // Brief dramatic gull-wing canopy seal animation!
    player.state = 'batmobile';
    player.velocity.set(0, 0, 0);

    if (roster.activeId === 'armored_batman') {
      roster.batman.root.visible = false;
      roster.batman.cape.mesh.visible = false;
    } else if (roster.activeDCHero) {
      roster.activeDCHero.group.visible = false;
    }
    this.audio.playCapeSnap();
    this.hud.showBanner('BvS BATMOBILE ENGAGED // [SHIFT] JET BOOST  |  [SPACE] EJECT GLIDE  |  [LMB] NOSE TURRET');
  }

  _exitBatmobile(player, roster, ejectLaunch = false) {
    this.driving = false;
    this.boosting = false;
    this.doorOpenTimer = 2.4; // Keep gull-wing butterfly doors dramatically open briefly after exiting!
    this.afterburnerGroup.visible = false;
    this.afterburnerLight.intensity = 0;

    if (roster.activeId === 'armored_batman') {
      roster.batman.root.visible = true;
      roster.batman.cape.mesh.visible = true;
      roster.batman.cape.initialized = false;
    } else if (roster.activeDCHero) {
      roster.activeDCHero.group.visible = true;
    }

    if (ejectLaunch) {
      const fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      player.position.set(this.pos.x, this.pos.y + 2.2, this.pos.z);
      player.yaw = this.yaw;
      player.grounded = false;
      const prof = roster.getActiveProfile ? roster.getActiveProfile() : null;
      const launchSpd = Math.max(18, Math.abs(this.speed) * 0.8 + 12);
      player.velocity.set(fwd.x * launchSpd, 22.0, fwd.z * launchSpd);
      player.state = (prof && prof.canFly) ? 'fly' : 'glide';
      player.glideSpeed = Math.max(20, launchSpd);
      this.audio.playExplosion();
      this.audio.playCapeSnap();
      this.cameraCtrl.addShake(0.65);
      this.hud.showBanner('BATMOBILE EJECT LAUNCH!');
    } else {
      const side = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const exitPos = this.pos.clone().addScaledVector(side, 2.65);
      exitPos.y = this.city.getGroundHeight(exitPos.x, exitPos.z, this.pos.y + 4);
      player.position.copy(exitPos);
      player.velocity.set(0, 0, 0);
      player.grounded = true;
      player.state = 'idle';
      this.hud.showBanner('EXITED BvS BATMOBILE');
    }
  }

  fireRiotCannon(camera) {
    if (!this.driving || this.cannonCooldown > 0) return;
    this.cannonCooldown = 0.36;

    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir).normalize();
    const fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const muzzle = this.pos.clone().add(new THREE.Vector3(0, 0.72, 0)).addScaledVector(fwd, 3.05);

    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x62e4ff, blending: THREE.AdditiveBlending })
    );
    const light = new THREE.PointLight(0x62e4ff, 14, 14);
    shell.add(light);
    shell.position.copy(muzzle);
    this.scene.add(shell);

    this.muzzleLight.intensity = 22;
    this.audio.playExplosion();
    this.cameraCtrl.addShake(0.32);

    this.shells.push({
      mesh: shell,
      pos: muzzle,
      vel: camDir.multiplyScalar(76),
      life: 1.4,
    });
  }

  update(dt, time, player, roster, camera) {
    this.cannonCooldown = Math.max(0, this.cannonCooldown - dt);
    if (this.muzzleLight.intensity > 0.1) {
      this.muzzleLight.intensity = Math.max(0, this.muzzleLight.intensity - dt * 140);
    }

    // 1. Update fired Front Nose Turret 60mm Riot Plasma Shells
    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.life -= dt;
      s.pos.addScaledVector(s.vel, dt);
      s.mesh.position.copy(s.pos);

      let hit = s.life <= 0;
      const gy = this.city.getGroundHeight(s.pos.x, s.pos.z, s.pos.y + 1);
      if (s.pos.y <= gy + 0.25) hit = true;

      if (!hit && this.combatAI) {
        for (const e of this.combatAI.enemies) {
          if (e.state === 'KNOCKED_OUT') continue;
          if (e.pos.distanceTo(s.pos) < 2.2) { hit = true; break; }
        }
      }
      if (!hit && this.dcChars && this.dcChars.bosses) {
        for (const b of this.dcChars.bosses) {
          if (b.claimed || b.state === 'DEFEATED') continue;
          if (b.pos.distanceTo(s.pos) < 2.4) { hit = true; break; }
        }
      }

      if (hit) {
        this.audio.playExplosion();
        this.cameraCtrl.addShake(0.42);
        if (this.vfx) this.vfx.spawnScorchDecal(s.pos, 3.6, 0x58e2ff);
        if (this.megaLandmarks) this.megaLandmarks.damageArea(s.pos, 7.5);
        if (this.aerialCombat) this.aerialCombat.damageAerialAndOcean(s.pos, 8.5, 64, this.pos);
        if (this.airshipConvoy) this.airshipConvoy.damageConvoy(s.pos, 8.0, 52);
        if (this.combatAI) {
          this.combatAI._spawnSparks(s.pos, 0x58e2ff, 14);
          this.combatAI.handleExplosionDamage(s.pos, 7.5, 58);
        }
        for (const d of this.city.destructibles) {
          if (!d.destroyed && d.pos.distanceTo(s.pos) < 6.5) this.city.damageDestructible(d, 55);
        }
        for (const it of this.city.interactables) {
          if (it.type === 'junction' && it.active && !it.completed && it.pos.distanceTo(s.pos) < 5.0) {
            this.city.disablePowerJunction(it);
          }
        }
        this.scene.remove(s.mesh);
        this.shells.splice(i, 1);
      }
    }

    // 2. Remote Autonomous Summon Approach
    if (this.summoning && !this.driving) {
      const toDest = this.summonTarget.clone().sub(this.pos);
      toDest.y = 0;
      const dist = toDest.length();
      if (dist < 5.0) {
        this.summoning = false;
        this.speed = 0;
        this.doorOpenTimer = 3.2; // Swing butterfly canopy doors open welcoming Batman!
        this.hud.showBanner('BvS BATMOBILE ARRIVED — PRESS [K] TO ENTER');
      } else {
        toDest.normalize();
        this.yaw = Math.atan2(toDest.x, toDest.z);
        this.speed = Math.min(27, dist * 1.4 + 6);
        this.pos.addScaledVector(toDest, this.speed * dt);
        this.city.resolvePlayerCollision(this.pos, 2.0, 1.8);
        this.pos.y = this.city.getGroundHeight(this.pos.x, this.pos.z, this.pos.y + 3);
      }
    }

    // 3. Active Player Driving Controls!
    if (this.driving) {
      const throttle = (player.keys['KeyW'] || player.keys['ArrowUp'] ? 1 : 0) - (player.keys['KeyS'] || player.keys['ArrowDown'] ? 1 : 0);
      const steerIn = (player.keys['KeyA'] || player.keys['ArrowLeft'] ? 1 : 0) - (player.keys['KeyD'] || player.keys['ArrowRight'] ? 1 : 0);
      this.boosting = !!(player.keys['ShiftLeft'] || player.keys['ShiftRight']) && throttle >= 0;

      if (player.consumeJustPressed('Space')) {
        this._exitBatmobile(player, roster, true);
        return;
      }
      if (player.consumeJustPressed('KeyQ')) {
        this.fireRiotCannon(camera);
      }

      const maxSpd = (this.boosting ? 44.0 : 28.0) * this.turboMult;
      const accel = this.boosting ? 35.0 : 21.0;
      if (throttle > 0 || this.boosting) {
        this.speed = Math.min(maxSpd, this.speed + accel * dt);
      } else if (throttle < 0) {
        this.speed = Math.max(-14.0, this.speed - 28.0 * dt);
      } else {
        this.speed *= Math.max(0, 1 - dt * 2.8);
      }

      const turnFactor = THREE.MathUtils.clamp(Math.abs(this.speed) / 6.0, 0, 1) * (this.speed >= 0 ? 1 : -1);
      this.yaw += steerIn * 2.05 * turnFactor * dt;
      this.bodyRoll = THREE.MathUtils.lerp(this.bodyRoll, -steerIn * turnFactor * 0.08, Math.min(1, dt * 8));

      const fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      this.pos.addScaledVector(fwd, this.speed * dt);

      // Allow driving across Gotham Beach, Wooden Pier, AND the elevated Gotham Suspension Bridge!
      const onPier = Math.abs(this.pos.x) < 4.8 && this.pos.y > 0.6;
      const onBridge = this.pos.x > 20 && Math.abs(this.pos.z - 178) < 9.5;
      const maxX = onBridge ? 236 : 210;
      this.pos.x = THREE.MathUtils.clamp(this.pos.x, -210, maxX);
      const maxBeachZ = onBridge ? 185 : (onPier ? 193 : (this.city.beachOcean ? 157 + this.city.beachOcean.getShoreZOffset(this.pos.x) : 210));
      this.pos.z = THREE.MathUtils.clamp(this.pos.z, -210, maxBeachZ);
      this.city.resolvePlayerCollision(this.pos, 2.05, 1.8);
      this.pos.y = this.city.getGroundHeight(this.pos.x, this.pos.z, this.pos.y + 2.5);

      player.position.copy(this.pos);
      player.yaw = this.yaw;
      player.velocity.copy(fwd).multiplyScalar(this.speed);

      // Swivel REAL BvS front nose twin turret smoothly toward camera aim!
      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir);
      let relYaw = Math.atan2(camDir.x, camDir.z) - this.yaw;
      relYaw = ((relYaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (relYaw < -Math.PI) relYaw += Math.PI * 2;
      this.turretYaw = THREE.MathUtils.lerp(this.turretYaw, THREE.MathUtils.clamp(relYaw, -0.95, 0.95), Math.min(1, dt * 12));

      // Rear Jet-Turbine Afterburner Flame visuals
      this.afterburnerGroup.visible = this.boosting && this.speed > 7;
      if (this.afterburnerGroup.visible) {
        const fl = 0.85 + Math.sin(time * 52) * 0.28;
        this.afterburnerGroup.scale.set(fl, fl, 0.9 + Math.sin(time * 40) * 0.25);
        this.afterburnerLight.intensity = 18;
      } else {
        this.afterburnerLight.intensity = 0;
      }

      // High-Speed Ramming Impact against Thugs, Bosses & Destructibles!
      if (Math.abs(this.speed) > 9.5) {
        if (this.combatAI) {
          for (const e of this.combatAI.enemies) {
            if (e.state === 'KNOCKED_OUT') continue;
            if (e.pos.distanceTo(this.pos) < 2.8) {
              this.combatAI._damageEnemy(e, 72, this.pos, true);
              this.cameraCtrl.addShake(0.45);
            }
          }
        }
        if (this.dcChars && this.dcChars.bosses) {
          for (const b of this.dcChars.bosses) {
            if (b.claimed || b.state === 'DEFEATED') continue;
            if (b.pos.distanceTo(this.pos) < 3.2) {
              this.dcChars.damageBoss(42, this.pos, true, b);
              this.speed *= 0.45;
              this.cameraCtrl.addShake(0.6);
            }
          }
        }
        for (const d of this.city.destructibles) {
          if (!d.destroyed && d.pos.distanceTo(this.pos) < 3.0) {
            this.city.damageDestructible(d, 50);
          }
        }
      }

      if (this.audio.updateBatmobileEngine) {
        this.audio.updateBatmobileEngine(true, Math.abs(this.speed), this.boosting);
      }
    } else {
      this.speed *= Math.max(0, 1 - dt * 4);
      this.bodyRoll = THREE.MathUtils.lerp(this.bodyRoll, 0, Math.min(1, dt * 6));
      this.turretYaw = THREE.MathUtils.lerp(this.turretYaw, 0, Math.min(1, dt * 6));
      if (this.audio.updateBatmobileEngine) {
        this.audio.updateBatmobileEngine(this.summoning, Math.abs(this.speed), false);
      }
    }

    // 4. Animate Real BvS Batmobile Articulated Parts!
    // Front & rear tires roll at physically accurate angular speeds (radius ≈ 0.50m front, 0.65m rear)
    if (this.frontWheelMesh) this.frontWheelMesh.rotation.y -= (this.speed * dt) / 0.50;
    if (this.backWheelMesh)  this.backWheelMesh.rotation.y  -= (this.speed * dt) / 0.65;
    if (this.turretMesh)     this.turretMesh.rotation.z      = this.turretYaw;

    // Iconic BvS split butterfly gull-wing cockpit doors smoothly open/close!
    if (this.doorOpenTimer > 0) this.doorOpenTimer = Math.max(0, this.doorOpenTimer - dt);
    const nearStand = !this.driving && !this.summoning && this.pos.distanceTo(player.position) < 5.5;
    const targetOpen = (this.doorOpenTimer > 0 && !this.driving) || nearStand ? 1.0 : 0.0;
    this.doorOpenAmount = THREE.MathUtils.lerp(this.doorOpenAmount, targetOpen, Math.min(1, dt * 6.5));
    const swing = this.doorOpenAmount * 0.78;
    if (this.doorL) this.doorL.rotation.x = this.doorBaseRotX - swing;
    if (this.doorR) this.doorR.rotation.x = this.doorBaseRotX + swing;

    this.chassis.rotation.z = this.bodyRoll;
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
  }
}
