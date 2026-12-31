import * as THREE from 'three';

/**
 * LIVING GOTHAM CITIZENS & BEACHGOERS!
 * Spawns 28 animated stylized pedestrians across Midtown sidewalks, Crime Alley promenade,
 * Gotham Pier, and Gotham Bay Beach:
 * - Normally stroll casually with swinging limbs
 * - Dynamically PANIC & FLEE away with raised arms whenever combat, bosses, or blasts erupt nearby!
 * - Dynamically CHEER with celebratory arm raises when you defeat a boss or stop a street crime!
 */
export class LivingGothamNPCs {
  constructor(scene, city) {
    this.scene = scene;
    this.city = city;
    this.npcs = [];
    this.cheerTimer = 0;

    this._spawnCitizens();
  }

  _spawnCitizens() {
    const coatColors = [0x2a3340, 0x423026, 0x1e2c3a, 0x3b2632, 0x564638, 0x263832, 0x623828, 0x2b2d38];
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.85 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc49578, roughness: 0.65 });

    const zones = [
      // Midtown & Gotham Avenue sidewalks
      { cx: -10, cz: -45, rx: 14, rz: 26, count: 6 },
      { cx:  10, cz: -20, rx: 12, rz: 22, count: 5 },
      { cx: -46, cz: -14, rx: 18, rz: 16, count: 4 },
      // Gotham Pier Boardwalk strollers!
      { cx: 0, cz: 155, rx: 3.5, rz: 32, count: 5, pier: true },
      // Sandy Gotham Bay Beach & Bonfire visitors!
      { cx: -28, cz: 136, rx: 14, rz: 8, count: 4 },
      { cx:  36, cz: 138, rx: 18, rz: 8, count: 4 },
    ];

    let idx = 0;
    for (const z of zones) {
      for (let i = 0; i < z.count; i++) {
        const x = z.cx + (((idx * 37) % 100) / 100 - 0.5) * 2 * z.rx;
        const zz = z.cz + (((idx * 53) % 100) / 100 - 0.5) * 2 * z.rz;
        const y = z.pier ? 1.48 : this.city.getGroundHeight(x, zz, 8);
        const coatMat = new THREE.MeshStandardMaterial({ color: coatColors[idx % coatColors.length], roughness: 0.78 });

        const root = new THREE.Group();
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), coatMat);
        torso.position.y = 1.18;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), skinMat);
        head.position.y = 1.62;

        const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.52, 6), coatMat);
        armL.position.set(-0.27, 1.14, 0);
        const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.52, 6), coatMat);
        armR.position.set(0.27, 1.14, 0);
        const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.78, 6), pantsMat);
        legL.position.set(-0.11, 0.42, 0);
        const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.78, 6), pantsMat);
        legR.position.set(0.11, 0.42, 0);

        root.add(torso, head, armL, armR, legL, legR);
        root.position.set(x, y, zz);
        this.scene.add(root);

        this.npcs.push({
          root, armL, armR, legL, legR,
          pos: new THREE.Vector3(x, y, zz),
          home: new THREE.Vector3(x, y, zz),
          yaw: (idx * 1.3) % (Math.PI * 2),
          phase: idx * 0.9,
          pier: !!z.pier,
          wanderTimer: 2 + (idx % 5),
        });
        idx++;
      }
    }
  }

  triggerCelebrate() {
    this.cheerTimer = 5.5;
  }

  update(dt, time, player, combatAI, dcChars) {
    if (this.cheerTimer > 0) this.cheerTimer = Math.max(0, this.cheerTimer - dt);

    // Find closest danger source (active boss or fighting enemy)
    const threats = [];
    if (dcChars && dcChars.bosses) {
      for (const b of dcChars.bosses) {
        if (!b.claimed && (b.state === 'COMBAT' || b.state === 'WINDUP')) threats.push(b.pos);
      }
    }
    if (combatAI) {
      for (const e of combatAI.enemies) {
        if (e.state === 'COMBAT' || e.state === 'WINDUP') threats.push(e.pos);
      }
    }

    for (const n of this.npcs) {
      // Skip detailed AI for very distant pedestrians (> 125m) to stay ultra-fast 60fps
      if (n.pos.distanceTo(player.position) > 125) continue;

      let fleeDir = null;
      for (const tp of threats) {
        const d = n.pos.distanceTo(tp);
        if (d < 24) {
          fleeDir = n.pos.clone().sub(tp);
          fleeDir.y = 0;
          if (fleeDir.lengthSq() > 0.01) fleeDir.normalize();
          break;
        }
      }

      if (fleeDir) {
        // PANIC & FLEE!
        n.yaw = Math.atan2(fleeDir.x, fleeDir.z);
        n.pos.addScaledVector(fleeDir, 4.6 * dt);
        const s = Math.sin(time * 14 + n.phase);
        n.legL.rotation.x = s * 0.7;
        n.legR.rotation.x = -s * 0.7;
        n.armL.rotation.x = -2.4 + s * 0.25;
        n.armR.rotation.x = -2.4 - s * 0.25;
      } else if (this.cheerTimer > 0 && n.pos.distanceTo(player.position) < 42) {
        // CELEBRATE & CHEER THE HERO!
        n.yaw = Math.atan2(player.position.x - n.pos.x, player.position.z - n.pos.z);
        const hop = Math.abs(Math.sin(time * 8 + n.phase));
        n.armL.rotation.x = -2.75 + Math.sin(time * 10 + n.phase) * 0.2;
        n.armR.rotation.x = -2.75 - Math.sin(time * 10 + n.phase) * 0.2;
        n.legL.rotation.x = 0; n.legR.rotation.x = 0;
        n.root.position.y = n.pos.y + hop * 0.24;
        n.root.rotation.y = n.yaw;
        continue;
      } else {
        // Casual Gotham / Beach stroll
        n.wanderTimer -= dt;
        if (n.wanderTimer <= 0) {
          n.wanderTimer = 3.5 + Math.random() * 4.5;
          const backHome = n.home.clone().sub(n.pos);
          if (backHome.length() > 14) {
            n.yaw = Math.atan2(backHome.x, backHome.z);
          } else {
            n.yaw += (Math.random() - 0.5) * 1.8;
          }
        }
        n.pos.x += Math.sin(n.yaw) * 1.35 * dt;
        n.pos.z += Math.cos(n.yaw) * 1.35 * dt;
        const s = Math.sin(time * 5.2 + n.phase);
        n.legL.rotation.x = s * 0.42;
        n.legR.rotation.x = -s * 0.42;
        n.armL.rotation.x = -s * 0.32;
        n.armR.rotation.x = s * 0.32;
      }

      // Keep pedestrians cleanly on pier or dry beach/sidewalks
      if (n.pier) {
        n.pos.x = THREE.MathUtils.clamp(n.pos.x, -4.0, 4.0);
        n.pos.z = THREE.MathUtils.clamp(n.pos.z, 118, 192);
        n.pos.y = 1.48;
      } else {
        n.pos.z = Math.min(n.pos.z, 152);
        n.pos.y = this.city.getGroundHeight(n.pos.x, n.pos.z, n.pos.y + 3);
      }
      n.root.position.copy(n.pos);
      n.root.rotation.y = n.yaw;
    }
  }
}
