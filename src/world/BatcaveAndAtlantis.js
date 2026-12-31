import * as THREE from 'three';
import { createVolumetricBeamMaterial } from '../rendering/AtmosphereSystem.js';

/**
 * TWO HIDDEN EXPLORABLE WORLDS:
 * 1. SECRET BATCAVE (Carved into West Coastal Cliff at X = -114, Z = 128):
 *    - Cascading translucent Waterfall Veil entrance (drive Batmobile or walk straight through!)
 *    - Giant Triple-Screen Batcomputer Console + Holographic Gotham Globe ([E] Full Heal + 100% Super-Meter!)
 *    - Iconic 4.8m Giant Copper Penny, Illuminated Batsuit Display & Batmobile Turntable!
 * 2. UNDERWATER ATLANTIS RUINS (Beneath Gotham Bay Ocean at X = 24, Z = 216, Y = -5.5):
 *    - Sunken marble Atlantean Temple pillars, glowing aqua runic archway & caustic light beams
 *    - Swaying bioluminescent kelp, coral clusters, 18 swimming reef fish & 2 patrolling reef sharks
 *    - Collectible Atlantean Trident Relic ([E] or swim close -> Poseidon's Blessing +35% DMG & Full Super!)
 */
export class BatcaveAndAtlantis {
  constructor(scene, city, beachOcean, audio, hud) {
    this.scene = scene;
    this.city = city;
    this.beachOcean = beachOcean;
    this.audio = audio;
    this.hud = hud;

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.batcavePos = new THREE.Vector3(-114, 0.05, 126);
    this.batcomputerPos = new THREE.Vector3(-114, 0.1, 114);
    this.atlantisPos = new THREE.Vector3(24, -4.8, 214);

    this.relicClaimed = false;
    this.relicGroup = null;
    this.holoGlobe = null;
    this.waterfallMat = null;
    this.fishList = [];
    this.sharks = [];
    this.kelpStalks = [];
    this.causticBeams = [];

    this._buildSecretBatcave();
    this._buildUnderwaterAtlantis();
  }

  _buildSecretBatcave() {
    const cx = this.batcavePos.x;
    const cz = this.batcavePos.z;
    const caveGroup = new THREE.Group();
    caveGroup.position.set(cx, 0, cz);

    const rockMat = new THREE.MeshStandardMaterial({ color: 0x1a2029, roughness: 0.88, metalness: 0.14 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x161c24, roughness: 0.32, metalness: 0.65 });
    const steelMat = this.city.matDarkSteel;

    // Flat reinforced Wayne-Tech cavern deck (X: -128..-100, Z: 106..138)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(28, 0.4, 32), floorMat);
    deck.position.set(0, -0.15, -4);
    deck.receiveShadow = true;
    caveGroup.add(deck);
    this.city._addCollider(cx - 14, cx + 14, -2, 0.06, cz - 20, cz + 12, { climbable: false, tag: 'batcave_floor' });

    // Sculpted Cavern Arch Vault Walls & Ceiling (leaving south entrance Z = +12 open behind waterfall!)
    const vaultGeo = new THREE.CylinderGeometry(14.5, 15.5, 32, 16, 1, true, 0, Math.PI);
    vaultGeo.rotateZ(Math.PI / 2);
    vaultGeo.rotateY(Math.PI / 2);
    const vault = new THREE.Mesh(vaultGeo, new THREE.MeshStandardMaterial({ color: 0x181e26, roughness: 0.92, side: THREE.DoubleSide }));
    vault.position.set(0, 0.2, -4);
    caveGroup.add(vault);

    // Back cavern rock wall
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(30, 15, 2.5), rockMat);
    backWall.position.set(0, 7.5, -20.5);
    caveGroup.add(backWall);
    this.city._addCollider(cx - 15, cx + 15, 0, 15, cz - 21.8, cz - 19.2, { climbable: false, tag: 'batcave_wall' });

