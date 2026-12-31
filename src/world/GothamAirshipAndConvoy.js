import * as THREE from 'three';
import { CONFIG } from '../core/Config.js';

/**
 * LIVING SKY & ROAD SETPIECES:
 * 1. GIANT ILLUMINATED GCPD POLICE AIRSHIP / BLIMP patrolling high above Gotham & the Beach:
 *    - 36m armored dirigible w/ glowing cyan/amber billboard side panels, sweeping belly searchlight,
 *      tail fins, blinking red navigation strobes & LIVE moving Batman Grapple Point on its gondola!
 * 2. ARMORED BLACK MASK HIJACKED FUEL CONVOY patrolling Waterfront Boulevard (Z = 104):
 *    - Intercept & destroy the glowing explosive fuel tanker truck w/ Batmobile, Flying Fox or powers
 *      for a chain-reaction fireball & +300 XP (respawns every 65s for endless action!).
 * 3. INTERACTIVE BAT-SIGNAL ROOFTOP SWITCH atop GCPD Precinct 4 ([E] toggles cloud Bat-Signal!).
 */
export class GothamAirshipAndConvoy {
  constructor(scene, city, audio, cameraCtrl, atmosphere, hud, vfx) {
    this.scene = scene;
    this.city = city;
    this.audio = audio;
    this.cameraCtrl = cameraCtrl;
    this.atmosphere = atmosphere;
    this.hud = hud;
    this.vfx = vfx;

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.blimp = null;
    this.blimpGrapple = null;
    this.convoy = null;
    this.batSignalEnabled = true;
    this.onConvoyDestroyed = null;

    this._buildGCPDBlimp();
    this._buildFuelConvoy();
    this._buildBatSignalSwitch();
  }

