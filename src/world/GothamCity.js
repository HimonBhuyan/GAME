import * as THREE from 'three';
import { CONFIG } from '../core/Config.js';
import { createVolumetricBeamMaterial } from '../rendering/AtmosphereSystem.js';

function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export class GothamCity {
  constructor(scene, textures) {
    this.scene = scene;
    this.textures = textures;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.colliders = [];      // Solid AABBs { minX, maxX, minY, maxY, minZ, maxZ, climbable, tag, active }
    this.grapplePoints = [];  // { id, pos: Vector3, standPos: Vector3, label, mesh }
    this.destructibles = [];  // { id, mesh, collider, pos, radius, hp, type, destroyed, onDestroy }
    this.debris = [];         // Dynamic falling debris pieces
    this.interactables = [];  // { id, type, pos, label, active, completed, mesh, detectiveMesh }
    this.detectiveHighlights = []; // Meshes that glow vividly during Detective Vision
    this.trafficVehicles = [];
    this.animatedLights = [];
    this.neonSigns = [];
    this.buildingsForMap = []; // Simplified rects for tactical minimap
    this.steamPlumes = [];
    this.skySearchlights = [];
    this.policeChopper = null;
    this.monorailTrain = null;
    this.securityLasers = [];
    this.securityGateCollider = null;
    this.junctionsDisabled = 0;
    this.totalJunctions = 2;
    this.onExplosion = null;
    this.onJunctionDisabled = null;
    this.beachOcean = null; // Wired to BeachOceanSystem for southern coastline elevation & swimming!

    this._initMaterials();
    this._buildGroundAndRoads();
    this._buildHeroLandmarks();
    this._buildProceduralCityGrid();
    this._buildOuterSkyline();
    this._buildStreetlampsAndProps();
    this._buildTraffic();
    this._buildLivingGothamFX();
  }

  _initMaterials() {
    const asphalt = this.textures.getWetAsphaltPBR();
    asphalt.map.repeat.set(22, 22);
    asphalt.normalMap.repeat.set(22, 22);
    asphalt.roughnessMap.repeat.set(22, 22);

    this.matAsphalt = new THREE.MeshStandardMaterial({
      map: asphalt.map,
      normalMap: asphalt.normalMap,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughnessMap: asphalt.roughnessMap,
      roughness: 0.72,
      metalness: 0.16,
      envMapIntensity: 1.55,
    });

    const sw = this.textures.getSidewalkPBR();
    this.matSidewalk = new THREE.MeshStandardMaterial({
      map: sw.map,
      normalMap: sw.normalMap,
      roughnessMap: sw.roughnessMap,
      roughness: 0.68,
      metalness: 0.08,
      envMapIntensity: 0.9,
    });

    const roof = this.textures.getRooftopPBR();
    this.matRoof = new THREE.MeshStandardMaterial({
      map: roof.map,
      normalMap: roof.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughnessMap: roof.roughnessMap,
      roughness: 0.76,
      metalness: 0.08,
      envMapIntensity: 0.85,
    });

    const tunnel = this.textures.getConcreteTunnelPBR();
    this.matTunnel = new THREE.MeshStandardMaterial({
      map: tunnel.map,
      normalMap: tunnel.normalMap,
      roughnessMap: tunnel.roughnessMap,
      roughness: 0.65,
      metalness: 0.12,
    });

    this.matDarkSteel = new THREE.MeshStandardMaterial({
      color: 0x1c222c,
      roughness: 0.35,
      metalness: 0.78,
    });

    this.matStone = new THREE.MeshStandardMaterial({
      color: 0x2e3440,
      roughness: 0.72,
      metalness: 0.1,
    });

    this.matRust = new THREE.MeshStandardMaterial({
      color: 0x483228,
      roughness: 0.78,
      metalness: 0.48,
    });

    this.matPuddle = new THREE.MeshStandardMaterial({
      color: 0x091322,
      roughness: 0.10,
      metalness: 0.72,
      envMapIntensity: 1.65,
      transparent: true,
      opacity: 0.66,
    });

    // Cached facade material sets for instancing/reuse
    this.facadeMats = {};
    const variants = ['gothic', 'skyscraper', 'industrial', 'gcpd'];
    for (const v of variants) {
      this.facadeMats[v] = [];
      for (let s = 1; s <= 3; s++) {
        const pbr = this.textures.getBuildingFacadePBR(v, s);
        const mat = new THREE.MeshStandardMaterial({
          map: pbr.map,
          normalMap: pbr.normalMap,
          normalScale: new THREE.Vector2(0.75, 0.75),
          roughnessMap: pbr.roughnessMap,
          roughness: v === 'skyscraper' ? 0.52 : 0.78,
          metalness: v === 'skyscraper' ? 0.35 : 0.10,
          emissive: new THREE.Color(0xffffff),
          emissiveMap: pbr.emissiveMap,
          emissiveIntensity: 0.76,
        });
        this.facadeMats[v].push(mat);
      }
    }

    const cratePbr = this.textures.getCrateTexture();
    this.matCrate = new THREE.MeshStandardMaterial({
      map: cratePbr.map,
      normalMap: cratePbr.normalMap,
      roughness: 0.78,
      metalness: 0.05,
    });

    this.matExplosiveBarrel = new THREE.MeshStandardMaterial({
      color: 0xa81f24,
      roughness: 0.36,
      metalness: 0.52,
      emissive: new THREE.Color(0x3a0808),
      emissiveIntensity: 0.4,
    });
  }

  _addCollider(minX, maxX, minY, maxY, minZ, maxZ, opts = {}) {
    const col = {
      minX, maxX, minY, maxY, minZ, maxZ,
      climbable: opts.climbable !== undefined ? opts.climbable : true,
      tag: opts.tag || 'solid',
      active: true,
    };
    this.colliders.push(col);
    return col;
  }

  addGrapplePoint(x, y, z, standX = x, standY = y, standZ = z, label = 'VANTAGE LEDGE') {
    const id = `gp_${this.grapplePoints.length}`;
    const pos = new THREE.Vector3(x, y, z);
    const standPos = new THREE.Vector3(standX, standY, standZ);
    // Subtle physical anchor bracket visible in Detective Vision
    const marker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshBasicMaterial({ color: 0x38d2ff, transparent: true, opacity: 0.0 })
    );
    marker.position.copy(pos);
    this.root.add(marker);
    this.detectiveHighlights.push({ mesh: marker, baseOpacity: 0, detOpacity: 0.85, color: 0x38d2ff });
    this.grapplePoints.push({ id, pos, standPos, label, mesh: marker });
  }

  _addNeonSign(text, subtitle, colorHex, x, y, z, rotY = 0, width = 7.5, height = 2.6) {
    const tex = this.textures.createNeonSignTexture(text, colorHex, subtitle);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: new THREE.Color(colorHex),
      emissiveMap: tex,
      emissiveIntensity: 2.1,
      roughness: 0.25,
      metalness: 0.2,
    });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(width, height, 0.28), mat);
    sign.position.set(x, y, z);
    sign.rotation.y = rotY;
    this.root.add(sign);

    // Subtle colored bounce glow light on key signs
    this.neonSigns.push({ mesh: sign, mat, baseIntensity: 2.1, phase: Math.random() * 10 });
    return sign;
  }

  _addPuddle(x, z, radiusX, radiusZ, y = 0.03) {
    const geo = new THREE.CircleGeometry(1, 18);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, this.matPuddle);
    mesh.position.set(x, y, z);
    mesh.scale.set(radiusX, 1, radiusZ);
    mesh.receiveShadow = true;
    this.root.add(mesh);
  }

  _addGargoyle(x, y, z, rotY) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;

    // Pedestal beam protruding from gothic parapet
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.9, 2.6), this.matStone);
    base.position.set(0, 0, 1.0);
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    // Perched stone demon silhouette
    const torso = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.45, 5), this.matStone);
    torso.position.set(0, 0.95, 1.85);
    torso.rotation.x = 0.36;
    torso.castShadow = true;
    g.add(torso);

    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), this.matStone);
    head.position.set(0, 1.55, 2.2);
    g.add(head);

    // Sculpted wings
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 1.3), this.matStone);
      wing.position.set(side * 0.55, 1.15, 1.45);
      wing.rotation.z = side * -0.45;
      wing.rotation.y = side * 0.28;
      g.add(wing);
    }

    this.root.add(g);

    // Register solid standing ledge + grapple vantage point!
    const worldTip = new THREE.Vector3(0, 0.65, 1.75).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY).add(new THREE.Vector3(x, y, z));
    this._addCollider(worldTip.x - 0.85, worldTip.x + 0.85, y - 0.5, y + 0.55, worldTip.z - 0.85, worldTip.z + 0.85, { climbable: false, tag: 'gargoyle' });
    this.addGrapplePoint(worldTip.x, worldTip.y + 0.6, worldTip.z, worldTip.x, y + 0.6, worldTip.z, 'GARGOYLE PERCH');
  }

  _addRooftopDetails(cx, topY, cz, w, d, rand) {
    // Raised gothic parapet rim
    const pH = 0.9;
    const pT = 0.55;
    const rimMat = this.matStone;
    const north = new THREE.Mesh(new THREE.BoxGeometry(w, pH, pT), rimMat);
    north.position.set(cx, topY + pH * 0.5, cz - d * 0.5 + pT * 0.5);
    const south = north.clone();
    south.position.z = cz + d * 0.5 - pT * 0.5;
    const west = new THREE.Mesh(new THREE.BoxGeometry(pT, pH, d), rimMat);
    west.position.set(cx - w * 0.5 + pT * 0.5, topY + pH * 0.5, cz);
    const east = west.clone();
    east.position.x = cx + w * 0.5 - pT * 0.5;
    this.root.add(north, south, west, east);

    // Grapple points on the 4 rooftop edges
    this.addGrapplePoint(cx, topY + 0.9, cz - d * 0.5 + 0.4, cx, topY + 0.05, cz - d * 0.5 + 1.8, 'ROOFTOP LEDGE');
    this.addGrapplePoint(cx, topY + 0.9, cz + d * 0.5 - 0.4, cx, topY + 0.05, cz + d * 0.5 - 1.8, 'ROOFTOP LEDGE');
    this.addGrapplePoint(cx - w * 0.5 + 0.4, topY + 0.9, cz, cx - w * 0.5 + 1.8, topY + 0.05, cz, 'ROOFTOP LEDGE');
    this.addGrapplePoint(cx + w * 0.5 - 0.4, topY + 0.9, cz, cx + w * 0.5 - 1.8, topY + 0.05, cz, 'ROOFTOP LEDGE');

    // Classic Gotham Rooftop Water Tower on stilts
    if (w >= 14 && d >= 14 && rand() > 0.35) {
      const wtX = cx + (rand() - 0.5) * (w * 0.45);
      const wtZ = cz + (rand() - 0.5) * (d * 0.45);
      const wtGroup = new THREE.Group();
      wtGroup.position.set(wtX, topY, wtZ);

      for (const sx of [-1.1, 1.1]) {
        for (const sz of [-1.1, 1.1]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.6, 6), this.matDarkSteel);
          leg.position.set(sx, 1.8, sz);
          wtGroup.add(leg);
        }
      }
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 3.4, 12), this.matRust);
      tank.position.y = 5.1;
      tank.castShadow = true;
      wtGroup.add(tank);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(2.25, 1.5, 12), this.matDarkSteel);
      cap.position.y = 7.55;
      wtGroup.add(cap);

      this.root.add(wtGroup);
      this._addCollider(wtX - 1.8, wtX + 1.8, topY, topY + 6.9, wtZ - 1.8, wtZ + 1.8, { climbable: true, tag: 'water_tower' });
      this.addGrapplePoint(wtX, topY + 7.4, wtZ, wtX, topY + 7.0, wtZ, 'WATER TOWER');
    }

    // HVAC Vent boxes & pipes
    const ventCount = 1 + Math.floor(rand() * 3);
    for (let i = 0; i < ventCount; i++) {
      const vx = cx + (rand() - 0.5) * (w * 0.55);
      const vz = cz + (rand() - 0.5) * (d * 0.55);
      const vw = 1.6 + rand() * 1.8;
      const vh = 1.1 + rand() * 1.1;
      const vd = 1.4 + rand() * 1.6;
      const vent = new THREE.Mesh(new THREE.BoxGeometry(vw, vh, vd), this.matDarkSteel);
      vent.position.set(vx, topY + vh * 0.5, vz);
      vent.castShadow = true;
      vent.receiveShadow = true;
      this.root.add(vent);
      this._addCollider(vx - vw * 0.5, vx + vw * 0.5, topY, topY + vh, vz - vd * 0.5, vz + vd * 0.5, { climbable: false, tag: 'hvac' });
    }

    // Radio spire with blinking red beacon on tall towers
    if (topY > 38 && rand() > 0.35) {
      const spireH = 8 + rand() * 10;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.28, spireH, 6), this.matDarkSteel);
      spire.position.set(cx, topY + spireH * 0.5, cz);
      this.root.add(spire);

      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xff2838 })
      );
      beacon.position.set(cx, topY + spireH + 0.2, cz);
      this.root.add(beacon);
      this.animatedLights.push({ type: 'blink', mesh: beacon, phase: rand() * 6.28 });
    }
  }

  /**
   * Scales BoxGeometry side UVs proportionally in meters so every skyscraper & tenement
   * has realistic multi-story architectural windows (zero stretched giant windows!).
   */
  _makeTiledBoxGeo(w, h, d, tileW = 16, tileH = 22) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv;
    // BoxGeometry face order: +X (0..3), -X (4..7), +Y (8..11), -Y (12..15), +Z (16..19), -Z (20..23)
    const scaleFace = (start, sx, sy) => {
      for (let i = start; i < start + 4; i++) {
        uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy);
      }
    };
    const rx = Math.max(1, Math.round(w / tileW));
    const rz = Math.max(1, Math.round(d / tileW));
    const ry = Math.max(1, Math.round(h / tileH));
    scaleFace(0, rz, ry);
    scaleFace(4, rz, ry);
    scaleFace(8, Math.max(1, w / 12), Math.max(1, d / 12));
    scaleFace(16, rx, ry);
    scaleFace(20, rx, ry);
    uv.needsUpdate = true;
    return geo;
  }

  _createBuilding(cx, cz, w, d, h, variant, rand, addDetails = true) {
    const mats = this.facadeMats[variant] || this.facadeMats.gothic;
    const wallMat = mats[Math.floor(rand() * mats.length)];

    const mesh = new THREE.Mesh(
      this._makeTiledBoxGeo(w, h, d),
      [wallMat, wallMat, this.matRoof, this.matRoof, wallMat, wallMat]
    );
    mesh.position.set(cx, h * 0.5, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.root.add(mesh);

    // 3D Gothic architectural corner buttress pilasters & upper Art-Deco stone cornice band
    if (h >= 24) {
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.9, d + 0.7), this.matStone);
      cornice.position.set(cx, h - 0.5, cz);
      this.root.add(cornice);
    }
    if (variant === 'gothic' || variant === 'skyscraper') {
      const colW = 1.05;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const pilaster = new THREE.Mesh(new THREE.BoxGeometry(colW, h + 0.6, colW), this.matStone);
          pilaster.position.set(cx + sx * (w * 0.5 - 0.25), h * 0.5 + 0.3, cz + sz * (d * 0.5 - 0.25));
          this.root.add(pilaster);
        }
      }
    }

    this._addCollider(cx - w * 0.5, cx + w * 0.5, 0, h, cz - d * 0.5, cz + d * 0.5, {
      climbable: true,
      tag: 'building',
    });

    this.buildingsForMap.push({ x: cx, z: cz, w, d, h, variant });

    // Optional Art-Deco Gothic setback tier on taller towers
    let finalTopY = h;
    if (h > 34 && w > 14 && d > 14 && rand() > 0.4) {
      const tw = w * 0.68;
      const td = d * 0.68;
      const th = 10 + rand() * 14;
      const tier = new THREE.Mesh(
        this._makeTiledBoxGeo(tw, th, td),
        [wallMat, wallMat, this.matRoof, this.matRoof, wallMat, wallMat]
      );
      tier.position.set(cx, h + th * 0.5, cz);
      tier.castShadow = true;
      tier.receiveShadow = true;
      this.root.add(tier);
      this._addCollider(cx - tw * 0.5, cx + tw * 0.5, h, h + th, cz - td * 0.5, cz + td * 0.5, {
        climbable: true,
        tag: 'building_tier',
      });
      this.addGrapplePoint(cx, h + 0.8, cz + d * 0.5 - 0.5, cx, h + 0.05, cz + d * 0.5 - 1.5, 'SETBACK LEDGE');
      this.addGrapplePoint(cx, h + 0.8, cz - d * 0.5 + 0.5, cx, h + 0.05, cz - d * 0.5 + 1.5, 'SETBACK LEDGE');

      finalTopY = h + th;
      if (addDetails) {
        this._addRooftopDetails(cx, finalTopY, cz, tw, td, rand);
      }
    } else if (addDetails) {
      this._addRooftopDetails(cx, finalTopY, cz, w, d, rand);
    }

    return { topY: finalTopY, mesh };
  }

  _addDestructible(type, x, y, z) {
    const id = `dest_${this.destructibles.length}`;
    let mesh, radius, h;
    if (type === 'barrel') {
      h = 1.25;
      radius = 0.46;
      mesh = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, h, 14), this.matExplosiveBarrel);
      body.castShadow = true;
      body.receiveShadow = true;
      const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.435, 0.435, 0.24, 14),
        new THREE.MeshStandardMaterial({ color: 0xe6b52c, roughness: 0.45, emissive: 0x3a2a04 })
      );
      mesh.add(body, stripe);
      mesh.position.set(x, y + h * 0.5, z);
    } else {
      h = 1.15;
      radius = 0.62;
      mesh = new THREE.Mesh(new THREE.BoxGeometry(1.15, h, 1.15), this.matCrate);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.position.set(x, y + h * 0.5, z);
    }

    this.root.add(mesh);
    const col = this._addCollider(x - radius, x + radius, y, y + h, z - radius, z + radius, {
      climbable: false,
      tag: `destructible_${type}`,
    });

    // Subtle Detective Vision highlight halo on explosive barrels
    if (type === 'barrel') {
      const detHalo = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.5, h + 0.1, 12),
        new THREE.MeshBasicMaterial({ color: 0xff5a22, wireframe: true, transparent: true, opacity: 0 })
      );
      mesh.add(detHalo);
      this.detectiveHighlights.push({ mesh: detHalo, baseOpacity: 0, detOpacity: 0.85, color: 0xff5a22 });
    }

    const item = {
      id,
      type,
      mesh,
      collider: col,
      pos: new THREE.Vector3(x, y + h * 0.5, z),
      radius,
      hp: type === 'barrel' ? 15 : 20,
      destroyed: false,
    };
    this.destructibles.push(item);
    return item;
  }

  damageDestructible(item, amount = 25) {
    if (!item || item.destroyed) return false;
    item.hp -= amount;
    if (item.hp > 0) return false;

    item.destroyed = true;
    item.collider.active = false;
    this.root.remove(item.mesh);

    // Spawn flying 3D physical debris chunks
    const count = item.type === 'barrel' ? 14 : 10;
    const mat = item.type === 'barrel' ? this.matExplosiveBarrel : this.matCrate;
    for (let i = 0; i < count; i++) {
      const sz = 0.16 + Math.random() * 0.24;
      const piece = new THREE.Mesh(new THREE.BoxGeometry(sz, sz * 0.65, sz * 1.2), mat);
      piece.position.copy(item.pos).add(new THREE.Vector3(
        (Math.random() - 0.5) * 0.8,
        Math.random() * 0.6,
        (Math.random() - 0.5) * 0.8
      ));
      this.root.add(piece);
      const speed = item.type === 'barrel' ? 11.5 : 5.5;
      this.debris.push({
        mesh: piece,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * speed * 1.6,
          3.5 + Math.random() * speed,
          (Math.random() - 0.5) * speed * 1.6
        ),
        rotVel: new THREE.Vector3(Math.random() * 9, Math.random() * 9, Math.random() * 9),
        life: 2.6 + Math.random() * 1.4,
      });
    }

    if (item.type === 'barrel') {
      // Explosion fire flash light & shockwave ring
      const flash = new THREE.PointLight(0xff7722, 26, 22, 1.5);
      flash.position.copy(item.pos).add(new THREE.Vector3(0, 0.8, 0));
      this.root.add(flash);

      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(1.1, 14, 12),
        new THREE.MeshBasicMaterial({ color: 0xffaa33, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
      );
      sphere.position.copy(item.pos);
      this.root.add(sphere);

      this.debris.push({
        mesh: sphere,
        light: flash,
        isExplosion: true,
        life: 0.55,
        maxLife: 0.55,
      });

      if (this.onExplosion) {
        this.onExplosion(item.pos.clone(), 7.5, 65);
      }

      // Chain-detonate nearby barrels
      for (const other of this.destructibles) {
        if (!other.destroyed && other.pos.distanceTo(item.pos) < 5.5) {
          setTimeout(() => this.damageDestructible(other, 40), 120);
        }
      }
    }
    return true;
  }

  _buildGroundAndRoads() {
    // Terminate city asphalt cleanly at the Gotham Beach Seawall (Z = 114) so the southern
    // sandy beach & Atlantic Ocean open unobstructed straight to the horizon!
    const width = CONFIG.WORLD_SIZE + 340;
    const northExtent = 390;
    const southEdge = 114;
    const depth = northExtent + southEdge;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), this.matAsphalt);
    ground.rotation.x = -Math.PI / 2;
    ground.position.z = (southEdge - northExtent) * 0.5;
    ground.receiveShadow = true;
    this.root.add(ground);

    // Reflective rain puddles scattered across central roads & Crime Alley (stay north of beach!)
    const rand = seededRandom(404);
    for (let i = 0; i < 65; i++) {
      const px = (rand() - 0.5) * 290;
      const pz = -150 + rand() * 252;
      this._addPuddle(px, pz, 2.2 + rand() * 3.8, 1.8 + rand() * 3.2, 0.025);
    }
    // Signature glossy neon puddles in Crime Alley
    this._addPuddle(0, -14, 4.2, 3.0, 0.03);
    this._addPuddle(-2, -4, 3.8, 4.4, 0.03);
    this._addPuddle(2.5, 5, 3.5, 2.8, 0.03);
  }

  _buildHeroLandmarks() {
    const rand = seededRandom(1939); // Year Batman debuted!

    // =========================================================================
    // 1. WAYNE TOWER — Starting Gothic Skyscraper overlooking Gotham
    // =========================================================================
    const wt = CONFIG.LANDMARKS.WAYNE_TOWER;
    const wtMat = this.facadeMats.skyscraper[0];
    const wtBody = new THREE.Mesh(
      this._makeTiledBoxGeo(wt.width, wt.height, wt.depth),
      [wtMat, wtMat, this.matRoof, this.matRoof, wtMat, wtMat]
    );
    wtBody.position.set(wt.x, wt.height * 0.5, wt.z);
    wtBody.castShadow = true;
    wtBody.receiveShadow = true;
    this.root.add(wtBody);
    // Sculpted Gothic corner spires on Wayne Tower parapet
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(1.4, wt.height + 2.2, 1.4), this.matStone);
        col.position.set(wt.x + sx * (wt.width * 0.5 - 0.35), (wt.height + 2.2) * 0.5, wt.z + sz * (wt.depth * 0.5 - 0.35));
        const finial = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.8, 4), this.matStone);
        finial.rotation.y = Math.PI / 4;
        finial.position.set(col.position.x, wt.height + 3.6, col.position.z);
        this.root.add(col, finial);
      }
    }
    this._addCollider(
      wt.x - wt.width * 0.5, wt.x + wt.width * 0.5, 0, wt.height,
      wt.z - wt.depth * 0.5, wt.z + wt.depth * 0.5,
      { climbable: true, tag: 'wayne_tower' }
    );
    this.buildingsForMap.push({ x: wt.x, z: wt.z, w: wt.width, d: wt.depth, h: wt.height, variant: 'wayne' });

    // Gothic crown terrace & parapet
    this._addRooftopDetails(wt.x, wt.height, wt.z, wt.width, wt.depth, rand);

    // 4 Monumental Stone Gargoyles projecting from Wayne Tower roof
    this._addGargoyle(wt.x, wt.height - 0.1, wt.z + wt.depth * 0.5 - 0.4, 0);          // South hero perch overlooking Gotham!
    this._addGargoyle(wt.x, wt.height - 0.1, wt.z - wt.depth * 0.5 + 0.4, Math.PI);    // North
    this._addGargoyle(wt.x - wt.width * 0.5 + 0.4, wt.height - 0.1, wt.z, -Math.PI/2); // West (facing GCPD)
    this._addGargoyle(wt.x + wt.width * 0.5 - 0.4, wt.height - 0.1, wt.z, Math.PI/2);  // East (facing Ace)

    // Iconic illuminated WAYNE ENTERPRISES sign on South face
    this._addNeonSign('WAYNE TOWER', 'GOTHAM FINANCIAL DISTRICT', '#58d5ff', wt.x, wt.height - 6, wt.z + wt.depth * 0.5 + 0.25, 0, 13.5, 3.4);

    // Tall Art-Deco spire behind Batman on north half of Wayne Tower roof
    const crownBase = new THREE.Mesh(new THREE.BoxGeometry(10, 12, 8), this.matStone);
    crownBase.position.set(wt.x, wt.height + 6, wt.z - 5.5);
    crownBase.castShadow = true;
    this.root.add(crownBase);
    this._addCollider(wt.x - 5, wt.x + 5, wt.height, wt.height + 12, wt.z - 9.5, wt.z - 1.5, { climbable: true });
    this.addGrapplePoint(wt.x, wt.height + 12.6, wt.z - 1.5, wt.x, wt.height + 12.05, wt.z - 3.5, 'WAYNE SPIRE');

    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.45, 22, 8), this.matDarkSteel);
    antenna.position.set(wt.x, wt.height + 23, wt.z - 5.5);
    this.root.add(antenna);
    const topBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2233 }));
    topBeacon.position.set(wt.x, wt.height + 34.2, wt.z - 5.5);
    this.root.add(topBeacon);
    this.animatedLights.push({ type: 'blink', mesh: topBeacon, phase: 0.4 });

    // Stepping-stone mid-rise rooftop directly south of Wayne Tower for effortless grapple/glide chain
    this._createBuilding(0, -48, 18, 16, 36, 'gothic', rand);
    this._addNeonSign('GOTHAM BANK', 'TRUST & SECURITY', '#f5b342', 0, 32, -48 + 8.2, 0, 9.5, 2.8);

    // =========================================================================
    // 2. GCPD PRECINCT 4 POLICE STATION (Bat-Signal Rooftop)
    // =========================================================================
    const gcpd = CONFIG.LANDMARKS.GCPD;
    this._createBuilding(gcpd.x, gcpd.z, gcpd.width, gcpd.depth, gcpd.height, 'gcpd', rand);
    this._addNeonSign('GCPD PRECINCT 4', 'GOTHAM CITY POLICE DEPT', '#44a8ff', gcpd.x, 12.5, gcpd.z + gcpd.depth * 0.5 + 0.25, 0, 12, 3.0);

    // Rooftop Bat-Signal projector turret housing
    const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 1.4, 12), this.matDarkSteel);
    turretBase.position.set(gcpd.x, gcpd.height + 0.7, gcpd.z);
    const turretLens = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.1, 0.5, 14),
      new THREE.MeshBasicMaterial({ color: 0xd8ecff })
    );
    turretLens.position.set(gcpd.x + 0.2, gcpd.height + 1.6, gcpd.z - 0.1);
    turretLens.rotation.z = -0.34;
    this.root.add(turretBase, turretLens);

    // Two parked GCPD patrol cruisers outside Precinct 4 with flashing red/blue lightbars
    this._spawnPoliceCruiser(gcpd.x - 6, gcpd.z + gcpd.depth * 0.5 + 4.8, 0.22);
    this._spawnPoliceCruiser(gcpd.x + 7, gcpd.z + gcpd.depth * 0.5 + 5.2, -0.35);

    // =========================================================================
    // 3. CRIME ALLEY — Atmospheric Neon Narrow Alley & Mission Clue Site
    // =========================================================================
    const ca = CONFIG.LANDMARKS.CRIME_ALLEY;
    // Flanking narrow gothic alley buildings
    this._createBuilding(ca.x - 16, ca.z, 16, 28, 28, 'gothic', rand);
    this._createBuilding(ca.x + 16, ca.z, 16, 28, 32, 'gothic', rand);
    // Overhead steel catwalk / fire-escape bridge spanning Crime Alley
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(16, 0.6, 3.2), this.matDarkSteel);
    bridge.position.set(ca.x, 12.0, ca.z - 2);
    bridge.castShadow = true;
    bridge.receiveShadow = true;
    this.root.add(bridge);
    this._addCollider(ca.x - 8, ca.x + 8, 11.4, 12.3, ca.z - 3.6, ca.z - 0.4, { climbable: false, tag: 'catwalk' });
    this.addGrapplePoint(ca.x, 12.6, ca.z - 2, ca.x, 12.35, ca.z - 2, 'ALLEY CATWALK');

    // Iconic neon signs bathing Crime Alley in amber & magenta-cyan light
    this._addNeonSign('MONARCH THEATRE', 'NOW SHOWING: ZORRO', '#ff5468', ca.x - 7.8, 8.2, ca.z - 5, Math.PI / 2, 8.0, 2.5);
    this._addNeonSign('GOTHAM GAZETTE', 'NIGHT EDITION', '#38d2ff', ca.x + 7.8, 9.5, ca.z + 4, -Math.PI / 2, 8.0, 2.5);

    const alleyLight1 = new THREE.PointLight(0xff5268, 14, 24, 1.5);
    alleyLight1.position.set(ca.x - 4, 7.5, ca.z - 5);
    const alleyLight2 = new THREE.PointLight(0x40c8ff, 14, 24, 1.5);
    alleyLight2.position.set(ca.x + 4, 8.0, ca.z + 4);
    this.root.add(alleyLight1, alleyLight2);

    // Crime Alley Evidence Beacon (Mission Objective 2 interactable)
    const cluePos = new THREE.Vector3(ca.x, 0, ca.z);
    const clueGroup = new THREE.Group();
    clueGroup.position.copy(cluePos);
    const crateBase = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 0.9), this.matDarkSteel);
    crateBase.position.y = 0.375;
    const beaconCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, 0.55, 10),
      new THREE.MeshStandardMaterial({ color: 0x38d2ff, emissive: 0x38d2ff, emissiveIntensity: 2.6 })
    );
    beaconCore.position.y = 1.02;
    const beaconHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 0.65, 24),
      new THREE.MeshBasicMaterial({ color: 0xf5b342, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    beaconHalo.rotation.x = -Math.PI / 2;
    beaconHalo.position.y = 0.06;
    const beaconLight = new THREE.PointLight(0x38d2ff, 8, 12);
    beaconLight.position.y = 1.5;
    clueGroup.add(crateBase, beaconCore, beaconHalo, beaconLight);
    this.root.add(clueGroup);

    // Detective Vision signal trace cable leading from Crime Alley to Criminal Hideout!
    const hd = CONFIG.LANDMARKS.HIDEOUT;
    const tracePts = [
      new THREE.Vector3(ca.x, 0.35, ca.z),
      new THREE.Vector3(18, 0.35, 18),
      new THREE.Vector3(38, 0.35, 44),
      new THREE.Vector3(hd.x - 10, 0.35, hd.z - 16),
    ];
    const traceCurve = new THREE.CatmullRomCurve3(tracePts);
    const traceTube = new THREE.Mesh(
      new THREE.TubeGeometry(traceCurve, 44, 0.14, 6, false),
      new THREE.MeshBasicMaterial({ color: 0xf5b342, transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending })
    );
    this.root.add(traceTube);
    this.detectiveHighlights.push({ mesh: traceTube, baseOpacity: 0.0, detOpacity: 0.92, color: 0xf5b342 });

    this.interactables.push({
      id: 'crime_alley_clue',
      type: 'clue',
      pos: cluePos.clone().add(new THREE.Vector3(0, 1, 0)),
      label: '[E] SCAN ENCRYPTED BLACK MASK BEACON',
      active: true,
      completed: false,
      mesh: clueGroup,
    });

    // Destructible crates & barrel in Crime Alley
    this._addDestructible('crate', ca.x - 5.2, 0, ca.z + 6);
    this._addDestructible('crate', ca.x - 4.0, 0, ca.z + 6.4);
    this._addDestructible('barrel', ca.x + 5.0, 0, ca.z - 6);

    // =========================================================================
    // 4. ACE CHEMICALS — Abandoned Industrial Factory
    // =========================================================================
    const ace = CONFIG.LANDMARKS.ACE_FACTORY;
    this._createBuilding(ace.x, ace.z, ace.width, ace.depth, ace.height, 'industrial', rand);
    this._addNeonSign('ACE CHEMICALS', 'SECTOR 7 PROCESSING', '#4dff88', ace.x, 14, ace.z + ace.depth * 0.5 + 0.3, 0, 13, 3.0);

    // Twin industrial smokestacks
    for (const ox of [-9, 9]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 26, 12), this.matRust);
      stack.position.set(ace.x + ox, ace.height + 13, ace.z - 6);
      stack.castShadow = true;
      this.root.add(stack);
      this.addGrapplePoint(ace.x + ox, ace.height + 26.2, ace.z - 6, ace.x + ox, ace.height + 26.0, ace.z - 6, 'SMOKESTACK');
    }
    const aceGlow = new THREE.PointLight(0x38ff7a, 14, 28, 1.5);
    aceGlow.position.set(ace.x, 12, ace.z + ace.depth * 0.5 + 4);
    this.root.add(aceGlow);

    // =========================================================================
    // 5. UNDERGROUND GOTHAM TRANSIT / MAINTENANCE TUNNEL
    // =========================================================================
    const tun = CONFIG.LANDMARKS.SUBWAY_TUNNEL;
    this._buildUndergroundTunnel(tun.x, tun.z, tun.width, tun.depth, tun.height);

    // =========================================================================
    // 6. CRIMINAL HIDEOUT — Black Mask Dockside Compound (Mission Climax!)
    // =========================================================================
    this._buildCriminalHideout(hd.x, hd.z, hd.width, hd.depth, hd.height, rand);
  }

  _buildUndergroundTunnel(cx, cz, w, len, h) {
    // Open-ended reinforced concrete underpass tunnel with ribbed arches & flickering lights
    const wallT = 1.4;
    const leftW = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, len), this.matTunnel);
    leftW.position.set(cx - w * 0.5, h * 0.5, cz);
    leftW.receiveShadow = true;

    const rightW = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, len), this.matTunnel);
    rightW.position.set(cx + w * 0.5, h * 0.5, cz);
    rightW.receiveShadow = true;

    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + wallT * 2, 1.5, len), this.matRoof);
    roof.position.set(cx, h + 0.75, cz);
    roof.castShadow = true;
    roof.receiveShadow = true;

    this.root.add(leftW, rightW, roof);

    this._addCollider(cx - w * 0.5 - wallT * 0.5, cx - w * 0.5 + wallT * 0.5, 0, h + 1.5, cz - len * 0.5, cz + len * 0.5, { climbable: true });
    this._addCollider(cx + w * 0.5 - wallT * 0.5, cx + w * 0.5 + wallT * 0.5, 0, h + 1.5, cz - len * 0.5, cz + len * 0.5, { climbable: true });
    this._addCollider(cx - w * 0.5 - wallT, cx + w * 0.5 + wallT, h, h + 1.5, cz - len * 0.5, cz + len * 0.5, { climbable: false, tag: 'tunnel_roof' });

    this.addGrapplePoint(cx, h + 1.7, cz - len * 0.5 + 0.5, cx, h + 1.55, cz - len * 0.5 + 2.0, 'TUNNEL OVERPASS');
    this.addGrapplePoint(cx, h + 1.7, cz + len * 0.5 - 0.5, cx, h + 1.55, cz + len * 0.5 - 2.0, 'TUNNEL OVERPASS');

    this._addNeonSign('BLACKGATE TRANSIT', 'UNDERGROUND SECTOR B', '#f5b342', cx, h + 2.8, cz - len * 0.5 - 0.2, Math.PI, 9.5, 2.2);

    // Interior ribbed arches, drainage pipes & flickering fluorescent strips
    for (let z = cz - len * 0.42; z <= cz + len * 0.42; z += 11) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.16, 0.35),
        new THREE.MeshBasicMaterial({ color: 0xaad8ff })
      );
      strip.position.set(cx, h - 0.2, z);
      this.root.add(strip);

      const light = new THREE.PointLight(0x8bc8ff, 9, 18, 1.7);
      light.position.set(cx, h - 0.7, z);
      this.root.add(light);
      this.animatedLights.push({ type: 'flicker', light, baseIntensity: 9, phase: z * 0.5 });

      // Concrete rib pillar
      const ribL = new THREE.Mesh(new THREE.BoxGeometry(0.6, h, 0.8), this.matDarkSteel);
      ribL.position.set(cx - w * 0.5 + 0.85, h * 0.5, z);
      const ribR = ribL.clone();
      ribR.position.x = cx + w * 0.5 - 0.85;
      this.root.add(ribL, ribR);
    }
    this._addPuddle(cx, cz - 8, 3.6, 7.0, 0.03);
    this._addPuddle(cx + 1, cz + 14, 3.2, 6.0, 0.03);
  }

  _buildCriminalHideout(cx, cz, w, d, h, rand) {
    // Fortified Black Mask warehouse compound with open courtyard, vantage gargoyles,
    // environmental security laser puzzle (2 junction boxes), destructibles & Batcomputer terminal!
    const wallH = 6.2;
    const wallT = 1.2;

    // Courtyard concrete slab
    const yard = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2, d), this.matSidewalk);
    yard.position.set(cx, 0.1, cz);
    yard.receiveShadow = true;
    this.root.add(yard);

    // Main Warehouse Building along the back (South/East side of compound)
    const whW = w * 0.88;
    const whD = 14;
    const whZ = cz + d * 0.5 - whD * 0.5 - 1.5;
    this._createBuilding(cx, whZ, whW, whD, h, 'industrial', rand, false);
    this._addNeonSign('FALCONE DOCKS 04', 'RESTRICTED COMPOUND', '#ff4538', cx, h - 2.4, whZ - whD * 0.5 - 0.25, Math.PI, 12.5, 2.8);

    // Overhead skylight steel vantage girders above the courtyard (perfect predator stealth perches!)
    for (const gz of [cz - 8, cz + 1]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(w - 2, 0.65, 1.3), this.matDarkSteel);
      beam.position.set(cx, h - 1.5, gz);
      beam.castShadow = true;
      this.root.add(beam);
      this._addCollider(cx - (w - 2) * 0.5, cx + (w - 2) * 0.5, h - 1.9, h - 1.15, gz - 0.7, gz + 0.7, { climbable: false, tag: 'rafter' });
      this.addGrapplePoint(cx - 8, h - 1.0, gz, cx - 8, h - 1.1, gz, 'VANTAGE RAFTER');
      this.addGrapplePoint(cx + 8, h - 1.0, gz, cx + 8, h - 1.1, gz, 'VANTAGE RAFTER');
    }

    // Perimeter compound walls (North entry gap wide enough to enter or glide over)
    const buildWall = (x, z, ww, dd) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, wallH, dd), this.matTunnel);
      m.position.set(x, wallH * 0.5, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.root.add(m);
      this._addCollider(x - ww * 0.5, x + ww * 0.5, 0, wallH, z - dd * 0.5, z + dd * 0.5, { climbable: true });
    };
    buildWall(cx - w * 0.5, cz, wallT, d); // West wall
    buildWall(cx + w * 0.5, cz, wallT, d); // East wall
    buildWall(cx - w * 0.32, cz - d * 0.5, w * 0.36, wallT); // North-West wall
    buildWall(cx + w * 0.32, cz - d * 0.5, w * 0.36, wallT); // North-East wall

    // Watchtower posts at compound front corners
    for (const side of [-1, 1]) {
      const px = cx + side * (w * 0.48);
      const pz = cz - d * 0.48;
      const post = new THREE.Mesh(new THREE.BoxGeometry(2.6, 11, 2.6), this.matDarkSteel);
      post.position.set(px, 5.5, pz);
      this.root.add(post);
      this._addCollider(px - 1.3, px + 1.3, 0, 11, pz - 1.3, pz + 1.3, { climbable: true });
      this.addGrapplePoint(px, 11.4, pz, px, 11.05, pz, 'WATCHTOWER');
    }

    // Inner Batcomputer Vault Alcove gated by Red Security Lasers (Environmental Puzzle!)
    const vaultCenter = new THREE.Vector3(cx, 0.2, whZ - whD * 0.5 - 3.6);
    const alcoveL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 4.4, 5.6), this.matDarkSteel);
    alcoveL.position.set(vaultCenter.x - 4.4, 2.2, vaultCenter.z);
    const alcoveR = alcoveL.clone();
    alcoveR.position.x = vaultCenter.x + 4.4;
    const alcoveTop = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.7, 5.6), this.matDarkSteel);
    alcoveTop.position.set(vaultCenter.x, 4.6, vaultCenter.z);
    this.root.add(alcoveL, alcoveR, alcoveTop);
    this._addCollider(vaultCenter.x - 4.85, vaultCenter.x - 3.95, 0, 4.8, vaultCenter.z - 2.8, vaultCenter.z + 2.8, { climbable: false });
    this._addCollider(vaultCenter.x + 3.95, vaultCenter.x + 4.85, 0, 4.8, vaultCenter.z - 2.8, vaultCenter.z + 2.8, { climbable: false });
    this._addCollider(vaultCenter.x - 4.85, vaultCenter.x + 4.85, 4.2, 5.0, vaultCenter.z - 2.8, vaultCenter.z + 2.8, { climbable: false });

    // Glowing red laser barrier across the vault front until both power junctions are disabled
    for (let ly = 0.9; ly <= 3.7; ly += 0.7) {
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 8.0, 8),
        new THREE.MeshBasicMaterial({ color: 0xff2238 })
      );
      beam.rotation.z = Math.PI / 2;
      beam.position.set(vaultCenter.x, ly, vaultCenter.z - 2.5);
      this.root.add(beam);
      this.securityLasers.push(beam);
    }
    this.securityGateCollider = this._addCollider(
      vaultCenter.x - 4.0, vaultCenter.x + 4.0, 0, 4.4,
      vaultCenter.z - 2.9, vaultCenter.z - 2.1,
      { climbable: false, tag: 'security_laser' }
    );

    // Encrypted Batcomputer Server Terminal inside the alcove
    const termGroup = new THREE.Group();
    termGroup.position.set(vaultCenter.x, 0.2, vaultCenter.z + 1.0);
    const desk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.15, 1.2), this.matDarkSteel);
    desk.position.y = 0.575;
    const screenMat = new THREE.MeshStandardMaterial({
      map: this.textures.getBatcomputerTexture(),
      emissive: new THREE.Color(0x58d5ff),
      emissiveMap: this.textures.getBatcomputerTexture(),
      emissiveIntensity: 1.7,
      roughness: 0.15,
    });
    const screen = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.45, 0.14), screenMat);
    screen.position.set(0, 1.95, 0.15);
    const termLight = new THREE.PointLight(0x48caff, 10, 14);
    termLight.position.set(0, 2.2, -1.2);
    termGroup.add(desk, screen, termLight);
    this.root.add(termGroup);

    this.interactables.push({
      id: 'hideout_terminal',
      type: 'terminal',
      pos: new THREE.Vector3(vaultCenter.x, 1.6, vaultCenter.z - 0.5),
      label: '[E] HACK ENCRYPTED SERVER TERMINAL',
      active: false, // Unlocked once security junctions are disabled
      completed: false,
      mesh: termGroup,
    });

    // Two Security Power Junction Boxes (Environmental Puzzle: hit with Batarang [Q] or press [E]!)
    const junctionCoords = [
      { id: 'junction_west', x: cx - w * 0.45, y: 2.4, z: cz - 4 },
      { id: 'junction_east', x: cx + w * 0.45, y: 2.4, z: cz - 2 },
    ];
    for (const jc of junctionCoords) {
      const boxGroup = new THREE.Group();
      boxGroup.position.set(jc.x, jc.y, jc.z);
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.65), this.matDarkSteel);
      const coreMat = new THREE.MeshStandardMaterial({
        color: 0xffc038,
        emissive: new THREE.Color(0xffaa18),
        emissiveIntensity: 2.6,
        roughness: 0.25,
      });
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.85, 0.72), coreMat);
      const jLight = new THREE.PointLight(0xffaa22, 8, 12);
      const detBox = new THREE.Mesh(
        new THREE.BoxGeometry(1.25, 1.65, 0.95),
        new THREE.MeshBasicMaterial({ color: 0xffd23f, wireframe: true, transparent: true, opacity: 0 })
      );
      boxGroup.add(chassis, core, jLight, detBox);
      this.root.add(boxGroup);
      this.detectiveHighlights.push({ mesh: detBox, baseOpacity: 0, detOpacity: 0.95, color: 0xffd23f });

      // Conduit line from junction box to security laser vault (visible in Detective Vision)
      const cCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(jc.x, jc.y, jc.z),
        new THREE.Vector3(jc.x, 0.35, jc.z + 2),
        new THREE.Vector3(vaultCenter.x + (jc.x < cx ? -4 : 4), 0.35, vaultCenter.z - 2.5),
      ]);
      const conduit = new THREE.Mesh(
        new THREE.TubeGeometry(cCurve, 20, 0.1, 6, false),
        new THREE.MeshBasicMaterial({ color: 0xffc438, transparent: true, opacity: 0.18 })
      );
      this.root.add(conduit);
      this.detectiveHighlights.push({ mesh: conduit, baseOpacity: 0.18, detOpacity: 0.98, color: 0xffc438 });

      this.interactables.push({
        id: jc.id,
        type: 'junction',
        pos: new THREE.Vector3(jc.x, jc.y, jc.z),
        label: '[E] SABOTAGE POWER JUNCTION (OR HIT WITH BATARANG [Q])',
        active: true,
        completed: false,
        mesh: boxGroup,
        coreMat,
        light: jLight,
        conduit,
      });
    }

    // Courtyard lighting, destructible supply crates & explosive barrels for tactical combat!
    const yardLight = new THREE.PointLight(0xffb45c, 16, 36, 1.4);
    yardLight.position.set(cx, 11, cz - 4);
    this.root.add(yardLight);

    this._addDestructible('barrel', cx - 7, 0.2, cz - 7);
    this._addDestructible('barrel', cx + 8, 0.2, cz - 5);
    this._addDestructible('barrel', cx + 1, 0.2, cz - 11);
    this._addDestructible('crate', cx - 11, 0.2, cz + 1);
    this._addDestructible('crate', cx - 9.8, 0.2, cz + 1.2);
    this._addDestructible('crate', cx + 10, 0.2, cz + 2);
    this._addDestructible('crate', cx - 4, 0.2, cz - 12);
  }

  disablePowerJunction(interactable) {
    if (!interactable || interactable.completed) return false;
    interactable.completed = true;
    interactable.active = false;
    interactable.coreMat.emissive.setHex(0x111518);
    interactable.coreMat.emissiveIntensity = 0.1;
    interactable.coreMat.color.setHex(0x283038);
    if (interactable.light) interactable.light.intensity = 0;
    if (interactable.conduit) interactable.conduit.material.color.setHex(0x224455);

    // Spark burst
    for (let i = 0; i < 10; i++) {
      const spark = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.12, 0.12),
        new THREE.MeshBasicMaterial({ color: 0xffd24c })
      );
      spark.position.copy(interactable.pos);
      this.root.add(spark);
      this.debris.push({
        mesh: spark,
        vel: new THREE.Vector3((Math.random() - 0.5) * 9, 2 + Math.random() * 6, (Math.random() - 0.5) * 9),
        rotVel: new THREE.Vector3(6, 6, 6),
        life: 0.9,
      });
    }

    this.junctionsDisabled++;
    if (this.junctionsDisabled >= this.totalJunctions) {
      // Shut down red laser security barrier & unlock Batcomputer terminal!
      for (const b of this.securityLasers) b.visible = false;
      if (this.securityGateCollider) this.securityGateCollider.active = false;
      const term = this.interactables.find(it => it.id === 'hideout_terminal');
      if (term) term.active = true;
    }

    if (this.onJunctionDisabled) {
      this.onJunctionDisabled(this.junctionsDisabled, this.totalJunctions);
    }
    return true;
  }

  _spawnPoliceCruiser(x, z, rotY) {
    const car = this._createVehicleMesh('police');
    car.position.set(x, 0, z);
    car.rotation.y = rotY;
    this.root.add(car);
    this._addCollider(x - 1.3, x + 1.3, 0, 1.6, z - 2.3, z + 2.3, { climbable: false, tag: 'vehicle' });

    const sirenLight = new THREE.PointLight(0x2266ff, 12, 18, 1.6);
    sirenLight.position.set(x, 2.4, z);
    this.root.add(sirenLight);
    this.animatedLights.push({ type: 'siren', light: sirenLight, phase: Math.random() * 6.28 });
  }

  _buildProceduralCityGrid() {
    const rand = seededRandom(2026);
    const landmarks = Object.values(CONFIG.LANDMARKS);
    const isNearLandmark = (x, z, pad = 26) => {
      // Keep main road corridors clear
      if (Math.abs(x) < 10 || Math.abs(z) < 10) return true;
      if (Math.abs(x - (-42)) < 14 && z > -2 && z < 84) return true; // Underground tunnel path
      if (Math.abs(x) < 18 && z > -106 && z < -34) return true; // Wayne Tower + mid-rise sightline
      for (const lm of landmarks) {
        const rx = (lm.width || 24) * 0.5 + pad;
        const rz = (lm.depth || 24) * 0.5 + pad;
        if (Math.abs(x - lm.x) < rx && Math.abs(z - lm.z) < rz) return true;
      }
      return false;
    };

    const neonCatalog = [
      ['ICEBERG LOUNGE', 'VIP NIGHTCLUB', '#45d0ff'],
      ['GOTHAM HOTEL', 'GRAND SUITES', '#f5b342'],
      ['KORD INDUSTRIES', 'TECH DIVISION', '#56ff9a'],
      ['SIRE CLUB', 'OPEN LATE', '#ff4c8b'],
      ['ARKHAM TRANSIT', 'EAST LINE', '#ff903b'],
      ['ELLIOTT HOSPITAL', 'EMERGENCY', '#ff4252'],
    ];
    let neonIdx = 0;

    // Grid blocks spanning playable Gotham (stop north of Z = 96 so the Beach & Ocean open cleanly!)
    for (let gx = -170; gx <= 170; gx += 42) {
      for (let gz = -170; gz <= 96; gz += 42) {
        if (isNearLandmark(gx, gz, 14)) continue;

        const w = 18 + rand() * 12;
        const d = 18 + rand() * 12;
        const distCenter = Math.hypot(gx, gz);
        const baseH = distCenter < 95 ? (22 + rand() * 38) : (26 + rand() * 52);
        const variants = ['gothic', 'skyscraper', 'gothic', 'industrial'];
        const variant = variants[Math.floor(rand() * variants.length)];

        // Raised sidewalk apron beneath each city block
        const apron = new THREE.Mesh(new THREE.BoxGeometry(w + 5, 0.28, d + 5), this.matSidewalk);
        apron.position.set(gx, 0.14, gz);
        apron.receiveShadow = true;
        this.root.add(apron);

        this._createBuilding(gx, gz, w, d, baseH, variant, rand);

        // Add glowing Gotham neon sign to select midtown faces
        if (rand() > 0.62 && neonIdx < 22) {
          const [t, sub, col] = neonCatalog[neonIdx % neonCatalog.length];
          neonIdx++;
          const faceSouth = gz < 0;
          this._addNeonSign(
            t, sub, col,
            gx,
            7 + rand() * 8,
            gz + (faceSouth ? d * 0.5 + 0.22 : -d * 0.5 - 0.22),
            faceSouth ? 0 : Math.PI,
            8.2, 2.4
          );
        }
      }
    }
  }

  _buildOuterSkyline() {
    // Distant silhouetted gothic mega-skyscrapers framing Gotham's massive skyline
    const rand = seededRandom(9001);
    const radiusMin = 218;
    const radiusMax = 305;
    for (let i = 0; i < 42; i++) {
      const angle = (i / 42) * Math.PI * 2 + (rand() - 0.5) * 0.08;
      const dist = radiusMin + rand() * (radiusMax - radiusMin);
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;
      // Leave the entire southern Atlantic Ocean horizon unobstructed!
      if (z > 98) continue;
      const w = 24 + rand() * 26;
      const d = 24 + rand() * 26;
      const h = 65 + rand() * 115;
      const mat = this.facadeMats[i % 2 === 0 ? 'skyscraper' : 'gothic'][i % 3];
      const tower = new THREE.Mesh(this._makeTiledBoxGeo(w, h, d, 18, 24), mat);
      tower.position.set(x, h * 0.5, z);
      this.root.add(tower);
    }
  }

  _buildStreetlampsAndProps() {
    const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 7.6, 8);
    const armGeo = new THREE.BoxGeometry(2.2, 0.16, 0.16);
    const bulbGeo = new THREE.BoxGeometry(0.75, 0.18, 0.36);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd28a });
    const coneGeo = new THREE.ConeGeometry(3.8, 7.4, 16, 1, true);
    const coneMat = createVolumetricBeamMaterial(0xffb85c, 0.16);

    const lampPositions = [];
    for (let z = -150; z <= 104; z += 36) {
      lampPositions.push({ x: -8.5, z, side: 1 });
      lampPositions.push({ x: 8.5, z, side: -1 });
    }
    for (let x = -150; x <= 150; x += 36) {
      if (Math.abs(x) < 16) continue;
      lampPositions.push({ x, z: -8.5, side: 1, rot: Math.PI / 2 });
      lampPositions.push({ x, z: 8.5, side: -1, rot: Math.PI / 2 });
    }

    let pointLightCount = 0;
    for (const lp of lampPositions) {
      const g = new THREE.Group();
      g.position.set(lp.x, 0, lp.z);
      if (lp.rot) g.rotation.y = lp.rot;

      const pole = new THREE.Mesh(poleGeo, this.matDarkSteel);
      pole.position.y = 3.8;
      const arm = new THREE.Mesh(armGeo, this.matDarkSteel);
      arm.position.set(lp.side * 1.0, 7.5, 0);
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.set(lp.side * 1.85, 7.36, 0);
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(lp.side * 1.85, 3.65, 0);
      g.add(pole, arm, bulb, cone);

      // Place real PointLights on central lamps for real-time wet-puddle specular reflections!
      if (Math.hypot(lp.x, lp.z) < 105 && pointLightCount < 14) {
        const pl = new THREE.PointLight(0xffb454, 14, 24, 1.7);
        pl.position.set(lp.side * 1.85, 7.0, 0);
        g.add(pl);
        pointLightCount++;
      }
      this.root.add(g);
    }
  }

  _createVehicleMesh(style = 'sedan') {
    const g = new THREE.Group();
    const colors = {
      sedan: 0x1b222d,
      taxi: 0xc2931e,
      police: 0x141a24,
      van: 0x2a2e36,
    };
    const bodyMat = new THREE.MeshStandardMaterial({
      color: colors[style] || 0x1b222d,
      roughness: 0.24,
      metalness: 0.65,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0a1420,
      roughness: 0.08,
      metalness: 0.9,
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.72, 4.4), bodyMat);
    chassis.position.y = 0.65;
    chassis.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.62, 2.2), glassMat);
    cabin.position.set(0, 1.28, -0.15);
    g.add(chassis, cabin);

    // Police lightbar or taxi top sign
    if (style === 'police') {
      const barR = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.25), new THREE.MeshBasicMaterial({ color: 0xff2233 }));
      barR.position.set(-0.32, 1.66, -0.1);
      const barB = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.25), new THREE.MeshBasicMaterial({ color: 0x2288ff }));
      barB.position.set(0.32, 1.66, -0.1);
      g.add(barR, barB);
    } else if (style === 'taxi') {
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.18, 0.24), new THREE.MeshBasicMaterial({ color: 0xffd24c }));
      sign.position.set(0, 1.66, -0.1);
      g.add(sign);
    }

    // Emissive Headlights + Taillights
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff2cf });
    const tlMat = new THREE.MeshBasicMaterial({ color: 0xff2228 });
    for (const sx of [-0.68, 0.68]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.1), hlMat);
      hl.position.set(sx, 0.68, 2.21);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.1), tlMat);
      tl.position.set(sx, 0.68, -2.21);
      g.add(hl, tl);

      // Subtle volumetric headlight beam on ground
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(1.1, 6.5, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xffe8b8,
          transparent: true,
          opacity: 0.06,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      beam.rotation.x = -Math.PI / 2;
      beam.position.set(sx, 0.62, 5.4);
      g.add(beam);
    }

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0c0e12, roughness: 0.85 });
    for (const sx of [-1.0, 1.0]) {
      for (const sz of [-1.35, 1.35]) {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(sx, 0.36, sz);
        g.add(w);
      }
    }
    return g;
  }

  _buildTraffic() {
    const styles = ['sedan', 'taxi', 'police', 'sedan', 'van'];
    const lanes = [
      { axis: 'z', fixed: -3.2, dir: 1, min: -185, max: 100 },
      { axis: 'z', fixed: 3.2, dir: -1, min: -185, max: 100 },
      { axis: 'x', fixed: -3.2, dir: 1, min: -185, max: 185 },
      { axis: 'x', fixed: 3.2, dir: -1, min: -185, max: 185 },
      { axis: 'x', fixed: 104.0, dir: 1, min: -170, max: 170 }, // Waterfront Beach Promenade lane!
    ];

    let idx = 0;
    for (const lane of lanes) {
      for (let i = 0; i < 4; i++) {
        const style = styles[idx % styles.length];
        idx++;
        const mesh = this._createVehicleMesh(style);
        const t = lane.min + ((i + 0.5) / 4) * (lane.max - lane.min);
        if (lane.axis === 'z') {
          mesh.position.set(lane.fixed, 0, t);
          mesh.rotation.y = lane.dir > 0 ? 0 : Math.PI;
        } else {
          mesh.position.set(t, 0, lane.fixed);
          mesh.rotation.y = lane.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
        this.root.add(mesh);
        this.trafficVehicles.push({
          mesh,
          lane,
          speed: 9.5 + (idx % 4) * 2.2,
        });
      }
    }
  }

  /**
   * Immersive living-city elements:
   * - Patrolling GCPD Police Helicopter with spinning rotors & sweeping Fresnel searchlight
   * - Gotham Elevated Monorail Train gliding across Midtown
   * - Rising volumetric steam plumes from Crime Alley grates & Ace Chemicals smokestacks
   * - Twin sweeping Gotham skyline searchlights cutting into the storm clouds
   */
  _buildLivingGothamFX() {
    // 1. Patrolling GCPD Police Helicopter
    const chopper = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x141b26, roughness: 0.35, metalness: 0.65 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x162b42, roughness: 0.1, metalness: 0.9 });

    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.75, 5.4), hullMat);
    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.25, 2.2), glassMat);
    cockpit.position.set(0, 0.1, 2.4);
    const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 5.6), hullMat);
    tailBoom.position.set(0, 0.28, -4.8);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.8, 0.95), hullMat);
    tailFin.position.set(0, 0.9, -7.4);

    // Spinning Main & Tail Rotors
    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 1.15, 0.2);
    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.08, 0.32), this.matDarkSteel);
    const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 9.6), this.matDarkSteel);
    mainRotor.add(bladeA, bladeB);

    const tailRotor = new THREE.Group();
    tailRotor.position.set(0.28, 0.95, -7.4);
    const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.8, 0.2), this.matDarkSteel);
    tailRotor.add(tBlade);

    // Aviation strobe + Fresnel volumetric searchlight beam sweeping down across Gotham!
    const strobe = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2838 }));
    strobe.position.set(0, 1.85, -7.4);
    const sirenLight = new THREE.PointLight(0x3888ff, 12, 24);
    sirenLight.position.set(0, -1.0, 0.8);

    const beamGeo = new THREE.ConeGeometry(8.5, 58, 20, 1, true);
    beamGeo.translate(0, -29, 0);
    const beamMat = createVolumetricBeamMaterial(0xd8ecff, 0.26);
    const searchBeam = new THREE.Mesh(beamGeo, beamMat);
    searchBeam.position.set(0, -0.85, 2.6);
    searchBeam.rotation.x = -0.35;

    chopper.add(fuselage, cockpit, tailBoom, tailFin, mainRotor, tailRotor, strobe, sirenLight, searchBeam);
    chopper.position.set(0, 56, -20);
    this.root.add(chopper);
    this.policeChopper = { group: chopper, mainRotor, tailRotor, searchBeam, beamMat, strobe, sirenLight, angle: 0.4 };

    // 2. Gotham Elevated Monorail Viaduct & Gliding Illuminated Sky-Train (Z = 24 corridor!)
    const trackY = 12.2;
    const trackZ = 24;
    const trackBeam = new THREE.Mesh(new THREE.BoxGeometry(310, 1.1, 3.4), this.matDarkSteel);
    trackBeam.position.set(0, trackY - 0.65, trackZ);
    this.root.add(trackBeam);
    for (let px = -140; px <= 140; px += 28) {
      if (Math.abs(px) < 12) continue; // Keep central road open
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.5, trackY - 0.8, 1.8), this.matStone);
      pillar.position.set(px, (trackY - 0.8) * 0.5, trackZ);
      this.root.add(pillar);
    }
    this.addGrapplePoint(0, trackY + 0.5, trackZ, 0, trackY + 0.2, trackZ, 'MONORAIL VIADUCT');
    this.addGrapplePoint(42, trackY + 0.5, trackZ, 42, trackY + 0.2, trackZ, 'MONORAIL VIADUCT');

    const train = new THREE.Group();
    const carMat = new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.3, metalness: 0.72 });
    const winMat = new THREE.MeshBasicMaterial({ color: 0xffd278 });
    for (let c = 0; c < 3; c++) {
      const car = new THREE.Mesh(new THREE.BoxGeometry(11.5, 2.8, 2.7), carMat);
      car.position.set(c * 12.4, 1.5, 0);
      const winStrip = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.9, 2.78), winMat);
      winStrip.position.set(c * 12.4, 1.85, 0);
      train.add(car, winStrip);
    }
    const trainHead = new THREE.PointLight(0x6ad8ff, 14, 24);
    trainHead.position.set(32, 1.6, 0);
    train.add(trainHead);
    train.position.set(-140, trackY, trackZ);
    this.root.add(train);
    this.monorailTrain = { group: train, x: -140, speed: 24 };

    // 3. Rising Steaming Alley Grates & Ace Chemicals Smokestack Steam Plumes
    const puffTex = this.textures.getFogPuffTexture();
    const ace = CONFIG.LANDMARKS.ACE_FACTORY;
    const ca = CONFIG.LANDMARKS.CRIME_ALLEY;
    const ventSources = [
      { x: ca.x - 4.2, y: 0.4, z: ca.z - 2, maxH: 7.5, scale: 4.5, tint: 0x6ea6d8 },
      { x: ca.x + 3.8, y: 0.4, z: ca.z + 5, maxH: 6.5, scale: 4.2, tint: 0xd8a872 },
      { x: ace.x - 9,  y: ace.height + 26, z: ace.z - 6, maxH: 22, scale: 12.5, tint: 0x64b882 },
      { x: ace.x + 9,  y: ace.height + 26, z: ace.z - 6, maxH: 22, scale: 12.5, tint: 0x64b882 },
    ];
    for (const vs of ventSources) {
      for (let k = 0; k < 5; k++) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({
          map: puffTex,
          color: vs.tint,
          transparent: true,
          opacity: 0.22,
          depthWrite: false,
        }));
        this.root.add(sp);
        this.steamPlumes.push({
          sprite: sp,
          origin: new THREE.Vector3(vs.x, vs.y, vs.z),
          maxH: vs.maxH,
          baseScale: vs.scale,
          age: k / 5,
          speed: 0.22 + (k % 3) * 0.05,
        });
      }
    }

    // 4. Twin Distant Skyline Searchlights sweeping across the storm sky
    const slCoords = [
      { x: 64, y: 26, z: -64, col: 0x8cc4ff },
      { x: -72, y: 24, z: 54, col: 0xffd28a },
    ];
    for (const sl of slCoords) {
      const geo = new THREE.ConeGeometry(14, 150, 18, 1, true);
      geo.translate(0, 75, 0);
      const mat = createVolumetricBeamMaterial(sl.col, 0.14);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(sl.x, sl.y, sl.z);
      this.root.add(mesh);
      this.skySearchlights.push({ mesh, mat, phase: sl.x * 0.1 });
    }
  }

  // ===========================================================================
  // SPATIAL COLLISION & QUERY HELPERS
  // ===========================================================================

  getGroundHeight(x, z, maxY = 120) {
    let bestY = (this.beachOcean && z > this.beachOcean.COAST_START_Z)
      ? this.beachOcean.getTerrainHeight(x, z)
      : 0;
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (!c.active) continue;
      if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) {
        if (c.maxY <= maxY + 0.45 && c.maxY > bestY) {
          bestY = c.maxY;
        }
      }
    }
    return bestY;
  }

  resolvePlayerCollision(pos, radius, height) {
    let climbCandidate = null;

    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (!c.active) continue;

      // Vertical overlap check (skip colliders strictly above or below player)
      if (pos.y + height <= c.minY + 0.08 || pos.y >= c.maxY - 0.12) continue;

      const closestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      // Also detect nearby climbable surface within 0.35m for wall-climbing
      if (c.climbable && distSq < (radius + 0.35) * (radius + 0.35) && c.maxY > pos.y + 1.1) {
        const dist = Math.sqrt(distSq) || 0.001;
        climbCandidate = {
          normal: new THREE.Vector3(dx / dist, 0, dz / dist),
          ledgeTopY: c.maxY,
          collider: c,
        };
      }

      if (distSq < radius * radius) {
        if (distSq > 0.00001) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          pos.x += (dx / dist) * overlap;
          pos.z += (dz / dist) * overlap;
        } else {
          // Inside AABB fallback: push out along nearest edge
          const dLeft = Math.abs(pos.x - c.minX);
          const dRight = Math.abs(c.maxX - pos.x);
          const dFront = Math.abs(pos.z - c.minZ);
          const dBack = Math.abs(c.maxZ - pos.z);
          const m = Math.min(dLeft, dRight, dFront, dBack);
          if (m === dLeft) pos.x = c.minX - radius;
          else if (m === dRight) pos.x = c.maxX + radius;
          else if (m === dFront) pos.z = c.minZ - radius;
          else pos.z = c.maxZ + radius;
        }
      }
    }

    // Clamp to outer Gotham boundaries (extend south to Z = 258 for Ocean swimming!)
    const lim = CONFIG.HALF_WORLD - 28;
    pos.x = THREE.MathUtils.clamp(pos.x, -lim, lim);
    pos.z = THREE.MathUtils.clamp(pos.z, -lim, 258);

    return climbCandidate;
  }

  /**
   * Fast slab ray-AABB intersection for camera collision & line-of-sight.
   */
  raycastWorld(origin, dir, maxDist = 100) {
    let closest = maxDist;
    let hit = false;

    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (!c.active) continue;

      let tmin = 0;
      let tmax = closest;

      // X slab
      if (Math.abs(dir.x) < 1e-6) {
        if (origin.x < c.minX || origin.x > c.maxX) continue;
      } else {
        const inv = 1 / dir.x;
        let t1 = (c.minX - origin.x) * inv;
        let t2 = (c.maxX - origin.x) * inv;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      // Y slab
      if (Math.abs(dir.y) < 1e-6) {
        if (origin.y < c.minY || origin.y > c.maxY) continue;
      } else {
        const inv = 1 / dir.y;
        let t1 = (c.minY - origin.y) * inv;
        let t2 = (c.maxY - origin.y) * inv;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      // Z slab
      if (Math.abs(dir.z) < 1e-6) {
        if (origin.z < c.minZ || origin.z > c.maxZ) continue;
      } else {
        const inv = 1 / dir.z;
        let t1 = (c.minZ - origin.z) * inv;
        let t2 = (c.maxZ - origin.z) * inv;
        if (t1 > t2) [t1, t2] = [t2, t1];
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }

      if (tmin > 0.05 && tmin < closest) {
        closest = tmin;
        hit = true;
      }
    }

    return hit ? closest : null;
  }

  getDistrictName(pos) {
    if (Math.hypot(pos.x - (-114), pos.z - 122) < 18) return 'Secret Batcave';
    if (pos.z > 180 && pos.y < -2.6) return 'Sunken Atlantis';
    if (pos.z > 186) return 'Atlantic Ocean';
    if (pos.z > 114 && Math.abs(pos.x) < 9 && pos.y > 0.4) return 'Gotham Pier';
    if (Math.hypot(pos.x - (-86), pos.z - 156) < 26) return 'Gotham Lighthouse';
    if (pos.z > 114) return 'Gotham Bay Beach';
    for (const key of Object.keys(CONFIG.LANDMARKS)) {
      const lm = CONFIG.LANDMARKS[key];
      if (Math.hypot(pos.x - lm.x, pos.z - lm.z) < Math.max(lm.width, lm.depth) * 0.95 + 16) {
        return lm.name;
      }
    }
    if (pos.y > 38) return 'Gotham Skyline';
    return 'Midtown Gotham';
  }

  update(dt, time, playerPos, detectiveAmount) {
    // Update Detective Vision highlight overlays
    for (let i = 0; i < this.detectiveHighlights.length; i++) {
      const h = this.detectiveHighlights[i];
      h.mesh.material.opacity = THREE.MathUtils.lerp(h.baseOpacity, h.detOpacity, detectiveAmount);
    }

    // Subtle neon flicker
    for (let i = 0; i < this.neonSigns.length; i++) {
      const n = this.neonSigns[i];
      const f = Math.sin(time * 18 + n.phase) > 0.96 ? 0.55 : 1.0;
      n.mat.emissiveIntensity = n.baseIntensity * f;
    }

    // Animated police sirens, rooftop beacons & flickering tunnel lights
    for (let i = 0; i < this.animatedLights.length; i++) {
      const a = this.animatedLights[i];
      if (a.type === 'blink') {
        a.mesh.visible = Math.sin(time * 2.8 + a.phase) > 0.2;
      } else if (a.type === 'siren') {
        const red = Math.sin(time * 10 + a.phase) > 0;
        a.light.color.setHex(red ? 0xff2238 : 0x2277ff);
      } else if (a.type === 'flicker') {
        a.light.intensity = a.baseIntensity * (Math.sin(time * 24 + a.phase) > 0.92 ? 0.25 : 1.0);
      }
    }

    // Update autonomous Gotham traffic (slows down smoothly near Batman)
    for (let i = 0; i < this.trafficVehicles.length; i++) {
      const v = this.trafficVehicles[i];
      const distToBat = v.mesh.position.distanceTo(playerPos);
      const speedMult = (distToBat < 8.5 && playerPos.y < 2.2) ? 0.08 : 1.0;
      const move = v.speed * speedMult * dt * v.lane.dir;
      if (v.lane.axis === 'z') {
        v.mesh.position.z += move;
        if (v.mesh.position.z > v.lane.max) v.mesh.position.z = v.lane.min;
        if (v.mesh.position.z < v.lane.min) v.mesh.position.z = v.lane.max;
      } else {
        v.mesh.position.x += move;
        if (v.mesh.position.x > v.lane.max) v.mesh.position.x = v.lane.min;
        if (v.mesh.position.x < v.lane.min) v.mesh.position.x = v.lane.max;
      }
    }

    // Update Living Gotham FX: GCPD Helicopter, Elevated Monorail, Steam Plumes & Sky Searchlights
    if (this.policeChopper) {
      const hc = this.policeChopper;
      hc.angle += dt * 0.19;
      const rad = 76;
      const nx = Math.cos(hc.angle) * rad;
      const nz = Math.sin(hc.angle) * rad + 8;
      hc.group.position.set(nx, 56 + Math.sin(time * 0.9) * 2.2, nz);
      hc.group.rotation.y = -hc.angle;
      hc.group.rotation.z = 0.12;
      hc.mainRotor.rotation.y += dt * 26;
      hc.tailRotor.rotation.x += dt * 36;
      hc.searchBeam.rotation.z = Math.sin(time * 0.85) * 0.28;
      hc.beamMat.uniforms.uTime.value = time;
      hc.strobe.visible = Math.sin(time * 6.5) > 0.35;
      hc.sirenLight.color.setHex(Math.sin(time * 9) > 0 ? 0xff2838 : 0x2888ff);
    }

    if (this.monorailTrain) {
      const tr = this.monorailTrain;
      tr.x += tr.speed * dt;
      if (tr.x > 165) tr.x = -195;
      tr.group.position.x = tr.x;
    }

    for (let i = 0; i < this.steamPlumes.length; i++) {
      const p = this.steamPlumes[i];
      p.age = (p.age + dt * p.speed) % 1.0;
      p.sprite.position.set(
        p.origin.x + Math.sin(time * 0.9 + i) * p.age * 2.8,
        p.origin.y + p.age * p.maxH,
        p.origin.z + Math.cos(time * 0.7 + i) * p.age * 1.8
      );
      const sc = p.baseScale * (0.45 + p.age * 1.35);
      p.sprite.scale.set(sc, sc * 0.85, 1);
      p.sprite.material.opacity = Math.sin(p.age * Math.PI) * 0.26 * (1 - detectiveAmount * 0.7);
    }

    for (let i = 0; i < this.skySearchlights.length; i++) {
      const sl = this.skySearchlights[i];
      sl.mesh.rotation.z = Math.sin(time * 0.32 + sl.phase) * 0.42;
      sl.mesh.rotation.x = Math.cos(time * 0.24 + sl.phase) * 0.26;
      sl.mat.uniforms.uTime.value = time;
    }

    // Update physical debris & explosion flashes
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.root.remove(d.mesh);
        if (d.light) this.root.remove(d.light);
        this.debris.splice(i, 1);
        continue;
      }
      if (d.isExplosion) {
        const p = 1 - d.life / d.maxLife;
        const s = 1 + p * 4.8;
        d.mesh.scale.setScalar(s);
        d.mesh.material.opacity = (1 - p) * 0.85;
        if (d.light) d.light.intensity = (1 - p) * 26;
      } else {
        d.vel.y += CONFIG.GRAVITY * dt;
        d.mesh.position.addScaledVector(d.vel, dt);
        d.mesh.rotation.x += d.rotVel.x * dt;
        d.mesh.rotation.y += d.rotVel.y * dt;
        d.mesh.rotation.z += d.rotVel.z * dt;
        if (d.mesh.position.y < 0.12) {
          d.mesh.position.y = 0.12;
          d.vel.y *= -0.35;
          d.vel.x *= 0.72;
          d.vel.z *= 0.72;
        }
      }
    }
  }
}
