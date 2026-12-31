import * as THREE from 'three';

/**
 * AERIAL DOGFIGHTS (DOOMBOT DRONES + APOKOLIPS PARADEMONS)
 * + OFFSHORE ATLANTIC OCEAN MEGA-BOSS: THE ATLANTEAN LEVIATHAN (680 HP)
 * + CINEMATIC 1.6s SLOW-MO BOSS INTRO TITLE CARDS!
 */
export class AerialAndOceanCombat {
  constructor(scene, city, beachOcean, audio, cameraCtrl, atmosphere, hud, vfx) {
    this.scene = scene;
    this.city = city;
    this.beachOcean = beachOcean;
    this.audio = audio;
    this.cameraCtrl = cameraCtrl;
    this.atmosphere = atmosphere;
    this.hud = hud;
    this.vfx = vfx;

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.drones = [];
    this.droneBolts = [];
    this.lockedDrone = null;
    this.seenBossIntros = new Set();
    this.onDroneDestroyed = null;
    this.onLeviathanDefeated = null;

    this.introCardEl = document.getElementById('boss-intro-card');
    this.introTitleEl = document.getElementById('boss-intro-title');
    this.introSubEl = document.getElementById('boss-intro-sub');
    this.introTimer = 0;

    this._spawnAerialPatrol(6);
    this._buildOceanLeviathan();
  }

  /**
   * Triggers a dramatic Arkham/Borderlands 1.7s Cinematic Boss Intro Splash Card!
   */
  triggerBossIntro(id, name, subtitle, accentHex = '#ffd24c') {
    if (this.seenBossIntros.has(id)) return;
    this.seenBossIntros.add(id);
    if (!this.introCardEl) return;
    this.introTitleEl.textContent = name;
    this.introTitleEl.style.color = accentHex;
    this.introSubEl.textContent = subtitle;
    this.introCardEl.classList.add('show');
    this.introTimer = 2.0;
    this.audio.playFinisherBoom();
    this.cameraCtrl.addShake(0.45);
  }

