import * as THREE from 'three';

/**
 * 16 Distinct Playable Heroes & Super-Villains — 48 Unique Real-Time 3D Superpowers!
 * Every single playable character has 3 completely distinct powers on [Q], [1], and [2] (ULT):
 *  1. Armored Batman  -> Triple Batarang / Explosive Gel / Bat-Swarm Storm
 *  2. Batman (BvS)    -> EMP Sonic Dome / Kryptonite Gas / Batmobile Mortar
 *  3. Batman (JL)     -> Batwing Strike / Smoke Vanish / Watchtower Ion Beam
 *  4. Superman        -> Heat Vision / Super-Breath / Solar Flare Supernova
 *  5. Supergirl       -> Freeze Breath / Solar Eye-Beam / Meteor Dive
 *  6. The Flash       -> Speed Time Blitz / Cyclone Tornado / Infinite Dash
 *  7. Wonder Woman    -> Bracelet Blast / Lasso of Truth / Zeus Godkiller
 *  8. Black Adam      -> Chain Lightning / Aton Nova / Six Gods Storm
 *  9. Shazam          -> SHAZAM! Bolt / Bolt of Zeus / Eternity Thunderclap
 * 10. Hawkman         -> Meteor Slam / Gale Wing Gust / Sky Meteors
 * 11. Cyborg          -> White Noise Cannon / Boom Tube Warp / Overdrive Volley
 * 12. Blue Beetle     -> Scarab Swarm / Energy Blades / Scarab Cannon
 * 13. Aquaman (JL)    -> Tidal Vortex / Poseidon Bolt / Tsunami Surge
 * 14. King Arthur     -> Trident Lance / Atlantean Aegis / Seven Seas Call
 * 15. Doomsday        -> Thermal Eye-Blast / Bone-Spike Quake / Adaptive Supernova
 * 16. Doctor Doom     -> Latverian Lasers / Arcane Force Field / Latverian Sigil
 */
export class SuperAbilities {
  constructor(scene, city, combatAI, dcChars, audio, cameraCtrl, atmosphere, hud) {
    this.scene = scene;
    this.city = city;
    this.combatAI = combatAI;
    this.dcChars = dcChars;
    this.audio = audio;
    this.cameraCtrl = cameraCtrl;
    this.atmosphere = atmosphere;
    this.hud = hud;

    this.activeFX = [];
    this.projectiles = [];
    this.frozenCages = []; // Ice blocks encasing Supergirl-frozen enemies!
    this.speedBlitzTimer = 0; // Active Flash Speed Force time-dilation timer!
  }

  isSpeedBlitzActive() {
    return this.speedBlitzTimer > 0;
  }

  /**
   * Executes any of the active character's 3 distinct Super Abilities:
   * slot 0 = [Q] Signature Power, slot 1 = [1] Tactical Power, slot 2 = [2] Ultimate Power!
   */
  trigger(player, camera, slotIndex = 0) {
    const prof = player.character.getActiveProfile ? player.character.getActiveProfile() : null;
    if (!prof || !prof.powers) return;
    const pw = prof.powers[slotIndex] || prof.powers[0];
    if (!pw) return;

    const pType = pw.type;
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir).normalize();
    const eyeOrigin = player.position.clone().add(new THREE.Vector3(0, 1.62, 0));

    player.yaw = Math.atan2(camDir.x, camDir.z);
    if (slotIndex === 2) {
      this.hud.showBanner(`ULTIMATE // ${pw.name.toUpperCase()}!`);
    }

