import * as THREE from 'three';
import { CONFIG } from '../core/Config.js';

export class PlayerController {
  constructor(city, character, audio, cameraCtrl) {
    this.city = city;
    this.character = character;
    this.audio = audio;
    this.cameraCtrl = cameraCtrl;

    // Spawn Batman dramatically atop Wayne Tower overlooking Gotham!
    const wt = CONFIG.LANDMARKS.WAYNE_TOWER;
    this.position = new THREE.Vector3(wt.x, wt.height + 0.05, wt.z + wt.depth * 0.5 - 2.4);
    this.velocity = new THREE.Vector3();
    this.yaw = 0; // Facing south (+Z) over Crime Alley, GCPD & Criminal Hideout
    this.state = 'idle'; // idle, move, jump, fall, glide, grapple, climb, combat, dodge, takedown
    this.grounded = true;
    this.isCrouching = false;
    this.detectiveVision = false;

    this.health = CONFIG.PLAYER.MAX_HEALTH;
    this.maxHealth = CONFIG.PLAYER.MAX_HEALTH;
    this.invulnTimer = 0;
    this.dodgeTimer = 0;
    this.dodgeDir = new THREE.Vector3();
    this.attackCooldown = 0;
    this.powerCooldowns = [0, 0, 0]; // Independent cooldowns for [Q] Slot 0, [1] Slot 1, [2] Ultimate Slot 2
    this.comboCount = 0;
    this.comboTimer = 0;

    // Glide aerodynamics state
    this.glideSpeed = CONFIG.PLAYER.GLIDE_MIN_SPEED;
    this.glidePitch = 0;
    this.glideBank = 0;

    // Grapple state
    this.bestGrappleTarget = null;
    this.activeGrapple = null;
    this.grappleBoostWindow = 0;

    // Wall climb state
    this.climbWallNormal = new THREE.Vector3();
    this.climbLedgeY = 0;

    // Input state
    this.keys = {};
    this.justPressed = {};
    this.locked = false;
    this.speedBuffMult = 1.0;
    this.gravityScale = 1.0;

    // Callbacks wired by Game.js
    this.onThrowBatarang = null;
    this.onMeleeStrike = null;
    this.onCounter = null;
    this.onInteract = null;
    this.onToggleDetective = null;
    this.onPlayerDamaged = null;
    this.onHardLanding = null;
    this.onWaterSplash = null;
    this._swimSplashTimer = 0;
    this._swimTime = 0;
    this.isUnderwater = false;

    this._bindInputs();
  }

  _bindInputs() {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (!this.keys[code]) {
        this.justPressed[code] = true;
      }
      this.keys[code] = true;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
        if (document.activeElement === document.body) e.preventDefault();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    window.addEventListener('blur', () => {
      this.keys = {};
      this.justPressed = {};
    });
  }

  consumeJustPressed(code) {
    if (this.justPressed[code]) {
      this.justPressed[code] = false;
      return true;
    }
    return false;
  }

  resetToWayneTower() {
    const wt = CONFIG.LANDMARKS.WAYNE_TOWER;
    this.position.set(wt.x, wt.height + 0.05, wt.z + wt.depth * 0.5 - 2.4);
    this.velocity.set(0, 0, 0);
    this.yaw = 0;
    this.state = 'idle';
    this.grounded = true;
    this.activeGrapple = null;
    this.health = this.maxHealth;
    this.character.cape.initialized = false;
  }

  takeDamage(amount, attackerPos) {
    if (this.invulnTimer > 0 || this.dodgeTimer > 0 || this.state === 'takedown') return false;
    this.health = Math.max(0, this.health - amount);
    this.invulnTimer = 0.45;
    this.comboCount = 0;
    this.comboTimer = 0;

    if (attackerPos) {
      const push = this.position.clone().sub(attackerPos);
      push.y = 0;
      if (push.lengthSq() > 0.001) {
        push.normalize();
        this.velocity.x = push.x * 5.2;
        this.velocity.z = push.z * 5.2;
      }
    }

    if (this.onPlayerDamaged) this.onPlayerDamaged(amount, this.health, attackerPos);

    if (this.health <= 0) {
      // Auto-revive back at Wayne Tower or nearest checkpoint after brief moment
      this.health = this.maxHealth;
      this.resetToWayneTower();
    }
    return true;
  }

