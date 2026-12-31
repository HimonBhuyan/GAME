import * as THREE from 'three';
import { CONFIG } from '../core/Config.js';

/**
 * AAA Visual & Sensory Immersion Engine:
 * - Mirror-wet rain puddle reflection pools shimmering across Gotham streets
 * - Persistent charred asphalt scorch craters & cooling glowing embers from powers/explosions
 * - Supersonic 3D Mach shockwave cone + sonic boom burst when breaking 21 m/s in flight/sprint
 * - Wind-blown tumbling Gotham Gazette newspapers & storm ash particles
 * - Footstep water splashes & hard-landing puddle burst rings
 * - Detective Vision 3D Holographic Crime-Scene Reconstruction in Crime Alley
 * - Arkham micro Hit-Stop freeze frames & floating screen-projected damage/CRIT callouts
 */
export class VFXEnhancements {
  constructor(scene, city, audio, markersLayer) {
    this.scene = scene;
    this.city = city;
    this.audio = audio;
    this.markersLayer = markersLayer || document.getElementById('markers-layer');

    this.hitStopTimer = 0;
    this.scorchPool = [];
    this.maxScorches = 36;
    this.splashes = [];
    this.popups = [];
    this.wasSupersonic = false;
    this._projVec = new THREE.Vector3();

    this._scorchTex = this._createScorchTexture();
    this._buildWetPuddles();
    this._buildWindDebris();
    this._buildMachCone();
    this._buildCrimeSceneHologram();
  }

  _createScorchTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
    g.addColorStop(0.0, 'rgba(12, 10, 10, 0.96)');
    g.addColorStop(0.42, 'rgba(20, 16, 15, 0.78)');
    g.addColorStop(0.75, 'rgba(15, 14, 16, 0.35)');
    g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    // Cracked radial blast lines
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + (i % 2) * 0.14;
      ctx.beginPath();
      ctx.moveTo(64, 64);
      ctx.lineTo(64 + Math.cos(a) * 52, 64 + Math.sin(a) * 52);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  _buildWetPuddles() {
    const ca = CONFIG.LANDMARKS.CRIME_ALLEY;
    const gcpd = CONFIG.LANDMARKS.GCPD;
    const ace = CONFIG.LANDMARKS.ACE_FACTORY;
    const hd = CONFIG.LANDMARKS.HIDEOUT;

    const puddleMat = new THREE.MeshStandardMaterial({
      color: 0x0a1524,
      roughness: 0.05,
      metalness: 0.92,
      envMapIntensity: 2.4,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this.puddleMat = puddleMat;

    const spots = [
      [0, -45, 7.5], [14, -52, 6.2], [-18, -42, 6.8], [-28, -48, 8.2],
      [ca.x, ca.z, 7.0], [ca.x - 8, ca.z + 10, 5.5], [ca.x + 10, ca.z - 8, 6.0],
      [gcpd.x + 16, gcpd.z + 14, 7.4], [gcpd.x + 6, gcpd.z + 24, 6.4],
      [ace.x - 16, ace.z + 24, 8.6], [ace.x - 24, ace.z + 8, 6.2],
      [hd.x, hd.z - 18, 8.5], [hd.x - 14, hd.z - 12, 6.5], [hd.x + 12, hd.z - 10, 6.0],
      [22, -16, 6.4], [-22, 16, 6.8], [32, 24, 7.2], [-40, -10, 6.2],
    ];
    for (let i = 0; i < spots.length; i++) {
      const [x, z, r] = spots[i];
      const gy = this.city.getGroundHeight(x, z, 6) + 0.025;
      const geo = new THREE.CircleGeometry(r, 24);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, puddleMat);
      m.position.set(x, gy, z);
      m.scale.set(1.0 + (i % 3) * 0.22, 1, 0.72 + ((i + 1) % 3) * 0.2);
      m.rotation.y = i * 0.7;
      m.receiveShadow = true;
      this.scene.add(m);
    }
  }

  _buildWindDebris() {
    // 55 rain-soaked Gotham Gazette newspapers & swirling storm ash sheets
    const count = 55;
    const sheetGeo = new THREE.PlaneGeometry(0.32, 0.42);
    const sheetMat = new THREE.MeshStandardMaterial({
      color: 0x9aa4b0,
      roughness: 0.85,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
    });
    this.debrisMesh = new THREE.InstancedMesh(sheetGeo, sheetMat, count);
    this.debrisMesh.frustumCulled = false;
    this.debris = [];
    this._dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      this.debris.push({
        ox: (Math.random() - 0.5) * 44,
        oy: 0.4 + Math.random() * 14,
        oz: (Math.random() - 0.5) * 44,
        rx: Math.random() * 6.28,
        ry: Math.random() * 6.28,
        spin: 2.2 + Math.random() * 4.5,
        spd: 0.7 + Math.random() * 0.9,
      });
    }
    this.scene.add(this.debrisMesh);
  }

