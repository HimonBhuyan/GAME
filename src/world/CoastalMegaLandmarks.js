import * as THREE from 'three';

/**
 * MONUMENTAL COASTAL LANDMARKS & DESTRUCTIBLE CITY CHAOS:
 * 1. GOTHAM BAY SUSPENSION BRIDGE (spanning X = 48 -> 240 at Z = 178, deck Y = 12.5m):
 *    - Wide drivable roadway w/ approach ramp from the eastern waterfront
 *    - Two towering 42m Art-Deco Gothic steel pylons w/ aviation beacons & Batman Grapple perches
 *    - Suspension catenary cables, vertical suspenders, amber lamps & fly-through central ocean arch!
 * 2. SPINNING ILLUMINATED GOTHAM BOARDWALK FERRIS WHEEL (X = 32, Z = 132):
 *    - 26m glowing cyan/gold rotating wheel w/ 12 self-leveling gondolas & neon reflection lights!
 * 3. 22 DESTRUCTIBLE STREET PROPS:
 *    - Fire Hydrants (burst a towering 6m animated pressurized water geyser when smashed!)
 *    - Smashable Streetlamps & Explodable Parked Cars for Doomsday / Batmobile / Flying Fox rampages!
 */
export class CoastalMegaLandmarks {
  constructor(scene, city, audio, cameraCtrl, vfx) {
    this.scene = scene;
    this.city = city;
    this.audio = audio;
    this.cameraCtrl = cameraCtrl;
    this.vfx = vfx;

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.ferrisWheel = null;
    this.ferrisGondolas = [];
    this.bridgeBeacons = [];
    this.smashProps = [];
    this.geysers = [];

    this._buildSuspensionBridge();
    this._buildBoardwalkFerrisWheel();
    this._buildDestructibleStreetProps();
  }

