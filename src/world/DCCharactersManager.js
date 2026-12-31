import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CONFIG } from '../core/Config.js';

/**
 * Loads the rigged Injustice 2 DCEU 3D Character Collection (`assets/dceu/dceu_collection.fbx`)
 * and brings 13 iconic DC characters to life across Gotham City:
 *  - Justice League Allies (Superman, Wonder Woman, The Flash, Cyborg, Aquaman JL + King,
 *    Hawkman w/ Wings & Mace, Supergirl, Shazam, Blue Beetle) with hover/breathing animation,
 *    character-specific aura/lightning VFX, interactive [E] comms & tactical team-up buffs!
 *  - Wayne Tower Glass Armory Display showcasing Batman BvS & Justice League Tactical suits!
 *  - Black Adam (with Cloak & Golden Kahndaq Lightning) as an interactive Super-Villain Boss!
 */
export class DCCharactersManager {
  constructor(scene, city, audio, cameraCtrl, hud) {
    this.scene = scene;
    this.city = city;
    this.audio = audio;
    this.cameraCtrl = cameraCtrl;
    this.hud = hud;

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.loaded = false;
    this.allies = [];     // Interactive DC heroes stationed across Gotham
    this.displays = [];   // Wayne Tower Armory suit displays
    this.bosses = [];     // Multiple World Super-Villain Bosses (Black Adam, Doomsday, Doctor Doom!)
    this.boss = null;     // Legacy pointer to closest/active boss for HUD Boss Bar
    this.claimedId = null; // Currently player-controlled hero/villain ID
    this.lightningBolts = [];
    this.bossFX = [];          // Active 3D telegraphs, beams, bone spikes, shields & ally blasts
    this.activeBackupAlly = null; // Currently fighting Justice League team-up ally!
    this.combatAI = null;      // Wired by main.js so backup allies fight thugs too
    this.vfx = null;           // Wired by main.js for scorch decals & damage popups
    this.onLoaded = null;
    this.onBossDefeated = null;
    this.onBossEngaged = null;

    // Active team-up buff timers granted by Justice League allies
    this.buffs = {
      damageMult: 1.0,
      damageTimer: 0,
      speedMult: 1.0,
      speedTimer: 0,
    };

    this._loadCollection();
  }

  _loadCollection() {
    const texLoader = new THREE.TextureLoader();
    const texBase = './assets/dceu/textures/';
    const texFiles = [
      'adam_d.tga.png',
      'AQ_18_A.tga.png',
      'AQ_JL_A.tga.png',
      'AQ_JL_Trident_A.tga.png',
      'Batman_BVS_D.tga.png',
      'BB_B_L1_A.png',
      'BM_JL_D.tga.png',
      'CY_JL_A.tga.png',
      'FL_JL_D.tga.png',
      'hawkman.png',
      'mace.png',
      'SG_GS_L1_A.png',
      'SH_19_A.png',
      'SM_BVS_A.tga.png',
      'wings.png',
      'WW_Cine1_D_Low.tga.png',
    ];

    const texMap = {};
    const loadTex = (file) => new Promise((resolve) => {
      texLoader.load(texBase + file, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        texMap[file] = tex;
        resolve();
      }, undefined, () => resolve());
    });

    const fbxLoader = new FBXLoader();
    const gltfLoader = new GLTFLoader();
    const loadGLTF = (url) => new Promise((resolve) => {
      gltfLoader.load(url, resolve, undefined, (err) => {
        console.warn('Optional GLTF load failed:', url, err);
        resolve(null);
      });
    });

    // Also load Doomsday's 4K Diffuse & Normal textures
    const extraTex = {};
    const loadExtraTex = (key, url, isColor) => new Promise((resolve) => {
      texLoader.load(url, (tex) => {
        if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 8;
        tex.flipY = false; // glTF UV convention!
        extraTex[key] = tex;
        resolve();
      }, undefined, () => resolve());
    });