  handleMouseAction(button) {
    if (!this.locked) return;
    if (button === 0) {
      // Left Click -> Freeflow Combat Strike
      if (this.attackCooldown <= 0 && this.state !== 'glide' && this.state !== 'fly' && this.state !== 'grapple' && this.state !== 'climb') {
        const prof = this.character.getActiveProfile ? this.character.getActiveProfile() : null;
        this.attackCooldown = prof ? prof.attackCooldown : 0.34;
        if (this.onMeleeStrike) this.onMeleeStrike();
      }
    } else if (button === 2) {
      // Right Click -> Counterattack if attacker nearby, otherwise Grapple if target locked!
      const countered = this.onCounter ? this.onCounter() : false;
      if (!countered && this.bestGrappleTarget && this.state !== 'grapple') {
        this._startGrapple(this.bestGrappleTarget);
      }
    } else if (button === 1) {
      this._tryUsePower(0);
    }
  }

  _tryUsePower(slotIndex = 0) {
    if (this.powerCooldowns[slotIndex] > 0) return;
    const prof = this.character.getActiveProfile ? this.character.getActiveProfile() : null;
    const pw = prof && prof.powers ? prof.powers[slotIndex] : null;
    this.powerCooldowns[slotIndex] = (pw ? pw.cooldown : CONFIG.PLAYER.BATARANG_COOLDOWN) * (this.cooldownMult || 1.0);
    this.character.triggerBatarang(pw ? pw.type : 'triple_batarang');
    if (this.onThrowBatarang) this.onThrowBatarang(slotIndex);
  }

  _startGrapple(gp) {
    this.activeGrapple = {
      target: gp,
      startPos: this.position.clone(),
      timer: 0,
    };
    this.state = 'grapple';
    this.grounded = false;
    this.isCrouching = false;
    this.grappleBoostWindow = 0;

    // Orient Batman toward grapple target
    const dx = gp.pos.x - this.position.x;
    const dz = gp.pos.z - this.position.z;
    this.yaw = Math.atan2(dx, dz);

    this.audio.playGrappleFire();
    this.cameraCtrl.addShake(0.22);
  }

  _findBestGrappleTarget(camera) {
    let best = null;
    let bestScore = Infinity;
    const camPos = camera.position;
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);

    const maxRange = CONFIG.PLAYER.GRAPPLE_RANGE;