  _buildSuspensionBridge() {
    const bz = 178;
    const deckY = 12.5;
    const deckW = 13.5;
    const xStart = 58;
    const xEnd = 240;
    const spanLen = xEnd - xStart;

    const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.42, metalness: 0.78 });
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.65, metalness: 0.22 });
    const cableMat = new THREE.LineBasicMaterial({ color: 0x6280a0 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffc864 });

    // Main Elevated Bridge Road Deck + Guardrails + Walkable/Drivable Collider!
    const deck = new THREE.Mesh(new THREE.BoxGeometry(spanLen, 1.1, deckW), roadMat);
    deck.position.set((xStart + xEnd) * 0.5, deckY - 0.55, bz);
    deck.castShadow = true;
    deck.receiveShadow = true;
    this.root.add(deck);
    this.city._addCollider(xStart, xEnd, deckY - 1.2, deckY, bz - deckW * 0.5, bz + deckW * 0.5, {
      climbable: false,
      tag: 'gotham_bridge',
    });

    for (const sz of [-deckW * 0.48, deckW * 0.48]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(spanLen, 1.15, 0.35), steelMat);
      rail.position.set((xStart + xEnd) * 0.5, deckY + 0.55, bz + sz);
      this.root.add(rail);
    }

    // Smooth stepped/sloped concrete approach ramp from Beach/Docks Road (X = 24 -> 58, Y = 0 -> 12.5m)!
    const rampSteps = 14;
    const rampX0 = 24;
    const stepW = (xStart - rampX0) / rampSteps;
    for (let i = 0; i < rampSteps; i++) {
      const h = ((i + 1) / rampSteps) * deckY;
      const rx = rampX0 + (i + 0.5) * stepW;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(stepW + 0.3, h, deckW), roadMat);
      seg.position.set(rx, h * 0.5 - 0.8, bz);
      seg.receiveShadow = true;
      this.root.add(seg);
      this.city._addCollider(rx - stepW * 0.55, rx + stepW * 0.55, -2, h - 0.8, bz - deckW * 0.5, bz + deckW * 0.5, {
        climbable: false,
        tag: 'bridge_ramp',
      });
    }

    // Two Monumental 42m Art-Deco Gothic Steel Bridge Pylons (X = 104 and X = 196)
    const pylonXs = [104, 196];
    const pylonH = 44;
    for (const px of pylonXs) {
      for (const sz of [-deckW * 0.54, deckW * 0.54]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(2.6, pylonH, 2.4), steelMat);
        leg.position.set(px, pylonH * 0.5 - 4, bz + sz);
        leg.castShadow = true;
        this.root.add(leg);
        this.city._addCollider(px - 1.4, px + 1.4, -4, pylonH - 4, bz + sz - 1.3, bz + sz + 1.3, { climbable: true });
      }
      // Crossbeams uniting the twin tower legs
      for (const cy of [25, 36.5]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, deckW * 1.15), steelMat);
        beam.position.set(px, cy, bz);
        this.root.add(beam);
      }
      // Blinking Red Aviation Beacon + Batman Grapple Perch atop each 40m Bridge Tower!
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2438 }));
      beacon.position.set(px, pylonH - 3.4, bz);
      this.root.add(beacon);
      this.bridgeBeacons.push(beacon);
      this.city.addGrapplePoint(px, 37.8, bz, px, 37.7, bz, 'GOTHAM BRIDGE TOWER');
    }

    // Sweeping Parabolic Suspension Cables + Vertical Suspender Strands + Bridge Lamps!
    for (const sz of [-deckW * 0.52, deckW * 0.52]) {
      const pts = [];
      for (let x = xStart; x <= xEnd; x += 4) {
        let cy;
        if (x < pylonXs[0]) {
          const t = (x - xStart) / (pylonXs[0] - xStart);
          cy = deckY + 2.0 + Math.pow(t, 1.7) * 24.5;
        } else if (x <= pylonXs[1]) {
          const mid = (pylonXs[0] + pylonXs[1]) * 0.5;
          const half = (pylonXs[1] - pylonXs[0]) * 0.5;
          const u = (x - mid) / half;
          cy = deckY + 4.0 + u * u * 22.5;
        } else {
          const t = 1 - (x - pylonXs[1]) / (xEnd - pylonXs[1]);
          cy = deckY + 2.0 + Math.pow(t, 1.7) * 24.5;
        }
        pts.push(new THREE.Vector3(x, cy, bz + sz));

        // Vertical cable suspender every 12m
        if (x % 12 === 0 && cy > deckY + 2.5) {
          const vPts = [new THREE.Vector3(x, deckY, bz + sz), new THREE.Vector3(x, cy, bz + sz)];
          this.root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(vPts), cableMat));
        }
        // Glowing warm amber bridge deck lamps every 24m
        if (x % 24 === 0) {
          const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), lampMat);
          lamp.position.set(x, deckY + 4.2, bz + sz * 0.9);
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.2, 6), steelMat);
          pole.position.set(x, deckY + 2.1, bz + sz * 0.9);
          this.root.add(lamp, pole);
        }
      }
      this.root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), cableMat));
    }

    // Add bridge strip to tactical minimap buildings list
    this.city.buildingsForMap.push({ x: (xStart + xEnd) * 0.5, z: bz, w: spanLen, d: deckW, h: deckY, variant: 'wayne' });
  }

  _buildBoardwalkFerrisWheel() {
    // 26m Glowing Rotating Gotham Beach Boardwalk Ferris Wheel (X = 30, Z = 132)!
    const fx = 30;
    const fz = 132;
    const fy = this.city.getGroundHeight(fx, fz, 10);
    const radius = 12.8;
    const hubY = fy + 15.2;

    const steelMat = this.city.matDarkSteel;
    const neonCyan = new THREE.MeshBasicMaterial({ color: 0x48e8ff });
    const neonGold = new THREE.MeshBasicMaterial({ color: 0xffc842 });
    const neonPink = new THREE.MeshBasicMaterial({ color: 0xff4c96 });

    // A-frame support legs
    for (const sx of [-2.4, 2.4]) {
      for (const tilt of [-0.34, 0.34]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 16.5, 8), steelMat);
        leg.position.set(fx + sx, fy + 7.6, fz + tilt * 8.5);
        leg.rotation.x = tilt;
        this.root.add(leg);
      }
    }

    // Rotating glowing wheel assembly
    this.ferrisWheel = new THREE.Group();
    this.ferrisWheel.position.set(fx, hubY, fz);

    for (const sx of [-1.2, 1.2]) {
      const outerRim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.22, 8, 40), neonCyan);
      outerRim.rotation.y = Math.PI / 2;
      outerRim.position.x = sx;
      const innerRim = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.58, 0.14, 8, 32), neonGold);
      innerRim.rotation.y = Math.PI / 2;
      innerRim.position.x = sx;
      this.ferrisWheel.add(outerRim, innerRim);
    }

    // 12 Spokes + Self-Leveling Illuminated Passenger Gondolas!
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, radius * 2, 6), steelMat);
      spoke.rotation.x = ang;
      this.ferrisWheel.add(spoke);

      const gond = new THREE.Group();
      gond.position.set(0, Math.cos(ang) * radius, Math.sin(ang) * radius);
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 1.6, 1.5),
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? 0x162436 : 0x2a1828,
          emissive: new THREE.Color(i % 3 === 0 ? 0x38d8ff : (i % 3 === 1 ? 0xffb838 : 0xff4888)),
          emissiveIntensity: 1.4,
          roughness: 0.3,
        })
      );
      cabin.position.y = -0.9;
      gond.add(cabin);
      this.ferrisWheel.add(gond);
      this.ferrisGondolas.push(gond);
    }

    const wheelLight = new THREE.PointLight(0x48d8ff, 22, 36, 1.4);
    wheelLight.position.set(fx, hubY, fz);
    this.root.add(this.ferrisWheel, wheelLight);

    // Grapple vantage point right at the top of the Ferris Wheel hub!
    this.city.addGrapplePoint(fx, hubY + radius + 0.5, fz, fx, hubY + radius, fz, 'FERRIS WHEEL APEX');
  }

  _buildDestructibleStreetProps() {
    // 1. Smashable Red Gotham Fire Hydrants (shoot 6m pressurized water geysers when smashed!)
    const hydrantCoords = [
      [-9.5, -58], [9.5, -42], [-9.5, -18], [9.5, 4], [-9.5, 36], [9.5, 68], [-12, 108], [16, 108],
    ];
    const hydMat = new THREE.MeshStandardMaterial({ color: 0xc41e26, roughness: 0.38, metalness: 0.45 });
    for (const [hx, hz] of hydrantCoords) {
      const hy = this.city.getGroundHeight(hx, hz, 6);
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.85, 8), hydMat);
      body.position.y = 0.42;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), hydMat);
      cap.position.y = 0.86;
      const nozzles = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.52, 6).rotateZ(Math.PI / 2), hydMat);
      nozzles.position.y = 0.62;
      g.add(body, cap, nozzles);
      g.position.set(hx, hy, hz);
      this.root.add(g);
      this.smashProps.push({ kind: 'hydrant', mesh: g, pos: new THREE.Vector3(hx, hy + 0.4, hz), radius: 1.4, broken: false });
    }

    // 2. Destructible Parked Gotham Cars (explode in flames & debris when rammed by Batmobile / Doomsday / Missiles!)
    const carSpots = [
      [11, -32, 0], [-11, -50, Math.PI], [12, 18, 0], [-14, 54, Math.PI],
      [28, 104, Math.PI / 2], [-34, 104, -Math.PI / 2], [54, 104, Math.PI / 2],
    ];
    for (const [cx, cz, ry] of carSpots) {
      const cy = this.city.getGroundHeight(cx, cz, 6);
      const car = this.city._createVehicleMesh(cx > 0 ? 'taxi' : 'sedan');
      car.position.set(cx, cy, cz);
      car.rotation.y = ry;
      this.root.add(car);
      this.smashProps.push({ kind: 'car', mesh: car, pos: new THREE.Vector3(cx, cy + 0.8, cz), radius: 2.3, broken: false });
    }
  }

  _smashProp(p, impulseOrigin) {
    if (p.broken) return;
    p.broken = true;
    this.root.remove(p.mesh);

    if (p.kind === 'hydrant') {
      // Launch a towering 6.5m pressurized spraying water geyser for 9 seconds!
      this.audio.playCapeWhoosh(1.0);
      const colGeo = new THREE.CylinderGeometry(0.45, 0.16, 6.5, 12, 1, true);
      colGeo.translate(0, 3.25, 0);
      const mat = new THREE.MeshBasicMaterial({
        color: 0x9ce6ff,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const jet = new THREE.Mesh(colGeo, mat);
      jet.position.set(p.pos.x, p.pos.y - 0.3, p.pos.z);
      this.root.add(jet);
      if (this.vfx) this.vfx.spawnWaterSplash(p.pos, true);
      this.geysers.push({ mesh: jet, mat, life: 9.0, maxLife: 9.0 });
    } else if (p.kind === 'car') {
      // Fiery car explosion + flying metal chunks + scorch crater!
      this.audio.playExplosion();
      this.cameraCtrl.addShake(0.55);
      if (this.vfx) this.vfx.spawnScorchDecal(p.pos, 4.4, 0xff6218);
      for (let i = 0; i < 10; i++) {
        const piece = new THREE.Mesh(
          new THREE.BoxGeometry(0.45, 0.25, 0.6),
          new THREE.MeshStandardMaterial({ color: 0x1c2028, roughness: 0.6 })
        );
        piece.position.copy(p.pos);
        this.city.root.add(piece);
        this.city.debris.push({
          mesh: piece,
          vel: new THREE.Vector3((Math.random() - 0.5) * 14, 5 + Math.random() * 9, (Math.random() - 0.5) * 14),
          rotVel: new THREE.Vector3(6, 8, 5),
          life: 2.8,
        });
      }
    }
  }

  damageArea(center, radius) {
    for (const p of this.smashProps) {
      if (!p.broken && p.pos.distanceTo(center) < radius + p.radius) {
        this._smashProp(p, center);
      }
    }
  }

  update(dt, time, player, batmobile) {
    // 1. Rotate Boardwalk Ferris Wheel smoothly & keep all 12 gondolas hanging vertically!
    if (this.ferrisWheel) {
      this.ferrisWheel.rotation.x += dt * 0.24;
      for (const g of this.ferrisGondolas) {
        g.rotation.x = -this.ferrisWheel.rotation.x;
      }
    }

    // 2. Blink Suspension Bridge tower beacons
    for (let i = 0; i < this.bridgeBeacons.length; i++) {
      this.bridgeBeacons[i].visible = Math.sin(time * 3.5 + i * 2) > 0.1;
    }

    // 3. Check fast Batmobile / Super-Speed / Doomsday smashing through hydrants & parked cars!
    const pSpd = player.velocity.length();
    const isHeavyMover = (batmobile && batmobile.driving && Math.abs(batmobile.speed) > 9) ||
      pSpd > 14 ||
      (player.character && player.character.activeId === 'doomsday' && pSpd > 7);

    if (isHeavyMover) {
      for (const p of this.smashProps) {
        if (!p.broken && p.pos.distanceTo(player.position) < p.radius + 1.8) {
          this._smashProp(p, player.position);
        }
      }
    }

    // 4. Animate Hydrant Pressurized Water Geysers
    for (let i = this.geysers.length - 1; i >= 0; i--) {
      const g = this.geysers[i];
      g.life -= dt;
      if (g.life <= 0) {
        this.root.remove(g.mesh);
        this.geysers.splice(i, 1);
      } else {
        g.mesh.rotation.y += dt * 12;
        const fade = Math.min(1, g.life / 1.5);
        g.mesh.scale.set(0.85 + Math.sin(time * 28) * 0.18, fade * (0.9 + Math.sin(time * 22) * 0.12), 0.85 + Math.sin(time * 28) * 0.18);
        g.mat.opacity = fade * 0.65;
      }
    }
  }
}
