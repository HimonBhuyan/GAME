import * as THREE from 'three';
import { CONFIG } from '../core/Config.js';

/**
 * Enemy AI (Patrol, Suspicion, Alert, Arkham Counter-telegraphed Combat, Stealth Takedowns)
 * + Freeflow Combat System + Spinning Batarang Projectiles + Detective Vision Thermal Silhouettes.
 */
export class CombatAndAI {
  constructor(scene, city, audio, cameraCtrl) {
    this.scene = scene;
    this.city = city;
    this.audio = audio;
    this.cameraCtrl = cameraCtrl;

    this.enemies = [];
    this.batarangs = [];
    this.hitSparks = [];
    this.slowMoTimer = 0;
    this.dcChars = null; // Wired to DCCharactersManager for multi-boss & ally combat!
    this.vfx = null;     // Wired to VFXEnhancements for Hit-Stop & floating damage popups!

    this.onEnemyDefeated = null;
    this.onComboHit = null;
    this.onFinisherTriggered = null;

    this._initMaterials();
    this._spawnGothamEnemies();
  }

  _initMaterials() {
    this.matThugJacket = new THREE.MeshStandardMaterial({ color: 0x2a2d36, roughness: 0.78, metalness: 0.12 });
    this.matGuardArmor = new THREE.MeshStandardMaterial({ color: 0x1d2530, roughness: 0.45, metalness: 0.55 });
    this.matBossArmor = new THREE.MeshStandardMaterial({ color: 0x3b181d, roughness: 0.35, metalness: 0.68 });
    this.matPants = new THREE.MeshStandardMaterial({ color: 0x181b22, roughness: 0.85 });
    this.matMask = new THREE.MeshStandardMaterial({ color: 0x0f1116, roughness: 0.5 });
    this.matSkin = new THREE.MeshStandardMaterial({ color: 0xb68b74, roughness: 0.65 });
    this.matWeapon = new THREE.MeshStandardMaterial({ color: 0x55606e, roughness: 0.3, metalness: 0.85 });
    this.matBatarang = new THREE.MeshStandardMaterial({
      color: 0xb0c8de,
      emissive: new THREE.Color(0x28688c),
      emissiveIntensity: 0.7,
      roughness: 0.2,
      metalness: 0.92,
    });
  }