  _buildMachCone() {
    this.machGroup = new THREE.Group();
    const coneGeo = new THREE.ConeGeometry(1.9, 4.6, 22, 1, true);
    coneGeo.rotateX(-Math.PI / 2);
    this.machMat = new THREE.MeshBasicMaterial({
      color: 0xd8f2ff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const outerCone = new THREE.Mesh(coneGeo, this.machMat);
    outerCone.position.z = -1.1;

    const ringGeo = new THREE.TorusGeometry(1.35, 0.07, 8, 28);
    this.machRingMat = new THREE.MeshBasicMaterial({
      color: 0x70dcff,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.Mesh(ringGeo, this.machRingMat);
    ring.position.z = -0.35;

    this.machGroup.add(outerCone, ring);
    this.machGroup.visible = false;
    this.scene.add(this.machGroup);
  }

  _buildCrimeSceneHologram() {
    // Translucent cyan 3D Holographic Crime-Scene Reconstruction visible in Detective Vision ([V])!
    const ca = CONFIG.LANDMARKS.CRIME_ALLEY;
    const hd = CONFIG.LANDMARKS.HIDEOUT;
    this.holoGroup = new THREE.Group();
    this.holoGroup.position.set(ca.x, 0.05, ca.z);
    this.holoGroup.visible = false;

    this.holoMat = new THREE.MeshBasicMaterial({
      color: 0x42d8ff,
      wireframe: true,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
    });
    this.holoAccentMat = new THREE.MeshBasicMaterial({
      color: 0xffb838,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    // Holographic suspect silhouette planting the transponder + second fleeing lookout
    const makeHoloFigure = (x, z, rotY) => {
      const g = new THREE.Group();
      const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.72, 4, 8), this.holoMat);
      torso.position.y = 1.15;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), this.holoMat);
      head.position.y = 1.78;
      g.add(torso, head);
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      return g;
    };
    this.holoSuspectA = makeHoloFigure(-1.5, 1.1, 0.9);
    this.holoSuspectB = makeHoloFigure(2.2, -1.4, -0.6);

    // Forensic rotating scan rings around Crime Alley clue beacon
    this.holoScanRing = new THREE.Mesh(new THREE.RingGeometry(2.8, 3.15, 36), this.holoAccentMat);
    this.holoScanRing.rotation.x = -Math.PI / 2;
    this.holoScanRing.position.y = 0.14;

    // Animated signal trajectory arc pointing straight toward Falcone Docks Hideout!
    const toDock = new THREE.Vector3(hd.x - ca.x, 0, hd.z - ca.z).normalize();
    const arcPts = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      arcPts.push(new THREE.Vector3(toDock.x * t * 18, 0.9 + Math.sin(t * Math.PI) * 3.8, toDock.z * t * 18));
    }
    this.holoArcMat = new THREE.LineBasicMaterial({ color: 0xffc842, transparent: true, opacity: 0.0 });
    const arcLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(arcPts), this.holoArcMat);

    this.holoGroup.add(this.holoSuspectA, this.holoSuspectB, this.holoScanRing, arcLine);
    this.scene.add(this.holoGroup);
  }

