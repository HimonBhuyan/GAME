import * as THREE from 'three';

/**
 * Professional AAA third-person camera director:
 * - Intro sweeping skyline establishing shot atop Wayne Tower
 * - Smooth spring-damped third-person orbit with pointer-lock + drag fallback
 * - Dynamic FOV (widens on glide/dive & tall skyscraper skyline vantage)
 * - Dynamic combat pull-back & dramatic low-angle slow-motion finisher close-ups
 * - Trauma-based camera shake & solid building collision avoidance
 */
export class CinematicCamera {
  constructor(camera, canvas, city) {
    this.camera = camera;
    this.canvas = canvas;
    this.city = city;

    // Facing south (+Z) overlooking Gotham from Wayne Tower
    this.yaw = Math.PI;
    this.pitch = 0.22;
    this.currentPos = new THREE.Vector3(0, 74, -84);
    this.currentLookAt = new THREE.Vector3(0, 69, -70);

    this.mode = 'intro'; // intro, gameplay, finisher, wide, photo
    this.introAngle = 0.55;
    this.wideMode = false;
    this.photoMode = false;
    this.cockpitMode = false;
    this.photoPos = new THREE.Vector3();
    this.photoFov = 54;
    this.photoKeys = {};

    this.trauma = 0;
    this.finisherTimer = 0;
    this.finisherTarget = new THREE.Vector3();

    this.dragging = false;
    this.lastPointer = { x: 0, y: 0 };

    this._bindMouse();
  }