  _buildGCPDBlimp() {
    const g = new THREE.Group();

    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x161c26,
      roughness: 0.42,
      metalness: 0.58,
      envMapIntensity: 1.3,
    });
    const trimMat = this.city.matDarkSteel;

    // 36m Sleek Armored Dirigible Hull
    const hull = new THREE.Mesh(new THREE.SphereGeometry(7.2, 24, 16), hullMat);
    hull.scale.set(1.0, 0.92, 2.65);
    g.add(hull);

    // 4 Tail Stabilizer Fins
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.35, 6.2, 7.5), trimMat);
      const a = (i / 4) * Math.PI * 2;
      fin.position.set(Math.cos(a) * 5.2, Math.sin(a) * 5.2, -14.5);
      fin.rotation.z = a;
      g.add(fin);
    }

    // Illuminated Side LED Billboard Panels (`GOTHAM PD // NIGHT WATCH`)
    const boardTex = this.city.textures.createNeonSignTexture('GOTHAM PD', '#48e6ff', 'NIGHT WATCH BLIMP');
    const boardMat = new THREE.MeshStandardMaterial({
      map: boardTex,
      emissive: new THREE.Color(0x48e6ff),
      emissiveMap: boardTex,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    });
    for (const sx of [-7.1, 7.1]) {
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(16.5, 4.2), boardMat);
      panel.position.set(sx, 0, 0);
      panel.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      g.add(panel);
    }

    // Underslung Armored Gondola + Glowing Cockpit + Sweeping Searchlight!
    const gondola = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.4, 9.5), trimMat);
    gondola.position.set(0, -7.2, 2.0);
    const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 3.2), new THREE.MeshBasicMaterial({ color: 0xffd268 }));
    cabinGlass.position.set(0, -7.1, 5.4);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2438 }));
    beacon.position.set(0, 7.2, 0);
    const searchLight = new THREE.SpotLight(0xa8e0ff, 28, 120, 0.45, 0.5, 1.0);
    searchLight.position.set(0, -8.5, 4.0);
    const slTarget = new THREE.Object3D();
    slTarget.position.set(0, -68, 20);
    g.add(gondola, cabinGlass, beacon, searchLight, slTarget);
    searchLight.target = slTarget;

    g.position.set(0, 78, 25);
    this.root.add(g);

    // Live moving Batman Grapple Point attached to the Blimp Gondola!
    this.city.addGrapplePoint(0, 71, 25, 0, 72, 25, 'GCPD BLIMP GONDOLA');
    this.blimpGrapple = this.city.grapplePoints[this.city.grapplePoints.length - 1];

    this.blimp = { group: g, beacon, angle: 0.25, radiusX: 112, radiusZ: 96, alt: 78 };
  }

  _buildFuelConvoy() {
    const g = new THREE.Group();
    const cabMat = new THREE.MeshStandardMaterial({ color: 0x1c2028, roughness: 0.45, metalness: 0.6 });
    const tankMat = new THREE.MeshStandardMaterial({
      color: 0xb82228,
      emissive: new THREE.Color(0x521010),
      emissiveIntensity: 0.65,
      roughness: 0.32,
      metalness: 0.5,
    });

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 3.0), cabMat);
    cab.position.set(0, 1.45, 4.2);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.32, 7.2, 14).rotateX(Math.PI / 2), tankMat);
    tank.position.set(0, 1.75, -1.2);
    const hazardRing = new THREE.Mesh(
      new THREE.CylinderGeometry(1.36, 1.36, 0.7, 14).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffb828 })
    );
    hazardRing.position.set(0, 1.75, -1.2);
    const beacon = new THREE.PointLight(0xff4e18, 16, 20);
    beacon.position.set(0, 3.4, 0);
    g.add(cab, tank, hazardRing, beacon);

    g.position.set(-140, 0.05, 104);
    g.rotation.y = Math.PI / 2;
    this.root.add(g);

    this.convoy = {
      group: g,
      pos: new THREE.Vector3(-140, 0.05, 104),
      hp: 95,
      maxHp: 95,
      alive: true,
      respawnTimer: 0,
      speed: 11.5,
    };
  }

  _buildBatSignalSwitch() {
    const gcpd = CONFIG.LANDMARKS.GCPD;
    const swPos = new THREE.Vector3(gcpd.x, gcpd.height + 0.5, gcpd.z + 2.8);
    const consoleBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 1.25, 0.75),
      new THREE.MeshStandardMaterial({ color: 0x222c38, emissive: new THREE.Color(0x164462), emissiveIntensity: 0.7, roughness: 0.4, metalness: 0.7 })
    );
    consoleBox.position.copy(swPos);
    this.root.add(consoleBox);

    this.city.interactables.push({
      id: 'batsignal_switch',
      type: 'batsignal',
      pos: swPos,
      label: '[E] TOGGLE GCPD BAT-SIGNAL PROJECTOR',
      active: true,
      completed: false,
    });
  }

  toggleBatSignal() {
    this.batSignalEnabled = !this.batSignalEnabled;
    if (this.atmosphere && this.atmosphere.batSignalGroup) {
      this.atmosphere.batSignalGroup.visible = this.batSignalEnabled;
    }
    this.audio.playDetectiveToggle(this.batSignalEnabled);
    this.hud.showBanner(this.batSignalEnabled ? 'BAT-SIGNAL PROJECTOR // ONLINE' : 'BAT-SIGNAL PROJECTOR // STANDBY');
  }

  damageConvoy(center, radius, dmg) {
    const cv = this.convoy;
    if (!cv || !cv.alive) return false;
    if (cv.pos.distanceTo(center) > radius + 3.6) return false;

    cv.hp -= dmg;
    if (this.vfx) this.vfx.spawnDamageNumber(cv.pos.clone().add(new THREE.Vector3(0, 3.2, 0)), Math.round(dmg), true, '#ff7828');
    if (cv.hp <= 0) {
      cv.alive = false;
      cv.group.visible = false;
      cv.respawnTimer = 65.0;
      this.audio.playExplosion();
      this.audio.playFinisherBoom();
      this.cameraCtrl.addShake(0.85);
      if (this.vfx) this.vfx.spawnScorchDecal(cv.pos, 7.5, 0xff5218);
      this.hud.showBanner('🔥 BLACK MASK FUEL CONVOY DESTROYED! (+300 XP)', 4.2);
      if (this.onConvoyDestroyed) this.onConvoyDestroyed(cv.pos);
    }
    return true;
  }

  update(dt, time, player, batmobile) {
    // 1. Patrol Giant Illuminated GCPD Blimp smoothly across Gotham Skyline & Bay!
    if (this.blimp) {
      const b = this.blimp;
      b.angle += dt * 0.055;
      const nx = Math.cos(b.angle) * b.radiusX;
      const nz = Math.sin(b.angle) * b.radiusZ + 26;
      const ny = b.alt + Math.sin(time * 0.45) * 2.5;
      b.group.position.set(nx, ny, nz);
      b.group.rotation.y = -b.angle;
      b.beacon.visible = Math.sin(time * 3.5) > 0.25;

      // Sync moving Batman Grapple Point on the Blimp Gondola!
      if (this.blimpGrapple) {
        this.blimpGrapple.pos.set(nx, ny - 6.8, nz);
        this.blimpGrapple.standPos.set(nx, ny - 5.6, nz);
        this.blimpGrapple.mesh.position.copy(this.blimpGrapple.pos);
      }
    }

    // 2. Patrol Explosive Black Mask Fuel Convoy along Waterfront Boulevard (Z = 104)!
    if (this.convoy) {
      const cv = this.convoy;
      if (!cv.alive) {
        cv.respawnTimer -= dt;
        if (cv.respawnTimer <= 0) {
          cv.alive = true;
          cv.hp = cv.maxHp;
          cv.pos.set(-165, 0.05, 104);
          cv.group.visible = true;
        }
      } else {
        cv.pos.x += cv.speed * dt;
        if (cv.pos.x > 168) cv.pos.x = -168;
        cv.group.position.copy(cv.pos);

        // Allow high-speed Batmobile / Doomsday ramming to blow up the Fuel Convoy!
        const ramming = (batmobile && batmobile.driving && Math.abs(batmobile.speed) > 14) ||
          (player.character && player.character.activeId === 'doomsday' && player.velocity.length() > 11);
        if (ramming && cv.pos.distanceTo(player.position) < 4.5) {
          this.damageConvoy(player.position, 4.5, 110);
        }
      }
    }
  }
}