  triggerHitStop(duration = 0.044) {
    this.hitStopTimer = Math.max(this.hitStopTimer, duration);
  }

  spawnScorchDecal(worldPos, radius = 3.2, glowHex = 0xff6218) {
    const gy = this.city.getGroundHeight(worldPos.x, worldPos.z, worldPos.y + 4) + 0.045;
    const g = new THREE.Group();
    g.position.set(worldPos.x, gy, worldPos.z);

    const charred = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2, radius * 2).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: this._scorchTex, transparent: true, opacity: 0.88, depthWrite: false })
    );
    const emberMat = new THREE.MeshBasicMaterial({
      color: glowHex,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ember = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.52, 18).rotateX(-Math.PI / 2), emberMat);
    ember.position.y = 0.015;
    g.add(charred, ember);
    this.scene.add(g);

    if (this.scorchPool.length >= this.maxScorches) {
      const oldest = this.scorchPool.shift();
      this.scene.remove(oldest.group);
    }
    this.scorchPool.push({ group: g, emberMat, age: 0, maxAge: 28 });
  }

  spawnWaterSplash(worldPos, heavy = false) {
    const gy = this.city.getGroundHeight(worldPos.x, worldPos.z, worldPos.y + 2) + 0.04;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.18, heavy ? 0.45 : 0.28, 18).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: 0x9cd8ff,
        transparent: true,
        opacity: heavy ? 0.75 : 0.45,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    ring.position.set(worldPos.x, gy, worldPos.z);
    this.scene.add(ring);
    this.splashes.push({
      mesh: ring,
      life: heavy ? 0.55 : 0.32,
      maxLife: heavy ? 0.55 : 0.32,
      maxScale: heavy ? 7.5 : 2.6,
    });
  }

  spawnDamageNumber(worldPos, textOrAmount, isCrit = false, colorOverride = null) {
    if (!this.markersLayer) return;
    const el = document.createElement('div');
    el.className = 'damage-popup' + (isCrit ? ' crit' : '');
    el.textContent = typeof textOrAmount === 'number' ? (isCrit ? `${textOrAmount}!` : `${textOrAmount}`) : textOrAmount;
    if (colorOverride) el.style.color = colorOverride;
    this.markersLayer.appendChild(el);
    this.popups.push({
      el,
      pos: worldPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.55, 0, (Math.random() - 0.5) * 0.55)),
      life: 0.92,
      maxLife: 0.92,
    });
  }

  update(dt, realDt, time, player, camera, atmosphere) {
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - realDt);
    }

    // Wetness shimmer on rain puddles
    if (this.puddleMat && atmosphere) {
      this.puddleMat.opacity = 0.25 + atmosphere.rainIntensity * 0.42;
    }

    // 1. Update Wind-Blown Gotham Storm Newspapers
    const wx = atmosphere ? atmosphere.wind.x : 2.4;
    const wz = atmosphere ? atmosphere.wind.z : 1.2;
    for (let i = 0; i < this.debris.length; i++) {
      const d = this.debris[i];
      d.ox += wx * dt * d.spd * 1.1;
      d.oz += wz * dt * d.spd * 1.1;
      d.oy += Math.sin(time * 2.2 + i) * dt * 0.9;
      if (d.ox > 22) d.ox -= 44; else if (d.ox < -22) d.ox += 44;
      if (d.oz > 22) d.oz -= 44; else if (d.oz < -22) d.oz += 44;
      if (d.oy < 0.3) d.oy = 11;
      d.rx += dt * d.spin;
      d.ry += dt * d.spin * 0.7;
      this._dummy.position.set(player.position.x + d.ox, Math.max(0.25, player.position.y + d.oy - 3), player.position.z + d.oz);
      this._dummy.rotation.set(d.rx, d.ry, d.rx * 0.5);
      this._dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, this._dummy.matrix);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;

    // 2. Supersonic 3D Mach Cone & Sonic Boom (triggers when speed > 21 m/s in Flight / Hyper-Sprint!)
    const spd = player.velocity.length();
    const isSupersonic = (player.state === 'fly' || player.state === 'move' || player.state === 'glide') && spd > 21.5;
    if (isSupersonic) {
      if (!this.wasSupersonic && this.audio && this.audio.playSonicBoom) {
        this.audio.playSonicBoom();
        this.spawnWaterSplash(player.position, true);
      }
      this.wasSupersonic = true;
      this.machGroup.visible = true;
      const velDir = player.velocity.clone().normalize();
      const center = player.position.clone().add(new THREE.Vector3(0, 1.25, 0));
      this.machGroup.position.copy(center);
      this.machGroup.lookAt(center.clone().add(velDir));
      const intensity = THREE.MathUtils.clamp((spd - 21.5) / 14, 0.15, 1.0);
      this.machMat.opacity = intensity * (0.28 + Math.sin(time * 36) * 0.06);
      this.machRingMat.opacity = intensity * 0.45;
      this.machGroup.scale.setScalar(0.85 + intensity * 0.35);
    } else {
      this.wasSupersonic = false;
      this.machGroup.visible = false;
    }

    // 3. Detective Vision Holographic Crime-Scene Reconstruction
    const det = atmosphere ? atmosphere.detectiveAmount : 0;
    this.holoGroup.visible = det > 0.05;
    if (this.holoGroup.visible) {
      this.holoMat.opacity = det * 0.72;
      this.holoAccentMat.opacity = det * 0.65;
      this.holoArcMat.opacity = det * 0.85;
      this.holoScanRing.rotation.z = time * 1.1;
      // Subtle looping playback rewind-loop of the ambush figures!
      const loopT = (time * 0.45) % 1.0;
      this.holoSuspectA.position.y = Math.sin(loopT * Math.PI * 2) * 0.08;
      this.holoSuspectB.position.x = 1.6 + loopT * 2.2;
      this.holoSuspectB.position.z = -1.2 - loopT * 1.6;
    }

    // 4. Cool down glowing ember scorch craters over time
    for (let i = this.scorchPool.length - 1; i >= 0; i--) {
      const s = this.scorchPool[i];
      s.age += dt;
      s.emberMat.opacity = Math.max(0, 0.72 * (1 - s.age / 5.5));
      if (s.age > s.maxAge) {
        this.scene.remove(s.group);
        this.scorchPool.splice(i, 1);
      }
    }

    // 5. Animate Footstep & Hard-Landing Puddle Splashes
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const sp = this.splashes[i];
      sp.life -= realDt;
      if (sp.life <= 0) {
        this.scene.remove(sp.mesh);
        this.splashes.splice(i, 1);
      } else {
        const p = 1 - sp.life / sp.maxLife;
        sp.mesh.scale.setScalar(1 + p * sp.maxScale);
        sp.mesh.material.opacity = (1 - p) * 0.65;
      }
    }

    // 6. Project Floating Arkham Damage / CRIT Numbers cleanly onto viewport
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life -= realDt;
      if (pop.life <= 0) {
        pop.el.remove();
        this.popups.splice(i, 1);
        continue;
      }
      pop.pos.y += realDt * 1.35;
      this._projVec.copy(pop.pos).project(camera);
      if (this._projVec.z > 1) {
        pop.el.style.display = 'none';
      } else {
        const x = (this._projVec.x * 0.5 + 0.5) * window.innerWidth;
        const y = (-this._projVec.y * 0.5 + 0.5) * window.innerHeight;
        pop.el.style.display = 'block';
        pop.el.style.left = `${x}px`;
        pop.el.style.top = `${y}px`;
        pop.el.style.opacity = `${Math.min(1, (pop.life / pop.maxLife) * 1.5)}`;
      }
    }
  }
}