  _bindMouse() {
    window.addEventListener('mousemove', (e) => {
      if (this.mode === 'intro') return;
      if (document.pointerLockElement === this.canvas) {
        this.yaw -= e.movementX * 0.0024;
        this.pitch = THREE.MathUtils.clamp(this.pitch + e.movementY * 0.0021, -0.58, 1.12);
      } else if (this.dragging) {
        const dx = e.clientX - this.lastPointer.x;
        const dy = e.clientY - this.lastPointer.y;
        this.lastPointer.x = e.clientX;
        this.lastPointer.y = e.clientY;
        this.yaw -= dx * 0.0045;
        this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.004, -0.58, 1.12);
      }
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (this.mode !== 'intro' && document.pointerLockElement !== this.canvas && e.button === 0) {
        this.dragging = true;
        this.lastPointer.x = e.clientX;
        this.lastPointer.y = e.clientY;
      }
    });
    window.addEventListener('mouseup', () => {
      this.dragging = false;
    });
    window.addEventListener('keydown', (e) => { this.photoKeys[e.code] = true; });
    window.addEventListener('keyup', (e) => { this.photoKeys[e.code] = false; });
    window.addEventListener('wheel', (e) => {
      if (this.photoMode) {
        this.photoFov = THREE.MathUtils.clamp(this.photoFov + e.deltaY * 0.04, 24, 96);
      }
    }, { passive: true });
  }

  togglePhotoMode(enabled) {
    this.photoMode = enabled !== undefined ? enabled : !this.photoMode;
    if (this.photoMode) {
      this.photoPos.copy(this.camera.position);
      this.photoFov = this.camera.fov;
    }
    return this.photoMode;
  }

  toggleCockpitView() {
    this.cockpitMode = !this.cockpitMode;
    return this.cockpitMode;
  }

  updatePhotoCamera(realDt) {
    const fwd = new THREE.Vector3(
      -Math.sin(this.yaw) * Math.cos(this.pitch),
      -Math.sin(this.pitch),
      -Math.cos(this.yaw) * Math.cos(this.pitch)
    ).normalize();
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const speed = (this.photoKeys['ShiftLeft'] || this.photoKeys['ShiftRight']) ? 26 : 11;

    if (this.photoKeys['KeyW'] || this.photoKeys['ArrowUp'])    this.photoPos.addScaledVector(fwd, speed * realDt);
    if (this.photoKeys['KeyS'] || this.photoKeys['ArrowDown'])  this.photoPos.addScaledVector(fwd, -speed * realDt);
    if (this.photoKeys['KeyD'] || this.photoKeys['ArrowRight']) this.photoPos.addScaledVector(right, speed * realDt);
    if (this.photoKeys['KeyA'] || this.photoKeys['ArrowLeft'])  this.photoPos.addScaledVector(right, -speed * realDt);
    if (this.photoKeys['KeyE'] || this.photoKeys['Space'])      this.photoPos.y += speed * 0.85 * realDt;
    if (this.photoKeys['KeyQ'] || this.photoKeys['KeyC'])       this.photoPos.y -= speed * 0.85 * realDt;

    this.photoPos.y = Math.max(0.35, this.photoPos.y);
    this.camera.position.copy(this.photoPos);
    this.camera.lookAt(this.photoPos.clone().add(fwd));
    if (Math.abs(this.camera.fov - this.photoFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, this.photoFov, Math.min(1, realDt * 8));
      this.camera.updateProjectionMatrix();
    }
  }

  startGameplay() {
    this.mode = 'gameplay';
    this.yaw = Math.PI;
    this.pitch = 0.24;
  }

  toggleWideSkyline() {
    this.wideMode = !this.wideMode;
  }

  addShake(amount) {
    this.trauma = Math.min(1.0, this.trauma + amount);
  }

  triggerFinisherShot(focusPoint) {
    this.finisherTimer = 1.05;
    this.finisherTarget.copy(focusPoint);
    this.addShake(0.55);
  }

  update(realDt, time, player, inCombat) {
    this.trauma = Math.max(0, this.trauma - realDt * 1.85);
    if (this.finisherTimer > 0) {
      this.finisherTimer = Math.max(0, this.finisherTimer - realDt);
    }

    let desiredPos = new THREE.Vector3();
    let desiredLook = new THREE.Vector3();
    let targetFov = 62;

    if (this.mode === 'intro') {
      // Dramatic AAA 3/4 Front-Hero Establishing Shot showing Armored Batman's cowl,
      // glowing white eyes, chest armor & billowing tattered cape against stormy Gotham!
      this.introAngle += realDt * 0.16;
      const r = 4.25;
      const angle = 0.55 + Math.sin(this.introAngle) * 0.34;
      desiredPos.set(
        player.position.x + Math.sin(angle) * r,
        player.position.y + 1.55 + Math.sin(this.introAngle * 0.7) * 0.22,
        player.position.z + Math.cos(angle) * r
      );
      // Offset look slightly left so Batman stands heroically on the right third of the title screen
      desiredLook.set(
        player.position.x - 1.15,
        player.position.y + 1.32,
        player.position.z - 0.8
      );
      targetFov = 50;
    } else if (this.finisherTimer > 0) {
      // Dramatic low-angle close-up slow-motion finishing move camera!
      const angle = this.yaw + 0.95 + (1 - this.finisherTimer) * 0.8;
      desiredPos.set(
        this.finisherTarget.x + Math.sin(angle) * 3.1,
        this.finisherTarget.y + 0.35,
        this.finisherTarget.z + Math.cos(angle) * 3.1
      );
      desiredLook.copy(this.finisherTarget).add(new THREE.Vector3(0, 0.2, 0));
      targetFov = 48;
    } else {
      // Standard & Dynamic Third-Person Gameplay Camera
      const isBatmobile = player.state === 'batmobile';
      const isBatwing = player.state === 'batwing';
      const isBoat = player.state === 'boat';
      const isSwimming = player.state === 'swim';
      const isGliding = player.state === 'glide';
      const isFlying = player.state === 'fly';
      const isGrappling = player.state === 'grapple';
      const isHighPerch = player.grounded && player.position.y > 42 && player.velocity.length() < 0.8;
      const spd = player.velocity.length();

      let dist = 4.9;
      let heightOffset = 2.05;
      let shoulderRight = 0.42;

      if (this.cockpitMode && (isBatwing || isBatmobile)) {
        // First-Person Fighter / Armored Cockpit Perspective!
        const fwd = new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw));
        const eyeY = isBatwing ? 1.55 : 1.18;
        const eyeFwd = isBatwing ? 2.1 : 0.45;
        desiredPos.copy(player.position).add(new THREE.Vector3(0, eyeY, 0)).addScaledVector(fwd, eyeFwd);
        const lookDir = new THREE.Vector3(
          -Math.sin(this.yaw) * Math.cos(this.pitch),
          -Math.sin(this.pitch),
          -Math.cos(this.yaw) * Math.cos(this.pitch)
        ).normalize();
        desiredLook.copy(desiredPos).addScaledVector(lookDir, 30);
        targetFov = isBatwing ? 78 : 74;
        this.currentPos.copy(desiredPos);
        this.currentLookAt.copy(desiredLook);
      } else if (isBatwing) {
        const jetF = THREE.MathUtils.clamp((spd - 18) / 45, 0, 1);
        dist = 11.2 + jetF * 3.4;
        heightOffset = 3.2;
        shoulderRight = 0.0;
        targetFov = 70 + jetF * 18;
      } else if (isBoat) {
        const boatF = THREE.MathUtils.clamp((spd - 10) / 30, 0, 1);
        dist = 8.4 + boatF * 1.8;
        heightOffset = 2.7;
        shoulderRight = 0.0;
        targetFov = 68 + boatF * 14;
      } else if (isBatmobile) {
        const boostFactor = THREE.MathUtils.clamp((spd - 16) / 26, 0, 1);
        dist = 7.6 + boostFactor * 1.6;
        heightOffset = 2.6;
        shoulderRight = 0.0;
        targetFov = 68 + boostFactor * 16;
      } else if (isSwimming) {
        dist = 5.2;
        heightOffset = player.isUnderwater ? 1.35 : 1.85;
        shoulderRight = 0.15;
        targetFov = player.isUnderwater ? 66 : 64;
      } else if (this.wideMode || isHighPerch) {
        dist = 7.4;
        heightOffset = 2.4;
        shoulderRight = 0.6;
        targetFov = 70;
      } else if (isFlying) {
        const spdFactor = THREE.MathUtils.clamp(spd / 32, 0, 1);
        dist = 5.5 + spdFactor * 2.0;
        heightOffset = 1.95;
        shoulderRight = 0.0;
        targetFov = 68 + spdFactor * 18;
      } else if (isGliding) {
        const spdFactor = THREE.MathUtils.clamp((player.glideSpeed - 12) / 16, 0, 1);
        dist = 5.6 + spdFactor * 1.4;
        heightOffset = 1.9;
        shoulderRight = 0.0;
        targetFov = 68 + spdFactor * 11;
      } else if (isGrappling) {
        dist = 5.8;
        heightOffset = 1.85;
        targetFov = 73;
      } else if (inCombat) {
        dist = 6.2;
        heightOffset = 2.45;
        shoulderRight = 0.2;
        targetFov = 65;
      } else if (player.isCrouching) {
        dist = 3.9;
        heightOffset = 1.48;
        shoulderRight = 0.55;
        targetFov = 58;
      } else if (spd > 19) {
        // Flash / Super-speed FOV warp!
        targetFov = 66 + THREE.MathUtils.clamp((spd - 19) / 12, 0, 1) * 16;
      }

      const pivot = new THREE.Vector3(
        player.position.x,
        player.position.y + heightOffset,
        player.position.z
      );

      // Compute spherical offset behind yaw/pitch
      const cosP = Math.cos(this.pitch);
      const offset = new THREE.Vector3(
        Math.sin(this.yaw) * cosP * dist,
        Math.sin(this.pitch) * dist,
        Math.cos(this.yaw) * cosP * dist
      );
      // Slight over-the-right-shoulder framing for modern Arkham/UE5 feel
      const rightVec = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      pivot.addScaledVector(rightVec, shoulderRight);

      desiredPos.copy(pivot).add(offset);

      // World collision avoidance raycast so camera never clips inside Gotham buildings!
      const rayDir = desiredPos.clone().sub(pivot);
      const rayLen = rayDir.length();
      if (rayLen > 0.1) {
        rayDir.divideScalar(rayLen);
        const hitDist = this.city.raycastWorld(pivot, rayDir, rayLen);
        if (hitDist !== null && hitDist < rayLen) {
          desiredPos.copy(pivot).addScaledVector(rayDir, Math.max(0.85, hitDist - 0.35));
        }
      }

      // Prevent going below pavement / rooftop surface
      const camGround = this.city.getGroundHeight(desiredPos.x, desiredPos.z, desiredPos.y + 1.0);
      if (desiredPos.y < camGround + 0.45) {
        desiredPos.y = camGround + 0.45;
      }

      desiredLook.copy(pivot).add(new THREE.Vector3(
        -Math.sin(this.yaw) * 4.0,
        -Math.sin(this.pitch) * 1.4,
        -Math.cos(this.yaw) * 4.0
      ));
    }

    // Smooth camera interpolation
    const followSpeed = this.mode === 'intro' ? 3.5 : (this.finisherTimer > 0 ? 11 : 13);
    this.currentPos.lerp(desiredPos, Math.min(1, realDt * followSpeed));
    this.currentLookAt.lerp(desiredLook, Math.min(1, realDt * (followSpeed + 2)));

    // Apply decaying trauma camera shake
    const shakeMag = this.trauma * this.trauma * 0.42;
    const shakeOffset = new THREE.Vector3(
      Math.sin(time * 48.3) * shakeMag,
      Math.cos(time * 57.1) * shakeMag,
      Math.sin(time * 41.7) * shakeMag * 0.6
    );

    this.camera.position.copy(this.currentPos).add(shakeOffset);
    this.camera.lookAt(this.currentLookAt);

    // Smooth FOV zoom
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, realDt * 6));
      this.camera.updateProjectionMatrix();
    }
  }
}