  _createDroneMesh(kind = 'doombot') {
    const g = new THREE.Group();
    const isDoom = kind === 'doombot';
    const bodyMat = new THREE.MeshStandardMaterial({
      color: isDoom ? 0x1a3826 : 0x3b1e16,
      roughness: 0.34,
      metalness: 0.72,
    });
    const glowHex = isDoom ? 0x28ff72 : 0xff5218;
    const glowMat = new THREE.MeshBasicMaterial({ color: glowHex });

    const hull = new THREE.Mesh(new THREE.OctahedronGeometry(isDoom ? 1.15 : 1.0, 0), bodyMat);
    hull.scale.set(1.2, 0.72, 1.5);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), glowMat);
    eye.position.set(0, 0.05, 1.2);
    g.add(hull, eye);

    // Swept wings / thruster pods
    const wings = [];
    for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(isDoom ? 2.1 : 2.6, 0.14, 0.95), bodyMat);
      w.position.set(sx * 1.45, 0.12, -0.15);
      w.rotation.z = sx * (isDoom ? -0.15 : 0.25);
      g.add(w);
      wings.push(w);
    }
    const light = new THREE.PointLight(glowHex, 10, 16);
    g.add(light);
    return { group: g, wings, glowHex };
  }

  spawnInvasionWave(centerPos, count = 6) {
    this._spawnAerialPatrol(count, centerPos);
    this.audio.playPoliceDispatch();
    this.hud.showBanner(`⚠️ AERIAL INVASION // ${count} DOOMBOTS & PARADEMONS IN GOTHAM SKIES!`, 4.0);
  }

  _spawnAerialPatrol(count = 6, around = null) {
    const base = around || new THREE.Vector3(0, 0, 20);
    for (let i = 0; i < count; i++) {
      const kind = i % 2 === 0 ? 'doombot' : 'parademon';
      const built = this._createDroneMesh(kind);
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const rad = around ? (36 + (i % 3) * 18) : (68 + (i % 3) * 32);
      const alt = 24 + (i % 4) * 10;
      const pos = new THREE.Vector3(base.x + Math.cos(ang) * rad, alt, base.z + Math.sin(ang) * rad);
      built.group.position.copy(pos);
      this.root.add(built.group);

      this.drones.push({
        id: `drone_${Date.now()}_${i}`,
        name: kind === 'doombot' ? 'DOOMBOT DRONE' : 'APOKOLIPS PARADEMON',
        kind,
        group: built.group,
        wings: built.wings,
        glowHex: built.glowHex,
        pos,
        vel: new THREE.Vector3(),
        orbitCenter: base.clone(),
        orbitRadius: rad,
        orbitAlt: alt,
        angle: ang,
        speed: 0.34 + (i % 3) * 0.12,
        hp: 65,
        maxHp: 65,
        state: 'FLY', // FLY, CRASHING, DEAD
        fireCd: 2.2 + Math.random() * 2.5,
      });
    }
  }

  _buildOceanLeviathan() {
    // Colossal 22m Glowing Bioluminescent Atlantean Sea Leviathan patrolling deep offshore Gotham Bay!
    const root = new THREE.Group();
    const scaleMat = new THREE.MeshStandardMaterial({
      color: 0x0e3442,
      emissive: new THREE.Color(0x0a4a58),
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.45,
    });
    const finMat = new THREE.MeshBasicMaterial({ color: 0x38ffe4, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffc838 });

    const segments = [];
    for (let i = 0; i < 9; i++) {
      const r = i === 0 ? 2.4 : Math.max(0.65, 2.5 - i * 0.22);
      const seg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), scaleMat);
      body.scale.set(1.0, 0.9, 1.45);
      seg.add(body);

      if (i === 0) {
        // Armored Leviathan Head, Glowing Golden Eyes & Crown Crest!
        for (const sx of [-1.1, 1.1]) {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), eyeMat);
          eye.position.set(sx, 0.85, 1.7);
          seg.add(eye);
        }
        const jaw = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3.6, 6).rotateX(Math.PI / 2), scaleMat);
        jaw.position.set(0, -0.4, 2.4);
        seg.add(jaw);
        const headLight = new THREE.PointLight(0x38ffe4, 26, 48);
        headLight.position.set(0, 2.8, 1.5);
        seg.add(headLight);
      } else {
        const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.35, r * 1.6, 4), finMat);
        dorsal.position.y = r * 1.1;
        seg.add(dorsal);
      }
      root.add(seg);
      segments.push(seg);
    }

    const homePos = new THREE.Vector3(-12, -1.5, 228);
    root.position.copy(homePos);
    this.root.add(root);

    this.leviathan = {
      id: 'leviathan',
      name: 'ATLANTEAN LEVIATHAN',
      subtitle: 'APEX TITAN OF THE DEEP',
      root,
      segments,
      homePos,
      pos: homePos.clone(),
      hp: 680,
      maxHp: 680,
      state: 'PATROL', // PATROL, COMBAT, DEFEATED
      angle: 0,
      attackCd: 3.6,
    };
  }

  /**
   * Damages airborne drones AND the Ocean Leviathan from Flying Fox missiles, superpowers, or melee!
   */
  damageAerialAndOcean(center, radius, dmg, sourcePos) {
    let hitAny = false;
    for (const d of this.drones) {
      if (d.state !== 'FLY') continue;
      if (d.pos.distanceTo(center) <= radius + 2.4) {
        d.hp -= dmg;
        hitAny = true;
        if (this.vfx) this.vfx.spawnDamageNumber(d.pos, Math.round(dmg), true, '#48ffe0');
        if (d.hp <= 0) {
          d.state = 'CRASHING';
          d.vel.set((Math.random() - 0.5) * 14, -4, (Math.random() - 0.5) * 14);
          this.audio.playExplosion();
          this.cameraCtrl.addShake(0.35);
          if (this.onDroneDestroyed) this.onDroneDestroyed(d);
        }
      }
    }

    const lv = this.leviathan;
    if (lv && lv.state !== 'DEFEATED' && lv.pos.distanceTo(center) <= radius + 9.5) {
      if (lv.state === 'PATROL') {
        lv.state = 'COMBAT';
        this.triggerBossIntro('leviathan', lv.name, lv.subtitle, '#38ffe4');
      }
      lv.hp = Math.max(0, lv.hp - dmg);
      hitAny = true;
      if (this.vfx) this.vfx.spawnDamageNumber(lv.pos.clone().add(new THREE.Vector3(0, 4.5, 0)), Math.round(dmg), true, '#38ffe4');
      if (lv.hp <= 0) {
        lv.state = 'DEFEATED';
        this.audio.playFinisherBoom();
        this.audio.playExplosion();
        this.cameraCtrl.triggerFinisherShot(lv.pos.clone().add(new THREE.Vector3(0, 3, 0)));
        this.hud.showBanner('🔱 ATLANTEAN LEVIATHAN VANQUISHED! (+600 XP)', 5.0);
        if (this.onLeviathanDefeated) this.onLeviathanDefeated(lv);
      }
    }
    return hitAny;
  }

  update(dt, realDt, time, player, camera, vehicles) {
    // 1. Tick Cinematic Boss Intro Card
    if (this.introTimer > 0) {
      this.introTimer -= realDt;
      if (this.introTimer <= 0 && this.introCardEl) {
        this.introCardEl.classList.remove('show');
      }
    }

    // 2. Find Best Aerial Target Lock for Flying Fox / Flying Heroes!
    const isAerial = player.state === 'batwing' || player.state === 'fly' || player.state === 'glide';
    this.lockedDrone = null;
    if (isAerial && camera) {
      const camDir = new THREE.Vector3();
      camera.getWorldDirection(camDir).normalize();
      let bestScore = Infinity;
      for (const d of this.drones) {
        if (d.state !== 'FLY') continue;
        const toD = d.pos.clone().sub(player.position);
        const dist = toD.length();
        if (dist > 145) continue;
        const dot = toD.normalize().dot(camDir);
        if (dot > 0.72) {
          const sc = (1 - dot) * 100 + dist * 0.25;
          if (sc < bestScore) { bestScore = sc; this.lockedDrone = d; }
        }
      }
      // Also allow Batwing missiles to lock directly onto the Ocean Leviathan!
      if (!this.lockedDrone && this.leviathan && this.leviathan.state !== 'DEFEATED') {
        const toL = this.leviathan.pos.clone().sub(player.position);
        const dist = toL.length();
        if (dist < 165 && toL.normalize().dot(camDir) > 0.72) {
          this.lockedDrone = this.leviathan;
        }
      }
    }

    // 3. Update Flying Doombots & Parademons!
    for (let i = this.drones.length - 1; i >= 0; i--) {
      const d = this.drones[i];
      if (d.state === 'CRASHING') {
        d.vel.y -= 18 * dt;
        d.pos.addScaledVector(d.vel, dt);
        d.group.position.copy(d.pos);
        d.group.rotation.x += dt * 7;
        d.group.rotation.z += dt * 9;
        const gy = this.city.getGroundHeight(d.pos.x, d.pos.z, d.pos.y + 4);
        if (d.pos.y <= gy + 0.5 || d.pos.y < -2.0) {
          this.audio.playExplosion();
          if (this.vfx) this.vfx.spawnScorchDecal(d.pos, 3.8, d.glowHex);
          this.root.remove(d.group);
          this.drones.splice(i, 1);
        }
        continue;
      }

      d.angle += dt * d.speed;
      const distP = d.pos.distanceTo(player.position);
      if (distP < 88 && (isAerial || player.position.y > 14)) {
        // Circle-strafe the airborne player!
        const target = player.position.clone().add(new THREE.Vector3(Math.cos(d.angle * 2.2) * 28, 6 + Math.sin(time * 2 + i) * 4, Math.sin(d.angle * 2.2) * 28));
        d.pos.lerp(target, Math.min(1, dt * 1.4));
        d.group.lookAt(player.position);

        // Fire plasma bolt periodically
        d.fireCd -= dt;
        if (d.fireCd <= 0 && distP < 78) {
          d.fireCd = 2.6 + Math.random() * 1.8;
          const dir = player.position.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(d.pos).normalize();
          const bolt = new THREE.Mesh(
            new THREE.SphereGeometry(0.3, 6, 6),
            new THREE.MeshBasicMaterial({ color: d.glowHex, blending: THREE.AdditiveBlending })
          );
          bolt.position.copy(d.pos);
          this.root.add(bolt);
          this.droneBolts.push({ mesh: bolt, pos: d.pos.clone(), vel: dir.multiplyScalar(42), life: 2.2 });
        }
      } else {
        d.pos.set(
          d.orbitCenter.x + Math.cos(d.angle) * d.orbitRadius,
          d.orbitAlt + Math.sin(time * 1.6 + i) * 3.5,
          d.orbitCenter.z + Math.sin(d.angle) * d.orbitRadius
        );
        d.group.rotation.y = -d.angle;
      }
      d.group.position.copy(d.pos);
      if (d.kind === 'parademon') {
        const fl = Math.sin(time * 14 + i) * 0.45;
        d.wings[0].rotation.z = -0.2 + fl;
        d.wings[1].rotation.z = 0.2 - fl;
      }
    }

    // Update airborne enemy plasma bolts
    for (let i = this.droneBolts.length - 1; i >= 0; i--) {
      const b = this.droneBolts[i];
      b.life -= dt;
      b.pos.addScaledVector(b.vel, dt);
      b.mesh.position.copy(b.pos);
      if (b.pos.distanceTo(player.position) < 2.6) {
        player.takeDamage(10, b.pos);
        b.life = 0;
      }
      if (b.life <= 0) {
        this.root.remove(b.mesh);
        this.droneBolts.splice(i, 1);
      }
    }

    // 4. Update Colossal Offshore Atlantean Leviathan Mega-Boss!
    const lv = this.leviathan;
    if (lv) {
      if (lv.state === 'DEFEATED') {
        lv.root.position.y = THREE.MathUtils.lerp(lv.root.position.y, -16, Math.min(1, dt * 1.2));
      } else {
        lv.angle += dt * (lv.state === 'COMBAT' ? 0.45 : 0.24);
        const rad = lv.state === 'COMBAT' ? 28 : 42;
        const cx = lv.homePos.x + Math.cos(lv.angle) * rad;
        const cz = lv.homePos.z + Math.sin(lv.angle) * (rad * 0.55);
        const breach = Math.sin(time * 1.4) * 3.4;
        lv.pos.set(cx, -1.0 + breach, cz);
        lv.root.position.set(0, 0, 0);

        // Undulate all 9 articulated serpentine segments out of the waves!
        for (let s = 0; s < lv.segments.length; s++) {
          const sa = lv.angle - s * 0.14;
          const sx = lv.homePos.x + Math.cos(sa) * rad;
          const sz = lv.homePos.z + Math.sin(sa) * (rad * 0.55);
          const sy = -1.2 + Math.sin(time * 1.4 - s * 0.55) * 3.6;
          lv.segments[s].position.set(sx, sy, sz);
          lv.segments[s].rotation.y = -sa + Math.PI / 2;
        }

        const distPlayer = lv.pos.distanceTo(player.position);
        if (lv.state === 'PATROL' && distPlayer < 52) {
          lv.state = 'COMBAT';
          this.triggerBossIntro('leviathan', lv.name, lv.subtitle, '#38ffe4');
        }
        if (lv.state === 'COMBAT' && distPlayer < 65) {
          lv.attackCd -= dt;
          if (lv.attackCd <= 0) {
            lv.attackCd = 4.2;
            const dir = player.position.clone().sub(lv.pos).normalize();
            const orb = new THREE.Mesh(
              new THREE.SphereGeometry(0.95, 10, 8),
              new THREE.MeshBasicMaterial({ color: 0x38ffe4, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
            );
            orb.position.copy(lv.pos).add(new THREE.Vector3(0, 2.5, 0));
            this.root.add(orb);
            this.droneBolts.push({ mesh: orb, pos: orb.position.clone(), vel: dir.multiplyScalar(34), life: 3.0 });
            this.audio.playExplosion();
          }
        }
      }
    }
  }
}