  _createEnemyRig(type = 'thug') {
    const root = new THREE.Group();
    const scale = type === 'enforcer' ? 1.24 : 1.0;
    root.scale.setScalar(scale);

    const torsoMat = type === 'enforcer' ? this.matBossArmor : (type === 'guard' ? this.matGuardArmor : this.matThugJacket);

    const hips = new THREE.Group();
    hips.position.y = 0.95;
    root.add(hips);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.26), torsoMat);
    torso.position.y = 0.32;
    torso.castShadow = true;
    hips.add(torso);

    // Black Mask skull-visage / ski mask head
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.21, 0.24, 0.22),
      type === 'enforcer' ? new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.22, metalness: 0.7 }) : this.matMask
    );
    head.position.y = 0.74;
    head.castShadow = true;
    hips.add(head);

    // Subtle sinister eyes / goggles
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.15, 0.045, 0.04),
      new THREE.MeshBasicMaterial({ color: type === 'enforcer' ? 0xff3b48 : 0xffaa44 })
    );
    visor.position.set(0, 0.75, 0.105);
    hips.add(visor);

    // Arms + baton/pipe + flashlight
    const armL = new THREE.Group();
    armL.position.set(-0.31, 0.52, 0);
    const armLMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.56, 8), torsoMat);
    armLMesh.position.y = -0.26;
    armL.add(armLMesh);
    hips.add(armL);

    const armR = new THREE.Group();
    armR.position.set(0.31, 0.52, 0);
    const armRMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.56, 8), torsoMat);
    armRMesh.position.y = -0.26;
    const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, type === 'enforcer' ? 0.95 : 0.65, 8), this.matWeapon);
    baton.position.set(0, -0.56, 0.24);
    baton.rotation.x = Math.PI / 2.6;
    armR.add(armRMesh, baton);
    hips.add(armR);

    // Flashlight beam cone (visible during patrol/suspicion)
    const beamCone = new THREE.Mesh(
      new THREE.ConeGeometry(1.8, 8.5, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffe9b5,
        transparent: true,
        opacity: 0.085,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beamCone.rotation.x = -Math.PI / 2 + 0.18;
    beamCone.position.set(-0.22, 0.25, 4.4);
    hips.add(beamCone);

    // Legs
    const legL = new THREE.Group();
    legL.position.set(-0.13, 0, 0);
    const legLMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.065, 0.88, 8), this.matPants);
    legLMesh.position.y = -0.44;
    legL.add(legLMesh);
    hips.add(legL);

    const legR = new THREE.Group();
    legR.position.set(0.13, 0, 0);
    const legRMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.065, 0.88, 8), this.matPants);
    legRMesh.position.y = -0.44;
    legR.add(legRMesh);
    hips.add(legR);

    // Detective Vision X-Ray Thermal Silhouette (renders cleanly through walls & darkness!)
    const xrayMat = new THREE.MeshBasicMaterial({
      color: type === 'enforcer' ? 0xff2842 : 0xff6b22,
      transparent: true,
      opacity: 0.0,
      depthTest: false,
      wireframe: true,
    });
    const xrayBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.15, 4, 8), xrayMat);
    xrayBody.position.y = 0.98;
    xrayBody.renderOrder = 999;
    root.add(xrayBody);

    return { root, hips, armL, armR, legL, legR, beamCone, xrayMat };
  }

  _addEnemy({ id, name, type, groupTag, pos, waypoints, hp }) {
    const rig = this._createEnemyRig(type);
    const groundY = this.city.getGroundHeight(pos.x, pos.z, pos.y + 3);
    const spawnPos = new THREE.Vector3(pos.x, Math.max(pos.y, groundY), pos.z);
    rig.root.position.copy(spawnPos);
    this.scene.add(rig.root);

    const enemy = {
      id,
      name,
      type,
      groupTag,
      rig,
      pos: spawnPos,
      vel: new THREE.Vector3(),
      yaw: 0,
      hp,
      maxHp: hp,
      state: 'PATROL', // PATROL, SUSPICIOUS, COMBAT, WINDUP, STUNNED, KNOCKED_OUT
      waypoints: waypoints && waypoints.length ? waypoints : [spawnPos.clone()],
      wpIndex: 0,
      suspicion: 0,
      investigatePos: null,
      stateTimer: 0,
      attackCooldown: 1.0 + Math.random() * 1.4,
      windupDuration: type === 'enforcer' ? 0.78 : 0.68,
      hitFlashTimer: 0,
      animPhase: Math.random() * 6.28,
      counterable: false,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  _spawnGothamEnemies() {
    const ca = CONFIG.LANDMARKS.CRIME_ALLEY;
    const hd = CONFIG.LANDMARKS.HIDEOUT;

    // 1. Crime Alley Ambush Lookouts (2 thugs guarding Black Mask's beacon)
    this._addEnemy({
      id: 'ca_thug_1',
      name: 'Black Mask Scout',
      type: 'thug',
      groupTag: 'crime_alley',
      pos: new THREE.Vector3(ca.x - 3.5, 0, ca.z + 4),
      waypoints: [
        new THREE.Vector3(ca.x - 4, 0, ca.z + 7),
        new THREE.Vector3(ca.x - 3, 0, ca.z - 6),
      ],
      hp: 65,
    });
    this._addEnemy({
      id: 'ca_thug_2',
      name: 'Black Mask Lookout',
      type: 'thug',
      groupTag: 'crime_alley',
      pos: new THREE.Vector3(ca.x + 4.0, 0, ca.z - 4),
      waypoints: [
        new THREE.Vector3(ca.x + 4, 0, ca.z - 7),
        new THREE.Vector3(ca.x + 3.5, 0, ca.z + 6),
      ],
      hp: 65,
    });

    // 2. Criminal Hideout Compound Perimeter Guards & Armored Enforcer Boss!
    this._addEnemy({
      id: 'hd_guard_1',
      name: 'Dockside Patrol',
      type: 'guard',
      groupTag: 'hideout',
      pos: new THREE.Vector3(hd.x - 9, 0.2, hd.z - 12),
      waypoints: [
        new THREE.Vector3(hd.x - 12, 0.2, hd.z - 13),
        new THREE.Vector3(hd.x - 2, 0.2, hd.z - 13),
      ],
      hp: 80,
    });
    this._addEnemy({
      id: 'hd_guard_2',
      name: 'Compound Sentry',
      type: 'guard',
      groupTag: 'hideout',
      pos: new THREE.Vector3(hd.x + 9, 0.2, hd.z - 10),
      waypoints: [
        new THREE.Vector3(hd.x + 12, 0.2, hd.z - 12),
        new THREE.Vector3(hd.x + 8, 0.2, hd.z - 2),
      ],
      hp: 80,
    });
    this._addEnemy({
      id: 'hd_guard_3',
      name: 'Warehouse Guard',
      type: 'guard',
      groupTag: 'hideout',
      pos: new THREE.Vector3(hd.x - 6, 0.2, hd.z - 2),
      waypoints: [
        new THREE.Vector3(hd.x - 10, 0.2, hd.z - 2),
        new THREE.Vector3(hd.x + 2, 0.2, hd.z - 4),
      ],
      hp: 85,
    });
    this._addEnemy({
      id: 'hd_enforcer',
      name: 'Armored Enforcer',
      type: 'enforcer',
      groupTag: 'hideout',
      pos: new THREE.Vector3(hd.x + 1, 0.2, hd.z - 5),
      waypoints: [
        new THREE.Vector3(hd.x - 3, 0.2, hd.z - 6),
        new THREE.Vector3(hd.x + 5, 0.2, hd.z - 6),
      ],
      hp: 165,
    });
  }

  getGroupAliveCount(groupTag) {
    let count = 0;
    for (const e of this.enemies) {
      if (e.groupTag === groupTag && e.state !== 'KNOCKED_OUT') count++;
    }
    return count;
  }

  isPlayerInCombat() {
    if (this.dcChars && this.dcChars.isBossActive()) return true;
    for (const e of this.enemies) {
      if (e.state === 'COMBAT' || e.state === 'WINDUP') return true;
    }
    return false;
  }

  /**
   * Checks if Batman can perform a Silent Stealth Takedown behind an unaware enemy
   * OR an Arkham Ground Takedown on a stunned enemy!
   */
  findStealthTakedownTarget(playerPos) {
    for (const e of this.enemies) {
      if (e.state === 'KNOCKED_OUT') continue;
      const dist = e.pos.distanceTo(playerPos);
      if (dist <= CONFIG.PLAYER.STEALTH_RANGE + 0.85 && Math.abs(e.pos.y - playerPos.y) < 1.8) {
        if (e.state === 'STUNNED') return { enemy: e, kind: 'ground' };
        if (e.state !== 'COMBAT' && e.state !== 'WINDUP') return { enemy: e, kind: 'stealth' };
      }
    }
    return null;
  }

  performStealthTakedown(targetOrEnemy, player) {
    const enemy = targetOrEnemy && targetOrEnemy.enemy ? targetOrEnemy.enemy : targetOrEnemy;
    const isGround = targetOrEnemy && targetOrEnemy.kind === 'ground';
    if (!enemy || enemy.state === 'KNOCKED_OUT') return false;
    player.state = 'takedown';
    player.yaw = Math.atan2(enemy.pos.x - player.position.x, enemy.pos.z - player.position.z);
    player.character.triggerTakedown();
    this.audio.playPunchImpact(true);
    if (this.vfx) {
      this.vfx.triggerHitStop(0.055);
      this.vfx.spawnDamageNumber(enemy.pos.clone().add(new THREE.Vector3(0, 1.9, 0)), isGround ? 'GROUND KO!' : 'SILENT KO!', true, '#58e2ff');
    }
    this.cameraCtrl.triggerFinisherShot(enemy.pos.clone().add(new THREE.Vector3(0, 1.2, 0)));
    this.slowMoTimer = 0.72;
    this._knockOutEnemy(enemy, player.position, !isGround);
    setTimeout(() => {
      if (player.state === 'takedown') player.state = 'idle';
    }, 650);
    return true;
  }

  /**
   * Arkham Freeflow Melee Strike: smoothly closes gap onto nearest target or breaks nearby crate!
   */
  performMeleeStrike(player) {
    let best = null;
    let bestDist = CONFIG.PLAYER.ATTACK_RANGE + 1.8;
    let hitBoss = false;

    for (const e of this.enemies) {
      if (e.state === 'KNOCKED_OUT') continue;
      const d = e.pos.distanceTo(player.position);
      if (d < bestDist && Math.abs(e.pos.y - player.position.y) < 2.2) {
        bestDist = d;
        best = e;
      }
    }

    // Also allow Freeflow melee lunging onto any active Super-Villain Boss (Black Adam, Doomsday, Doctor Doom)!
    if (this.dcChars && this.dcChars.bosses) {
      for (const b of this.dcChars.bosses) {
        if (b.claimed || b.state === 'DEFEATED') continue;
        const d = b.pos.distanceTo(player.position);
        if (d < bestDist + 1.4 && Math.abs(b.pos.y - player.position.y) < 3.8) {
          bestDist = d;
          best = b;
          hitBoss = true;
        }
      }
    }

    player.character.triggerAttack(player.comboCount);
    this.audio.playCapeWhoosh(0.55);

    if (best) {
      const toEnemy = best.pos.clone().sub(player.position);
      toEnemy.y = 0;
      const dist = toEnemy.length();
      if (dist > 0.01) {
        toEnemy.normalize();
        player.yaw = Math.atan2(toEnemy.x, toEnemy.z);
        if (dist > 1.35) {
          player.position.addScaledVector(toEnemy, Math.min(dist - 1.15, 2.8));
        }
      }

      player.comboCount++;
      player.comboTimer = 4.2;
      const prof = player.character.getActiveProfile ? player.character.getActiveProfile() : null;
      const heroMult = prof ? prof.damageMult : 1.0;
      const buffMult = this.dcChars ? this.dcChars.buffs.damageMult : 1.0;
      const dmg = (CONFIG.PLAYER.ATTACK_DAMAGE + Math.min(player.comboCount * 2, 16)) * heroMult * buffMult;
      if (hitBoss) {
        const yOff = best.id === 'doomsday' ? 1.7 : 1.35;
        this._spawnSparks(best.pos.clone().add(new THREE.Vector3(0, yOff, 0)), best.auraHex || 0xffd244, 12);
        this.dcChars.damageBoss(dmg, player.position, player.comboCount >= 4, best);
      } else {
        this._damageEnemy(best, dmg, player.position, player.comboCount >= 4);
      }
      if (this.onComboHit) this.onComboHit(player.comboCount, false);
    } else {
      // Check destructible crates / barrels directly in front of Batman
      const fwd = new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw));
      for (const d of this.city.destructibles) {
        if (d.destroyed) continue;
        const toD = d.pos.clone().sub(player.position);
        if (toD.length() < 2.7 && toD.normalize().dot(fwd) > 0.35) {
          this.city.damageDestructible(d, 30);
          this.audio.playPunchImpact(false);
          this.cameraCtrl.addShake(0.22);
          break;
        }
      }
    }
  }

  /**
   * Arkham Counterattack: reverses any enemy currently winding up (flashing blue bolt)!
   */
  performCounter(player) {
    if (this.dcChars && this.dcChars.tryCounterBoss(player)) {
      if (this.onComboHit) this.onComboHit(player.comboCount, true);
      return true;
    }
    let attacker = null;
    let minDist = 7.5;
    for (const e of this.enemies) {
      if (e.state === 'WINDUP' && e.counterable) {
        const d = e.pos.distanceTo(player.position);
        if (d < minDist) {
          minDist = d;
          attacker = e;
        }
      }
    }
    if (!attacker) return false;

    const toAtt = attacker.pos.clone().sub(player.position);
    toAtt.y = 0;
    if (toAtt.length() > 0.01) {
      toAtt.normalize();
      player.yaw = Math.atan2(toAtt.x, toAtt.z);
      if (minDist > 1.35) player.position.addScaledVector(toAtt, Math.min(minDist - 1.15, 2.8));
    }

    player.character.triggerCounter();
    player.comboCount += 2;
    player.comboTimer = 4.6;
    attacker.counterable = false;
    attacker.state = 'STUNNED';
    attacker.stateTimer = 1.4;

    this.audio.playCounterClang();
    this.cameraCtrl.addShake(0.45);
    this._damageEnemy(attacker, CONFIG.PLAYER.COUNTER_DAMAGE, player.position, true);
    if (this.onComboHit) this.onComboHit(player.comboCount, true);
    return true;
  }

  /**
   * Throw a spinning Batarang auto-aimed toward best visible junction box, barrel, or enemy!
   */
  throwBatarang(player, camera) {
    const start = player.position.clone().add(new THREE.Vector3(0, 1.52, 0));
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    let targetPos = start.clone().addScaledVector(camDir, 45);
    let lockTarget = null;
    let bestScore = Infinity;

    // 1. Auto-target active Security Power Junctions (environmental puzzle!)
    for (const it of this.city.interactables) {
      if (it.type !== 'junction' || !it.active || it.completed) continue;
      const toT = it.pos.clone().sub(start);
      const dist = toT.length();
      if (dist > 48) continue;
      const dot = toT.normalize().dot(camDir);
      if (dot > 0.78) {
        const sc = (1 - dot) * 60 + dist * 0.2;
        if (sc < bestScore) { bestScore = sc; targetPos = it.pos.clone(); lockTarget = { kind: 'junction', ref: it }; }
      }
    }

    // 2. Auto-target Explosive Barrels
    for (const d of this.city.destructibles) {
      if (d.destroyed || d.type !== 'barrel') continue;
      const toT = d.pos.clone().sub(start);
      const dist = toT.length();
      if (dist > 42) continue;
      const dot = toT.normalize().dot(camDir);
      if (dot > 0.84) {
        const sc = (1 - dot) * 65 + dist * 0.25;
        if (sc < bestScore) { bestScore = sc; targetPos = d.pos.clone(); lockTarget = { kind: 'destructible', ref: d }; }
      }
    }

    // 3. Auto-target Conscious Enemies
    for (const e of this.enemies) {
      if (e.state === 'KNOCKED_OUT') continue;
      const eAim = e.pos.clone().add(new THREE.Vector3(0, 1.35, 0));
      const toT = eAim.clone().sub(start);
      const dist = toT.length();
      if (dist > 44) continue;
      const dot = toT.normalize().dot(camDir);
      if (dot > 0.80) {
        const sc = (1 - dot) * 60 + dist * 0.25;
        if (sc < bestScore) { bestScore = sc; targetPos = eAim; lockTarget = { kind: 'enemy', ref: e }; }
      }
    }

    // 4. Auto-target any active Super-Villain Boss (Black Adam, Doomsday, Doctor Doom)!
    if (this.dcChars && this.dcChars.bosses) {
      for (const boss of this.dcChars.bosses) {
        if (boss.claimed || boss.state === 'DEFEATED') continue;
        const yOff = boss.id === 'doomsday' ? 1.7 : 1.35;
        const bAim = boss.pos.clone().add(new THREE.Vector3(0, yOff, 0));
        const toT = bAim.clone().sub(start);
        const dist = toT.length();
        if (dist < 48) {
          const dot = toT.normalize().dot(camDir);
          if (dot > 0.78) {
            const sc = (1 - dot) * 58 + dist * 0.22;
            if (sc < bestScore) { bestScore = sc; targetPos = bAim; lockTarget = { kind: 'boss', ref: boss }; }
          }
        }
      }
    }

    const dir = targetPos.clone().sub(start).normalize();
    player.yaw = Math.atan2(dir.x, dir.z);

    const prof = player.character.getActiveProfile ? player.character.getActiveProfile() : null;
    const pType = prof ? prof.powerType : 'batarang';
    const pColor = prof ? prof.powerColor : 0x58d5ff;

    // Signature Superhero Visual Projectile (Batarang / Twin Heat Vision Beams / Lightning Bolt / Plasma Orb!)
    const g = new THREE.Group();
    if (pType === 'heat_vision') {
      // Twin blazing Kryptonian Heat Vision Laser Bolts from eyes!
      start.y += 0.22;
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xff2838 });
      for (const sx of [-0.07, 0.07]) {
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 2.2, 8), beamMat);
        beam.rotation.x = Math.PI / 2;
        beam.position.x = sx;
        g.add(beam);
      }
      g.lookAt(targetPos);
      const glow = new THREE.PointLight(0xff2838, 10, 10);
      g.add(glow);
    } else if (pType === 'lightning') {
      // High-energy crackling Speed Force / Shazam / Kahndaq Lightning Spear!
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      const aura = new THREE.Mesh(
        new THREE.ConeGeometry(0.22, 1.8, 6),
        new THREE.MeshBasicMaterial({ color: pColor, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
      );
      aura.rotation.x = -Math.PI / 2;
      const glow = new THREE.PointLight(pColor, 12, 12);
      g.add(core, aura, glow);
      g.lookAt(targetPos);
    } else if (pType === 'energy_blast') {
      // Cyborg Plasma / Wonder Woman Golden Blast / Aquaman Hydro Surge / Blue Beetle Scarab Pulse!
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 12, 10),
        new THREE.MeshBasicMaterial({ color: pColor, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending })
      );
      const glow = new THREE.PointLight(pColor, 12, 12);
      g.add(orb, halo, glow);
    } else {
      // Iconic Spinning 3D Batarang!
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.085), this.matBatarang);
      wingL.position.x = -0.1; wingL.rotation.y = 0.28;
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.085), this.matBatarang);
      wingR.position.x = 0.1; wingR.rotation.y = -0.28;
      const trail = new THREE.Mesh(
        new THREE.RingGeometry(0.18, 0.26, 12),
        new THREE.MeshBasicMaterial({ color: pColor, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
      );
      trail.rotation.x = Math.PI / 2;
      g.add(wingL, wingR, trail);
    }

    g.position.copy(start);
    this.scene.add(g);

    const projSpeed = pType === 'batarang' ? CONFIG.PLAYER.BATARANG_SPEED : 62.0;
    this.audio.playBatarangThrow();
    this.batarangs.push({
      mesh: g,
      pos: start,
      vel: dir.multiplyScalar(projSpeed),
      lockTarget,
      powerType: pType,
      powerColor: pColor,
      damage: pType === 'batarang' ? 18 : 34,
      life: 1.5,
    });
  }

  handleExplosionDamage(center, radius, damage) {
    if (this.dcChars && this.dcChars.bosses) {
      for (const boss of this.dcChars.bosses) {
        if (boss.claimed || boss.state === 'DEFEATED') continue;
        const db = boss.pos.distanceTo(center);
        if (db < radius + 1.8) {
          this.dcChars.damageBoss(damage * 0.85, center, true, boss);
        }
      }
    }
    for (const e of this.enemies) {
      if (e.state === 'KNOCKED_OUT') continue;
      const d = e.pos.distanceTo(center);
      if (d < radius) {
        this._damageEnemy(e, damage * (1 - d / (radius * 1.2)), center, true);
      }
    }
  }

  _spawnSparks(pos, colorHex = 0x70dcff, count = 8) {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.08, 0.08),
        new THREE.MeshBasicMaterial({ color: colorHex })
      );
      m.position.copy(pos);
      this.scene.add(m);
      this.hitSparks.push({
        mesh: m,
        vel: new THREE.Vector3((Math.random() - 0.5) * 8, 1.5 + Math.random() * 5, (Math.random() - 0.5) * 8),
        life: 0.35 + Math.random() * 0.25,
      });
    }
  }

  _damageEnemy(enemy, damage, sourcePos, heavy = false) {
    if (enemy.state === 'KNOCKED_OUT') return;
    enemy.hp -= damage;
    enemy.hitFlashTimer = 0.22;
    this._spawnSparks(enemy.pos.clone().add(new THREE.Vector3(0, 1.35, 0)), heavy ? 0xffd058 : 0x62dcff, heavy ? 12 : 7);
    if (this.vfx) {
      this.vfx.spawnDamageNumber(enemy.pos.clone().add(new THREE.Vector3(0, 1.95, 0)), Math.round(damage), heavy);
      if (heavy) this.vfx.triggerHitStop(0.042);
    }

    // Alert nearby enemies in the same group
    for (const ally of this.enemies) {
      if (ally.groupTag === enemy.groupTag && ally.state !== 'KNOCKED_OUT' && ally.pos.distanceTo(enemy.pos) < 26) {
        if (ally.state === 'PATROL' || ally.state === 'SUSPICIOUS') {
          ally.state = 'COMBAT';
          ally.attackCooldown = 0.9 + Math.random() * 1.1;
        }
      }
    }

    const push = enemy.pos.clone().sub(sourcePos);
    push.y = 0;
    if (push.lengthSq() > 0.001) {
      push.normalize();
      enemy.vel.x = push.x * (heavy ? 7.5 : 4.2);
      enemy.vel.z = push.z * (heavy ? 7.5 : 4.2);
    }

    if (enemy.hp <= 0) {
      this._knockOutEnemy(enemy, sourcePos, false);
    } else {
      enemy.state = 'STUNNED';
      enemy.counterable = false;
      enemy.stateTimer = heavy ? 0.95 : 0.45;
      this.audio.playPunchImpact(heavy);
      this.cameraCtrl.addShake(heavy ? 0.38 : 0.2);
    }
  }

  _knockOutEnemy(enemy, sourcePos, stealth = false) {
    enemy.hp = 0;
    enemy.state = 'KNOCKED_OUT';
    enemy.counterable = false;
    enemy.rig.beamCone.visible = false;
    enemy.rig.xrayMat.color.setHex(0x3a647a);

    // Check if this is the final enemy in the encounter OR the Enforcer -> Trigger Slow-Mo Finisher!
    const remainingInGroup = this.getGroupAliveCount(enemy.groupTag);
    if (!stealth && (remainingInGroup === 0 || enemy.type === 'enforcer')) {
      this.slowMoTimer = 1.05;
      this.cameraCtrl.triggerFinisherShot(enemy.pos.clone().add(new THREE.Vector3(0, 1.1, 0)));
      this.audio.playFinisherBoom();
      if (this.onFinisherTriggered) this.onFinisherTriggered(enemy);
    } else {
      this.audio.playPunchImpact(true);
      this.cameraCtrl.addShake(0.35);
    }

    if (this.onEnemyDefeated) this.onEnemyDefeated(enemy, stealth);
  }

  update(dt, realDt, time, player, detectiveAmount) {
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - realDt);
    }

    // Update spinning Batarang projectiles
    for (let i = this.batarangs.length - 1; i >= 0; i--) {
      const b = this.batarangs[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        this.batarangs.splice(i, 1);
        continue;
      }

      // Gentle homing curve toward locked target
      if (b.lockTarget) {
        let aim = null;
        if (b.lockTarget.kind === 'enemy' && b.lockTarget.ref.state !== 'KNOCKED_OUT') {
          aim = b.lockTarget.ref.pos.clone().add(new THREE.Vector3(0, 1.35, 0));
        } else if (b.lockTarget.kind === 'boss' && !b.lockTarget.ref.claimed && b.lockTarget.ref.state !== 'DEFEATED') {
          aim = b.lockTarget.ref.pos.clone().add(new THREE.Vector3(0, 1.45, 0));
        } else if (b.lockTarget.kind === 'junction' && !b.lockTarget.ref.completed) {
          aim = b.lockTarget.ref.pos;
        } else if (b.lockTarget.kind === 'destructible' && !b.lockTarget.ref.destroyed) {
          aim = b.lockTarget.ref.pos;
        }
        if (aim) {
          const desired = aim.clone().sub(b.pos).normalize().multiplyScalar(CONFIG.PLAYER.BATARANG_SPEED);
          b.vel.lerp(desired, Math.min(1, dt * 11));
        }
      }

      b.pos.addScaledVector(b.vel, dt);
      b.mesh.position.copy(b.pos);
      if (b.powerType === 'batarang') {
        b.mesh.rotation.y += dt * 26;
      } else {
        b.mesh.lookAt(b.pos.clone().add(b.vel));
      }

      let hit = false;

      // Hit Security Power Junction Boxes (Environmental Puzzle!)
      for (const it of this.city.interactables) {
        if (it.type === 'junction' && it.active && !it.completed && it.pos.distanceTo(b.pos) < 1.35) {
          this.city.disablePowerJunction(it);
          this.audio.playBatarangHit();
          this._spawnSparks(it.pos, 0xffd044, 14);
          hit = true;
          break;
        }
      }

      // Hit Destructibles (Explosive Barrels / Crates)
      if (!hit) {
        for (const d of this.city.destructibles) {
          if (!d.destroyed && d.pos.distanceTo(b.pos) < d.radius + 0.65) {
            this.city.damageDestructible(d, 30);
            this.audio.playBatarangHit();
            this._spawnSparks(b.pos, 0xffaa44, 10);
            hit = true;
            break;
          }
        }
      }

      // Hit Enemies (Deals damage + stuns & distracts!)
      if (!hit) {
        for (const e of this.enemies) {
          if (e.state === 'KNOCKED_OUT') continue;
          const eCenter = e.pos.clone().add(new THREE.Vector3(0, 1.25, 0));
          if (eCenter.distanceTo(b.pos) < 1.15) {
            this._damageEnemy(e, b.damage || 18, player.position, b.powerType !== 'batarang');
            e.state = 'STUNNED';
            e.stateTimer = 2.0;
            this.audio.playBatarangHit();
            this._spawnSparks(b.pos, b.powerColor || 0x58d5ff, 12);
            hit = true;
            break;
          }
        }
      }

      // Hit any active Super-Villain Boss!
      if (!hit && this.dcChars && this.dcChars.bosses) {
        for (const boss of this.dcChars.bosses) {
          if (boss.claimed || boss.state === 'DEFEATED') continue;
          const bCenter = boss.pos.clone().add(new THREE.Vector3(0, boss.id === 'doomsday' ? 1.65 : 1.3, 0));
          if (bCenter.distanceTo(b.pos) < (boss.id === 'doomsday' ? 1.75 : 1.35)) {
            this.dcChars.damageBoss(22, player.position, false, boss);
            this.audio.playBatarangHit();
            this._spawnSparks(b.pos, boss.auraHex || 0xffd244, 12);
            hit = true;
            break;
          }
        }
      }

      if (hit) {
        this.scene.remove(b.mesh);
        this.batarangs.splice(i, 1);
      }
    }

    // Update Hit Sparks
    for (let i = this.hitSparks.length - 1; i >= 0; i--) {
      const s = this.hitSparks[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        this.hitSparks.splice(i, 1);
        continue;
      }
      s.vel.y += CONFIG.GRAVITY * 0.5 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.scale.setScalar(s.life * 2.2);
    }

    // Update Enemy AI & Skeletal Animations
    let activeWindups = 0;
    for (const e of this.enemies) {
      if (e.state === 'WINDUP') activeWindups++;
    }

    for (const e of this.enemies) {
      // Detective Vision thermal wireframe visibility
      e.rig.xrayMat.opacity = e.state === 'KNOCKED_OUT'
        ? detectiveAmount * 0.25
        : detectiveAmount * 0.82;

      if (e.state === 'KNOCKED_OUT') {
        // Ragdoll collapse on wet pavement
        e.rig.hips.position.y = THREE.MathUtils.lerp(e.rig.hips.position.y, 0.22, Math.min(1, dt * 8));
        e.rig.hips.rotation.x = THREE.MathUtils.lerp(e.rig.hips.rotation.x, -Math.PI / 2, Math.min(1, dt * 8));
        e.rig.armL.rotation.z = THREE.MathUtils.lerp(e.rig.armL.rotation.z, 0.85, Math.min(1, dt * 6));
        e.rig.armR.rotation.z = THREE.MathUtils.lerp(e.rig.armR.rotation.z, -0.75, Math.min(1, dt * 6));
        e.pos.addScaledVector(e.vel, dt);
        e.vel.multiplyScalar(Math.max(0, 1 - dt * 7));
        e.rig.root.position.copy(e.pos);
        continue;
      }

      // Apply knockback decay
      e.pos.addScaledVector(e.vel, dt);
      e.vel.multiplyScalar(Math.max(0, 1 - dt * 8));

      const toPlayer = player.position.clone().sub(e.pos);
      const distPlayer = toPlayer.length();
      const horizDir = new THREE.Vector3(toPlayer.x, 0, toPlayer.z);
      const horizDist = horizDir.length() || 0.001;
      horizDir.divideScalar(horizDist);

      const enemyFwd = new THREE.Vector3(Math.sin(e.yaw), 0, Math.cos(e.yaw));
      const facingDot = enemyFwd.dot(horizDir);

      // Vision & Stealth Detection (crouching & high altitude reduce visibility drastically!)
      const stealthMult = player.isCrouching ? 0.52 : 1.0;
      const visionRange = 19.0 * stealthMult;
      const canSeePlayer =
        distPlayer < visionRange &&
        Math.abs(player.position.y - e.pos.y) < 4.5 &&
        (facingDot > 0.32 || distPlayer < (player.isCrouching ? 1.8 : 4.2));

      let moving = false;

      if (e.state === 'STUNNED') {
        e.stateTimer -= dt;
        e.rig.hips.rotation.x = Math.sin(time * 22) * 0.14;
        if (e.stateTimer <= 0) {
          e.rig.hips.rotation.x = 0;
          e.state = 'COMBAT';
          e.attackCooldown = 0.8 + Math.random() * 0.9;
        }
      } else if (e.state === 'PATROL') {
        e.rig.beamCone.visible = true;
        if (canSeePlayer) {
          e.suspicion = Math.min(1, e.suspicion + dt * (distPlayer < 8 ? 2.2 : 0.9));
          if (e.suspicion >= 0.45) {
            e.state = 'SUSPICIOUS';
            e.investigatePos = player.position.clone();
            e.stateTimer = 4.5;
          }
          if (e.suspicion >= 1.0) {
            e.state = 'COMBAT';
          }
        } else {
          e.suspicion = Math.max(0, e.suspicion - dt * 0.35);
          // Walk patrol waypoints
          const wp = e.waypoints[e.wpIndex];
          const toWp = wp.clone().sub(e.pos);
          toWp.y = 0;
          if (toWp.length() < 0.8) {
            e.wpIndex = (e.wpIndex + 1) % e.waypoints.length;
          } else {
            toWp.normalize();
            e.pos.addScaledVector(toWp, 1.85 * dt);
            e.yaw = this._lerpAngle(e.yaw, Math.atan2(toWp.x, toWp.z), Math.min(1, dt * 5));
            moving = true;
          }
        }
      } else if (e.state === 'SUSPICIOUS') {
        e.rig.beamCone.visible = true;
        e.stateTimer -= dt;
        if (canSeePlayer) {
          e.suspicion = Math.min(1, e.suspicion + dt * 1.4);
          e.investigatePos = player.position.clone();
          if (e.suspicion >= 1.0) e.state = 'COMBAT';
        }
        if (e.investigatePos) {
          const toInv = e.investigatePos.clone().sub(e.pos);
          toInv.y = 0;
          if (toInv.length() > 1.2) {
            toInv.normalize();
            e.pos.addScaledVector(toInv, 2.6 * dt);
            e.yaw = this._lerpAngle(e.yaw, Math.atan2(toInv.x, toInv.z), Math.min(1, dt * 6));
            moving = true;
          }
        }
        if (e.stateTimer <= 0 && !canSeePlayer) {
          e.state = 'PATROL';
          e.suspicion = 0;
        }
      } else if (e.state === 'COMBAT') {
        e.rig.beamCone.visible = false;
        e.yaw = this._lerpAngle(e.yaw, Math.atan2(horizDir.x, horizDir.z), Math.min(1, dt * 8));

        if (distPlayer > 36) {
          e.state = 'PATROL';
          e.suspicion = 0;
        } else if (horizDist > 2.3) {
          const spd = e.type === 'enforcer' ? 3.5 : 4.2;
          e.pos.addScaledVector(horizDir, spd * dt);
          moving = true;
        } else {
          // Strafe slightly & queue telegraphed Arkham melee attack!
          e.attackCooldown -= dt;
          if (e.attackCooldown <= 0 && activeWindups < 1 && Math.abs(player.position.y - e.pos.y) < 1.8) {
            e.state = 'WINDUP';
            e.stateTimer = e.windupDuration;
            e.counterable = true;
            activeWindups++;
          }
        }
      } else if (e.state === 'WINDUP') {
        e.yaw = this._lerpAngle(e.yaw, Math.atan2(horizDir.x, horizDir.z), Math.min(1, dt * 10));
        e.stateTimer -= dt;
        // Dramatic windup raise arm pose so player spots incoming strike & Counter Bolt!
        e.rig.armR.rotation.x = THREE.MathUtils.lerp(e.rig.armR.rotation.x, -2.25, Math.min(1, dt * 12));
        if (e.stateTimer <= 0) {
          e.counterable = false;
          // Strike lands if player didn't counter or dodge!
          if (e.pos.distanceTo(player.position) < 2.95) {
            const dmg = e.type === 'enforcer' ? 18 : 11;
            const hitPlayer = player.takeDamage(dmg, e.pos);
            if (hitPlayer) {
              this.audio.playPunchImpact(false);
              this.cameraCtrl.addShake(0.36);
            }
          }
          e.state = 'COMBAT';
          e.attackCooldown = 1.6 + Math.random() * 1.4;
        }
      }

      // Resolve enemy building collisions & ground snapping
      this.city.resolvePlayerCollision(e.pos, 0.42, 1.85);
      e.pos.y = this.city.getGroundHeight(e.pos.x, e.pos.z, e.pos.y + 1.0);
      e.rig.root.position.copy(e.pos);
      e.rig.root.rotation.y = e.yaw;

      // Procedural walk / combat animations
      if (moving) {
        e.animPhase += dt * (e.state === 'COMBAT' ? 9.5 : 5.8);
        const s = Math.sin(e.animPhase);
        e.rig.legL.rotation.x = s * 0.65;
        e.rig.legR.rotation.x = -s * 0.65;
        e.rig.armL.rotation.x = -s * 0.5;
        if (e.state !== 'WINDUP') e.rig.armR.rotation.x = s * 0.5 - 0.25;
      } else if (e.state !== 'WINDUP') {
        e.rig.legL.rotation.x = THREE.MathUtils.lerp(e.rig.legL.rotation.x, 0, dt * 8);
        e.rig.legR.rotation.x = THREE.MathUtils.lerp(e.rig.legR.rotation.x, 0, dt * 8);
        e.rig.armL.rotation.x = THREE.MathUtils.lerp(e.rig.armL.rotation.x, e.state === 'COMBAT' ? -0.7 : 0, dt * 8);
        e.rig.armR.rotation.x = THREE.MathUtils.lerp(e.rig.armR.rotation.x, e.state === 'COMBAT' ? -0.9 : -0.15, dt * 8);
      }
    }
  }

  _lerpAngle(a, b, t) {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }
}