    for (let i = 0; i < this.city.grapplePoints.length; i++) {
      const gp = this.city.grapplePoints[i];
      const toPt = gp.pos.clone().sub(this.position);
      const dist = toPt.length();
      if (dist < 6.5 || dist > maxRange) continue;
      // Prefer targets at least slightly above or far across gaps
      if (gp.pos.y < this.position.y - 8) continue;

      const fromCam = gp.pos.clone().sub(camPos).normalize();
      const dot = fromCam.dot(camDir);
      if (dot < 0.72) continue; // Must be reasonably in front of camera

      // Score favors central aim & ideal distance
      const aimPenalty = (1 - dot) * 95;
      const distPenalty = dist * 0.35;
      const score = aimPenalty + distPenalty;
      if (score < bestScore) {
        bestScore = score;
        best = gp;
      }
    }
    return best;
  }

  update(dt, realDt, camera, combatAI) {
    if (this.state === 'batmobile' || this.state === 'batwing' || this.state === 'boat') {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      for (let i = 0; i < 3; i++) this.powerCooldowns[i] = Math.max(0, this.powerCooldowns[i] - realDt);
      if (this.consumeJustPressed('KeyV')) {
        this.detectiveVision = !this.detectiveVision;
        this.audio.playDetectiveToggle(this.detectiveVision);
        if (this.onToggleDetective) this.onToggleDetective(this.detectiveVision);
      }
      this.isUnderwater = false;
      return { groundY: this.position.y };
    }
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    for (let i = 0; i < 3; i++) {
      this.powerCooldowns[i] = Math.max(0, this.powerCooldowns[i] - realDt);
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    // Gentle passive out-of-combat armor regeneration
    if (this.health < this.maxHealth && this.comboTimer <= 0 && !combatAI.isPlayerInCombat()) {
      this.health = Math.min(this.maxHealth, this.health + dt * 4.5);
    }

    // Process one-shot hotkeys
    if (this.consumeJustPressed('KeyV')) {
      this.detectiveVision = !this.detectiveVision;
      this.audio.playDetectiveToggle(this.detectiveVision);
      if (this.onToggleDetective) this.onToggleDetective(this.detectiveVision);
    }
    if (this.consumeJustPressed('KeyC') || this.consumeJustPressed('ControlLeft')) {
      if (this.grounded) this.isCrouching = !this.isCrouching;
    }
    if (this.consumeJustPressed('KeyQ')) {
      this._tryUsePower(0);
    }
    if (this.consumeJustPressed('Digit1')) {
      this._tryUsePower(1);
    }
    if (this.consumeJustPressed('Digit2')) {
      this._tryUsePower(2);
    }
    if (this.consumeJustPressed('KeyE')) {
      if (this.onInteract) this.onInteract();
    }
    if (this.consumeJustPressed('KeyR')) {
      if (this.onCounter) this.onCounter();
    }

    // Evaluate best grapple point in view
    this.bestGrappleTarget = this.state !== 'grapple' ? this._findBestGrappleTarget(camera) : null;
    if (this.consumeJustPressed('KeyF') && this.bestGrappleTarget && this.state !== 'grapple') {
      this._startGrapple(this.bestGrappleTarget);
    }

    // Read directional movement input relative to camera yaw
    const fwdIn = (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) - (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
    const rightIn = (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) - (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);

    const camYaw = this.cameraCtrl.yaw;
    const camForward = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    const camRight = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));
    const moveDir = new THREE.Vector3()
      .addScaledVector(camForward, fwdIn)
      .addScaledVector(camRight, rightIn);
    const hasMove = moveDir.lengthSq() > 0.001;
    if (hasMove) moveDir.normalize();

    // Dodge roll trigger (Alt or X)
    if ((this.consumeJustPressed('AltLeft') || this.consumeJustPressed('KeyX')) && this.grounded && this.dodgeTimer <= 0) {
      this.dodgeTimer = 0.44;
      this.state = 'dodge';
      this.isCrouching = false;
      this.dodgeDir.copy(hasMove ? moveDir : new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)));
      this.yaw = Math.atan2(this.dodgeDir.x, this.dodgeDir.z);
      this.character.triggerDodge();
      this.audio.playCapeWhoosh(0.7);
    }

    // =========================================================================
    // STATE MACHINE UPDATE
    // =========================================================================
    const spacePressed = this.consumeJustPressed('Space');
    const isSprinting = !!(this.keys['ShiftLeft'] || this.keys['ShiftRight']);
    this._swimTime += dt;

    if (this.state === 'grapple' && this.activeGrapple) {
      this._updateGrapple(dt, spacePressed);
    } else if (this.state === 'climb') {
      this._updateClimb(dt, fwdIn, rightIn, spacePressed);
    } else if (this.state === 'fly') {
      this._updateFly(dt, fwdIn, rightIn, isSprinting, spacePressed, camera);
    } else if (this.state === 'glide') {
      this._updateGlide(dt, fwdIn, rightIn, isSprinting, spacePressed);
    } else if (this.state === 'swim') {
      this._updateSwim(dt, moveDir, hasMove, isSprinting, spacePressed);
    } else if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      this.velocity.x = this.dodgeDir.x * 11.2;
      this.velocity.z = this.dodgeDir.z * 11.2;
      this.velocity.y += CONFIG.GRAVITY * (this.gravityScale || 1.0) * dt;
      this.position.addScaledVector(this.velocity, dt);
      if (this.dodgeTimer <= 0) this.state = 'idle';
    } else {
      this._updateGroundAndAir(dt, moveDir, hasMove, isSprinting, spacePressed);
    }

    // Resolve horizontal building collisions & check climbable walls
    const prevY = this.position.y;
    const climbCand = this.city.resolvePlayerCollision(this.position, CONFIG.PLAYER.RADIUS, CONFIG.PLAYER.HEIGHT);

    // Grab wall to climb when mid-air near climbable facade & pressing Space or moving forward into wall
    if (!this.grounded && this.state !== 'grapple' && this.state !== 'climb' && this.state !== 'fly' && climbCand && this.velocity.y < 4.5) {
      if (spacePressed || (hasMove && moveDir.dot(climbCand.normal) < -0.55 && this.keys['ShiftLeft'])) {
        this.state = 'climb';
        this.climbWallNormal.copy(climbCand.normal);
        this.climbLedgeY = climbCand.ledgeTopY;
        this.velocity.set(0, 0, 0);
        this.yaw = Math.atan2(-climbCand.normal.x, -climbCand.normal.z);
        this.audio.playFootstep(0.6);
      }
    }

    // Ground height resolution + Atlantic Ocean Water Immersion Detection!
    const groundY = this.city.getGroundHeight(this.position.x, this.position.z, Math.max(prevY, this.position.y) + 0.65);

    const ocean = this.city.beachOcean;
    if (ocean && this.state !== 'grapple' && this.state !== 'climb' && this.state !== 'fly') {
      const waveY = ocean.getWaveHeight(this.position.x, this.position.z, this._swimTime);
      const waterDepth = waveY - groundY;
      // Enter swimming smoothly once waist/chest-deep in the ocean!
      if (this.state !== 'swim' && waterDepth > 1.05 && this.position.y <= waveY - 0.55) {
        this.state = 'swim';
        this.grounded = false;
        this.isCrouching = false;
        this.velocity.y = 0;
        this.audio.playCapeWhoosh(0.85);
        if (this.onWaterSplash) this.onWaterSplash(new THREE.Vector3(this.position.x, waveY, this.position.z), true);
      } else if (this.state === 'swim' && waterDepth < 0.85) {
        // Wade smoothly back onto the wet beach sand!
        this.state = 'idle';
        this.grounded = true;
      }
    }

    if (this.state !== 'grapple' && this.state !== 'climb' && this.state !== 'swim') {
      if (this.position.y <= groundY + 0.04 && this.velocity.y <= 0.1) {
        const impactVel = -this.velocity.y;
        this.position.y = groundY;
        this.velocity.y = 0;

        if (!this.grounded) {
          this.grounded = true;
          if (this.state === 'glide' || this.state === 'fly') {
            this.audio.playCapeWhoosh(0.8);
          }
          if (impactVel > 15.5) {
            this.character.triggerHardLanding();
            this.cameraCtrl.addShake(0.45);
            this.audio.playHardLanding();
            if (this.onHardLanding) this.onHardLanding(this.position.clone());
          } else if (impactVel > 3.8) {
            this.character.triggerSoftLanding();
            this.audio.playFootstep(0.95);
          } else {
            this.audio.playFootstep(0.85);
          }
          this.state = 'idle';
        }
      } else if (this.position.y > groundY + 0.18) {
        this.grounded = false;
        if (this.state !== 'glide' && this.state !== 'fly' && this.state !== 'jump') {
          this.state = 'fall';
        }
      }
    }

    // Sync Grapple Cable rendering
    this.character.setGrappleCable(
      this.state === 'grapple' && !!this.activeGrapple,
      this.activeGrapple ? this.activeGrapple.target.pos : null
    );

    // Clear unconsumed one-shot presses at end of frame
    this.justPressed = {};

    return { groundY };
  }

  _updateGroundAndAir(dt, moveDir, hasMove, isSprinting, spacePressed) {
    const prof = this.character.getActiveProfile ? this.character.getActiveProfile() : null;
    const runSpd = prof ? prof.runSpeed : CONFIG.PLAYER.RUN_SPEED;
    const sprintSpd = prof ? prof.sprintSpeed : CONFIG.PLAYER.SPRINT_SPEED;
    const jumpForce = prof ? prof.jumpForce : CONFIG.PLAYER.JUMP_FORCE;

    if (this.grounded) {
      let targetSpeed = 0;
      if (hasMove) {
        if (this.isCrouching) targetSpeed = CONFIG.PLAYER.CROUCH_SPEED;
        else if (isSprinting) targetSpeed = sprintSpd;
        else targetSpeed = runSpd;
        targetSpeed *= this.speedBuffMult;

        const targetYaw = Math.atan2(moveDir.x, moveDir.z);
        this.yaw = this._lerpAngle(this.yaw, targetYaw, Math.min(1, dt * 12));
      }

      const accel = hasMove ? 14 : 16;
      this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, moveDir.x * targetSpeed, Math.min(1, dt * accel));
      this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, moveDir.z * targetSpeed, Math.min(1, dt * accel));

      this.state = hasMove ? 'move' : 'idle';

      if (spacePressed) {
        this.isCrouching = false;
        this.grounded = false;
        this.velocity.y = jumpForce;
        this.state = 'jump';
        this.character.triggerJumpLaunch();
        this.audio.playCapeWhoosh(0.55);
      }
    } else {
      // Airborne momentum + subtle air steering
      this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, moveDir.x * Math.max(8.2, runSpd), Math.min(1, dt * 2.5));
      this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, moveDir.z * Math.max(8.2, runSpd), Math.min(1, dt * 2.5));
      this.velocity.y += CONFIG.GRAVITY * (this.gravityScale || 1.0) * dt;
      this.velocity.y = Math.max(this.velocity.y, -38);

      if (this.velocity.y < -1.0) this.state = 'fall';

      // Mid-air [SPACE] activates 3D SUPERHERO FLIGHT (for flyers) or BAT-GLIDE (for Batman/gliders)!
      const groundBelow = this.city.getGroundHeight(this.position.x, this.position.z, this.position.y);
      if (spacePressed && (this.position.y - groundBelow) > 1.2) {
        if (prof && prof.canFly) {
          this.state = 'fly';
          this.isCrouching = false;
          this.velocity.y = Math.max(2.5, this.velocity.y * 0.25);
          this.glideBank = 0;
          this.glidePitch = 0;
          this.audio.playCapeSnap();
        } else if (!prof || prof.canGlide !== false) {
          this.state = 'glide';
          this.isCrouching = false;
          const fwdSpeed = Math.hypot(this.velocity.x, this.velocity.z);
          this.glideSpeed = Math.max(CONFIG.PLAYER.GLIDE_MIN_SPEED, fwdSpeed + 4.0);
          this.glidePitch = -0.15;
          this.glideBank = 0;
          this.velocity.y = Math.max(this.velocity.y * 0.25, -2.5);
          this.audio.playCapeSnap();
        }
      }
    }

    this.position.addScaledVector(this.velocity, dt);
  }

  /**
   * Atlantic Ocean Swimming Controller:
   * - Buoyantly rides the live 3D ocean waves
   * - Aquaman & King Arthur swim at 2.4x Atlantean King speed!
   * - Tap [SPACE] to breach/leap out of the water (or straight into 3D Flight!)
   */
  _updateSwim(dt, moveDir, hasMove, isSprinting, spacePressed) {
    const ocean = this.city.beachOcean;
    const waveY = ocean ? ocean.getWaveHeight(this.position.x, this.position.z, this._swimTime) : -1.35;
    const prof = this.character.getActiveProfile ? this.character.getActiveProfile() : null;
    const isAtlantean = prof && (prof.id === 'aquaman_jl' || prof.id === 'aquaman_18');
    const swimSpd = (isSprinting ? 8.2 : 4.8) * (isAtlantean ? 2.4 : 1.0);

    if (hasMove) {
      const targetYaw = Math.atan2(moveDir.x, moveDir.z);
      this.yaw = this._lerpAngle(this.yaw, targetYaw, Math.min(1, dt * 8));
    }
    this.velocity.x = THREE.MathUtils.lerp(this.velocity.x, moveDir.x * swimSpd, Math.min(1, dt * 6));
    this.velocity.z = THREE.MathUtils.lerp(this.velocity.z, moveDir.z * swimSpd, Math.min(1, dt * 6));
    this.velocity.y = 0;

    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;

    // Hold [C] / [Ctrl] to DIVE UNDERWATER down to the Sunken Atlantis Ruins!
    // Hold [SPACE] to ascend smoothly back to the ocean surface (tap at surface to Breach / Fly!)
    const floorY = ocean ? ocean.getTerrainHeight(this.position.x, this.position.z) : -5.5;
    const divingDown = !!(this.keys['KeyC'] || this.keys['ControlLeft']);
    const surfaceY = waveY - 1.12;
    const diveSpeed = isAtlantean ? 7.5 : 4.2;

    if (divingDown) {
      this.position.y = Math.max(floorY + 0.35, this.position.y - diveSpeed * dt);
    } else if (this.keys['Space'] && this.position.y < surfaceY - 0.35) {
      this.position.y = Math.min(surfaceY, this.position.y + diveSpeed * 1.15 * dt);
    } else if (this.position.y > surfaceY - 0.6) {
      // Float chest-high right on the animated wave surface!
      this.position.y = THREE.MathUtils.lerp(this.position.y, surfaceY, Math.min(1, dt * 8));
    }
    this.isUnderwater = this.position.y < waveY - 1.55;

    // Periodic swimming wake splashes (only near surface)
    this._swimSplashTimer -= dt;
    if (!this.isUnderwater && this._swimSplashTimer <= 0 && (hasMove || Math.random() < 0.25)) {
      this._swimSplashTimer = isSprinting ? 0.24 : 0.45;
      if (this.onWaterSplash) {
        this.onWaterSplash(new THREE.Vector3(this.position.x, waveY, this.position.z), isSprinting);
      }
    }

    // Breach / Leap cleanly out of the ocean when near the surface!
    if (spacePressed && !this.isUnderwater) {
      this.grounded = false;
      this.isUnderwater = false;
      this.velocity.y = (prof && prof.canFly) ? 13.5 : (isAtlantean ? 15.5 : 10.5);
      this.state = (prof && prof.canFly) ? 'fly' : 'jump';
      this.audio.playCapeSnap();
      if (this.onWaterSplash) this.onWaterSplash(new THREE.Vector3(this.position.x, waveY, this.position.z), true);
    }
  }

  /**
   * Full 3D Superhero Flight Controller for Superman, Supergirl, Black Adam, Shazam, Hawkman, Cyborg & Blue Beetle!
   */
  _updateFly(dt, fwdIn, rightIn, isSprinting, spacePressed, camera) {
    const prof = this.character.getActiveProfile ? this.character.getActiveProfile() : null;
    const maxFly = prof && prof.flySpeed ? prof.flySpeed : 32.0;
    const speed = isSprinting ? maxFly : maxFly * 0.56;

    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir).normalize();
    const camRight = new THREE.Vector3(Math.cos(this.cameraCtrl.yaw), 0, -Math.sin(this.cameraCtrl.yaw));

    const targetVel = new THREE.Vector3();
    targetVel.addScaledVector(camDir, fwdIn * speed);
    targetVel.addScaledVector(camRight, rightIn * speed * 0.72);

    // Hold Space to ascend vertically, hold C or Ctrl to descend!
    if (this.keys['Space']) targetVel.y += 14.0;
    if (this.keys['KeyC'] || this.keys['ControlLeft']) targetVel.y -= 15.0;

    // Exit flight smoothly if pressing Alt/X
    if (this.keys['AltLeft'] || this.keys['KeyX']) {
      this.state = 'fall';
      return;
    }

    this.velocity.lerp(targetVel, Math.min(1, dt * 6.5));
    this.position.addScaledVector(this.velocity, dt);
    this.position.y = Math.min(this.position.y, 175);

    const hSpd = Math.hypot(this.velocity.x, this.velocity.z);
    if (hSpd > 0.8) {
      const targetYaw = Math.atan2(this.velocity.x, this.velocity.z);
      this.yaw = this._lerpAngle(this.yaw, targetYaw, Math.min(1, dt * 9));
    }
    this.glideBank = THREE.MathUtils.lerp(this.glideBank, -rightIn, Math.min(1, dt * 6));
    this.glidePitch = THREE.MathUtils.lerp(this.glidePitch, -camDir.y * fwdIn, Math.min(1, dt * 6));
  }

  _updateGlide(dt, fwdIn, rightIn, isSprinting, spacePressed) {
    // Cancel glide if Space tapped again (allows diving drop onto enemies!)
    if (spacePressed) {
      this.state = 'fall';
      this.audio.playCapeWhoosh(0.5);
      return;
    }

    // Steering bank left/right
    this.glideBank = THREE.MathUtils.lerp(this.glideBank, -rightIn, Math.min(1, dt * 6));
    this.yaw -= rightIn * CONFIG.PLAYER.GLIDE_TURN_RATE * dt;

    // Dive-bomb (Shift or W) trades altitude for blistering speed; Pull-up (S) converts speed into lift!
    const diving = isSprinting || fwdIn > 0.2;
    const pullingUp = fwdIn < -0.2;
    let targetPitch = -0.12;
    let sinkRate = CONFIG.PLAYER.GLIDE_BASE_SINK;

    if (diving) {
      targetPitch = 0.65;
      this.glideSpeed = Math.min(CONFIG.PLAYER.GLIDE_MAX_SPEED, this.glideSpeed + CONFIG.PLAYER.GLIDE_DIVE_ACCEL * dt);
      sinkRate = -14.5;
    } else if (pullingUp && this.glideSpeed > 11.5) {
      targetPitch = -0.52;
      const speedExcess = (this.glideSpeed - 10.5) / 14.0;
      sinkRate = THREE.MathUtils.lerp(-1.2, 7.2, Math.min(1, speedExcess));
      this.glideSpeed = Math.max(9.5, this.glideSpeed - CONFIG.PLAYER.GLIDE_PULL_LIFT * dt * 0.72);
    } else {
      // Natural steady Arkham aerodynamic glide cruise
      this.glideSpeed = THREE.MathUtils.lerp(this.glideSpeed, 15.2, Math.min(1, dt * 1.1));
      sinkRate = CONFIG.PLAYER.GLIDE_BASE_SINK - Math.abs(this.glideBank) * 1.2;
    }

    this.glidePitch = THREE.MathUtils.lerp(this.glidePitch, targetPitch, Math.min(1, dt * 5.5));

    const fwdX = Math.sin(this.yaw);
    const fwdZ = Math.cos(this.yaw);
    this.velocity.x = fwdX * this.glideSpeed;
    this.velocity.z = fwdZ * this.glideSpeed;
    this.velocity.y = THREE.MathUtils.lerp(this.velocity.y, sinkRate, Math.min(1, dt * 4.5));

    this.position.addScaledVector(this.velocity, dt);
  }

  _updateGrapple(dt, spacePressed) {
    const gp = this.activeGrapple.target;
    const toTarget = gp.standPos.clone().sub(this.position);
    const dist = toTarget.length();
    this.activeGrapple.timer += dt;

    // Grapnel Boost: tap Space when close to apex to catapult skyward into a glide!
    if (dist < 14 && spacePressed) {
      this.activeGrapple = null;
      const fwd = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      this.velocity.set(
        fwd.x * CONFIG.PLAYER.GRAPPLE_BOOST_FWD,
        CONFIG.PLAYER.GRAPPLE_BOOST_UP,
        fwd.z * CONFIG.PLAYER.GRAPPLE_BOOST_FWD
      );
      this.state = 'glide';
      this.glideSpeed = 19.5;
      this.audio.playCapeSnap();
      this.cameraCtrl.addShake(0.28);
      return;
    }

    if (dist < 1.35 || this.activeGrapple.timer > 3.2) {
      // Vault cleanly onto rooftop / gargoyle ledge!
      this.position.copy(gp.standPos);
      this.position.y += 0.12;
      this.velocity.set(Math.sin(this.yaw) * 3.5, 2.2, Math.cos(this.yaw) * 3.5);
      this.activeGrapple = null;
      this.state = 'jump';
      this.audio.playFootstep(0.9);
      return;
    }

    toTarget.normalize();
    const speed = CONFIG.PLAYER.GRAPPLE_SPEED;
    this.velocity.copy(toTarget).multiplyScalar(speed);
    this.position.addScaledVector(this.velocity, dt);
    this.yaw = Math.atan2(toTarget.x, toTarget.z);
  }

  _updateClimb(dt, fwdIn, rightIn, spacePressed) {
    // Wall climbing vertical & lateral movement
    const wallRight = new THREE.Vector3(-this.climbWallNormal.z, 0, this.climbWallNormal.x);
    const upSpeed = fwdIn * CONFIG.PLAYER.CLIMB_SPEED;
    const sideSpeed = rightIn * (CONFIG.PLAYER.CLIMB_SPEED * 0.65);

    this.position.y += upSpeed * dt;
    this.position.addScaledVector(wallRight, sideSpeed * dt);

    // Mantle over the rooftop ledge when reaching top!
    if (this.position.y + 1.35 >= this.climbLedgeY) {
      this.position.y = this.climbLedgeY + 0.08;
      this.position.addScaledVector(this.climbWallNormal, -1.05);
      this.state = 'idle';
      this.grounded = true;
      this.velocity.set(0, 0, 0);
      this.audio.playFootstep(0.9);
      return;
    }

    // Drop off wall or kick-jump back off wall
    const groundY = this.city.getGroundHeight(this.position.x, this.position.z, this.position.y + 0.3);
    if (this.position.y <= groundY + 0.1 && fwdIn < 0) {
      this.state = 'idle';
      this.grounded = true;
      return;
    }
    if (spacePressed) {
      this.state = 'jump';
      this.velocity.copy(this.climbWallNormal).multiplyScalar(7.5);
      this.velocity.y = 9.5;
      this.yaw = Math.atan2(this.climbWallNormal.x, this.climbWallNormal.z);
      this.audio.playCapeWhoosh(0.6);
    }
  }

  _lerpAngle(a, b, t) {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }
}