    switch (pType) {
      // Slot 0 signature powers
      case 'triple_batarang':   this._castTripleBatarang(player, eyeOrigin, camDir); break;
      case 'emp_blast':         this._castEMPDome(player); break;
      case 'tactical_missiles': this._castBatwingMissiles(player, eyeOrigin, camDir, 2); break;
      case 'heat_vision':       this._castHeatVision(player, camera, 1.15); break;
      case 'freeze_breath':     this._castFreezeBreath(player, eyeOrigin, camDir); break;
      case 'speed_blitz':       this._castSpeedBlitz(player); break;
      case 'bracelet_wave':     this._castBraceletWave(player); break;
      case 'kahndaq_chain':     this._castChainLightning(player, eyeOrigin, camDir); break;
      case 'shazam_bolt':       this._castShazamBolt(player, eyeOrigin, camDir); break;
      case 'meteor_slam':       this._castMeteorSlam(player); break;
      case 'sonic_cannon':      this._castSonicCannon(player, camera, 0x4ae6ff, 0.36); break;
      case 'scarab_swarm':      this._castScarabSwarm(player, eyeOrigin, camDir, 5, 0x38d8ff); break;
      case 'tidal_vortex':      this._castTidalVortex(player); break;
      case 'trident_lance':     this._castTridentLance(player, eyeOrigin, camDir, 0xffd24c); break;

      // Slot 1 & 2 distinct Tactical & Ultimate powers!
      case 'explosive_gel':     this._castRadialBurst(player, 0xff8c28, 10.5, 48, 2.4); break;
      case 'bat_swarm':         this._castBatSwarm(player); break;
      case 'kryptonite_gas':    this._castKryptoniteGas(player, eyeOrigin, camDir); break;
      case 'batmobile_mortar':  this._castSkyBarrage(player, eyeOrigin, camDir, 5, 0xff6222, 62); break;
      case 'smoke_vanish':      this._castSmokeVanish(player); break;
      case 'orbital_ion_beam':  this._castSkyColumn(player, eyeOrigin, camDir, 0x38e2ff, 15.0, 82); break;
      case 'super_breath':      this._castWindCone(player, eyeOrigin, camDir, 0xb8e8ff, 20, 38, 16); break;
      case 'solar_flare':       this._castSolarFlare(player); break;
      case 'twin_solar_beam':   this._castHeatVision(player, camera, 0.78); break;
      case 'orbital_dive':      this._castOrbitalDive(player); break;
      case 'cyclone_tornado':   this._castCycloneTornado(player, eyeOrigin, camDir); break;
      case 'lightning_dash':    this._castLightningDash(player, camDir); break;
      case 'lasso_snare':       this._castLassoSnare(player, eyeOrigin, camDir); break;
      case 'godkiller_wrath':   this._castGodkillerWrath(player); break;
      case 'aton_nova':         this._castRadialBurst(player, 0xffb824, 14.5, 62, 2.6); break;
      case 'six_gods_storm':    this._castMultiLightningPillars(player, eyeOrigin, camDir, 5, 0xffcc32); break;
      case 'zeus_bolt_spear':   this._castTridentLance(player, eyeOrigin, camDir, 0xfff08a); break;
      case 'eternity_clap':     this._castEternityClap(player); break;
      case 'wing_gale':         this._castWindCone(player, eyeOrigin, camDir, 0xf5c852, 16, 42, 14); break;
      case 'thanagar_barrage':  this._castSkyBarrage(player, eyeOrigin, camDir, 4, 0xf5a832, 66); break;
      case 'boom_tube_warp':    this._castBoomTubeWarp(player, camDir); break;
      case 'plasma_overdrive':  this._castPlasmaOverdrive(player, eyeOrigin, camDir); break;
      case 'scarab_blades':     this._castScarabBlades(player); break;
      case 'khajida_overbeam':  this._castSonicCannon(player, camera, 0x26b8ff, 0.68); break;
      case 'hydro_bolt':        this._castTridentLance(player, eyeOrigin, camDir, 0x38ffe4); break;
      case 'tsunami_wall':      this._castTsunamiWall(player, camDir); break;
      case 'ocean_shield':      this._castOceanShield(player); break;
      case 'seven_seas_call':   this._castSevenSeasCall(player, eyeOrigin, camDir); break;

      // Doomsday & Doctor Doom Villain Superpowers (6 Distinct Lore-Accurate Powers!)
      case 'doomsday_thermal':  this._castDoomsdayThermal(player, camera); break;
      case 'bone_quake':        this._castBoneQuake(player); break;
      case 'adaptive_nova':     this._castAdaptiveNova(player); break;
      case 'doom_finger_lasers':this._castDoomFingerLasers(player, eyeOrigin, camDir); break;
      case 'doom_force_field':  this._castDoomForceField(player); break;
      case 'doom_sigil_apoc':   this._castDoomSigilApocalypse(player, eyeOrigin, camDir); break;
      default:                  this._castTripleBatarang(player, eyeOrigin, camDir); break;
    }
  }

  // Helper: gather all damageable conscious targets (enemies + all active un-claimed World Bosses)
  _getAllTargets() {
    const list = [];
    for (const e of this.combatAI.enemies) {
      if (e.state !== 'KNOCKED_OUT') list.push({ kind: 'enemy', ref: e, pos: e.pos.clone().add(new THREE.Vector3(0, 1.25, 0)) });
    }
    if (this.dcChars && this.dcChars.bosses) {
      for (const b of this.dcChars.bosses) {
        if (!b.claimed && b.state !== 'DEFEATED') {
          const yOff = b.id === 'doomsday' ? 1.7 : 1.35;
          list.push({ kind: 'boss', ref: b, pos: b.pos.clone().add(new THREE.Vector3(0, yOff, 0)) });
        }
      }
    }
    return list;
  }

  _hitTarget(target, dmg, sourcePos, heavy = true, stunTime = 1.8) {
    if (target.kind === 'enemy') {
      this.combatAI._damageEnemy(target.ref, dmg, sourcePos, heavy);
      if (target.ref.state !== 'KNOCKED_OUT' && stunTime > 0) {
        target.ref.state = 'STUNNED';
        target.ref.stateTimer = Math.max(target.ref.stateTimer || 0, stunTime);
      }
    } else if (target.kind === 'boss') {
      this.dcChars.damageBoss(dmg, sourcePos, heavy, target.ref);
    }
  }

  _damageArea(center, radius, dmg, sourcePos, { heavy = true, stun = 2.0, disableJunctions = true, explodeBarrels = true } = {}) {
    for (const t of this._getAllTargets()) {
      const d = t.pos.distanceTo(center);
      if (d <= radius) {
        const falloff = 1.0 - (d / (radius * 1.4));
        this._hitTarget(t, dmg * Math.max(0.45, falloff), sourcePos, heavy, stun);
      }
    }
    if (disableJunctions) {
      for (const it of this.city.interactables) {
        if (it.type === 'junction' && it.active && !it.completed && it.pos.distanceTo(center) <= radius) {
          this.city.disablePowerJunction(it);
        }
      }
    }
    if (explodeBarrels) {
      for (const d of this.city.destructibles) {
        if (!d.destroyed && d.pos.distanceTo(center) <= radius) {
          this.city.damageDestructible(d, 40);
        }
      }
      if (this.megaLandmarks) this.megaLandmarks.damageArea(center, radius);
    }
    if (this.aerialCombat && dmg > 0) {
      this.aerialCombat.damageAerialAndOcean(center, radius + 3.0, dmg, sourcePos);
    }
    if (this.airshipConvoy && dmg > 0) {
      this.airshipConvoy.damageConvoy(center, radius + 2.5, dmg);
    }
  }

  _findAimTargets(origin, camDir, maxRange = 46, maxCount = 3) {
    const cands = [];
    for (const it of this.city.interactables) {
      if (it.type === 'junction' && it.active && !it.completed) {
        const d = it.pos.distanceTo(origin);
        const dot = it.pos.clone().sub(origin).normalize().dot(camDir);
        if (d < maxRange && dot > 0.65) cands.push({ kind: 'junction', ref: it, pos: it.pos.clone(), score: (1 - dot) * 50 + d * 0.25 });
      }
    }
    for (const t of this._getAllTargets()) {
      const d = t.pos.distanceTo(origin);
      const dot = t.pos.clone().sub(origin).normalize().dot(camDir);
      if (d < maxRange && dot > 0.62) cands.push({ ...t, score: (1 - dot) * 55 + d * 0.25 });
    }
    for (const b of this.city.destructibles) {
      if (!b.destroyed && b.type === 'barrel') {
        const d = b.pos.distanceTo(origin);
        const dot = b.pos.clone().sub(origin).normalize().dot(camDir);
        if (d < maxRange && dot > 0.72) cands.push({ kind: 'barrel', ref: b, pos: b.pos.clone(), score: (1 - dot) * 60 + d * 0.3 });
      }
    }
    cands.sort((a, b) => a.score - b.score);
    return cands.slice(0, maxCount);
  }

  // ===========================================================================
  // 1. ARMORED BATMAN — TRIPLE SHOCK BATARANGS
  // ===========================================================================
  _castTripleBatarang(player, origin, camDir) {
    const locks = this._findAimTargets(origin, camDir, 46, 3);
    const angles = [-0.16, 0, 0.16];
    this.audio.playBatarangThrow();

    for (let i = 0; i < 3; i++) {
      const dir = camDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angles[i]).normalize();
      const g = new THREE.Group();
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.022, 0.09), this.combatAI.matBatarang);
      wingL.position.x = -0.1; wingL.rotation.y = 0.28;
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.022, 0.09), this.combatAI.matBatarang);
      wingR.position.x = 0.1; wingR.rotation.y = -0.28;
      const shockRing = new THREE.Mesh(
        new THREE.RingGeometry(0.18, 0.27, 12),
        new THREE.MeshBasicMaterial({ color: 0x58e2ff, transparent: true, opacity: 0.75, side: THREE.DoubleSide })
      );
      shockRing.rotation.x = Math.PI / 2;
      g.add(wingL, wingR, shockRing);
      g.position.copy(origin);
      this.scene.add(g);

      this.projectiles.push({
        kind: 'batarang',
        mesh: g,
        pos: origin.clone(),
        vel: dir.multiplyScalar(44),
        lock: locks[i] || locks[0] || null,
        damage: 20,
        stun: 2.2,
        color: 0x58e2ff,
        spin: true,
        life: 1.5,
      });
    }
  }

  // ===========================================================================
  // 2. BATMAN (BvS) — WAYNE-TECH EMP SONIC DOME
  // ===========================================================================
  _castEMPDome(player) {
    const center = player.position.clone().add(new THREE.Vector3(0, 0.6, 0));
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0x42b8ff, wireframe: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.08, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0x80e4ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
    );
    ring.rotation.x = Math.PI / 2;
    dome.position.copy(center);
    ring.position.copy(center);
    const light = new THREE.PointLight(0x46c0ff, 22, 22);
    light.position.copy(center);
    this.scene.add(dome, ring, light);

    this.audio.playDetectiveToggle(true);
    this.audio.playFinisherBoom();
    this.cameraCtrl.addShake(0.45);
    this.atmosphere.triggerImpactChroma(0.9);
    this._damageArea(center, 13.5, 36, player.position, { heavy: true, stun: 3.5 });

    this.activeFX.push({
      life: 0.65,
      maxLife: 0.65,
      update: (p) => {
        const r = 1 + p * 12.5;
        dome.scale.setScalar(r);
        ring.scale.setScalar(r * 1.05);
        dome.material.opacity = (1 - p) * 0.8;
        ring.material.opacity = (1 - p) * 0.9;
        light.intensity = (1 - p) * 22;
      },
      cleanup: () => { this.scene.remove(dome, ring, light); },
    });
  }

  // ===========================================================================
  // 3. BATMAN (JL TACTICAL) — BATWING TWIN MICRO-MISSILE STRIKE
  // ===========================================================================
  _castBatwingMissiles(player, origin, camDir, count = 2) {
    const locks = this._findAimTargets(origin, camDir, 52, count);
    const fallback = origin.clone().addScaledVector(camDir, 18);
    fallback.y = this.city.getGroundHeight(fallback.x, fallback.z, fallback.y + 8) + 0.5;
    this.audio.playGrappleFire();

    for (let i = 0; i < count; i++) {
      const targetPos = locks[i] ? locks[i].pos.clone() : fallback.clone().add(new THREE.Vector3((i - 0.5) * 3.5, 0, 0));
      const startPos = targetPos.clone().add(new THREE.Vector3((i === 0 ? -7 : 7), 24, -6));
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.9, 8), new THREE.MeshBasicMaterial({ color: 0xd8f0ff }));
      body.rotation.x = Math.PI / 2;
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: 0x4ad8ff, blending: THREE.AdditiveBlending }));
      flame.position.z = -0.5;
      const light = new THREE.PointLight(0x4ad8ff, 10, 12);
      g.add(body, flame, light);
      g.position.copy(startPos);
      this.scene.add(g);

      const dir = targetPos.clone().sub(startPos).normalize();
      this.projectiles.push({
        kind: 'missile',
        mesh: g,
        pos: startPos,
        vel: dir.multiplyScalar(42),
        lock: locks[i] || null,
        damage: 52,
        aoeRadius: 6.5,
        color: 0x4ad8ff,
        life: 1.8,
      });
    }
  }

  // ===========================================================================
  // 4. SUPERMAN — SUSTAINED TWIN CRIMSON HEAT VISION LASER BEAMS
  // ===========================================================================
  _castHeatVision(player, camera, duration = 1.15) {
    const beamMat = new THREE.MeshBasicMaterial({ color: 0xff2233, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffd0d4, transparent: true, opacity: 0.95 });
    const beamGeo = new THREE.CylinderGeometry(0.055, 0.085, 1, 8);
    beamGeo.translate(0, 0.5, 0);
    beamGeo.rotateX(Math.PI / 2);

    const beamL = new THREE.Mesh(beamGeo, beamMat);
    const beamR = new THREE.Mesh(beamGeo, beamMat);
    const coreL = new THREE.Mesh(beamGeo, coreMat);
    const coreR = new THREE.Mesh(beamGeo, coreMat);
    const eyeGlow = new THREE.PointLight(0xff2030, 14, 14);
    const hitGlow = new THREE.PointLight(0xff4422, 18, 16);
    this.scene.add(beamL, beamR, coreL, coreR, eyeGlow, hitGlow);

    this.audio.playDetectiveToggle(true);
    this.cameraCtrl.addShake(0.32);
    let tickAccum = 0;

    this.activeFX.push({
      life: duration,
      maxLife: duration,
      update: (p, dt) => {
        const dir = new THREE.Vector3();
        camera.getWorldDirection(dir).normalize();
        player.yaw = Math.atan2(dir.x, dir.z);

        const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
        const eyeBase = player.position.clone().add(new THREE.Vector3(0, 1.78, 0));
        const leftEye = eyeBase.clone().addScaledVector(right, 0.065);
        const rightEye = eyeBase.clone().addScaledVector(right, -0.065);

        const worldHit = this.city.raycastWorld(eyeBase, dir, 52);
        const beamLen = worldHit || 52;
        const endPt = eyeBase.clone().addScaledVector(dir, beamLen);

        beamL.position.copy(leftEye); beamL.lookAt(endPt); beamL.scale.set(1, 1, beamLen);
        beamR.position.copy(rightEye); beamR.lookAt(endPt); beamR.scale.set(1, 1, beamLen);
        coreL.position.copy(leftEye); coreL.lookAt(endPt); coreL.scale.set(0.45, 0.45, beamLen);
        coreR.position.copy(rightEye); coreR.lookAt(endPt); coreR.scale.set(0.45, 0.45, beamLen);

        eyeGlow.position.copy(eyeBase);
        hitGlow.position.copy(endPt);

        // Continuous scorch damage along beam ray every 0.14s!
        tickAccum += dt;
        if (tickAccum >= 0.14) {
          tickAccum = 0;
          this.combatAI._spawnSparks(endPt, 0xff4832, 4);
          for (const t of this._getAllTargets()) {
            const toT = t.pos.clone().sub(eyeBase);
            const proj = toT.dot(dir);
            if (proj > 0 && proj < beamLen + 1.5) {
              const perp = toT.sub(dir.clone().multiplyScalar(proj)).length();
              if (perp < 1.45) {
                this._hitTarget(t, 16, player.position, false, 0.6);
              }
            }
          }
          // Melt barrels & security junctions cleanly!
          for (const it of this.city.interactables) {
            if (it.type === 'junction' && it.active && !it.completed && it.pos.distanceTo(endPt) < 2.2) {
              this.city.disablePowerJunction(it);
            }
          }
          for (const d of this.city.destructibles) {
            if (!d.destroyed && d.pos.distanceTo(endPt) < 2.4) {
              this.city.damageDestructible(d, 30);
            }
          }
        }
      },
      cleanup: () => { this.scene.remove(beamL, beamR, coreL, coreR, eyeGlow, hitGlow); },
    });
  }

  // ===========================================================================
  // 5. SUPERGIRL — KRYPTONIAN FREEZE BREATH CONE (ENCASES FOES IN ICE BLOCKS!)
  // ===========================================================================
  _castFreezeBreath(player, origin, camDir) {
    const coneGeo = new THREE.ConeGeometry(3.8, 17, 20, 1, true);
    coneGeo.translate(0, -8.5, 0);
    coneGeo.rotateX(-Math.PI / 2);
    const coneMat = new THREE.MeshBasicMaterial({
      color: 0x8ef2ff,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const cone = new THREE.Mesh(coneGeo, coneMat);
    cone.position.copy(origin);
    cone.lookAt(origin.clone().add(camDir));
    const frostLight = new THREE.PointLight(0x88f0ff, 14, 18);
    frostLight.position.copy(origin).addScaledVector(camDir, 4);
    this.scene.add(cone, frostLight);

    this.audio.playCapeWhoosh(1.0);
    this.cameraCtrl.addShake(0.24);

    // Freeze every enemy inside the 18m forward frost cone inside translucent 3D Ice Blocks for 5s!
    for (const t of this._getAllTargets()) {
      const toT = t.pos.clone().sub(origin);
      const dist = toT.length();
      if (dist < 18.5 && toT.normalize().dot(camDir) > 0.68) {
        this._hitTarget(t, 28, player.position, false, 5.2);
        const iceBlock = new THREE.Mesh(
          new THREE.BoxGeometry(1.15, 2.05, 1.15),
          new THREE.MeshStandardMaterial({
            color: 0x9cf5ff,
            emissive: new THREE.Color(0x227898),
            emissiveIntensity: 0.6,
            roughness: 0.12,
            metalness: 0.15,
            transparent: true,
            opacity: 0.58,
          })
        );
        iceBlock.position.copy(t.ref.pos).add(new THREE.Vector3(0, 1.0, 0));
        this.scene.add(iceBlock);
        this.frozenCages.push({ mesh: iceBlock, target: t.ref, life: 5.0 });
      }
    }
    this._damageArea(origin.clone().addScaledVector(camDir, 9), 7.5, 0, player.position, { heavy: false, stun: 0 });

    this.activeFX.push({
      life: 1.05,
      maxLife: 1.05,
      update: (p) => {
        cone.scale.set(0.6 + p * 0.7, 0.6 + p * 0.7, 0.5 + p * 0.7);
        coneMat.opacity = Math.sin(p * Math.PI) * 0.45;
        frostLight.intensity = Math.sin(p * Math.PI) * 14;
      },
      cleanup: () => { this.scene.remove(cone, frostLight); },
    });
  }

  // ===========================================================================
  // 6. THE FLASH — SPEED FORCE TIME-DILATION BLITZ (0.22x WORLD TIME!)
  // ===========================================================================
  _castSpeedBlitz(player) {
    this.speedBlitzTimer = 3.2;
    this.audio.playDetectiveToggle(true);
    this.atmosphere.triggerImpactChroma(1.0);
    this.cameraCtrl.addShake(0.32);
    this.hud.showBanner('SPEED FORCE BLITZ // WORLD TIME SLOWED!');

    // Expanding blue Speed Force ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.1, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0x55dcff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(player.position).add(new THREE.Vector3(0, 1.0, 0));
    this.scene.add(ring);

    // Zap immediately adjacent foes with Speed Force static
    this._damageArea(player.position, 8.5, 24, player.position, { heavy: false, stun: 2.4 });

    this.activeFX.push({
      life: 0.55,
      maxLife: 0.55,
      update: (p) => {
        ring.scale.setScalar(1 + p * 14);
        ring.material.opacity = (1 - p) * 0.9;
      },
      cleanup: () => { this.scene.remove(ring); },
    });
  }

  // ===========================================================================
  // 7. WONDER WOMAN — BRACELETS OF SUBMISSION GOLDEN SHOCKWAVE (16m)
  // ===========================================================================
  _castBraceletWave(player) {
    const center = player.position.clone().add(new THREE.Vector3(0, 1.15, 0));
    const torus = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.18, 12, 36),
      new THREE.MeshBasicMaterial({ color: 0xffd24c, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
    );
    torus.rotation.x = Math.PI / 2;
    torus.position.copy(center);

    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(1, 20, 14),
      new THREE.MeshBasicMaterial({ color: 0xffae28, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
    );
    shell.position.copy(center);
    const light = new THREE.PointLight(0xffcc44, 28, 28);
    light.position.copy(center);
    this.scene.add(torus, shell, light);

    this.audio.playCounterClang();
    this.audio.playFinisherBoom();
    this.cameraCtrl.addShake(0.65);
    this.atmosphere.triggerImpactChroma(1.0);
    this._damageArea(center, 16.5, 58, player.position, { heavy: true, stun: 2.8 });

    this.activeFX.push({
      life: 0.72,
      maxLife: 0.72,
      update: (p) => {
        const r = 1 + Math.pow(p, 0.7) * 15.5;
        torus.scale.setScalar(r);
        shell.scale.setScalar(r * 0.85);
        torus.material.opacity = (1 - p) * 0.95;
        shell.material.opacity = (1 - p) * 0.4;
        light.intensity = (1 - p) * 28;
      },
      cleanup: () => { this.scene.remove(torus, shell, light); },
    });
  }

  // ===========================================================================
  // 8. BLACK ADAM — KAHNDAQ GOLDEN CHAIN LIGHTNING (ARCS UP TO 4 TARGETS!)
  // ===========================================================================
  _castChainLightning(player, origin, camDir) {
    const targets = this._findAimTargets(origin, camDir, 40, 4);
    const pts = [origin.clone()];
    if (targets.length === 0) {
      pts.push(origin.clone().addScaledVector(camDir, 22));
    } else {
      for (const t of targets) {
        pts.push(t.pos.clone());
        if (t.kind === 'junction') this.city.disablePowerJunction(t.ref);
        else if (t.kind === 'barrel') this.city.damageDestructible(t.ref, 45);
        else this._hitTarget(t, 48, player.position, true, 2.5);
      }
    }

    const boltLines = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const segs = 10;
      const arr = new Float32Array(segs * 3);
      for (let s = 0; s < segs; s++) {
        const f = s / (segs - 1);
        const p = a.clone().lerp(b, f);
        if (s > 0 && s < segs - 1) {
          p.x += (Math.random() - 0.5) * 1.1;
          p.y += (Math.random() - 0.5) * 1.1;
          p.z += (Math.random() - 0.5) * 1.1;
        }
        arr[s * 3] = p.x; arr[s * 3 + 1] = p.y; arr[s * 3 + 2] = p.z;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffd642, transparent: true, opacity: 1.0 }));
      this.scene.add(line);
      boltLines.push(line);
    }

    const flash = new THREE.PointLight(0xffcc32, 26, 26);
    flash.position.copy(pts[pts.length - 1]);
    this.scene.add(flash);

    this.atmosphere.triggerLightning(true);
    this.audio.playExplosion();
    this.cameraCtrl.addShake(0.55);

    this.activeFX.push({
      life: 0.65,
      maxLife: 0.65,
      update: (p) => {
        for (const l of boltLines) l.material.opacity = (1 - p) * (Math.random() > 0.2 ? 1.0 : 0.35);
        flash.intensity = (1 - p) * 26;
      },
      cleanup: () => {
        for (const l of boltLines) this.scene.remove(l);
        this.scene.remove(flash);
      },
    });
  }

  // ===========================================================================
  // 9. SHAZAM — CALL OF THE LIVING LIGHTNING (SKY-TO-GROUND THUNDERBOLT!)
  // ===========================================================================
  _castShazamBolt(player, origin, camDir) {
    const locks = this._findAimTargets(origin, camDir, 44, 1);
    const strikePt = locks.length ? locks[0].pos.clone() : origin.clone().addScaledVector(camDir, 12);
    strikePt.y = this.city.getGroundHeight(strikePt.x, strikePt.z, strikePt.y + 10);

    // Colossal glowing sky-to-earth thunder column!
    const colGeo = new THREE.CylinderGeometry(0.65, 1.4, 140, 12);
    colGeo.translate(0, 70, 0);
    const colMat = new THREE.MeshBasicMaterial({ color: 0xfff4b0, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending });
    const column = new THREE.Mesh(colGeo, colMat);
    column.position.copy(strikePt);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.2, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0xffe878, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(strikePt).add(new THREE.Vector3(0, 0.6, 0));

    const flash = new THREE.PointLight(0xfff2a8, 36, 36);
    flash.position.copy(strikePt).add(new THREE.Vector3(0, 4, 0));
    this.scene.add(column, ring, flash);

    this.atmosphere.triggerLightning(true);
    this.audio.playExplosion();
    this.cameraCtrl.addShake(0.75);
    this.atmosphere.triggerImpactChroma(1.0);
    this._damageArea(strikePt, 13.0, 68, player.position, { heavy: true, stun: 3.0 });

    this.activeFX.push({
      life: 0.85,
      maxLife: 0.85,
      update: (p) => {
        column.scale.set(1.2 - p * 0.9, 1, 1.2 - p * 0.9);
        colMat.opacity = (1 - p) * (Math.random() > 0.15 ? 0.95 : 0.4);
        ring.scale.setScalar(1 + p * 13.5);
        ring.material.opacity = (1 - p) * 0.95;
        flash.intensity = (1 - p) * 36;
      },
      cleanup: () => { this.scene.remove(column, ring, flash); },
    });
  }

  // ===========================================================================
  // 10. HAWKMAN — NTH-METAL METEOR MACE SLAM
  // ===========================================================================
  _castMeteorSlam(player) {
    // Brief wing hop upward -> slams shockwave ring into ground after 0.34s!
    player.velocity.y = Math.max(player.velocity.y, 7.5);
    this.audio.playCapeSnap();

    setTimeout(() => {
      const slamPos = player.position.clone();
      slamPos.y = this.city.getGroundHeight(slamPos.x, slamPos.z, slamPos.y + 5) + 0.3;

      const ring1 = new THREE.Mesh(
        new THREE.TorusGeometry(1, 0.22, 10, 32),
        new THREE.MeshBasicMaterial({ color: 0xf5b342, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
      );
      ring1.rotation.x = Math.PI / 2;
      ring1.position.copy(slamPos);
      const light = new THREE.PointLight(0xffb438, 24, 22);
      light.position.copy(slamPos).add(new THREE.Vector3(0, 1.5, 0));
      this.scene.add(ring1, light);

      this.audio.playHardLanding();
      this.audio.playFinisherBoom();
      this.cameraCtrl.addShake(0.7);
      this._damageArea(slamPos, 13.5, 62, player.position, { heavy: true, stun: 2.8 });

      this.activeFX.push({
        life: 0.68,
        maxLife: 0.68,
        update: (p) => {
          ring1.scale.setScalar(1 + p * 13);
          ring1.material.opacity = (1 - p) * 0.95;
          light.intensity = (1 - p) * 24;
        },
        cleanup: () => { this.scene.remove(ring1, light); },
      });
    }, 340);
  }

  // ===========================================================================
  // 11. CYBORG — WHITE NOISE SONIC PLASMA CANNON BEAM (42m)
  // ===========================================================================
  _castSonicCannon(player, camera, beamHex = 0x4ae6ff, radiusScale = 0.36) {
    const beamGeo = new THREE.CylinderGeometry(radiusScale, radiusScale * 1.35, 1, 14, 1, true);
    beamGeo.translate(0, 0.5, 0);
    beamGeo.rotateX(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({ color: beamHex, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const beam = new THREE.Mesh(beamGeo, beamMat);

    const rings = [];
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(radiusScale * 1.9, 0.06, 8, 20),
        new THREE.MeshBasicMaterial({ color: 0xb8f8ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
      );
      this.scene.add(r);
      rings.push(r);
    }
    const glow = new THREE.PointLight(beamHex, 20, 20);
    this.scene.add(beam, glow);

    this.audio.playExplosion();
    this.cameraCtrl.addShake(0.45);
    let tick = 0;

    this.activeFX.push({
      life: 0.92,
      maxLife: 0.92,
      update: (p, dt) => {
        const dir = new THREE.Vector3();
        camera.getWorldDirection(dir).normalize();
        player.yaw = Math.atan2(dir.x, dir.z);

        const muzzle = player.position.clone().add(new THREE.Vector3(0, 1.48, 0)).addScaledVector(dir, 0.9);
        const len = this.city.raycastWorld(muzzle, dir, 42) || 42;
        const endPt = muzzle.clone().addScaledVector(dir, len);

        beam.position.copy(muzzle);
        beam.lookAt(endPt);
        const pulse = 0.85 + Math.sin(p * 35) * 0.25;
        beam.scale.set(pulse, pulse, len);
        beamMat.opacity = (1 - p * 0.5) * 0.82;
        glow.position.copy(muzzle);

        rings.forEach((r, idx) => {
          const d = ((p * 3.5 + idx * 0.25) % 1.0) * len;
          r.position.copy(muzzle).addScaledVector(dir, d);
          r.lookAt(endPt);
          r.scale.setScalar(0.8 + (d / 42) * 1.4);
        });

        tick += dt;
        if (tick >= 0.16) {
          tick = 0;
          for (const t of this._getAllTargets()) {
            const toT = t.pos.clone().sub(muzzle);
            const proj = toT.dot(dir);
            if (proj > 0 && proj < len + 1.5) {
              const perp = toT.sub(dir.clone().multiplyScalar(proj)).length();
              if (perp < 1.8) this._hitTarget(t, 19, player.position, true, 1.5);
            }
          }
          for (const it of this.city.interactables) {
            if (it.type === 'junction' && it.active && !it.completed && it.pos.distanceTo(endPt) < 2.6) {
              this.city.disablePowerJunction(it);
            }
          }
          for (const d of this.city.destructibles) {
            if (!d.destroyed && d.pos.distanceTo(endPt) < 2.8) this.city.damageDestructible(d, 35);
          }
        }
      },
      cleanup: () => {
        this.scene.remove(beam, glow);
        rings.forEach((r) => this.scene.remove(r));
      },
    });
  }

  // ===========================================================================
  // 12. BLUE BEETLE — SCARAB 5-MISSILE PLASMA SWARM
  // ===========================================================================
  _castScarabSwarm(player, origin, camDir, count = 5, hex = 0x38d8ff) {
    const locks = this._findAimTargets(origin, camDir, 48, count);
    this.audio.playBatarangThrow();
    this.audio.playDetectiveToggle(true);

    for (let i = 0; i < count; i++) {
      const spreadYaw = (i - (count - 1) * 0.5) * 0.30;
      const spreadPitch = 0.22 + (i % 2) * 0.18;
      const launchDir = camDir.clone()
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), spreadYaw)
        .add(new THREE.Vector3(0, spreadPitch, 0))
        .normalize();

      const g = new THREE.Group();
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 10, 8),
        new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending })
      );
      g.add(orb, halo);
      g.position.copy(origin);
      this.scene.add(g);

      this.projectiles.push({
        kind: 'scarab',
        mesh: g,
        pos: origin.clone(),
        vel: launchDir.multiplyScalar(34),
        lock: locks[i % Math.max(1, locks.length)] || null,
        damage: 24,
        stun: 1.5,
        color: hex,
        homingStrength: 15,
        life: 2.0,
      });
    }
  }

  // ===========================================================================
  // 13. AQUAMAN (JL) — ATLANTEAN TIDAL VORTEX GEYSER (14m)
  // ===========================================================================
  _castTidalVortex(player) {
    const center = player.position.clone();
    const geyserGeo = new THREE.CylinderGeometry(3.2, 1.2, 9.5, 18, 1, true);
    geyserGeo.translate(0, 4.75, 0);
    const geyserMat = new THREE.MeshBasicMaterial({
      color: 0x2de8d0,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const geyser = new THREE.Mesh(geyserGeo, geyserMat);
    geyser.position.copy(center);

    const waveRing = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.25, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x58ffe8, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
    );
    waveRing.rotation.x = Math.PI / 2;
    waveRing.position.copy(center).add(new THREE.Vector3(0, 0.6, 0));

    const light = new THREE.PointLight(0x2de8d0, 22, 24);
    light.position.copy(center).add(new THREE.Vector3(0, 3, 0));
    this.scene.add(geyser, waveRing, light);

    this.audio.playExplosion();
    this.cameraCtrl.addShake(0.55);
    this._damageArea(center, 14.5, 52, player.position, { heavy: true, stun: 2.6 });

    this.activeFX.push({
      life: 0.9,
      maxLife: 0.9,
      update: (p, dt) => {
        geyser.rotation.y += dt * 11;
        geyser.scale.set(0.6 + p * 1.4, Math.sin(p * Math.PI) * 1.25, 0.6 + p * 1.4);
        geyserMat.opacity = Math.sin(p * Math.PI) * 0.62;
        waveRing.scale.setScalar(1 + p * 14);
        waveRing.material.opacity = (1 - p) * 0.9;
        light.intensity = (1 - p) * 22;
      },
      cleanup: () => { this.scene.remove(geyser, waveRing, light); },
    });
  }

  // ===========================================================================
  // 14. KING ARTHUR (2018 GOLD) — SPECTRAL ROYAL TRIDENT LANCE
  // ===========================================================================
  _castTridentLance(player, origin, camDir, hex = 0xffd24c) {
    const locks = this._findAimTargets(origin, camDir, 54, 1);
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.8, 8), new THREE.MeshBasicMaterial({ color: hex }));
    shaft.rotation.x = Math.PI / 2;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 1.6;
    const light = new THREE.PointLight(hex, 14, 14);
    g.add(shaft, tip, light);
    g.position.copy(origin);
    this.scene.add(g);

    this.audio.playGrappleFire();
    this.projectiles.push({
      kind: 'trident',
      mesh: g,
      pos: origin.clone(),
      vel: camDir.clone().multiplyScalar(58),
      lock: locks[0] || null,
      damage: 55,
      aoeRadius: 6.5,
      color: hex,
      life: 1.5,
    });
  }

  // ===========================================================================
  // SLOT 1 & 2 TACTICAL & ULTIMATE SUPERPOWERS (28 MORE UNIQUE ABILITIES!)
  // ===========================================================================

  _castRadialBurst(player, hex, radius, dmg, stun) {
    const center = player.position.clone().add(new THREE.Vector3(0, 0.75, 0));
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.2, 10, 32),
      new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(center);
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1, 18, 12),
      new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending })
    );
    sphere.position.copy(center);
    const light = new THREE.PointLight(hex, 26, radius * 2);
    light.position.copy(center);
    this.scene.add(ring, sphere, light);

    this.audio.playExplosion();
    this.cameraCtrl.addShake(0.6);
    this.atmosphere.triggerImpactChroma(0.9);
    this._damageArea(center, radius, dmg, player.position, { heavy: true, stun });

    this.activeFX.push({
      life: 0.65,
      maxLife: 0.65,
      update: (p) => {
        ring.scale.setScalar(1 + p * radius);
        sphere.scale.setScalar(1 + p * radius * 0.7);
        ring.material.opacity = (1 - p) * 0.95;
        sphere.material.opacity = (1 - p) * 0.42;
        light.intensity = (1 - p) * 26;
      },
      cleanup: () => { this.scene.remove(ring, sphere, light); },
    });
  }

  // ARMORED BATMAN [2] — BAT-SWARM FEAR STORM (28 Orbiting 3D Bats!)
  _castBatSwarm(player) {
    const group = new THREE.Group();
    const batMat = new THREE.MeshBasicMaterial({ color: 0x0c1018 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x58e2ff });
    const bats = [];
    for (let i = 0; i < 28; i++) {
      const b = new THREE.Group();
      const wL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.14), batMat);
      wL.position.x = -0.15;
      const wR = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.14), batMat);
      wR.position.x = 0.15;
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.06), eyeMat);
      eye.position.z = 0.06;
      b.add(wL, wR, eye);
      group.add(b);
      bats.push({ mesh: b, wL, wR, angle: (i / 28) * Math.PI * 2, r: 2.2 + (i % 5) * 1.9, h: 0.8 + (i % 4) * 1.1, spd: 3.4 + (i % 3) });
    }
    this.scene.add(group);
    this.audio.playCapeSnap();
    this.audio.playDetectiveToggle(true);
    let tick = 0;

    this.activeFX.push({
      life: 4.5,
      maxLife: 4.5,
      update: (p, dt) => {
        group.position.copy(player.position);
        const expand = Math.sin(p * Math.PI);
        for (const bt of bats) {
          bt.angle += dt * bt.spd;
          const r = bt.r * (0.4 + expand * 0.9);
          bt.mesh.position.set(Math.cos(bt.angle) * r, bt.h + Math.sin(bt.angle * 2) * 0.45, Math.sin(bt.angle) * r);
          bt.mesh.rotation.y = -bt.angle;
          const fl = Math.sin(bt.angle * 8) * 0.7;
          bt.wL.rotation.z = fl; bt.wR.rotation.z = -fl;
        }
        tick += dt;
        if (tick >= 0.45) {
          tick = 0;
          this._damageArea(player.position, 13.5, 16, player.position, { heavy: false, stun: 1.5, explodeBarrels: false });
        }
      },
      cleanup: () => { this.scene.remove(group); },
    });
  }

  // BATMAN (BvS) [1] — KRYPTONITE GAS GRENADE (5s Toxic Emerald Cloud!)
  _castKryptoniteGas(player, origin, camDir) {
    const pos = origin.clone().addScaledVector(camDir, 10);
    pos.y = this.city.getGroundHeight(pos.x, pos.z, pos.y + 6) + 1.4;
    const cloud = new THREE.Mesh(
      new THREE.SphereGeometry(5.8, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x32ff68, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    cloud.position.copy(pos);
    const light = new THREE.PointLight(0x32ff68, 18, 18);
    light.position.copy(pos);
    this.scene.add(cloud, light);
    this.audio.playCapeWhoosh(1.0);
    let tick = 0;

    this.activeFX.push({
      life: 5.0,
      maxLife: 5.0,
      update: (p, dt) => {
        const s = 0.7 + Math.sin(p * Math.PI) * 0.65;
        cloud.scale.set(s, s * 0.65, s);
        cloud.rotation.y += dt * 0.9;
        cloud.material.opacity = Math.sin(p * Math.PI) * 0.36;
        light.intensity = Math.sin(p * Math.PI) * 18;
        tick += dt;
        if (tick >= 0.45) {
          tick = 0;
          this._damageArea(pos, 10.0, 18, player.position, { heavy: false, stun: 1.2, explodeBarrels: false });
        }
      },
      cleanup: () => { this.scene.remove(cloud, light); },
    });
  }

  // BATMAN (JL) [1] — SMOKE PELLET VANISH (Blinds Foes + Resets Alert + Restores +30% Armor!)
  _castSmokeVanish(player) {
    const pos = player.position.clone().add(new THREE.Vector3(0, 1.2, 0));
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x8ea8c2, transparent: true, opacity: 0.65, depthWrite: false })
    );
    puff.position.copy(pos);
    this.scene.add(puff);
    player.health = Math.min(player.maxHealth, player.health + 30);
    this.audio.playCapeSnap();

    for (const e of this.combatAI.enemies) {
      if (e.state !== 'KNOCKED_OUT' && e.pos.distanceTo(pos) < 14) {
        e.state = 'STUNNED';
        e.stateTimer = 4.0;
        e.suspicion = 0;
      }
    }
    this.hud.showBanner('SMOKE VANISH // FOES BLINDED & +30% ARMOR');
    this.activeFX.push({
      life: 1.6,
      maxLife: 1.6,
      update: (p) => {
        puff.scale.setScalar(1 + p * 7.5);
        puff.material.opacity = (1 - p) * 0.62;
      },
      cleanup: () => { this.scene.remove(puff); },
    });
  }

  // BATMAN (BvS) [2] & HAWKMAN [2] — SKY BARRAGE (Artillery / Nth-Metal Meteors!)
  _castSkyBarrage(player, origin, camDir, count, hex, dmg) {
    const center = origin.clone().addScaledVector(camDir, 15);
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        const drop = center.clone().add(new THREE.Vector3((Math.random() - 0.5) * 14, 0, (Math.random() - 0.5) * 14));
        drop.y = this.city.getGroundHeight(drop.x, drop.z, drop.y + 12) + 0.3;
        const start = drop.clone().add(new THREE.Vector3((Math.random() - 0.5) * 8, 28, (Math.random() - 0.5) * 8));
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 10, 8),
          new THREE.MeshBasicMaterial({ color: hex, blending: THREE.AdditiveBlending })
        );
        orb.position.copy(start);
        this.scene.add(orb);
        const dir = drop.clone().sub(start).normalize();
        this.projectiles.push({
          kind: 'missile',
          mesh: orb,
          pos: start,
          vel: dir.multiplyScalar(48),
          damage: dmg,
          aoeRadius: 8.5,
          color: hex,
          life: 1.6,
        });
      }, i * 190);
    }
  }

  // BATMAN (JL) [2] — WATCHTOWER ORBITAL ION BEAM
  _castSkyColumn(player, origin, camDir, hex, radius, dmg) {
    const locks = this._findAimTargets(origin, camDir, 48, 1);
    const pt = locks.length ? locks[0].pos.clone() : origin.clone().addScaledVector(camDir, 16);
    pt.y = this.city.getGroundHeight(pt.x, pt.z, pt.y + 10);

    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 2.2, 160, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
    );
    col.position.set(pt.x, pt.y + 80, pt.z);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.25, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(pt.x, pt.y + 0.5, pt.z);
    const light = new THREE.PointLight(hex, 38, 38);
    light.position.set(pt.x, pt.y + 4, pt.z);
    this.scene.add(col, ring, light);

    this.audio.playExplosion();
    this.cameraCtrl.addShake(0.8);
    this.atmosphere.triggerImpactChroma(1.0);
    if (this.vfx) this.vfx.spawnScorchDecal(pt, 5.2, hex);
    this._damageArea(pt, radius, dmg, player.position, { heavy: true, stun: 3.2 });

    this.activeFX.push({
      life: 1.0,
      maxLife: 1.0,
      update: (p) => {
        col.scale.set(1.3 - p * 0.9, 1, 1.3 - p * 0.9);
        col.material.opacity = (1 - p) * 0.92;
        ring.scale.setScalar(1 + p * radius);
        ring.material.opacity = (1 - p) * 0.95;
        light.intensity = (1 - p) * 38;
      },
      cleanup: () => { this.scene.remove(col, ring, light); },
    });
  }

  // SUPERMAN [1] & HAWKMAN [1] — SUPER-BREATH / GALE WING GUST CONE!
  _castWindCone(player, origin, camDir, hex, range, dmg, knockForce) {
    const coneGeo = new THREE.ConeGeometry(4.2, range, 20, 1, true);
    coneGeo.translate(0, -range * 0.5, 0);
    coneGeo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.36, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
    const cone = new THREE.Mesh(coneGeo, mat);
    cone.position.copy(origin);
    cone.lookAt(origin.clone().add(camDir));
    this.scene.add(cone);

    this.audio.playCapeSnap();
    this.cameraCtrl.addShake(0.38);

    for (const t of this._getAllTargets()) {
      const toT = t.pos.clone().sub(origin);
      const dist = toT.length();
      if (dist < range && toT.normalize().dot(camDir) > 0.62) {
        this._hitTarget(t, dmg, player.position, true, 2.2);
        if (t.ref.vel) {
          t.ref.vel.x = camDir.x * knockForce;
          t.ref.vel.z = camDir.z * knockForce;
        }
      }
    }
    this._damageArea(origin.clone().addScaledVector(camDir, range * 0.5), range * 0.45, 0, player.position, { heavy: false, stun: 0 });

    this.activeFX.push({
      life: 0.72,
      maxLife: 0.72,
      update: (p) => {
        cone.scale.set(0.6 + p * 0.9, 0.6 + p * 0.9, 0.5 + p * 0.8);
        mat.opacity = Math.sin(p * Math.PI) * 0.4;
      },
      cleanup: () => { this.scene.remove(cone); },
    });
  }

  // SUPERMAN [2] — SOLAR FLARE SUPERNOVA (22m Incandescent Explosion!)
  _castSolarFlare(player) {
    const center = player.position.clone().add(new THREE.Vector3(0, 1.8, 0));
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff4c8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
    );
    const corona = new THREE.Mesh(
      new THREE.SphereGeometry(1.3, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0xff8822, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending })
    );
    core.position.copy(center); corona.position.copy(center);
    const light = new THREE.PointLight(0xffe088, 45, 48);
    light.position.copy(center);
    this.scene.add(core, corona, light);

    this.atmosphere.triggerLightning(true);
    this.audio.playExplosion();
    this.audio.playFinisherBoom();
    this.cameraCtrl.addShake(0.95);
    this.atmosphere.triggerImpactChroma(1.0);
    this._damageArea(center, 22.0, 95, player.position, { heavy: true, stun: 3.6 });

    this.activeFX.push({
      life: 0.95,
      maxLife: 0.95,
      update: (p) => {
        const r = 1 + Math.pow(p, 0.6) * 20;
        core.scale.setScalar(r * 0.72);
        corona.scale.setScalar(r);
        core.material.opacity = (1 - p) * 0.95;
        corona.material.opacity = (1 - p) * 0.65;
        light.intensity = (1 - p) * 45;
      },
      cleanup: () => { this.scene.remove(core, corona, light); },
    });
  }

  // SUPERGIRL [2] — KRYPTONIAN ORBITAL METEOR DIVE (18m Crater Blast!)
  _castOrbitalDive(player) {
    player.velocity.y = 14.0;
    this.audio.playCapeSnap();
    setTimeout(() => {
      this._castRadialBurst(player, 0xff3b52, 18.0, 82, 3.2);
      this._castRadialBurst(player, 0x4cb4ff, 14.0, 0, 0);
    }, 360);
  }

  // THE FLASH [1] — CYCLONE SPEED TORNADO (3.5s Towering Wind Vortex!)
  _castCycloneTornado(player, origin, camDir) {
    const pos = origin.clone().addScaledVector(camDir, 9);
    pos.y = this.city.getGroundHeight(pos.x, pos.z, pos.y + 6);
    const funnel = new THREE.Mesh(
      new THREE.CylinderGeometry(3.8, 0.9, 13, 18, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x58e2ff, wireframe: true, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending })
    );
    funnel.position.set(pos.x, pos.y + 6.5, pos.z);
    const light = new THREE.PointLight(0x58e2ff, 16, 18);
    light.position.set(pos.x, pos.y + 3, pos.z);
    this.scene.add(funnel, light);
    this.audio.playCapeWhoosh(1.0);
    let tick = 0;

    this.activeFX.push({
      life: 3.4,
      maxLife: 3.4,
      update: (p, dt) => {
        funnel.rotation.y += dt * 16;
        funnel.material.opacity = Math.sin(p * Math.PI) * 0.78;
        tick += dt;
        if (tick >= 0.35) {
          tick = 0;
          this._damageArea(pos, 11.0, 16, pos, { heavy: false, stun: 1.5 });
        }
      },
      cleanup: () => { this.scene.remove(funnel, light); },
    });
  }

  // THE FLASH [2] — INFINITE MASS LIGHTNING DASH (24m Teleport Blur + 90 DMG!)
  _castLightningDash(player, camDir) {
    const start = player.position.clone().add(new THREE.Vector3(0, 1.1, 0));
    const horiz = new THREE.Vector3(camDir.x, 0, camDir.z).normalize();
    const hitDist = this.city.raycastWorld(start, horiz, 24);
    const dist = hitDist ? Math.max(2, hitDist - 1.5) : 24;
    const end = player.position.clone().addScaledVector(horiz, dist);
    end.y = this.city.getGroundHeight(end.x, end.z, end.y + 4);

    // Draw blazing zigzag lightning trail from start -> end
    const segs = 14;
    const arr = new Float32Array(segs * 3);
    for (let i = 0; i < segs; i++) {
      const f = i / (segs - 1);
      const pt = start.clone().lerp(end.clone().add(new THREE.Vector3(0, 1.1, 0)), f);
      if (i > 0 && i < segs - 1) { pt.x += (Math.random() - 0.5) * 1.4; pt.z += (Math.random() - 0.5) * 1.4; }
      arr[i * 3] = pt.x; arr[i * 3 + 1] = pt.y; arr[i * 3 + 2] = pt.z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x55e4ff, transparent: true, opacity: 1 }));
    this.scene.add(line);

    // Teleport Flash & blast all targets along the dash line!
    player.position.copy(end);
    this.audio.playFinisherBoom();
    this.cameraCtrl.addShake(0.65);
    this.atmosphere.triggerImpactChroma(1.0);
    this._damageArea(start.clone().lerp(end, 0.5), dist * 0.55 + 4, 86, start, { heavy: true, stun: 3.0 });

    this.activeFX.push({
      life: 0.75,
      maxLife: 0.75,
      update: (p) => { line.material.opacity = 1 - p; },
      cleanup: () => { this.scene.remove(line); },
    });
  }

  // WONDER WOMAN [1] — LASSO OF TRUTH SNARE (Yanks & Binds Enemy!)
  _castLassoSnare(player, origin, camDir) {
    const locks = this._findAimTargets(origin, camDir, 28, 1);
    const end = locks.length ? locks[0].pos.clone() : origin.clone().addScaledVector(camDir, 18);
    const geo = new THREE.BufferGeometry().setFromPoints([origin, end]);
    const rope = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffd848, transparent: true, opacity: 1 }));
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.7, 0.06, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xffd848, transparent: true, opacity: 0.95 })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.copy(end);
    this.scene.add(rope, halo);
    this.audio.playCounterClang();

    if (locks.length && (locks[0].kind === 'enemy' || locks[0].kind === 'boss')) {
      const target = locks[0];
      this._hitTarget(target, 32, player.position, true, 3.8);
      // Yank enemy directly in front of Wonder Woman!
      const pullPos = player.position.clone().addScaledVector(new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)), 2.5);
      pullPos.y = this.city.getGroundHeight(pullPos.x, pullPos.z, pullPos.y + 3);
      target.ref.pos.copy(pullPos);
    } else if (locks.length && locks[0].kind === 'junction') {
      this.city.disablePowerJunction(locks[0].ref);
    }

    this.activeFX.push({
      life: 0.85,
      maxLife: 0.85,
      update: (p) => { rope.material.opacity = 1 - p; halo.material.opacity = 1 - p; halo.scale.setScalar(1 + p * 0.5); },
      cleanup: () => { this.scene.remove(rope, halo); },
    });
  }

  // WONDER WOMAN [2] — ZEUS GODKILLER WRATH (20m Olympian Lightning Dome!)
  _castGodkillerWrath(player) {
    this.atmosphere.triggerLightning(true);
    this._castRadialBurst(player, 0xffd24c, 20.0, 88, 3.5);
    this._castSkyColumn(player, player.position, new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)), 0xffe878, 12.0, 25);
  }

  // BLACK ADAM [2] — WRATH OF SIX GODS STORM (5 Massive Sequential Lightning Pillars!)
  _castMultiLightningPillars(player, origin, camDir, count, hex) {
    const center = origin.clone().addScaledVector(camDir, 12);
    this.atmosphere.triggerLightning(true);
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        const ang = (i / count) * Math.PI * 2;
        const r = i === 0 ? 0 : 7.5;
        const fakeOrigin = center.clone().add(new THREE.Vector3(Math.cos(ang) * r, 0, Math.sin(ang) * r));
        this._castSkyColumn(player, fakeOrigin, new THREE.Vector3(0, 0, 0.01), hex, 9.5, 58);
      }, i * 220);
    }
  }

  // SHAZAM [2] — WISDOM & POWER THUNDERCLAP (Twin 18m Shockwaves + Heals +35% HP!)
  _castEternityClap(player) {
    player.health = Math.min(player.maxHealth, player.health + 35);
    this.atmosphere.triggerLightning(true);
    this._castRadialBurst(player, 0xfff08a, 18.0, 74, 3.2);
    setTimeout(() => this._castRadialBurst(player, 0x70d8ff, 15.0, 24, 1.5), 180);
  }

  // CYBORG [1] — MOTHER BOX BOOM-TUBE WARP (22m Portal Teleport + Exit Shock!)
  _castBoomTubeWarp(player, camDir) {
    const start = player.position.clone().add(new THREE.Vector3(0, 1.2, 0));
    const horiz = new THREE.Vector3(camDir.x, 0, camDir.z).normalize();
    const hitDist = this.city.raycastWorld(start, horiz, 22);
    const dist = hitDist ? Math.max(2, hitDist - 1.5) : 22;
    const end = player.position.clone().addScaledVector(horiz, dist);
    end.y = this.city.getGroundHeight(end.x, end.z, end.y + 4);

    const makePortal = (pos) => {
      const p = new THREE.Mesh(
        new THREE.TorusGeometry(1.4, 0.16, 10, 28),
        new THREE.MeshBasicMaterial({ color: 0x4ae6ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
      );
      p.position.copy(pos).add(new THREE.Vector3(0, 1.3, 0));
      p.rotation.y = player.yaw;
      this.scene.add(p);
      return p;
    };
    const p1 = makePortal(player.position);
    const p2 = makePortal(end);

    player.position.copy(end);
    this.audio.playDetectiveToggle(true);
    this.audio.playExplosion();
    this._damageArea(end, 9.5, 42, end, { heavy: true, stun: 2.2 });

    this.activeFX.push({
      life: 0.9,
      maxLife: 0.9,
      update: (p, dt) => {
        p1.rotation.z += dt * 8; p2.rotation.z -= dt * 8;
        p1.scale.setScalar(1.2 - p * 0.9); p2.scale.setScalar(1.2 - p * 0.9);
        p1.material.opacity = 1 - p; p2.material.opacity = 1 - p;
      },
      cleanup: () => { this.scene.remove(p1, p2); },
    });
  }

  // CYBORG [2] — OVERDRIVE PLASMA VOLLEY (6 Homing Blasts + +40% Armor Repair!)
  _castPlasmaOverdrive(player, origin, camDir) {
    player.health = Math.min(player.maxHealth, player.health + 40);
    this._castScarabSwarm(player, origin, camDir, 6, 0xff4258);
    this.hud.showBanner('CYBORG OVERDRIVE // +40% ARMOR REPAIRED');
  }

  // BLUE BEETLE [1] — SCARAB ENERGY BLADE 360 SPIN!
  _castScarabBlades(player) {
    const group = new THREE.Group();
    const bladeMat = new THREE.MeshBasicMaterial({ color: 0x38e2ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending });
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 0.45), bladeMat);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 5.6), bladeMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.08, 8, 28), bladeMat);
    ring.rotation.x = Math.PI / 2;
    group.add(b1, b2, ring);
    this.scene.add(group);

    this.audio.playCounterClang();
    this.cameraCtrl.addShake(0.42);
    this._damageArea(player.position, 7.2, 54, player.position, { heavy: true, stun: 2.2 });

    this.activeFX.push({
      life: 0.65,
      maxLife: 0.65,
      update: (p, dt) => {
        group.position.copy(player.position).add(new THREE.Vector3(0, 1.15, 0));
        group.rotation.y += dt * 24;
        bladeMat.opacity = (1 - p) * 0.92;
      },
      cleanup: () => { this.scene.remove(group); },
    });
  }

  // AQUAMAN (JL) [2] — TSUNAMI SURGE WAVE WALL (14m Wide Rushing Ocean Wall!)
  _castTsunamiWall(player, camDir) {
    const horiz = new THREE.Vector3(camDir.x, 0, camDir.z).normalize();
    const start = player.position.clone().addScaledVector(horiz, 2.5);
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(14, 5.2, 2.4),
      new THREE.MeshBasicMaterial({ color: 0x2de8d8, transparent: true, opacity: 0.68, blending: THREE.AdditiveBlending })
    );
    wall.position.set(start.x, start.y + 2.6, start.z);
    wall.rotation.y = Math.atan2(horiz.x, horiz.z);
    const light = new THREE.PointLight(0x2de8d8, 20, 22);
    light.position.copy(wall.position);
    this.scene.add(wall, light);

    this.audio.playExplosion();
    this.cameraCtrl.addShake(0.5);
    let tick = 0;

    this.activeFX.push({
      life: 1.4,
      maxLife: 1.4,
      update: (p, dt) => {
        wall.position.addScaledVector(horiz, 24 * dt);
        light.position.copy(wall.position);
        wall.material.opacity = (1 - p * 0.7) * 0.68;
        tick += dt;
        if (tick >= 0.14) {
          tick = 0;
          this._damageArea(wall.position, 8.2, 34, player.position, { heavy: true, stun: 2.2 });
        }
      },
      cleanup: () => { this.scene.remove(wall, light); },
    });
  }

  // KING ARTHUR [1] — ATLANTEAN AEGIS SHIELD BARRIER (5s Invulnerability Dome!)
  _castOceanShield(player) {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.75, 20, 14),
      new THREE.MeshBasicMaterial({ color: 0x48ffe0, wireframe: true, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending })
    );
    this.scene.add(dome);
    player.invulnTimer = 5.0;
    player.health = Math.min(player.maxHealth, player.health + 25);
    this.audio.playDetectiveToggle(true);
    this.hud.showBanner('ATLANTEAN AEGIS // INVULNERABLE (5s)');

    this.activeFX.push({
      life: 5.0,
      maxLife: 5.0,
      update: (p, dt) => {
        dome.position.copy(player.position).add(new THREE.Vector3(0, 1.05, 0));
        dome.rotation.y += dt * 2.5;
        dome.material.opacity = (1 - p * 0.4) * 0.62;
      },
      cleanup: () => { this.scene.remove(dome); },
    });
  }

  // KING ARTHUR [2] — CALL OF THE SEVEN SEAS (5 Sequential Water Geysers!)
  _castSevenSeasCall(player, origin, camDir) {
    const center = origin.clone().addScaledVector(camDir, 11);
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        const ang = (i / 5) * Math.PI * 2;
        const pt = center.clone().add(new THREE.Vector3(Math.cos(ang) * 7, 0, Math.sin(ang) * 7));
        pt.y = this.city.getGroundHeight(pt.x, pt.z, pt.y + 8);
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(2.4, 1.0, 11, 14, 1, true),
          new THREE.MeshBasicMaterial({ color: 0x48f5d8, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
        );
        col.position.set(pt.x, pt.y + 5.5, pt.z);
        this.scene.add(col);
        this.audio.playExplosion();
        this.cameraCtrl.addShake(0.38);
        this._damageArea(pt, 7.5, 48, player.position, { heavy: true, stun: 2.5 });
        this.activeFX.push({
          life: 0.85,
          maxLife: 0.85,
          update: (p, dt) => {
            col.rotation.y += dt * 10;
            col.scale.set(0.7 + p * 0.7, Math.sin(p * Math.PI) * 1.2, 0.7 + p * 0.7);
            col.material.opacity = Math.sin(p * Math.PI) * 0.75;
          },
          cleanup: () => { this.scene.remove(col); },
        });
      }, i * 200);
    }
  }

  // ===========================================================================
  // 15. DOOMSDAY — LORE-ACCURATE KRYPTONIAN MONSTER SUPERPOWERS!
  // ===========================================================================

  // DOOMSDAY [Q] — FIERY-ORANGE KRYPTONIAN THERMAL EYE-BLAST (48m Twin Beams!)
  _castDoomsdayThermal(player, camera) {
    const outerMat = new THREE.MeshBasicMaterial({ color: 0xff4e14, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffe088, transparent: true, opacity: 0.95 });
    const beamGeo = new THREE.CylinderGeometry(0.09, 0.16, 1, 10);
    beamGeo.translate(0, 0.5, 0);
    beamGeo.rotateX(Math.PI / 2);

    const beamL = new THREE.Mesh(beamGeo, outerMat);
    const beamR = new THREE.Mesh(beamGeo, outerMat);
    const coreL = new THREE.Mesh(beamGeo, coreMat);
    const coreR = new THREE.Mesh(beamGeo, coreMat);
    const impactOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.85, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xff6218, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
    );
    const eyeGlow = new THREE.PointLight(0xff5214, 18, 18);
    const hitGlow = new THREE.PointLight(0xff7218, 24, 22);
    this.scene.add(beamL, beamR, coreL, coreR, impactOrb, eyeGlow, hitGlow);

    this.audio.playExplosion();
    this.cameraCtrl.addShake(0.45);
    this.atmosphere.triggerImpactChroma(0.6);
    let tickAccum = 0;

    this.activeFX.push({
      life: 1.25,
      maxLife: 1.25,
      update: (p, dt) => {
        const dir = new THREE.Vector3();
        camera.getWorldDirection(dir).normalize();
        player.yaw = Math.atan2(dir.x, dir.z);

        const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
        const eyeBase = player.position.clone().add(new THREE.Vector3(0, 2.32, 0));
        const leftEye = eyeBase.clone().addScaledVector(right, 0.085);
        const rightEye = eyeBase.clone().addScaledVector(right, -0.085);

        const worldHit = this.city.raycastWorld(eyeBase, dir, 48);
        const beamLen = worldHit || 48;
        const endPt = eyeBase.clone().addScaledVector(dir, beamLen);

        const pulse = 0.88 + Math.sin(p * 42) * 0.22;
        beamL.position.copy(leftEye); beamL.lookAt(endPt); beamL.scale.set(pulse, pulse, beamLen);
        beamR.position.copy(rightEye); beamR.lookAt(endPt); beamR.scale.set(pulse, pulse, beamLen);
        coreL.position.copy(leftEye); coreL.lookAt(endPt); coreL.scale.set(0.45 * pulse, 0.45 * pulse, beamLen);
        coreR.position.copy(rightEye); coreR.lookAt(endPt); coreR.scale.set(0.45 * pulse, 0.45 * pulse, beamLen);

        impactOrb.position.copy(endPt);
        impactOrb.scale.setScalar(0.8 + Math.sin(p * 36) * 0.35);
        eyeGlow.position.copy(eyeBase);
        hitGlow.position.copy(endPt);

        tickAccum += dt;
        if (tickAccum >= 0.13) {
          tickAccum = 0;
          this.combatAI._spawnSparks(endPt, 0xff6218, 6);
          for (const t of this._getAllTargets()) {
            const toT = t.pos.clone().sub(eyeBase);
            const proj = toT.dot(dir);
            if (proj > 0 && proj < beamLen + 1.8) {
              const perp = toT.sub(dir.clone().multiplyScalar(proj)).length();
              if (perp < 1.85) {
                this._hitTarget(t, 22, player.position, true, 0.9);
              }
            }
          }
          for (const it of this.city.interactables) {
            if (it.type === 'junction' && it.active && !it.completed && it.pos.distanceTo(endPt) < 2.6) {
              this.city.disablePowerJunction(it);
            }
          }
          for (const d of this.city.destructibles) {
            if (!d.destroyed && d.pos.distanceTo(endPt) < 2.8) {
              this.city.damageDestructible(d, 40);
            }
          }
        }
      },
      cleanup: () => { this.scene.remove(beamL, beamR, coreL, coreR, impactOrb, eyeGlow, hitGlow); },
    });
  }

  // DOOMSDAY [1] — BONE-SPIKE QUAKE (16m Seismic Slam Erupting 14 Jagged Bone Spikes!)
  _castBoneQuake(player) {
    const center = player.position.clone();
    center.y = this.city.getGroundHeight(center.x, center.z, center.y + 4) + 0.05;

    const spikeGroup = new THREE.Group();
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xd8d0be,
      emissive: new THREE.Color(0xff4210),
      emissiveIntensity: 0.75,
      roughness: 0.65,
      metalness: 0.12,
    });
    const spikes = [];
    for (let i = 0; i < 14; i++) {
      const inner = i < 6;
      const idx = inner ? i : i - 6;
      const count = inner ? 6 : 8;
      const ang = (idx / count) * Math.PI * 2 + (inner ? 0 : 0.35);
      const dist = inner ? 4.4 : 9.6;
      const h = inner ? 3.2 : 4.2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(inner ? 0.38 : 0.52, h, 5), boneMat);
      const sx = center.x + Math.cos(ang) * dist;
      const sz = center.z + Math.sin(ang) * dist;
      const sy = this.city.getGroundHeight(sx, sz, center.y + 6);
      spike.position.set(sx, sy - h * 0.5, sz);
      spike.rotation.z = -Math.cos(ang) * 0.24;
      spike.rotation.x = Math.sin(ang) * 0.24;
      spikeGroup.add(spike);
      spikes.push({ mesh: spike, baseY: sy, h });
    }

    const shockRing = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.28, 10, 36),
      new THREE.MeshBasicMaterial({ color: 0xff5218, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
    );
    shockRing.rotation.x = Math.PI / 2;
    shockRing.position.set(center.x, center.y + 0.5, center.z);
    const quakeLight = new THREE.PointLight(0xff4e14, 32, 28);
    quakeLight.position.set(center.x, center.y + 2.4, center.z);
    this.scene.add(spikeGroup, shockRing, quakeLight);

    this.audio.playHardLanding();
    this.audio.playExplosion();
    this.cameraCtrl.addShake(0.85);
    this.atmosphere.triggerImpactChroma(1.0);
    if (this.vfx) this.vfx.spawnScorchDecal(center, 6.2, 0xff5218);
    this._damageArea(center, 16.5, 74, player.position, { heavy: true, stun: 3.0 });

    this.activeFX.push({
      life: 1.55,
      maxLife: 1.55,
      update: (p) => {
        // Fast eruption out of pavement (0..0.18), hold (0.18..0.75), retract (0.75..1.0)
        const rise = p < 0.18 ? (p / 0.18) : (p > 0.75 ? 1 - (p - 0.75) / 0.25 : 1);
        for (const sp of spikes) {
          sp.mesh.position.y = sp.baseY - sp.h * 0.5 + rise * (sp.h * 0.92);
        }
        const rp = Math.min(1, p * 2.1);
        shockRing.scale.setScalar(1 + rp * 15.5);
        shockRing.material.opacity = (1 - rp) * 0.95;
        quakeLight.intensity = (1 - p) * 32;
      },
      cleanup: () => { this.scene.remove(spikeGroup, shockRing, quakeLight); },
    });
  }

  // DOOMSDAY [2] ULT — ADAPTIVE THERMAL SUPERNOVA (24m Molten Blast + +50% HP + 4s Rage!)
  _castAdaptiveNova(player) {
    const center = player.position.clone().add(new THREE.Vector3(0, 1.6, 0));
    player.health = Math.min(player.maxHealth, player.health + player.maxHealth * 0.5);
    player.invulnTimer = Math.max(player.invulnTimer || 0, 4.0);

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe49a, transparent: true, opacity: 0.96, blending: THREE.AdditiveBlending })
    );
    const moltenDome = new THREE.Mesh(
      new THREE.SphereGeometry(1.25, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0xff3b10, transparent: true, opacity: 0.68, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.26, 12, 36),
      new THREE.MeshBasicMaterial({ color: 0xff7820, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
    );
    ring.rotation.x = Math.PI / 2;
    core.position.copy(center);
    moltenDome.position.copy(center);
    ring.position.copy(center);

    const light = new THREE.PointLight(0xff5214, 52, 54);
    light.position.copy(center);
    this.scene.add(core, moltenDome, ring, light);

    // Persistent 4s Adaptive Rage fire aura orbiting Doomsday!
    const rageAura = new THREE.Mesh(
      new THREE.TorusGeometry(1.45, 0.08, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xff5a18, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
    );
    rageAura.rotation.x = Math.PI / 2;
    this.scene.add(rageAura);

    this.atmosphere.triggerLightning(true);
    this.audio.playExplosion();
    this.audio.playFinisherBoom();
    this.cameraCtrl.addShake(1.0);
    this.atmosphere.triggerImpactChroma(1.0);
    if (this.vfx) this.vfx.spawnScorchDecal(player.position, 8.5, 0xff4e14);
    this.hud.showBanner('ADAPTIVE SUPERNOVA // +50% HP & UNSTOPPABLE RAGE (4s)');
    this._damageArea(center, 24.0, 108, player.position, { heavy: true, stun: 3.8 });

    this.activeFX.push({
      life: 1.05,
      maxLife: 1.05,
      update: (p) => {
        const r = 1 + Math.pow(p, 0.58) * 22.5;
        core.scale.setScalar(r * 0.68);
        moltenDome.scale.setScalar(r);
        ring.scale.setScalar(r * 1.08);
        core.material.opacity = (1 - p) * 0.96;
        moltenDome.material.opacity = (1 - p) * 0.68;
        ring.material.opacity = (1 - p) * 0.95;
        light.intensity = (1 - p) * 52;
      },
      cleanup: () => { this.scene.remove(core, moltenDome, ring, light); },
    });

    this.activeFX.push({
      life: 4.0,
      maxLife: 4.0,
      update: (p, dt) => {
        rageAura.position.copy(player.position).add(new THREE.Vector3(0, 1.35 + Math.sin(p * 18) * 0.35, 0));
        rageAura.rotation.z += dt * 7;
        rageAura.material.opacity = (1 - p * 0.6) * 0.85;
      },
      cleanup: () => { this.scene.remove(rageAura); },
    });
  }

  // ===========================================================================
  // 16. DOCTOR DOOM — LATVERIAN SORCERY & TITANIUM TECH SUPERPOWERS!
  // ===========================================================================

  // DOCTOR DOOM [Q] — LATVERIAN EMERALD GAUNTLET PLASMA LASERS (3 Targeting Beams!)
  _castDoomFingerLasers(player, origin, camDir) {
    const locks = this._findAimTargets(origin, camDir, 48, 3);
    const right = new THREE.Vector3(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
    const handOrigin = player.position.clone()
      .add(new THREE.Vector3(0, 1.54, 0))
      .addScaledVector(right, -0.32)
      .addScaledVector(camDir, 0.55);

    const beamGeo = new THREE.CylinderGeometry(0.055, 0.095, 1, 8);
    beamGeo.translate(0, 0.5, 0);
    beamGeo.rotateX(Math.PI / 2);

    const meshes = [];
    const spreads = [-0.12, 0, 0.12];

    for (let i = 0; i < 3; i++) {
      const target = locks[i] || null;
      let endPt;
      if (target) {
        endPt = target.pos.clone();
        if (target.kind === 'junction') this.city.disablePowerJunction(target.ref);
        else if (target.kind === 'barrel') this.city.damageDestructible(target.ref, 45);
        else this._hitTarget(target, 46, player.position, true, 2.4);
      } else {
        const dir = camDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spreads[i]).normalize();
        const hitLen = this.city.raycastWorld(handOrigin, dir, 48) || 48;
        endPt = handOrigin.clone().addScaledVector(dir, hitLen);
      }

      const len = Math.max(0.5, handOrigin.distanceTo(endPt));
      const outer = new THREE.Mesh(
        beamGeo,
        new THREE.MeshBasicMaterial({ color: 0x28ff72, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending })
      );
      const core = new THREE.Mesh(
        beamGeo,
        new THREE.MeshBasicMaterial({ color: 0xe0ffea, transparent: true, opacity: 0.96 })
      );
      const burst = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0x28ff72, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
      );
      outer.position.copy(handOrigin); outer.lookAt(endPt); outer.scale.set(1, 1, len);
      core.position.copy(handOrigin); core.lookAt(endPt); core.scale.set(0.4, 0.4, len);
      burst.position.copy(endPt);
      this.scene.add(outer, core, burst);
      meshes.push(outer, core, burst);
      this.combatAI._spawnSparks(endPt, 0x28ff72, 9);
    }

    const handLight = new THREE.PointLight(0x28ff72, 22, 18);
    handLight.position.copy(handOrigin);
    this.scene.add(handLight);

    this.audio.playDetectiveToggle(true);
    this.audio.playBatarangHit();
    this.cameraCtrl.addShake(0.32);

    this.activeFX.push({
      life: 0.58,
      maxLife: 0.58,
      update: (p) => {
        const fade = 1 - p;
        for (const m of meshes) {
          m.material.opacity = fade * 0.94;
        }
        handLight.intensity = fade * 22;
      },
      cleanup: () => {
        for (const m of meshes) this.scene.remove(m);
        this.scene.remove(handLight);
      },
    });
  }

  // DOCTOR DOOM [1] — ARCANE-TECH FORCE FIELD (5.5s Invulnerable Emerald Runic Shield + +25% HP + Shock!)
  _castDoomForceField(player) {
    const group = new THREE.Group();
    const icosa = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.85, 1),
      new THREE.MeshBasicMaterial({ color: 0x28ff72, wireframe: true, transparent: true, opacity: 0.68, blending: THREE.AdditiveBlending })
    );
    const ringA = new THREE.Mesh(
      new THREE.TorusGeometry(1.92, 0.05, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0x62ff9a, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
    );
    ringA.rotation.x = Math.PI / 2;
    const ringB = new THREE.Mesh(
      new THREE.TorusGeometry(1.65, 0.04, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x28ff72, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending })
    );
    ringB.rotation.x = Math.PI / 3;
    const shieldLight = new THREE.PointLight(0x28ff72, 16, 16);
    group.add(icosa, ringA, ringB, shieldLight);
    this.scene.add(group);

    player.invulnTimer = Math.max(player.invulnTimer || 0, 5.5);
    player.health = Math.min(player.maxHealth, player.health + player.maxHealth * 0.25);
    this.audio.playDetectiveToggle(true);
    this.hud.showBanner('DOOM FORCE FIELD // INVULNERABLE + SHOCK AURA (5.5s)');

    let shockTick = 0;
    this.activeFX.push({
      life: 5.5,
      maxLife: 5.5,
      update: (p, dt) => {
        group.position.copy(player.position).add(new THREE.Vector3(0, 1.15, 0));
        icosa.rotation.y += dt * 1.8;
        icosa.rotation.x += dt * 0.9;
        ringA.rotation.z -= dt * 3.2;
        ringB.rotation.y += dt * 4.0;
        const fade = p > 0.85 ? (1 - p) / 0.15 : 1;
        icosa.material.opacity = fade * 0.68;
        ringA.material.opacity = fade * 0.85;
        ringB.material.opacity = fade * 0.72;
        shieldLight.intensity = fade * 16;

        shockTick += dt;
        if (shockTick >= 0.45) {
          shockTick = 0;
          this._damageArea(player.position, 5.4, 18, player.position, { heavy: false, stun: 1.4, explodeBarrels: false });
        }
      },
      cleanup: () => { this.scene.remove(group); },
    });
  }

  // DOCTOR DOOM [2] ULT — LATVERIAN ARCANE SIGIL APOCALYPSE (18m Runic Seal + Twin Mystic Sky-Pillars!)
  _castDoomSigilApocalypse(player, origin, camDir) {
    const locks = this._findAimTargets(origin, camDir, 44, 1);
    const center = locks.length ? locks[0].pos.clone() : origin.clone().addScaledVector(camDir, 13);
    center.y = this.city.getGroundHeight(center.x, center.z, center.y + 10) + 0.15;

    // Build rotating 18m glowing Latverian Hexagram Arcane Sigil on the ground!
    const sigilGroup = new THREE.Group();
    sigilGroup.position.copy(center);
    const sigilMat = new THREE.MeshBasicMaterial({ color: 0x28ff72, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending });
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(9.0, 0.14, 8, 48), sigilMat);
    outerRing.rotation.x = Math.PI / 2;
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.1, 8, 36), sigilMat);
    innerRing.rotation.x = Math.PI / 2;
    sigilGroup.add(outerRing, innerRing);

    // Two overlapping arcane triangles (Hexagram Star of Latveria!)
    const lineMat = new THREE.LineBasicMaterial({ color: 0x7effaa, transparent: true, opacity: 0.95 });
    for (let t = 0; t < 2; t++) {
      const pts = [];
      for (let k = 0; k <= 3; k++) {
        const a = (k / 3) * Math.PI * 2 + (t * Math.PI / 3);
        pts.push(new THREE.Vector3(Math.cos(a) * 8.6, 0.08, Math.sin(a) * 8.6));
      }
      sigilGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
    }

    const sigilLight = new THREE.PointLight(0x28ff72, 42, 38);
    sigilLight.position.set(0, 4.0, 0);
    sigilGroup.add(sigilLight);
    this.scene.add(sigilGroup);

    this.atmosphere.triggerLightning(true);
    this.audio.playExplosion();
    this.audio.playFinisherBoom();
    this.cameraCtrl.addShake(0.85);
    this.atmosphere.triggerImpactChroma(1.0);
    if (this.vfx) this.vfx.spawnScorchDecal(center, 7.2, 0x28ff72);
    this._damageArea(center, 18.0, 56, player.position, { heavy: true, stun: 4.0 });

    // Twin towering emerald mystic sky-pillars strike sequentially inside the sigil!
    for (let i = 0; i < 2; i++) {
      setTimeout(() => {
        const offset = new THREE.Vector3(i === 0 ? -3.4 : 3.4, 0, i === 0 ? -2.2 : 2.2);
        this._castSkyColumn(player, center.clone().add(offset), new THREE.Vector3(0, 0, 0.01), 0x28ff72, 11.5, 48);
      }, 180 + i * 240);
    }

    this.activeFX.push({
      life: 2.2,
      maxLife: 2.2,
      update: (p, dt) => {
        sigilGroup.rotation.y += dt * 1.9;
        const fade = p > 0.7 ? 1 - (p - 0.7) / 0.3 : 1;
        sigilMat.opacity = fade * 0.95;
        lineMat.opacity = fade * 0.95;
        sigilLight.intensity = fade * 42;
      },
      cleanup: () => { this.scene.remove(sigilGroup); },
    });
  }

  // ===========================================================================
  // PER-FRAME UPDATE FOR ALL ACTIVE ABILITIES, PROJECTILES & ICE CAGES
  // ===========================================================================
  update(dt, realDt, player) {
    if (this.speedBlitzTimer > 0) {
      this.speedBlitzTimer = Math.max(0, this.speedBlitzTimer - realDt);
    }

    // Update active 3D visual effects
    for (let i = this.activeFX.length - 1; i >= 0; i--) {
      const fx = this.activeFX[i];
      fx.life -= realDt;
      const progress = THREE.MathUtils.clamp(1 - fx.life / fx.maxLife, 0, 1);
      if (fx.life <= 0) {
        fx.cleanup();
        this.activeFX.splice(i, 1);
      } else {
        fx.update(progress, realDt);
      }
    }

    // Update Supergirl Frozen Enemy Ice Blocks
    for (let i = this.frozenCages.length - 1; i >= 0; i--) {
      const fc = this.frozenCages[i];
      fc.life -= dt;
      if (fc.life <= 0 || fc.target.state === 'KNOCKED_OUT' || fc.target.state === 'DEFEATED') {
        this.scene.remove(fc.mesh);
        this.combatAI._spawnSparks(fc.mesh.position, 0x9cf5ff, 8);
        this.frozenCages.splice(i, 1);
      } else {
        fc.mesh.position.copy(fc.target.pos).add(new THREE.Vector3(0, 1.0, 0));
      }
    }

    // Update all Super Ability Projectiles (Triple Batarangs, Scarab Swarm, Batwing Missiles, Trident Lance)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life -= dt;
      if (pr.life <= 0) {
        this.scene.remove(pr.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.lock) {
        let aim = null;
        if (pr.lock.kind === 'enemy' && pr.lock.ref.state !== 'KNOCKED_OUT') aim = pr.lock.ref.pos.clone().add(new THREE.Vector3(0, 1.3, 0));
        else if (pr.lock.kind === 'boss' && !pr.lock.ref.claimed && pr.lock.ref.state !== 'DEFEATED') aim = pr.lock.ref.pos.clone().add(new THREE.Vector3(0, 1.3, 0));
        else if (pr.lock.kind === 'junction' && !pr.lock.ref.completed) aim = pr.lock.ref.pos;
        else if (pr.lock.kind === 'barrel' && !pr.lock.ref.destroyed) aim = pr.lock.ref.pos;
        if (aim) {
          const spd = pr.vel.length();
          const desired = aim.clone().sub(pr.pos).normalize().multiplyScalar(spd);
          pr.vel.lerp(desired, Math.min(1, dt * (pr.homingStrength || 10)));
        }
      }

      pr.pos.addScaledVector(pr.vel, dt);
      pr.mesh.position.copy(pr.pos);
      if (pr.spin) pr.mesh.rotation.y += dt * 28;
      else pr.mesh.lookAt(pr.pos.clone().add(pr.vel));

      let hit = false;

      // Ground detonation for descending missiles
      if (pr.kind === 'missile') {
        const gy = this.city.getGroundHeight(pr.pos.x, pr.pos.z, pr.pos.y + 1);
        if (pr.pos.y <= gy + 0.35) hit = true;
      }

      if (!hit) {
        for (const it of this.city.interactables) {
          if (it.type === 'junction' && it.active && !it.completed && it.pos.distanceTo(pr.pos) < 1.5) {
            this.city.disablePowerJunction(it);
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (const d of this.city.destructibles) {
          if (!d.destroyed && d.pos.distanceTo(pr.pos) < d.radius + 0.75) {
            this.city.damageDestructible(d, 35);
            hit = true;
            break;
          }
        }
      }
      if (!hit) {
        for (const t of this._getAllTargets()) {
          if (t.pos.distanceTo(pr.pos) < 1.25) {
            this._hitTarget(t, pr.damage, player.position, pr.kind !== 'batarang', pr.stun || 1.6);
            hit = true;
            break;
          }
        }
      }

      if (hit) {
        this.audio.playBatarangHit();
        this.combatAI._spawnSparks(pr.pos, pr.color || 0x58d5ff, 12);
        if (pr.aoeRadius) {
          this.audio.playExplosion();
          this.cameraCtrl.addShake(0.45);
          this._damageArea(pr.pos, pr.aoeRadius, pr.damage * 0.7, player.position, { heavy: true, stun: 2.0 });
        }
        this.scene.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }
}