    // Stalactites hanging dramatically from cave roof
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const stal = new THREE.Mesh(new THREE.ConeGeometry(0.45 + (i % 3) * 0.22, 2.4 + (i % 4) * 0.8, 6), rockMat);
      stal.rotation.x = Math.PI;
      stal.position.set(Math.cos(ang) * 8.5, 11.2 - Math.abs(Math.cos(ang)) * 2.4, -4 + Math.sin(ang) * 11);
      caveGroup.add(stal);
    }

    // SHIMMERING SECRET WATERFALL VEIL concealing the beach cavern entrance! (Walk/Drive right through!)
    this.waterfallMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float streak1 = sin(vUv.x * 46.0 + sin(vUv.y * 12.0 - uTime * 5.0)) * 0.5 + 0.5;
          float streak2 = sin(vUv.x * 22.0 - vUv.y * 18.0 + uTime * 6.5) * 0.5 + 0.5;
          float foam = smoothstep(0.0, 0.22, 1.0 - vUv.y) * (0.5 + 0.5 * streak1);
          vec3 col = mix(vec3(0.18, 0.56, 0.86), vec3(0.82, 0.96, 1.0), streak1 * 0.55 + streak2 * 0.35 + foam * 0.4);
          float alpha = (0.28 + streak1 * 0.26 + foam * 0.22) * smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const waterfall = new THREE.Mesh(new THREE.PlaneGeometry(16, 12), this.waterfallMat);
    waterfall.position.set(0, 5.8, 12.2);
    caveGroup.add(waterfall);

    // Subtle cliff sign beacon outside cave entrance
    this.city._addNeonSign('WAYNE CAVERN', 'RESTRICTED ACCESS', '#38d8ff', cx, 11.8, cz + 12.6, 0, 7.6, 1.6);

    // GIANT TRIPLE-SCREEN BATCOMPUTER COMMAND CENTER!
    const desk = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.15, 2.2), steelMat);
    desk.position.set(0, 0.58, -12.5);
    caveGroup.add(desk);

    const screenMat = new THREE.MeshStandardMaterial({
      color: 0x092438,
      emissive: new THREE.Color(0x28c8ff),
      emissiveIntensity: 1.85,
      roughness: 0.15,
      metalness: 0.3,
    });
    const mainScreen = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.2, 0.18), screenMat);
    mainScreen.position.set(0, 3.1, -13.4);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, 0.16), screenMat);
    wingL.position.set(-4.1, 2.9, -12.6); wingL.rotation.y = 0.42;
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, 0.16), screenMat);
    wingR.position.set(4.1, 2.9, -12.6); wingR.rotation.y = -0.42;
    caveGroup.add(mainScreen, wingL, wingR);

    // Rotating 3D Cyan Holographic Gotham Globe hovering above Batcomputer!
    this.holoGlobe = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.15, 1),
      new THREE.MeshBasicMaterial({ color: 0x4ae6ff, wireframe: true, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
    );
    this.holoGlobe.position.set(0, 2.5, -10.4);
    caveGroup.add(this.holoGlobe);

    // ICONIC BATCAVE GIANT PENNY (4.8m Copper Trophy!)
    const penny = new THREE.Mesh(
      new THREE.CylinderGeometry(2.4, 2.4, 0.36, 32),
      new THREE.MeshStandardMaterial({ color: 0xb86b38, roughness: 0.38, metalness: 0.82, envMapIntensity: 1.4 })
    );
    penny.rotation.z = Math.PI / 2;
    penny.rotation.y = 0.35;
    penny.position.set(-10.2, 2.45, -8.5);
    const pennyRim = new THREE.Mesh(
      new THREE.TorusGeometry(2.35, 0.12, 8, 32),
      new THREE.MeshStandardMaterial({ color: 0xd4854a, roughness: 0.3, metalness: 0.88 })
    );
    pennyRim.rotation.y = Math.PI / 2 + 0.35;
    pennyRim.position.copy(penny.position);
    caveGroup.add(penny, pennyRim);

    // Illuminated Batmobile Turntable Pad + Cave Atmospheric Lighting!
    const ttRing = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 4.65, 36).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x42d8ff, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    ttRing.position.set(0, 0.12, -1.5);
    const caveLightA = new THREE.PointLight(0x42c8ff, 20, 34, 1.4);
    caveLightA.position.set(0, 7.5, -10);
    const caveLightB = new THREE.PointLight(0xffb454, 14, 28, 1.5);
    caveLightB.position.set(-8, 5.5, -5);
    const caveLightC = new THREE.PointLight(0x3898ff, 16, 26, 1.5);
    caveLightC.position.set(6, 6.5, 4);
    caveGroup.add(ttRing, caveLightA, caveLightB, caveLightC);

    this.root.add(caveGroup);

    // Register interactive Batcave Super-Terminal ([E] Full Armor + Full Super-Meter + All Cooldowns Reset!)
    this.city.interactables.push({
      id: 'batcave_computer',
      type: 'batcave',
      pos: this.batcomputerPos.clone(),
      label: '[E] ACCESS BATCAVE COMPUTER (100% ARMOR + SUPER CHARGE)',
      active: true,
      completed: false,
    });
  }

  _buildUnderwaterAtlantis() {
    const ax = this.atlantisPos.x;
    const az = this.atlantisPos.z;
    const floorY = this.beachOcean ? this.beachOcean.getTerrainHeight(ax, az) : -5.0;
    this.atlantisPos.y = floorY;

    const atlGroup = new THREE.Group();
    atlGroup.position.set(ax, floorY, az);

    const marbleMat = new THREE.MeshStandardMaterial({
      color: 0x4c7880,
      roughness: 0.65,
      metalness: 0.18,
    });
    const runeMat = new THREE.MeshBasicMaterial({ color: 0x38ffe4 });

    // Sunken Atlantean Circular Temple Plinth + 8 Carved Doric Columns (some anciently broken!)
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 13.0, 0.9, 24), marbleMat);
    plinth.position.y = 0.45;
    atlGroup.add(plinth);

    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const colH = (i % 3 === 0) ? 2.8 : 5.4;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.68, colH, 12), marbleMat);
      col.position.set(Math.cos(ang) * 9.2, 0.9 + colH * 0.5, Math.sin(ang) * 9.2);
      atlGroup.add(col);
      if (colH > 4.5) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 1.5), marbleMat);
        cap.position.set(col.position.x, 0.9 + colH + 0.22, col.position.z);
        atlGroup.add(cap);
      }
    }

    // Glowing Aqua Atlantean Runic Archway & Underwater Caustic Sunbeams!
    const archRing = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.18, 10, 32, Math.PI), runeMat);
    archRing.position.set(0, 1.4, -7.5);
    const atlLight = new THREE.PointLight(0x28ffe0, 26, 36, 1.3);
    atlLight.position.set(0, 3.8, 0);
    atlGroup.add(archRing, atlLight);

    for (let i = 0; i < 5; i++) {
      const beamGeo = new THREE.ConeGeometry(2.6, 10.5, 14, 1, true);
      const beamMat = createVolumetricBeamMaterial(0x48ffe8, 0.22);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.set((i - 2) * 4.5, 4.5, (i % 2 === 0 ? 2 : -2));
      beam.rotation.z = 0.22;
      atlGroup.add(beam);
      this.causticBeams.push(beamMat);
    }

    // COLLECTIBLE GOLDEN ATLANTEAN TRIDENT RELIC hovering above central altar!
    const altar = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 1.4, 12), marbleMat);
    altar.position.y = 1.6;
    atlGroup.add(altar);

    this.relicGroup = new THREE.Group();
    this.relicGroup.position.set(0, 3.2, 0);
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xffd24c,
      emissive: new THREE.Color(0xffb422),
      emissiveIntensity: 1.8,
      roughness: 0.2,
      metalness: 0.92,
    });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), goldMat);
    const prongC = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.65, 6), goldMat);
    prongC.position.y = 1.55;
    const prongL = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.52, 6), goldMat);
    prongL.position.set(-0.34, 1.42, 0); prongL.rotation.z = 0.22;
    const prongR = prongL.clone();
    prongR.position.x = 0.34; prongR.rotation.z = -0.22;
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.09, 0.09), goldMat);
    cross.position.y = 1.18;
    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(1.1, 0.05, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0x38ffe4, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
    );
    this.relicGroup.add(shaft, prongC, prongL, prongR, cross, halo);
    atlGroup.add(this.relicGroup);

    // Swaying Bioluminescent Kelp Forest & Glowing Coral Clusters!
    const kelpMat = new THREE.MeshStandardMaterial({ color: 0x186e58, emissive: new THREE.Color(0x0c4238), emissiveIntensity: 0.65, roughness: 0.7 });
    const coralColors = [0xff4c8b, 0xff9238, 0x38e2ff, 0xa858ff];
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + (i % 3) * 0.2;
      const dist = 11.5 + (i % 4) * 3.8;
      const h = 2.2 + (i % 3) * 1.1;
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, h, 5), kelpMat);
      stalk.position.set(Math.cos(ang) * dist, h * 0.5, Math.sin(ang) * dist);
      atlGroup.add(stalk);
      this.kelpStalks.push({ mesh: stalk, phase: i * 0.7 });

      if (i % 2 === 0) {
        const cCol = coralColors[i % coralColors.length];
        const coral = new THREE.Mesh(
          new THREE.DodecahedronGeometry(0.55 + (i % 3) * 0.22, 0),
          new THREE.MeshStandardMaterial({ color: cCol, emissive: new THREE.Color(cCol), emissiveIntensity: 0.55, roughness: 0.7 })
        );
        coral.position.set(Math.cos(ang + 0.15) * (dist - 1.5), 0.35, Math.sin(ang + 0.15) * (dist - 1.5));
        atlGroup.add(coral);
      }
    }

    // 18 Animated Swimming Golden/Cyan Reef Fish + 2 Patrolling Reef Sharks!
    const fishColors = [0xffb838, 0x48e8ff, 0xff6288, 0x62ff9a];
    for (let i = 0; i < 18; i++) {
      const f = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: fishColors[i % fishColors.length] });
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 5).rotateX(Math.PI / 2), mat);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.24, 3).rotateX(-Math.PI / 2), mat);
      tail.position.z = -0.32;
      f.add(body, tail);
      atlGroup.add(f);
      this.fishList.push({ mesh: f, tail, radius: 5.5 + (i % 6) * 2.2, y: 1.8 + (i % 4) * 0.65, spd: 0.45 + (i % 4) * 0.18, phase: i * 0.65 });
    }

    const sharkMat = new THREE.MeshStandardMaterial({ color: 0x3a4d5e, roughness: 0.35, metalness: 0.2 });
    for (let s = 0; s < 2; s++) {
      const sh = new THREE.Group();
      const sBody = new THREE.Mesh(new THREE.ConeGeometry(0.45, 3.2, 8).rotateX(Math.PI / 2), sharkMat);
      const dorsal = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.58), sharkMat);
      dorsal.position.set(0, 0.45, 0.2); dorsal.rotation.x = -0.35;
      const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.55), sharkMat);
      tailFin.position.set(0, 0.05, -1.65);
      sh.add(sBody, dorsal, tailFin);
      atlGroup.add(sh);
      this.sharks.push({ mesh: sh, tailFin, radius: 15 + s * 6, y: 2.6 + s * 0.9, spd: 0.28 + s * 0.08, phase: s * Math.PI });
    }

    this.root.add(atlGroup);
  }

  interactBatcaveComputer(player, battleSystem) {
    player.health = player.maxHealth;
    player.powerCooldowns = [0, 0, 0];
    if (battleSystem) battleSystem.addSuperCharge(100);
    this.audio.playObjectiveChime();
    this.hud.showBanner('BATCAVE COMPUTER // ARMOR 100% · SUPER METER FULL · COOLDOWNS RESET!');
    this.hud.showComms(
      'ALFRED PENNYWORTH // BATCAVE MAINFRAME',
      'Welcome back to the cave, sir. Suit telemetry is at 100% and your tactical reserves are fully charged.',
      6.0
    );
  }

  update(dt, time, player, dcChars, battleSystem) {
    if (this.waterfallMat) this.waterfallMat.uniforms.uTime.value = time;
    if (this.holoGlobe) {
      this.holoGlobe.rotation.y += dt * 0.9;
      this.holoGlobe.rotation.x = Math.sin(time * 0.7) * 0.25;
    }

    for (const bm of this.causticBeams) bm.uniforms.uTime.value = time;
    for (const k of this.kelpStalks) {
      k.mesh.rotation.z = Math.sin(time * 1.4 + k.phase) * 0.18;
      k.mesh.rotation.x = Math.cos(time * 1.1 + k.phase) * 0.12;
    }
    for (const f of this.fishList) {
      const a = time * f.spd + f.phase;
      f.mesh.position.set(Math.cos(a) * f.radius, f.y + Math.sin(time * 2 + f.phase) * 0.25, Math.sin(a) * f.radius);
      f.mesh.rotation.y = -a;
      f.tail.rotation.y = Math.sin(time * 12 + f.phase) * 0.45;
    }
    for (const sh of this.sharks) {
      const a = time * sh.spd + sh.phase;
      sh.mesh.position.set(Math.cos(a) * sh.radius, sh.y + Math.sin(time * 0.8 + sh.phase) * 0.35, Math.sin(a) * sh.radius);
      sh.mesh.rotation.y = -a;
      sh.tailFin.rotation.y = Math.sin(time * 5.5 + sh.phase) * 0.35;
    }

    // Hover & collect the Golden Atlantean Trident Relic when diving underwater!
    if (this.relicGroup && !this.relicClaimed) {
      this.relicGroup.rotation.y += dt * 1.8;
      this.relicGroup.position.y = 3.2 + Math.sin(time * 2.6) * 0.32;
      const relicWorld = new THREE.Vector3(this.atlantisPos.x, this.atlantisPos.y + 3.2, this.atlantisPos.z);
      if (player.position.distanceTo(relicWorld) < 3.6) {
        this.relicClaimed = true;
        this.relicGroup.visible = false;
        player.health = player.maxHealth;
        if (dcChars) {
          dcChars.buffs.damageMult = Math.max(dcChars.buffs.damageMult, 1.45);
          dcChars.buffs.damageTimer = 180;
        }
        if (battleSystem) {
          battleSystem.addSuperCharge(100);
          battleSystem.recordRelicFound();
        }
        this.audio.playObjectiveChime();
        this.hud.showBanner('🔱 ATLANTEAN TRIDENT RELIC CLAIMED // +45% POWER & SUPER METER 100%!', 5.0);
        this.hud.showComms(
          'AQUAMAN // KING OF ATLANTIS',
          'You found the Sunken Trident Relic beneath Gotham Bay! Feel the power of the Seven Seas!',
          6.5
        );
      }
    }
  }
}