    Promise.all([
      ...texFiles.map(loadTex),
      loadExtraTex('doomsday_d', './assets/doomsday/textures/Doomsday_S_tga.png', true),
      loadExtraTex('doomsday_n', './assets/doomsday/textures/Doomsday_N_tga.png', false),
      new Promise((resolve, reject) => {
        fbxLoader.load('./assets/dceu/dceu_collection.fbx', resolve, undefined, reject);
      }),
      loadGLTF('./assets/superman/henry_cavill_superman.glb'),
      loadGLTF('./assets/doomsday/doomsday.glb'),
      loadGLTF('./assets/doom/victor_von_doom.gltf'),
    ]).then((results) => {
      const fbxRoot = results[results.length - 4];
      const cavillGltf = results[results.length - 3];
      const doomsdayGltf = results[results.length - 2];
      const doomGltf = results[results.length - 1];

      this._extractAndPlaceCharacters(fbxRoot, texMap, { cavillGltf, doomsdayGltf, doomGltf, extraTex });
      this.loaded = true;
      if (this.onLoaded) this.onLoaded();
    }).catch((err) => {
      console.error('Failed to load DC Character Collection:', err);
    });
  }

  /**
   * Builds an emissive fiery-orange eye glow mask from Doomsday_S_tga.png!
   */
  _buildDoomsdayEyeEmissive(diffTex) {
    const img = diffTex && diffTex.image;
    if (!img) return null;
    const w = 512, h = 512;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    const id = ctx.getImageData(0, 0, w, h);
    const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2];
      // Fiery orange monster eyes have strong R, medium G, very low B!
      if (r > 135 && g > 45 && b < 45 && (r - b) > 95) {
        d[i] = 255; d[i + 1] = 110; d[i + 2] = 20; d[i + 3] = 255;
      } else {
        d[i] = 0; d[i + 1] = 0; d[i + 2] = 0; d[i + 3] = 255;
      }
    }
    ctx.putImageData(id, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    tex.needsUpdate = true;
    return tex;
  }

  _extractCharacter(allChildren, def, texMap, targetHeight = 1.94) {
    const inner = new THREE.Group();
    const matchedMeshes = [];

    for (const ch of allChildren) {
      if (def.arms.includes(ch.name)) {
        inner.add(ch);
      } else if (def.meshes.some((prefix) => ch.name === prefix || (prefix.endsWith('BVS') && ch.name.startsWith(prefix)))) {
        inner.add(ch);
        matchedMeshes.push(ch);
      }
    }

    if (matchedMeshes.length === 0) return null;

    // Bind exact crisp PBR textures per mesh
    for (const m of matchedMeshes) {
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;

      let texFile = def.defaultTex;
      if (def.meshTexOverrides) {
        for (const [key, val] of Object.entries(def.meshTexOverrides)) {
          if (m.name.includes(key)) { texFile = val; break; }
        }
      }
      const tex = texMap[texFile] || null;
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        color: tex ? 0xffffff : 0x506070,
        roughness: def.roughness !== undefined ? def.roughness : 0.46,
        metalness: def.metalness !== undefined ? def.metalness : 0.28,
        envMapIntensity: 1.05,
        side: def.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      });
      if (def.emissiveHex) {
        mat.emissive = new THREE.Color(def.emissiveHex);
        mat.emissiveIntensity = def.emissiveIntensity || 0.16;
      }
      m.material = mat;
    }

    // Center feet cleanly at (0, 0, 0) and normalize scale to exact superhero height
    inner.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const m of matchedMeshes) box.expandByObject(m);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    inner.position.set(-center.x, -box.min.y, -center.z);
    const outer = new THREE.Group();
    outer.add(inner);
    const scale = targetHeight / (size.y || 1);
    outer.scale.setScalar(scale);

    // Subtle heroic accent rim light + optional crackling lightning arcs
    if (def.auraColor) {
      const light = new THREE.PointLight(def.auraColor, def.auraIntensity || 4.2, 9.5, 1.8);
      light.position.set(0, 1.45, 0.75);
      outer.add(light);
    }

    return { group: outer, inner, meshes: matchedMeshes, baseScale: scale };
  }

  _addLightningFX(parent, colorHex = 0xffcc44, radius = 0.75, height = 1.9, count = 4) {
    const bolts = [];
    for (let i = 0; i < count; i++) {
      const segs = 7;
      const pts = new Float32Array(segs * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
      const mat = new THREE.LineBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
      });
      const line = new THREE.Line(geo, mat);
      line.frustumCulled = false;
      parent.add(line);
      bolts.push({ line, segs, radius, height, phase: i * 1.7 });
    }
    this.lightningBolts.push(...bolts);
  }

  _extractAndPlaceCharacters(fbxRoot, texMap, customModels = {}) {
    fbxRoot.updateMatrixWorld(true);
    const allChildren = [...fbxRoot.children];
    const { cavillGltf, doomsdayGltf, doomGltf, extraTex = {} } = customModels;

    const wt = CONFIG.LANDMARKS.WAYNE_TOWER;
    const gcpd = CONFIG.LANDMARKS.GCPD;
    const ca = CONFIG.LANDMARKS.CRIME_ALLEY;
    const ace = CONFIG.LANDMARKS.ACE_FACTORY;
    const tun = CONFIG.LANDMARKS.SUBWAY_TUNNEL;
    const hd = CONFIG.LANDMARKS.HIDEOUT;

    // 0. HIGH-POLY HENRY CAVILL SUPERMAN (Replaces old DCEU Superman!)
    if (cavillGltf && cavillGltf.scene) {
      const sGroup = cavillGltf.scene;
      sGroup.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          o.frustumCulled = false;
        }
      });
      const smLight = new THREE.PointLight(0x4ca6ff, 5.5, 11, 1.8);
      smLight.position.set(0, 1.5, 0.85);
      sGroup.add(smLight);

      const smPos = new THREE.Vector3(wt.x - 6.8, wt.height + 1.35, wt.z + wt.depth * 0.5 - 2.6);
      sGroup.position.copy(smPos);
      sGroup.rotation.y = 0.45;
      this.root.add(sGroup);

      this.allies.push({
        id: 'superman',
        name: 'SUPERMAN',
        title: 'MAN OF STEEL (HENRY CAVILL)',
        role: 'ally',
        height: 1.98,
        hover: true,
        hoverAmp: 0.22,
        pos: smPos.clone(),
        basePos: smPos.clone(),
        yaw: 0.45,
        colorHex: '#4cb4ff',
        comms: 'Bruce—I scanned Gotham with X-Ray vision. Doomsday just tore through the Ace Chemicals sector, Doctor Doom opened a mystic rift in Midtown, and Black Adam holds the docks. Pick your battle—or tag me in [G]!',
        group: sGroup,
        phase: 0.4,
        onInteract: (player, game) => {
          player.health = player.maxHealth;
          game.hud.showBanner('SUPERMAN: KRYPTONIAN RECON — ARMOR 100%');
        },
      });
    }

    const specs = [
      // (Old DCEU Superman replaced by High-Poly Henry Cavill Superman above!)
      // 2. SUPERGIRL — Hovering atop Gotham Bank rooftop right along Batman's first glide path!
      {
        id: 'supergirl',
        name: 'SUPERGIRL',
        title: 'MAID OF MIGHT',
        role: 'ally',
        height: 1.84,
        hover: true,
        hoverAmp: 0.22,
        pos: new THREE.Vector3(4.5, 36.0 + 1.2, -48 + 4.5),
        yaw: Math.PI,
        auraColor: 0x5cc4ff,
        auraIntensity: 4.5,
        arms: ['SG_GS_L1_Sk'],
        meshes: ['SG_GS_L1_Sk001'],
        defaultTex: 'SG_GS_L1_A.png',
        roughness: 0.46,
        metalness: 0.22,
        doubleSide: true,
        colorHex: '#5cc4ff',
        comms: 'Nice glide, Batman! Crime Alley is just below us to the south. I’ve got the airspace covered if reinforcements show up.',
        buffLabel: 'AIRSPACE SECURED // ARMOR BOOSTED',
        onInteract: (player, game) => {
          player.health = player.maxHealth;
          game.hud.showBanner('SUPERGIRL: AIRSPACE COVER ACTIVE');
        },
      },
      // 3. THE FLASH — Vibrating with Speed Force lightning at Crime Alley north plaza!
      {
        id: 'flash',
        name: 'THE FLASH',
        title: 'SCARLET SPEEDSTER',
        role: 'ally',
        height: 1.86,
        pos: new THREE.Vector3(ca.x - 5.2, 0.05, ca.z - 12.5),
        yaw: 0.35,
        auraColor: 0x55d8ff,
        auraIntensity: 5.5,
        lightningColor: 0x55dcff,
        arms: ['Armature001'],
        meshes: ['40_material0_1_0_0', '40_material1_1_0_0'],
        defaultTex: 'FL_JL_D.tga.png',
        roughness: 0.34,
        metalness: 0.48,
        colorHex: '#ff4848',
        comms: 'Whoa, Gotham rain hits different! I scouted Crime Alley in 0.04 seconds—two Black Mask scouts guarding a glowing relay ahead. Here, borrow a Speed Force boost!',
        buffLabel: 'SPEED FORCE OVERDRIVE (+35% SPEED)',
        onInteract: (player, game) => {
          this.buffs.speedMult = 1.35;
          this.buffs.speedTimer = 25.0;
          game.hud.showBanner('FLASH: SPEED FORCE OVERDRIVE ACTIVE (25s)');
        },
      },
      // 4. WONDER WOMAN — Guarding the GCPD Precinct 4 Rooftop beside the Bat-Signal!
      {
        id: 'wonderwoman',
        name: 'WONDER WOMAN',
        title: 'AMAZON WARRIOR',
        role: 'ally',
        height: 1.88,
        pos: new THREE.Vector3(gcpd.x + 5.5, gcpd.height + 0.05, gcpd.z + 3.5),
        yaw: 1.2,
        auraColor: 0xffc852,
        auraIntensity: 4.8,
        arms: ['Armature002'],
        meshes: ['40_mesh_1_01_0_0', '40_mesh_2_01_0_0'],
        defaultTex: 'WW_Cine1_D_Low.tga.png',
        roughness: 0.36,
        metalness: 0.52,
        colorHex: '#ffc852',
        comms: 'Bruce. Black Adam’s magic is unmistakable—he has aligned with the docks syndicate. Fight with precision; I will bolster your strike strength.',
        buffLabel: 'AMAZON COMBAT BLESSING (+45% STRIKE DAMAGE)',
        onInteract: (player, game) => {
          this.buffs.damageMult = 1.45;
          this.buffs.damageTimer = 45.0;
          player.health = player.maxHealth;
          game.hud.showBanner('WONDER WOMAN: COMBAT STRENGTH +45%');
        },
      },
      // 5. CYBORG — Street-level tactical tech station outside GCPD Precinct 4!
      {
        id: 'cyborg',
        name: 'CYBORG',
        title: 'TACTICAL GRID LINK',
        role: 'ally',
        height: 1.98,
        pos: new THREE.Vector3(gcpd.x + 1.2, 0.05, gcpd.z + gcpd.depth * 0.5 + 4.0),
        yaw: 0.0,
        auraColor: 0xff3b4e,
        auraIntensity: 4.8,
        arms: ['Armature006'],
        meshes: ['38_material0_1_0_0003'],
        defaultTex: 'CY_JL_A.tga.png',
        roughness: 0.28,
        metalness: 0.76,
        colorHex: '#ff5268',
        comms: 'Booyah! I tapped into Black Mask’s dockside grid. Hit both yellow power junctions with your Batarangs to drop their laser gate. Uploading schematics to Detective Vision!',
        buffLabel: 'MOTHER BOX UPLINK // DETECTIVE VISION BOOST',
        onInteract: (player, game) => {
          if (!player.detectiveVision) {
            player.detectiveVision = true;
            if (player.onToggleDetective) player.onToggleDetective(true);
          }
          game.hud.showBanner('CYBORG: HIDEOUT GRID SCHEMATICS UPLOADED');
        },
      },
      // 6. BLUE BEETLE — Scanning the Gotham Underground Tunnel north portal!
      {
        id: 'bluebeetle',
        name: 'BLUE BEETLE',
        title: 'SCARAB RECON',
        role: 'ally',
        height: 1.84,
        pos: new THREE.Vector3(tun.x + 4.5, 0.05, tun.z - tun.depth * 0.5 - 3.0),
        yaw: 0.5,
        auraColor: 0x38d8ff,
        auraIntensity: 5.0,
        arms: ['BB_B_L1_Sk', 'BB_B_L2_Sk'],
        meshes: ['BB_B_L1_Sk001', 'BB_B_L2_Sk001'],
        defaultTex: 'BB_B_L1_A.png',
        roughness: 0.26,
        metalness: 0.72,
        colorHex: '#38d8ff',
        comms: 'Hey Batman! Khaji-Da says this underground transit tunnel cuts straight toward the docks compound without alerting rooftop patrols.',
        buffLabel: 'SCARAB STEALTH ROUTE MARKED',
        onInteract: (player, game) => {
          player.health = player.maxHealth;
          game.hud.showBanner('BLUE BEETLE: TUNNEL SHORTCUT CLEARED');
        },
      },
      // 7. HAWKMAN (Full Wings + Mace!) — Perched dramatically atop Ace Chemicals!
      {
        id: 'hawkman',
        name: 'HAWKMAN',
        title: 'NTH-METAL SENTINEL',
        role: 'ally',
        height: 2.02,
        pos: new THREE.Vector3(ace.x - 4.0, ace.height + 0.05, ace.z + ace.depth * 0.5 - 3.0),
        yaw: -0.65,
        auraColor: 0xf5b342,
        auraIntensity: 4.5,
        arms: ['HM_A_L1_Sk', 'HM_A_L2_Sk', 'HM_A_Wings_Sk', 'HM_A_Mace_Sk'],
        meshes: ['HM_A_L1_Sk001', 'HM_A_L2_Sk001', 'HM_A_Wings_Sk001', 'HM_A_Mace_Sk001'],
        defaultTex: 'hawkman.png',
        meshTexOverrides: { Wings: 'wings.png', Mace: 'mace.png' },
        roughness: 0.34,
        metalness: 0.65,
        doubleSide: true,
        colorHex: '#f5b342',
        comms: 'Teth-Adam is hovering near the docks south of here, Batman. My Nth-Metal mace is ready if the city falls—strike first and counter his thunder!',
        buffLabel: 'NTH-METAL AEGIS (+45% STRIKE DAMAGE)',
        onInteract: (player, game) => {
          this.buffs.damageMult = 1.45;
          this.buffs.damageTimer = 45.0;
          game.hud.showBanner('HAWKMAN: NTH-METAL STRIKE BOOST ACTIVE');
        },
      },
      // 8. SHAZAM — Crackling with storm lightning atop Midtown East tower!
      {
        id: 'shazam',
        name: 'SHAZAM',
        title: 'CHAMPION OF ETERNITY',
        role: 'ally',
        height: 1.94,
        pos: new THREE.Vector3(42, 0.05, -22),
        yaw: -0.8,
        auraColor: 0xffe478,
        auraIntensity: 5.5,
        lightningColor: 0xffe87a,
        arms: ['Armature003'],
        meshes: ['SH_19_Sk'],
        defaultTex: 'SH_19_A.png',
        roughness: 0.44,
        metalness: 0.30,
        colorHex: '#ffe478',
        comms: 'Whoa, the actual Batman!! Black Adam stole the storm vibe over at the docks—just say the word and I’ll light up the sky for you!',
        buffLabel: 'SHAZAM LIGHTNING SURGE!',
        onInteract: (player, game) => {
          game.atmosphere.triggerLightning(true);
          this.buffs.damageMult = 1.5;
          this.buffs.damageTimer = 35.0;
          this.buffs.speedMult = 1.25;
          this.buffs.speedTimer = 35.0;
          game.hud.showBanner('SHAZAM! LIGHTNING OVERDRIVE ACTIVE');
        },
      },
      // 9. AQUAMAN (JL + Trident) — Guarding the Dockside Compound approach!
      {
        id: 'aquaman_jl',
        name: 'AQUAMAN',
        title: 'KING OF ATLANTIS',
        role: 'ally',
        height: 1.98,
        pos: new THREE.Vector3(hd.x - 16, 0.05, hd.z - 25),
        yaw: 0.55,
        auraColor: 0x38e5c4,
        auraIntensity: 4.5,
        arms: ['Armature004'],
        meshes: ['40_material0_1_0_0002', '40_-AQJLTridentMICAQJLTridentMIC_1_0_0'],
        defaultTex: 'AQ_JL_A.tga.png',
        meshTexOverrides: { Trident: 'AQ_JL_Trident_A.tga.png' },
        roughness: 0.34,
        metalness: 0.58,
        colorHex: '#38e5c4',
        comms: 'Alright Bat, harbor perimeter is locked down—no ships leaving Falcone Docks tonight. Go wreck their warehouse and drop Black Adam.',
        buffLabel: 'ATLANTEAN RESOLVE // ARMOR RESTORED 100%',
        onInteract: (player, game) => {
          player.health = player.maxHealth;
          game.hud.showBanner('AQUAMAN: HARBOR SEALED — ARMOR 100%');
        },
      },
      // 10. AQUAMAN (2018 Gold Armor) — East Docks Harbor Overlook!
      {
        id: 'aquaman_18',
        name: 'KING ARTHUR',
        title: 'ROYAL GUARDIAN',
        role: 'ally',
        height: 1.98,
        pos: new THREE.Vector3(hd.x + 26, 0.05, hd.z - 18),
        yaw: -0.9,
        auraColor: 0xf5c842,
        auraIntensity: 4.0,
        arms: ['Armature008'],
        meshes: ['40_MyMan_01_16_16'],
        defaultTex: 'AQ_18_A.tga.png',
        roughness: 0.30,
        metalness: 0.72,
        colorHex: '#f5c842',
        comms: 'East pier is clear. Use the explosive fuel drums inside the courtyard to stagger the heavy enforcers.',
        buffLabel: 'ROYAL ARMOR REINFORCEMENT',
        onInteract: (player, game) => {
          player.health = player.maxHealth;
          game.hud.showBanner('KING ARTHUR: EAST PIER SECURED');
        },
      },
    ];

    // Spawn all 10 Justice League Allies!
    for (const sp of specs) {
      const built = this._extractCharacter(allChildren, sp, texMap, sp.height);
      if (!built) continue;

      // Ground-snap standing heroes cleanly
      const spawnY = sp.hover
        ? sp.pos.y
        : this.city.getGroundHeight(sp.pos.x, sp.pos.z, sp.pos.y + 4) + 0.02;
      built.group.position.set(sp.pos.x, spawnY, sp.pos.z);
      built.group.rotation.y = sp.yaw || 0;
      this.root.add(built.group);

      if (sp.lightningColor) {
        this._addLightningFX(built.group, sp.lightningColor, 0.65, 1.85, 3);
      }

      this.allies.push({
        ...sp,
        group: built.group,
        basePos: new THREE.Vector3(sp.pos.x, spawnY, sp.pos.z),
        pos: new THREE.Vector3(sp.pos.x, spawnY, sp.pos.z),
        phase: Math.random() * Math.PI * 2,
      });
    }

    // =========================================================================
    // WAYNE TOWER GLASS BATSUIT ARMORY POD (Batman BvS + Justice League Suits!)
    // =========================================================================
    const armoryBase = new THREE.Vector3(wt.x + 6.5, wt.height, wt.z - 0.5);
    const armoryDefs = [
      {
        id: 'batman_bvs',
        label: 'BATSUIT MK-IV (BvS)',
        offsetX: -1.35,
        arms: ['Armature007'],
        meshes: ['40_IOSBatmanBVSMIC_1_0_0', '40_BatmanBVSSk_1_0_0'],
        defaultTex: 'Batman_BVS_D.tga.png',
      },
      {
        id: 'batman_jl',
        label: 'TACTICAL BATSUIT (JL)',
        offsetX: 1.35,
        arms: ['Armature'],
        meshes: ['40_material0_1_0_0001', '40_BMJLSk_1_0_0'],
        defaultTex: 'BM_JL_D.tga.png',
      },
    ];

    for (const ad of armoryDefs) {
      const built = this._extractCharacter(allChildren, {
        ...ad,
        roughness: 0.42,
        metalness: 0.35,
        doubleSide: true,
      }, texMap, 1.94);
      if (!built) continue;

      const pod = new THREE.Group();
      pod.position.set(armoryBase.x + ad.offsetX, armoryBase.y, armoryBase.z);

      // Sleek illuminated Wayne-Tech holo pedestal
      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.88, 0.28, 18),
        new THREE.MeshStandardMaterial({ color: 0x161c26, roughness: 0.3, metalness: 0.8 })
      );
      ped.position.y = 0.14;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.74, 0.03, 8, 28),
        new THREE.MeshBasicMaterial({ color: 0x48d0ff })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.29;

      const glass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.72, 0.72, 2.35, 18, 1, true),
        new THREE.MeshStandardMaterial({
          color: 0x70c8ff,
          transparent: true,
          opacity: 0.11,
          roughness: 0.1,
          metalness: 0.3,
          depthWrite: false,
        })
      );
      glass.position.y = 1.46;

      built.group.position.y = 0.28;
      pod.add(ped, ring, glass, built.group);
      this.root.add(pod);
      this.displays.push({ id: ad.id, pod, group: built.group, label: ad.label });
    }

    // =========================================================================
    // EPIC SUPER-VILLAIN BOSS — BLACK ADAM (Cloak + Golden Kahndaq Lightning!)
    // =========================================================================
    const adamBuilt = this._extractCharacter(allChildren, {
      arms: ['blackadam', 'cloak'],
      meshes: ['blackadam001', 'cloak001'],
      defaultTex: 'adam_d.tga.png',
      roughness: 0.36,
      metalness: 0.45,
      doubleSide: true,
      auraColor: 0xffb82e,
      auraIntensity: 8.5,
      emissiveHex: 0x3a2400,
      emissiveIntensity: 0.28,
    }, texMap, 2.08);

    if (adamBuilt) {
      const bossPos = new THREE.Vector3(hd.x + 2, 0.85, hd.z - 22);
      adamBuilt.group.position.copy(bossPos);
      adamBuilt.group.rotation.y = Math.PI;
      this.root.add(adamBuilt.group);
      this._addLightningFX(adamBuilt.group, 0xffcc38, 0.85, 2.1, 6);

      // Detective Vision crimson thermal cage around Black Adam
      const xrayMat = new THREE.MeshBasicMaterial({
        color: 0xffcc22,
        transparent: true,
        opacity: 0,
        depthTest: false,
        wireframe: true,
      });
      const xrayCage = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.35, 4, 10), xrayMat);
      xrayCage.position.y = 1.1;
      xrayCage.renderOrder = 999;
      adamBuilt.group.add(xrayCage);

      const adamBoss = {
        id: 'blackadam',
        name: 'BLACK ADAM',
        subtitle: 'CHAMPION OF KAHNDAQ',
        group: adamBuilt.group,
        xrayMat,
        homePos: bossPos.clone(),
        pos: bossPos.clone(),
        vel: new THREE.Vector3(),
        yaw: Math.PI,
        hp: 360,
        maxHp: 360,
        hoverHeight: 0.85,
        moveSpeed: 5.4,
        attackDamage: 19,
        auraHex: 0xffcc32,
        engageQuote: 'You fly through Gotham’s storm like a shadow. Let us see if you survive the power of Six Gods!',
        state: 'IDLE_HOVER',
        counterable: false,
        stateTimer: 0,
        attackCooldown: 1.6,
        shockwaveCooldown: 6.0,
      };
      this.bosses.push(adamBoss);
      this.boss = adamBoss;
    }

    // =========================================================================
    // WORLD BOSS 2 — DOOMSDAY (2.68m Towering Kryptonian Monster @ Ace Chemicals!)
    // =========================================================================
    if (doomsdayGltf && doomsdayGltf.scene) {
      const ddGroup = doomsdayGltf.scene;
      const eyeEmissive = this._buildDoomsdayEyeEmissive(extraTex.doomsday_d);
      const ddMat = new THREE.MeshStandardMaterial({
        map: extraTex.doomsday_d || null,
        normalMap: extraTex.doomsday_n || null,
        normalScale: new THREE.Vector2(1.2, 1.2),
        emissive: new THREE.Color(0xff5a18),
        emissiveMap: eyeEmissive,
        emissiveIntensity: 4.5,
        roughness: 0.72,
        metalness: 0.14,
      });
      ddGroup.traverse((o) => {
        if (o.isMesh) {
          o.material = ddMat;
          o.castShadow = true;
          o.receiveShadow = true;
          o.frustumCulled = false;
        }
      });

      const ddLight = new THREE.PointLight(0xff4e18, 9.5, 16, 1.6);
      ddLight.position.set(0, 2.2, 0.9);
      ddGroup.add(ddLight);
      this._addLightningFX(ddGroup, 0xff5a18, 1.15, 2.5, 5);

      const xrayMat = new THREE.MeshBasicMaterial({
        color: 0xff3b18, transparent: true, opacity: 0, depthTest: false, wireframe: true,
      });
      const xrayCage = new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 1.6, 4, 10), xrayMat);
      xrayCage.position.y = 1.4;
      xrayCage.renderOrder = 999;
      ddGroup.add(xrayCage);

      const ddPos = new THREE.Vector3(ace.x - 16, 0.05, ace.z + 24);
      ddPos.y = this.city.getGroundHeight(ddPos.x, ddPos.z, 12) + 0.04;
      ddGroup.position.copy(ddPos);
      ddGroup.rotation.y = -0.6;
      this.root.add(ddGroup);

      this.bosses.push({
        id: 'doomsday',
        name: 'DOOMSDAY',
        subtitle: 'ULTIMATE KRYPTONIAN MONSTER',
        group: ddGroup,
        xrayMat,
        homePos: ddPos.clone(),
        pos: ddPos.clone(),
        vel: new THREE.Vector3(),
        yaw: -0.6,
        hp: 520,
        maxHp: 520,
        hoverHeight: 0.04,
        moveSpeed: 5.8,
        attackDamage: 24,
        auraHex: 0xff4e18,
        engageQuote: 'RRRAAAAGGHHH!! (Doomsday vents blazing Kryptonian thermal rage across Ace Chemicals!)',
        state: 'IDLE_HOVER',
        counterable: false,
        stateTimer: 0,
        attackCooldown: 1.5,
        shockwaveCooldown: 5.2,
      });
    }

    // =========================================================================
    // WORLD BOSS 3 — DOCTOR DOOM / VICTOR VON DOOM (Latverian Sorcerer @ Midtown!)
    // =========================================================================
    if (doomGltf && doomGltf.scene) {
      const innerDoom = doomGltf.scene;
      innerDoom.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(innerDoom);
      const sz = new THREE.Vector3(), cen = new THREE.Vector3();
      box.getSize(sz); box.getCenter(cen);

      const doomGroup = new THREE.Group();
      innerDoom.position.set(-cen.x, -box.min.y, -cen.z);
      doomGroup.add(innerDoom);
      const dScale = 2.02 / (sz.y || 1);
      doomGroup.scale.setScalar(dScale);

      innerDoom.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          o.frustumCulled = false;
        }
      });

      // Emerald Latverian mystic aura + glowing ground rune circle!
      const doomLight = new THREE.PointLight(0x28ff6e, 8.5, 14, 1.6);
      doomLight.position.set(0, 1.6 / dScale, 0.8 / dScale);
      doomGroup.add(doomLight);
      const runeRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.15 / dScale, 0.035 / dScale, 8, 28),
        new THREE.MeshBasicMaterial({ color: 0x28ff72, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending })
      );
      runeRing.rotation.x = Math.PI / 2;
      runeRing.position.y = 0.08 / dScale;
      doomGroup.add(runeRing);

      const xrayMat = new THREE.MeshBasicMaterial({
        color: 0x28ff72, transparent: true, opacity: 0, depthTest: false, wireframe: true,
      });
      const xrayCage = new THREE.Mesh(new THREE.CapsuleGeometry(0.42 / dScale, 1.25 / dScale, 4, 10), xrayMat);
      xrayCage.position.y = 1.05 / dScale;
      xrayCage.renderOrder = 999;
      doomGroup.add(xrayCage);

      const doomPos = new THREE.Vector3(-28, 0.45, -48);
      doomPos.y = this.city.getGroundHeight(doomPos.x, doomPos.z, 12) + 0.45;
      doomGroup.position.copy(doomPos);
      doomGroup.rotation.y = 0.4;
      this.root.add(doomGroup);

      this.bosses.push({
        id: 'doctordoom',
        name: 'DOCTOR DOOM',
        subtitle: 'MONARCH OF LATVERIA',
        group: doomGroup,
        xrayMat,
        homePos: doomPos.clone(),
        pos: doomPos.clone(),
        vel: new THREE.Vector3(),
        yaw: 0.4,
        hp: 440,
        maxHp: 440,
        hoverHeight: 0.55,
        moveSpeed: 5.0,
        attackDamage: 21,
        auraHex: 0x28ff72,
        engageQuote: 'Fools! Gotham belongs to Victor Von Doom now. Kneel before Latverian sorcery and science!',
        state: 'IDLE_HOVER',
        counterable: false,
        stateTimer: 0,
        attackCooldown: 1.7,
        shockwaveCooldown: 5.8,
      });
    }
  }

  /**
   * Temporarily detaches a DCEU character model from Gotham so the player can control them live!
   */
  claimPlayableModel(heroId) {
    const ally = this.allies.find((a) => a.id === heroId);
    if (ally) {
      if (this.activeBackupAlly === ally) this.activeBackupAlly = null;
      this.claimedId = heroId;
      ally.claimed = true;
      ally.inTeamUp = false;
      this.root.remove(ally.group);
      return { group: ally.group };
    }
    const disp = this.displays.find((d) => d.id === heroId);
    if (disp) {
      this.claimedId = heroId;
      disp.claimed = true;
      disp.pod.remove(disp.group);
      return { group: disp.group };
    }
    const boss = this.bosses.find((b) => b.id === heroId);
    if (boss) {
      this.claimedId = heroId;
      boss.claimed = true;
      boss.group.rotation.x = 0;
      this.root.remove(boss.group);
      return { group: boss.group };
    }
    return null;
  }

  releasePlayableModel(heroId) {
    if (this.claimedId === heroId) this.claimedId = null;
    const ally = this.allies.find((a) => a.id === heroId);
    if (ally) {
      ally.claimed = false;
      ally.group.position.copy(ally.basePos);
      ally.group.rotation.set(0, ally.yaw || 0, 0);
      this.root.add(ally.group);
      return;
    }
    const disp = this.displays.find((d) => d.id === heroId);
    if (disp) {
      disp.claimed = false;
      disp.group.position.set(0, 0.28, 0);
      disp.group.rotation.set(0, 0, 0);
      disp.pod.add(disp.group);
      return;
    }
    const boss = this.bosses.find((b) => b.id === heroId);
    if (boss) {
      boss.claimed = false;
      boss.pos.copy(boss.homePos);
      boss.group.position.copy(boss.homePos);
      boss.group.rotation.set(0, boss.yaw || Math.PI, 0);
      if (boss.state !== 'DEFEATED') boss.state = 'IDLE_HOVER';
      this.root.add(boss.group);
    }
  }

  findNearestAlly(playerPos, maxDist = 4.2) {
    let best = null;
    let bestD = maxDist;
    for (const a of this.allies) {
      if (a.claimed) continue;
      const d = a.pos.distanceTo(playerPos);
      if (d < bestD) { bestD = d; best = a; }
    }
    return best;
  }

  interactWithAlly(ally, player, game) {
    if (!ally) return false;
    this.audio.playObjectiveChime();
    this.hud.showComms(`${ally.name} // ${ally.title}`, ally.comms, 7.5);
    if (ally.onInteract) ally.onInteract(player, game);
    return true;
  }

  damageBoss(amount, sourcePos, heavy = false, targetBoss = null) {
    // Pick specified boss or nearest non-claimed conscious boss!
    let b = targetBoss;
    if (!b) {
      let bestD = Infinity;
      for (const cand of this.bosses) {
        if (cand.claimed || cand.state === 'DEFEATED') continue;
        const d = cand.pos.distanceTo(sourcePos);
        if (d < bestD) { bestD = d; b = cand; }
      }
    }
    if (!b || b.claimed || b.state === 'DEFEATED') return false;
    this.boss = b;

    if (b.state === 'IDLE_HOVER') {
      b.state = 'COMBAT';
      b.phase = b.phase || 1;
      b.specialCooldown = 3.2;
      this.hud.showComms(`${b.name} // ${b.subtitle}`, b.engageQuote, 6.5);
      this.hud.showBanner(`BOSS ENGAGED — ${b.name}`);
      if (this.onBossEngaged) this.onBossEngaged(b);
    }

    // Doctor Doom's Phase-2 Arcane Force Field reduces incoming damage by 40%!
    const shieldScale = (b.shieldTimer && b.shieldTimer > 0) ? 0.6 : 1.0;
    const finalDmg = amount * this.buffs.damageMult * shieldScale;
    b.hp = Math.max(0, b.hp - finalDmg);
    if (this.vfx) {
      const popupPos = b.pos.clone().add(new THREE.Vector3(0, b.id === 'doomsday' ? 2.5 : 2.1, 0));
      this.vfx.spawnDamageNumber(popupPos, Math.round(finalDmg), heavy, shieldScale < 1 ? '#28ff72' : null);
    }

    // Phase 2 Boss Enrage Escalation at <= 55% HP!
    if ((b.phase || 1) === 1 && b.hp > 0 && b.hp <= b.maxHp * 0.55) {
      b.phase = 2;
      this._triggerBossPhase2(b);
    }

    const push = b.pos.clone().sub(sourcePos);
    push.y = 0;
    if (push.lengthSq() > 0.01) {
      push.normalize();
      b.vel.x = push.x * (heavy ? 5.5 : 2.8);
      b.vel.z = push.z * (heavy ? 5.5 : 2.8);
    }

    if (b.hp <= 0) {
      b.state = 'DEFEATED';
      b.counterable = false;
      b.shieldTimer = 0;
      if (b.shieldMesh) { b.group.remove(b.shieldMesh); b.shieldMesh = null; }
      this.audio.playFinisherBoom();
      this.cameraCtrl.triggerFinisherShot(b.pos.clone().add(new THREE.Vector3(0, 1.3, 0)));
      this.hud.showBanner(`${b.name} DEFEATED — GOTHAM STANDS!`);
      this.hud.showComms(
        'ALFRED PENNYWORTH // BATCAVE COMMS',
        `Incredible victory! ${b.name} has been neutralized in the streets of Gotham.`,
        7.5
      );
      if (this.onBossDefeated) this.onBossDefeated(b);
    } else if (heavy) {
      b.state = 'STUNNED';
      b.counterable = false;
      b.stateTimer = 0.85;
      this.audio.playPunchImpact(true);
      this.cameraCtrl.addShake(0.42);
    } else {
      this.audio.playPunchImpact(false);
      this.cameraCtrl.addShake(0.22);
    }
    return true;
  }

  /**
   * Calls the best unclaimed Justice League hero to fly/sprint straight into battle beside you!
   * Press [U] anytime to summon (or cycle/dismiss) live AI combat backup!
   */
  callAllyBackup(playerPos) {
    if (!this.allies.length) return null;
    // Pick preferred ally based on active boss (e.g. Henry Cavill Superman vs Doomsday!)
    let preferredId = null;
    const activeBoss = this.bosses.find((b) => !b.claimed && (b.state === 'COMBAT' || b.state === 'WINDUP' || b.state === 'STUNNED'));
    if (activeBoss) {
      if (activeBoss.id === 'doomsday') preferredId = 'superman';
      else if (activeBoss.id === 'doctordoom') preferredId = 'wonderwoman';
      else if (activeBoss.id === 'blackadam') preferredId = 'shazam';
    }

    const available = this.allies.filter((a) => !a.claimed);
    if (!available.length) return null;

    let chosen = null;
    if (this.activeBackupAlly) {
      // Cycle to next available hero so player can summon any teammate into battle!
      const idx = available.indexOf(this.activeBackupAlly);
      this.activeBackupAlly.inTeamUp = false;
      this.activeBackupAlly.pos.copy(this.activeBackupAlly.basePos);
      this.activeBackupAlly.group.position.copy(this.activeBackupAlly.basePos);
      chosen = available[(idx + 1) % available.length];
    } else {
      chosen = available.find((a) => a.id === preferredId) || available[0];
    }

    this.activeBackupAlly = chosen;
    chosen.inTeamUp = true;
    chosen.attackTimer = 1.0;

    // Warp them cleanly 14m above/behind player so they swoop dramatically into the fight!
    const dropPos = playerPos.clone().add(new THREE.Vector3(6, chosen.hover ? 8 : 0.2, -6));
    const gy = this.city.getGroundHeight(dropPos.x, dropPos.z, dropPos.y + 8);
    chosen.pos.set(dropPos.x, chosen.hover ? Math.max(gy + 2.2, dropPos.y) : gy + 0.05, dropPos.z);
    chosen.group.position.copy(chosen.pos);

    this.audio.playObjectiveChime();
    this.hud.showBanner(`JUSTICE LEAGUE BACKUP // ${chosen.name} JOINED THE FIGHT!`);
    this.hud.showComms(
      `${chosen.name} // TEAM-UP COMMS`,
      chosen.id === 'superman'
        ? 'I’ve got your six, Bruce! Keep moving—I’ll draw their fire and burn through their armor!'
        : `On your flank! ${chosen.name} engaging hostile targets alongside you!`,
      5.5
    );
    return chosen;
  }

  _triggerBossPhase2(boss) {
    this.audio.playExplosion();
    this.cameraCtrl.addShake(0.75);
    const phaseBanner =
      boss.id === 'doomsday' ? 'DOOMSDAY // PHASE II: ADAPTIVE THERMAL RAGE!'
      : boss.id === 'doctordoom' ? 'DOCTOR DOOM // PHASE II: LATVERIAN ARCANE BARRIER!'
      : 'BLACK ADAM // PHASE II: WRATH OF SIX GODS!';
    this.hud.showBanner(phaseBanner, 4.0);

    // Phase 2 visual burst ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.0, 0.24, 10, 32),
      new THREE.MeshBasicMaterial({ color: boss.auraHex || 0xffcc32, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.copy(boss.pos).add(new THREE.Vector3(0, 1.0, 0));
    this.scene.add(ring);
    this.bossFX.push({
      life: 0.75, maxLife: 0.75,
      update: (p) => { ring.scale.setScalar(1 + p * 14); ring.material.opacity = (1 - p) * 0.95; },
      cleanup: () => this.scene.remove(ring),
    });

    // Doctor Doom activates his glowing Emerald Arcane Shield in Phase 2!
    if (boss.id === 'doctordoom' && !boss.shieldMesh) {
      boss.shieldTimer = 9.0;
      const invS = 1 / (boss.group.scale.x || 1);
      const shield = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1.65 * invS, 1),
        new THREE.MeshBasicMaterial({ color: 0x28ff72, wireframe: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending })
      );
      shield.position.y = 1.15 * invS;
      boss.group.add(shield);
      boss.shieldMesh = shield;
    }
  }

  // Telegraph ground danger ring that fills & detonates cleanly so players can dodge!
  _spawnDangerTelegraph(center, radius, duration, hex, onDetonate) {
    const gy = this.city.getGroundHeight(center.x, center.z, center.y + 8) + 0.08;
    const pos = new THREE.Vector3(center.x, gy, center.z);
    const outer = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.22, radius, 36),
      new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending })
    );
    outer.rotation.x = -Math.PI / 2;
    outer.position.copy(pos);
    const fill = new THREE.Mesh(
      new THREE.CircleGeometry(radius, 36),
      new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending })
    );
    fill.rotation.x = -Math.PI / 2;
    fill.position.set(pos.x, pos.y + 0.02, pos.z);
    fill.scale.setScalar(0.05);
    this.scene.add(outer, fill);
    if (this.audio.playBossTelegraph) this.audio.playBossTelegraph();

    this.bossFX.push({
      life: duration,
      maxLife: duration,
      update: (p) => {
        fill.scale.setScalar(0.05 + p * 0.95);
        outer.material.opacity = 0.55 + Math.sin(p * 26) * 0.4;
      },
      cleanup: () => {
        this.scene.remove(outer, fill);
        if (onDetonate) onDetonate(pos);
      },
    });
  }

  _executeBossSignatureAttack(boss, player, atmosphere) {
    const phase2 = (boss.phase || 1) >= 2;
    const roll = Math.random();

    if (boss.id === 'doomsday') {
      if (roll < 0.55) {
        // DOOMSDAY SPECIAL A: Seismic Leap + Bone-Spike Quake Slam!
        const targetPt = player.position.clone();
        this.hud.showBanner('⚠ DODGE DOOMSDAY BONE-SPIKE SLAM!', 1.5);
        this._spawnDangerTelegraph(targetPt, 6.0, 1.05, 0xff4e14, (impactPos) => {
          if (boss.claimed || boss.state === 'DEFEATED') return;
          boss.pos.set(impactPos.x, impactPos.y + 0.04, impactPos.z);
          this.audio.playHardLanding();
          this.audio.playExplosion();
          this.cameraCtrl.addShake(0.8);
          if (this.vfx) this.vfx.spawnScorchDecal(impactPos, 5.2, 0xff5218);

          // Erupt 8 jagged glowing bone spikes!
          const g = new THREE.Group();
          const bMat = new THREE.MeshStandardMaterial({ color: 0xd8d0be, emissive: new THREE.Color(0xff4210), emissiveIntensity: 0.75 });
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 3.2, 5), bMat);
            cone.position.set(impactPos.x + Math.cos(a) * 4.4, impactPos.y + 1.4, impactPos.z + Math.sin(a) * 4.4);
            g.add(cone);
          }
          this.scene.add(g);
          this.bossFX.push({
            life: 1.15, maxLife: 1.15,
            update: (p) => { g.position.y = p > 0.7 ? -(p - 0.7) * 11 : 0; },
            cleanup: () => this.scene.remove(g),
          });
          if (player.position.distanceTo(impactPos) < 6.2) {
            player.takeDamage(phase2 ? 28 : 22, impactPos);
          }
        });
      } else {
        // DOOMSDAY SPECIAL B: Sweeping Fiery-Orange Thermal Eye Vision!
        const beamGeo = new THREE.CylinderGeometry(0.11, 0.17, 26, 8);
        beamGeo.translate(0, 13, 0);
        beamGeo.rotateX(Math.PI / 2);
        const beamMat = new THREE.MeshBasicMaterial({ color: 0xff5214, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending });
        const beam = new THREE.Mesh(beamGeo, beamMat);
        const glow = new THREE.PointLight(0xff5214, 20, 22);
        this.scene.add(beam, glow);
        this.audio.playExplosion();
        const baseYaw = Math.atan2(player.position.x - boss.pos.x, player.position.z - boss.pos.z);
        let hitCd = 0;
        this.bossFX.push({
          life: 1.35, maxLife: 1.35,
          update: (p, dt) => {
            if (boss.claimed || boss.state === 'DEFEATED') { beam.visible = false; return; }
            const eye = boss.pos.clone().add(new THREE.Vector3(0, 2.3, 0));
            const sweepYaw = baseYaw + (p - 0.5) * 0.95;
            const dir = new THREE.Vector3(Math.sin(sweepYaw), -0.05, Math.cos(sweepYaw)).normalize();
            beam.position.copy(eye);
            beam.lookAt(eye.clone().addScaledVector(dir, 26));
            glow.position.copy(eye);
            hitCd -= dt;
            if (hitCd <= 0) {
              const toP = player.position.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(eye);
              const proj = toP.dot(dir);
              if (proj > 0 && proj < 26) {
                const perp = toP.sub(dir.clone().multiplyScalar(proj)).length();
                if (perp < 1.35) {
                  player.takeDamage(phase2 ? 18 : 14, boss.pos);
                  hitCd = 0.55;
                }
              }
            }
          },
          cleanup: () => this.scene.remove(beam, glow),
        });
      }
    } else if (boss.id === 'doctordoom') {
      if (roll < 0.58) {
        // DOCTOR DOOM SPECIAL A: Latverian Arcane Sigil Telegraph -> Emerald Mystic Sky-Pillar!
        const targetPt = player.position.clone();
        this.hud.showBanner('⚠ DODGE DOOM’S LATVERIAN SIGIL!', 1.5);
        this._spawnDangerTelegraph(targetPt, 6.2, 1.15, 0x28ff72, (strikePos) => {
          if (boss.claimed || boss.state === 'DEFEATED') return;
          const col = new THREE.Mesh(
            new THREE.CylinderGeometry(1.8, 2.5, 140, 16, 1, true),
            new THREE.MeshBasicMaterial({ color: 0x28ff72, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
          );
          col.position.set(strikePos.x, strikePos.y + 70, strikePos.z);
          const light = new THREE.PointLight(0x28ff72, 34, 32);
          light.position.set(strikePos.x, strikePos.y + 4, strikePos.z);
          this.scene.add(col, light);
          this.audio.playExplosion();
          this.cameraCtrl.addShake(0.75);
          if (this.vfx) this.vfx.spawnScorchDecal(strikePos, 5.4, 0x28ff72);
          if (player.position.distanceTo(strikePos) < 6.4) {
            player.takeDamage(phase2 ? 30 : 24, strikePos);
          }
          this.bossFX.push({
            life: 0.85, maxLife: 0.85,
            update: (p) => { col.scale.set(1.2 - p * 0.9, 1, 1.2 - p * 0.9); col.material.opacity = (1 - p) * 0.92; light.intensity = (1 - p) * 34; },
            cleanup: () => this.scene.remove(col, light),
          });
        });
      } else {
        // DOCTOR DOOM SPECIAL B: Tri-Beam Latverian Emerald Gauntlet Lasers!
        const origin = boss.pos.clone().add(new THREE.Vector3(0, 1.55, 0));
        const toP = player.position.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(origin).normalize();
        const bGeo = new THREE.CylinderGeometry(0.06, 0.09, 28, 8);
        bGeo.translate(0, 14, 0); bGeo.rotateX(Math.PI / 2);
        const meshes = [];
        for (const spread of [-0.18, 0, 0.18]) {
          const dir = toP.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spread);
          const m = new THREE.Mesh(bGeo, new THREE.MeshBasicMaterial({ color: 0x28ff72, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending }));
          m.position.copy(origin);
          m.lookAt(origin.clone().addScaledVector(dir, 28));
          this.scene.add(m);
          meshes.push(m);
        }
        this.audio.playBatarangHit();
        if (player.position.distanceTo(origin) < 26 && player.dodgeTimer <= 0) {
          player.takeDamage(phase2 ? 18 : 14, origin);
        }
        this.bossFX.push({
          life: 0.52, maxLife: 0.52,
          update: (p) => { for (const m of meshes) m.material.opacity = (1 - p) * 0.92; },
          cleanup: () => { for (const m of meshes) this.scene.remove(m); },
        });
      }
    } else {
      // BLACK ADAM SPECIALS: Twin Sky Thunderbolt Telegraphs OR Lightning Blink Ambush!
      if (roll < 0.6) {
        const pt1 = player.position.clone();
        this.hud.showBanner('⚠ DODGE KAHNDAQ THUNDERBOLTS!', 1.4);
        this._spawnDangerTelegraph(pt1, 5.2, 1.0, 0xffcc32, (strikePos) => {
          if (boss.claimed || boss.state === 'DEFEATED') return;
          if (atmosphere) atmosphere.triggerLightning(true);
          const col = new THREE.Mesh(
            new THREE.CylinderGeometry(0.9, 1.5, 140, 12, 1, true),
            new THREE.MeshBasicMaterial({ color: 0xffe878, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
          );
          col.position.set(strikePos.x, strikePos.y + 70, strikePos.z);
          this.scene.add(col);
          this.audio.playExplosion();
          this.cameraCtrl.addShake(0.7);
          if (this.vfx) this.vfx.spawnScorchDecal(strikePos, 4.6, 0xffcc32);
          if (player.position.distanceTo(strikePos) < 5.4) {
            player.takeDamage(phase2 ? 26 : 20, strikePos);
          }
          this.bossFX.push({
            life: 0.75, maxLife: 0.75,
            update: (p) => { col.material.opacity = (1 - p) * 0.95; col.scale.set(1.1 - p * 0.85, 1, 1.1 - p * 0.85); },
            cleanup: () => this.scene.remove(col),
          });
        });
      } else {
        // Golden Lightning Blink flanking the player -> counterable strike!
        const flank = new THREE.Vector3(-Math.sin(player.yaw) * 3.4, 0, -Math.cos(player.yaw) * 3.4);
        const dest = player.position.clone().add(flank);
        const gy = this.city.getGroundHeight(dest.x, dest.z, dest.y + 5);
        boss.pos.set(dest.x, gy + boss.hoverHeight, dest.z);
        boss.state = 'WINDUP';
        boss.stateTimer = 0.95;
        boss.counterable = true;
        if (atmosphere) atmosphere.triggerLightning(true);
        this.audio.playDetectiveToggle(true);
      }
    }
  }

  _updateBackupAlly(dt, time, player) {
    const ally = this.activeBackupAlly;
    if (!ally || ally.claimed) {
      this.activeBackupAlly = null;
      return;
    }

    // Find nearest hostile Boss or conscious Street Thug within 44m of player!
    let target = null;
    let bestD = 44;
    for (const b of this.bosses) {
      if (b.claimed || b.state === 'DEFEATED') continue;
      if (b.state === 'IDLE_HOVER' && b.pos.distanceTo(player.position) > 22) continue;
      const d = b.pos.distanceTo(player.position);
      if (d < bestD) { bestD = d; target = { kind: 'boss', ref: b, pos: b.pos }; }
    }
    if (!target && this.combatAI) {
      for (const e of this.combatAI.enemies) {
        if (e.state === 'KNOCKED_OUT') continue;
        const d = e.pos.distanceTo(player.position);
        if (d < bestD) { bestD = d; target = { kind: 'enemy', ref: e, pos: e.pos }; }
      }
    }

    // Position ally near target (or flank beside player)
    const desired = target
      ? target.pos.clone().add(new THREE.Vector3(Math.cos(time * 1.4) * 5.2, ally.hover ? 2.4 : 0.05, Math.sin(time * 1.4) * 5.2))
      : player.position.clone().add(new THREE.Vector3(Math.cos(player.yaw) * 3.8, ally.hover ? 1.8 : 0.05, -Math.sin(player.yaw) * 3.8));
    const gy = this.city.getGroundHeight(desired.x, desired.z, desired.y + 8);
    desired.y = ally.hover ? Math.max(gy + 1.8, desired.y) : gy + 0.05;

    const moveRate = ally.id === 'flash' ? 16 : (ally.hover ? 11 : 8.5);
    ally.pos.lerp(desired, Math.min(1, dt * moveRate * 0.45));
    ally.group.position.copy(ally.pos);

    const lookPt = target ? target.pos : player.position;
    const tYaw = Math.atan2(lookPt.x - ally.pos.x, lookPt.z - ally.pos.z);
    ally.group.rotation.y = tYaw;

    // Fire live signature 3D combat attacks at hostiles every 2.2s!
    if (target) {
      ally.attackTimer = (ally.attackTimer || 1.5) - dt;
      if (ally.attackTimer <= 0) {
        ally.attackTimer = ally.id === 'flash' ? 1.4 : 2.2;
        const origin = ally.pos.clone().add(new THREE.Vector3(0, 1.55, 0));
        const end = target.pos.clone().add(new THREE.Vector3(0, 1.35, 0));
        const len = Math.max(0.5, origin.distanceTo(end));
        const beamHex = ally.auraColor || 0x4cb4ff;
        const bGeo = new THREE.CylinderGeometry(0.06, 0.08, len, 8);
        bGeo.translate(0, len * 0.5, 0); bGeo.rotateX(Math.PI / 2);
        const beam = new THREE.Mesh(bGeo, new THREE.MeshBasicMaterial({ color: beamHex, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending }));
        beam.position.copy(origin);
        beam.lookAt(end);
        this.scene.add(beam);
        this.bossFX.push({
          life: 0.32, maxLife: 0.32,
          update: (p) => { beam.material.opacity = (1 - p) * 0.92; },
          cleanup: () => this.scene.remove(beam),
        });

        const dmg = ally.id === 'superman' ? 32 : (ally.id === 'wonderwoman' || ally.id === 'shazam' ? 28 : 22);
        if (target.kind === 'boss') {
          this.damageBoss(dmg, origin, false, target.ref);
        } else if (this.combatAI) {
          this.combatAI._damageEnemy(target.ref, dmg, origin, true);
        }
      }
    }
  }

  tryCounterBoss(player) {
    for (const b of this.bosses) {
      if (b.claimed || b.state !== 'WINDUP' || !b.counterable) continue;
      const d = b.pos.distanceTo(player.position);
      if (d > 8.8) continue;

      const toB = b.pos.clone().sub(player.position);
      toB.y = 0;
      if (toB.lengthSq() > 0.01) {
        toB.normalize();
        player.yaw = Math.atan2(toB.x, toB.z);
        if (d > 1.8) player.position.addScaledVector(toB, Math.min(d - 1.5, 3.0));
      }
      player.character.triggerCounter();
      player.comboCount += 3;
      player.comboTimer = 5.0;
      b.counterable = false;
      this.audio.playCounterClang();
      this.damageBoss(46, player.position, true, b);
      return true;
    }
    return false;
  }

  isBossActive() {
    for (const b of this.bosses) {
      if (!b.claimed && (b.state === 'COMBAT' || b.state === 'WINDUP' || b.state === 'STUNNED')) {
        this.boss = b;
        return true;
      }
    }
    return false;
  }

  update(dt, time, player, detectiveAmount, atmosphere) {
    // Tick Justice League support buffs
    if (this.buffs.damageTimer > 0) {
      this.buffs.damageTimer -= dt;
      if (this.buffs.damageTimer <= 0) this.buffs.damageMult = 1.0;
    }
    if (this.buffs.speedTimer > 0) {
      this.buffs.speedTimer -= dt;
      if (this.buffs.speedTimer <= 0) this.buffs.speedMult = 1.0;
    }

    // Animate all 10 Justice League Allies (skip whichever one is player-controlled or in live team-up!)
    for (const a of this.allies) {
      if (a.claimed || a.inTeamUp) continue;
      if (a.hover) {
        a.pos.y = a.basePos.y + Math.sin(time * 2.1 + a.phase) * (a.hoverAmp || 0.2);
      }
      a.group.position.copy(a.pos);

      // Subtle heroic breathing scale pulse
      const breath = 1.0 + Math.sin(time * 2.2 + a.phase) * 0.006;
      a.group.scale.y = a.group.scale.x * breath;

      // Smoothly turn to face Batman when he approaches!
      const dist = a.pos.distanceTo(player.position);
      if (dist < 14) {
        const targetYaw = Math.atan2(player.position.x - a.pos.x, player.position.z - a.pos.z);
        let diff = ((targetYaw - a.group.rotation.y + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (diff < -Math.PI) diff += Math.PI * 2;
        a.group.rotation.y += diff * Math.min(1, dt * 4.5);
      }
    }

    // Update live Justice League combat backup partner!
    this._updateBackupAlly(dt, time, player);

    // Update active 3D boss telegraphs, beams, spikes & ally blasts
    for (let i = this.bossFX.length - 1; i >= 0; i--) {
      const fx = this.bossFX[i];
      fx.life -= dt;
      const p = THREE.MathUtils.clamp(1 - fx.life / fx.maxLife, 0, 1);
      if (fx.life <= 0) {
        fx.cleanup();
        this.bossFX.splice(i, 1);
      } else {
        fx.update(p, dt);
      }
    }

    // Animate crackling 3D Speed Force & Shazam / Kahndaq Lightning Bolts!
    for (let i = 0; i < this.lightningBolts.length; i++) {
      const b = this.lightningBolts[i];
      const arr = b.line.geometry.attributes.position.array;
      const angleBase = time * 2.8 + b.phase;
      for (let s = 0; s < b.segs; s++) {
        const t = s / (b.segs - 1);
        const ang = angleBase + t * 2.4 + (Math.random() - 0.5) * 0.9;
        const r = b.radius * (0.45 + Math.random() * 0.65);
        arr[s * 3]     = Math.cos(ang) * r;
        arr[s * 3 + 1] = 0.2 + t * b.height + (Math.random() - 0.5) * 0.25;
        arr[s * 3 + 2] = Math.sin(ang) * r;
      }
      b.line.geometry.attributes.position.needsUpdate = true;
      b.line.material.opacity = Math.random() > 0.25 ? 0.82 : 0.15;
    }

    // Update ALL Super-Villain World Bosses (Black Adam, Doomsday, Doctor Doom!)
    for (const boss of this.bosses) {
      if (boss.claimed) continue;
      boss.xrayMat.opacity = boss.state === 'DEFEATED' ? 0 : detectiveAmount * 0.85;

      if (boss.state === 'DEFEATED') {
        const groundY = this.city.getGroundHeight(boss.pos.x, boss.pos.z, boss.pos.y + 2);
        boss.pos.y = THREE.MathUtils.lerp(boss.pos.y, groundY + 0.18, Math.min(1, dt * 5));
        boss.group.rotation.x = THREE.MathUtils.lerp(boss.group.rotation.x, -Math.PI / 2, Math.min(1, dt * 5));
        boss.group.position.copy(boss.pos);
        continue;
      }

      boss.pos.addScaledVector(boss.vel, dt);
      boss.vel.multiplyScalar(Math.max(0, 1 - dt * 6));

      const toP = player.position.clone().sub(boss.pos);
      const dist = toP.length();
      const horizDir = new THREE.Vector3(toP.x, 0, toP.z);
      const hDist = horizDir.length() || 0.001;
      horizDir.divideScalar(hDist);

      const groundY = this.city.getGroundHeight(boss.pos.x, boss.pos.z, boss.pos.y + 3);
      const hoverBob = boss.hoverHeight > 0.15 ? Math.sin(time * 2.5 + boss.pos.x) * 0.24 : 0;
      boss.pos.y = groundY + boss.hoverHeight + hoverBob;

      // Tick Doctor Doom's Phase 2 Arcane Shield if active
      if (boss.shieldTimer > 0) {
        boss.shieldTimer -= dt;
        if (boss.shieldMesh) {
          boss.shieldMesh.rotation.y += dt * 2.2;
          boss.shieldMesh.rotation.x += dt * 1.1;
        }
        if (boss.shieldTimer <= 0 && boss.shieldMesh) {
          boss.group.remove(boss.shieldMesh);
          boss.shieldMesh = null;
        }
      }

      if (boss.state === 'IDLE_HOVER') {
        boss.yaw = Math.atan2(horizDir.x, horizDir.z);
        if (dist < 12.5 && Math.abs(player.position.y - boss.pos.y) < 5.0) {
          boss.state = 'COMBAT';
          boss.phase = boss.phase || 1;
          boss.specialCooldown = 3.0;
          this.boss = boss;
          this.hud.showComms(`${boss.name} // ${boss.subtitle}`, boss.engageQuote, 6.5);
          this.hud.showBanner(`BOSS ENGAGED — ${boss.name}  |  [U] CALL JUSTICE LEAGUE BACKUP`);
          if (this.onBossEngaged) this.onBossEngaged(boss);
        }
      } else if (boss.state === 'STUNNED') {
        boss.stateTimer -= dt;
        boss.group.rotation.z = Math.sin(time * 28) * 0.12;
        if (boss.stateTimer <= 0) {
          boss.group.rotation.z = 0;
          boss.state = 'COMBAT';
        }
      } else if (boss.state === 'COMBAT') {
        boss.yaw = Math.atan2(horizDir.x, horizDir.z);
        if (dist > 56) {
          boss.state = 'IDLE_HOVER';
        } else if (hDist > 3.1) {
          const spd = (boss.moveSpeed || 5.2) * ((boss.phase || 1) >= 2 ? 1.2 : 1.0);
          boss.pos.addScaledVector(horizDir, spd * dt);
        } else {
          boss.attackCooldown -= dt;
          if (boss.attackCooldown <= 0) {
            boss.state = 'WINDUP';
            boss.stateTimer = 0.85;
            boss.counterable = true;
          }
        }
        // Signature Multi-Phase Boss Attacks (Bone-Spike Slam, Thermal Sweep, Doom Sigil/Lasers, Black Adam Bolts/Blink!)
        boss.specialCooldown = (boss.specialCooldown !== undefined ? boss.specialCooldown : 4.0) - dt;
        if (boss.specialCooldown <= 0 && dist < 26) {
          boss.specialCooldown = (boss.phase || 1) >= 2 ? 4.4 : 6.4;
          this._executeBossSignatureAttack(boss, player, atmosphere);
        }
      } else if (boss.state === 'WINDUP') {
        boss.yaw = Math.atan2(horizDir.x, horizDir.z);
        boss.stateTimer -= dt;
        boss.group.rotation.x = THREE.MathUtils.lerp(boss.group.rotation.x, 0.24, dt * 8);
        if (boss.stateTimer <= 0) {
          boss.counterable = false;
          boss.group.rotation.x = 0;
          if (boss.pos.distanceTo(player.position) < 3.9) {
            const hit = player.takeDamage(boss.attackDamage || 20, boss.pos);
            if (hit) {
              this.audio.playPunchImpact(true);
              this.cameraCtrl.addShake(0.5);
            }
          }
          boss.state = 'COMBAT';
          boss.attackCooldown = 1.85;
        }
      }

      boss.group.position.copy(boss.pos);
      boss.group.rotation.y = boss.yaw;
    }
  }
}
