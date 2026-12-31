import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { CapePhysics } from './CapePhysics.js';

/**
 * AAA Rigged Armored Batman Character Controller & Real-Time Skeletal Animator.
 * - Loads the high-poly 108,114-vertex Unreal Engine Armored Batman FBX (`assets/batman/armored_batman.fbx`)
 *   with its 2K/4K Diffuse + DirectX Normal maps (`Body`, `Head`, `Backpack/Cape`).
 * - Synthesizes pixel-accurate Glowing White/Cyan Eye Emissive Map straight from `Head_D.png`
 *   and Armor PBR Roughness/Metalness Maps from `Body_D.png`.
 * - Animates all major skeletal bones (`pelvis`, `spine_01..05`, `neck_01`, `head`, `C_jaw`,
 *   `clavicle/upperarm/lowerarm/hand`, `thigh/calf/foot`) via exact Character-Space Quaternion
 *   retargeting so every animation state is anatomically crisp.
 * - Drives all 34 rigged FBX Cape Bones (`cape_00..08_l/r`, `cape_mid_01..07_l/r`) with a
 *   real-time spring-damper cloth simulation responding to Gotham storm wind, velocity drag,
 *   freefall flutter, and Bat-Glide wing spread, paired seamlessly with `CapePhysics` glider wings!
 */
export class BatmanCharacter {
  constructor(scene, textures, onLoaded = null) {
    this.scene = scene;
    this.textures = textures;
    this.onLoaded = onLoaded;

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.modelReady = false;
    this.fbxRoot = null;
    this.bones = {};
    this.boneMeta = {}; // { restLocalQ, parentWorldQ, invParentWorldQ, curEuler }
    this.capeChains = []; // 4 physics-driven bone chains
    this.materials = { body: null, head: null, cape: null };

    this.animState = 'idle';
    this.animTime = 0;
    this.attackComboIndex = 0;
    this.attackTimer = 0;
    this.counterTimer = 0;
    this.dodgeTimer = 0;
    this.takedownTimer = 0;
    this.batarangTimer = 0;
    this.landImpactTimer = 0;
    this.softLandTimer = 0;
    this.jumpAnimTime = 0;
    this.stridePhase = 0;
    this.bankAngle = 0;
    this.pitchAngle = 0;
    this.lastFootstepHalfCycle = 0;
    this.onFootstep = null;

    // Reusable math scratch objects (zero per-frame GC churn)
    this._qChar = new THREE.Quaternion();
    this._qLocalDelta = new THREE.Quaternion();
    this._qTarget = new THREE.Quaternion();
    this._euler = new THREE.Euler(0, 0, 0, 'YXZ');
    this._bodyCenter = new THREE.Vector3();
    this._bodyQuat = new THREE.Quaternion();
    this._worldBack = new THREE.Vector3();
    this._worldRight = new THREE.Vector3();

    // Cape glider canopy / fallback cape
    this.cape = new CapePhysics(scene, textures);

    // Shoulder anchor points for glider wing canopy
    this.capeAnchorNodes = [];
    const anchorOffsets = [
      [-0.32, 1.54, -0.10],
      [-0.17, 1.57, -0.14],
      [0.0,   1.59, -0.15],
      [0.17,  1.57, -0.14],
      [0.32,  1.54, -0.10],
    ];
    for (const [ax, ay, az] of anchorOffsets) {
      const node = new THREE.Object3D();
      node.position.set(ax, ay, az);
      this.root.add(node);
      this.capeAnchorNodes.push(node);
    }
    this._anchorWorldVecs = this.capeAnchorNodes.map(() => new THREE.Vector3());

    // Grapple gun & handheld Batarang meshes (parented to hand_r once FBX loads)
    this.matSteel = new THREE.MeshStandardMaterial({ color: 0x526072, roughness: 0.28, metalness: 0.88 });
    this.matDarkGrip = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.55, metalness: 0.35 });

    this.grappleGun = new THREE.Group();
    const gBarrel = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.28), this.matSteel);
    gBarrel.position.set(0, -0.02, 0.14);
    const gGrip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.12, 0.055), this.matDarkGrip);
    gGrip.position.set(0, -0.07, 0.03);
    this.grappleGun.add(gBarrel, gGrip);
    this.grappleGun.visible = false;
    this.root.add(this.grappleGun);

    this.handBatarang = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.016, 0.09), this.matSteel);
    this.handBatarang.visible = false;
    this.root.add(this.handBatarang);

    // Taut Grapple Cable Beam
    const cableGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.grappleLine = new THREE.Line(
      cableGeo,
      new THREE.LineBasicMaterial({ color: 0x8be0ff })
    );
    this.grappleLine.visible = false;
    this.grappleLine.frustumCulled = false;
    this.scene.add(this.grappleLine);

    // Start loading the real AAA Armored Batman FBX & 2K/4K textures immediately!
    this._loadArmoredBatmanFBX();
  }

  /**
   * Generates a crisp Emissive Eye Lens mask directly from Head_D.png
   * by isolating Batman's cyan-white sculpted cowl eyes!
   */
  _buildHeadEyeEmissiveTexture(headDiffuseTex) {
    const img = headDiffuseTex.image;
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
      // Sculpted eyes on Head_D.png are luminous cyan-blue (B significantly higher than R)
      if (b > 110 && g > 95 && (b - r) > 28) {
        d[i] = 220;
        d[i + 1] = 248;
        d[i + 2] = 255;
        d[i + 3] = 255;
      } else {
        d[i] = 0; d[i + 1] = 0; d[i + 2] = 0; d[i + 3] = 255;
      }
    }
    ctx.putImageData(id, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  /**
   * Generates PBR Roughness & Metalness maps from Body_D.png so metallic gunmetal
   * armor plates gleam softly in Gotham's rain while fabric & leather straps stay matte.
   */
  _buildBodyPBRMaps(bodyDiffuseTex) {
    const img = bodyDiffuseTex.image;
    if (!img) return {};
    const w = 512, h = 512;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    const src = ctx.getImageData(0, 0, w, h).data;

    const rCanvas = document.createElement('canvas'); rCanvas.width = w; rCanvas.height = h;
    const mCanvas = document.createElement('canvas'); mCanvas.width = w; mCanvas.height = h;
    const rCtx = rCanvas.getContext('2d');
    const mCtx = mCanvas.getContext('2d');
    const rImg = rCtx.createImageData(w, h);
    const mImg = mCtx.createImageData(w, h);

    for (let i = 0; i < src.length; i += 4) {
      const r = src[i], g = src[i + 1], b = src[i + 2];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
      const lum = (r * 0.3 + g * 0.59 + b * 0.11) / 255;

      // Low-saturation grey/slate regions = tactical armor metal; warm/olive = leather/fabric; golden belt = metallic bronze
      const isArmor = sat < 0.24 && lum > 0.13 && lum < 0.72;
      const isGoldBelt = r > 125 && g > 105 && b < 95;
      const metalVal = isGoldBelt ? 225 : (isArmor ? 168 : 28);
      const roughVal = isGoldBelt ? 88 : (isArmor ? 115 : 195);

      rImg.data[i] = rImg.data[i + 1] = rImg.data[i + 2] = roughVal; rImg.data[i + 3] = 255;
      mImg.data[i] = mImg.data[i + 1] = mImg.data[i + 2] = metalVal; mImg.data[i + 3] = 255;
    }
    rCtx.putImageData(rImg, 0, 0);
    mCtx.putImageData(mImg, 0, 0);

    const roughnessMap = new THREE.CanvasTexture(rCanvas);
    const metalnessMap = new THREE.CanvasTexture(mCanvas);
    roughnessMap.needsUpdate = true;
    metalnessMap.needsUpdate = true;
    return { roughnessMap, metalnessMap };
  }

  _loadArmoredBatmanFBX() {
    const texLoader = new THREE.TextureLoader();
    const basePath = './assets/batman/textures/';
    const loadTex = (file, isColor = true) => new Promise((resolve) => {
      texLoader.load(basePath + file, (tex) => {
        tex.anisotropy = 8;
        if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
        resolve(tex);
      }, undefined, () => resolve(null));
    });

    const fbxLoader = new FBXLoader();

    Promise.all([
      loadTex('T_M_MED_Cavern_Armored_Body_D.png', true),
      loadTex('T_M_MED_Cavern_Armored_Body_N.png', false),
      loadTex('T_M_MED_Cavern_Armored_Head_D.png', true),
      loadTex('T_M_MED_Cavern_Armored_Head_N.png', false),
      loadTex('T_M_MED_Cavern_Backpack_D.png', true),
      loadTex('T_M_MED_Cavern_Backpack_N.png', false),
      new Promise((resolve, reject) => {
        fbxLoader.load('./assets/batman/armored_batman.fbx', resolve, undefined, reject);
      }),
    ]).then(([bodyD, bodyN, headD, headN, capeD, capeN, fbx]) => {
      const eyeEmissive = headD ? this._buildHeadEyeEmissiveTexture(headD) : null;
      const bodyPbr = bodyD ? this._buildBodyPBRMaps(bodyD) : {};

      // Unreal Engine uses DirectX normal maps -> negate Y scale for crisp Three.js OpenGL shading!
      const matBody = new THREE.MeshStandardMaterial({
        map: bodyD,
        normalMap: bodyN,
        normalScale: new THREE.Vector2(1.15, -1.15),
        roughnessMap: bodyPbr.roughnessMap || null,
        metalnessMap: bodyPbr.metalnessMap || null,
        roughness: 0.72,
        metalness: 0.75,
        envMapIntensity: 1.1,
      });

      const matHead = new THREE.MeshStandardMaterial({
        map: headD,
        normalMap: headN,
        normalScale: new THREE.Vector2(1.1, -1.1),
        roughness: 0.48,
        metalness: 0.22,
        emissive: new THREE.Color(0xcff2ff),
        emissiveMap: eyeEmissive,
        emissiveIntensity: 3.8,
        envMapIntensity: 1.0,
      });

      const matCape = new THREE.MeshStandardMaterial({
        map: capeD,
        normalMap: capeN,
        normalScale: new THREE.Vector2(1.05, -1.05),
        roughness: 0.72,
        metalness: 0.08,
        side: THREE.DoubleSide,
        envMapIntensity: 0.85,
      });

      this.materials = { body: matBody, head: matHead, cape: matCape };
      if (capeD) this.cape.applyBatmanCapeTextures(capeD, capeN);

      // Scale centimeters (166.66cm) -> heroic 1.94m physical Batman height
      const scale = 1.94 / 166.66;
      fbx.scale.setScalar(scale);
      fbx.position.set(0, 0.002, 0);

      // Assign exact PBR material slots & collect full bone skeleton
      fbx.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          obj.frustumCulled = false;

          const assignMat = (m) => {
            const n = (m && m.name ? m.name : '').toLowerCase();
            if (n.includes('head')) return matHead;
            if (n.includes('backpack') || n.includes('pack') || n.includes('cape')) return matCape;
            return matBody;
          };

          if (Array.isArray(obj.material)) {
            obj.material = obj.material.map(assignMat);
          } else {
            obj.material = assignMat(obj.material);
          }
        }
        if (obj.isBone) {
          this.bones[obj.name] = obj;
        }
      });

      // Capture exact bind-pose world & parent-world orientations at identity root
      const tempParent = new THREE.Group();
      tempParent.add(fbx);
      tempParent.updateMatrixWorld(true);

      for (const name of Object.keys(this.bones)) {
        const b = this.bones[name];
        const parentWorldQ = new THREE.Quaternion();
        if (b.parent) b.parent.getWorldQuaternion(parentWorldQ);
        this.boneMeta[name] = {
          restLocalQ: b.quaternion.clone(),
          restPos: b.position.clone(),
          parentWorldQ,
          invParentWorldQ: parentWorldQ.clone().invert(),
          curRx: 0,
          curRy: 0,
          curRz: 0,
          curLx: 0,
          curLy: 0,
          curLz: 0,
        };
      }

      // Build the 4 real-time spring-damper physics chains for the 34 FBX cape bones!
      const chainDefs = [
        { side: -1.0, outer: true,  names: ['cape_00_l','cape_01_l','cape_02_l','cape_03_l','cape_04_l','cape_05_l','cape_06_l','cape_07_l','cape_08_l'] },
        { side: -0.4, outer: false, names: ['cape_mid_01_l','cape_mid_02_l','cape_mid_03_l','cape_mid_04_l','cape_mid_05_l','cape_mid_06_l','cape_mid_07_l'] },
        { side:  0.4, outer: false, names: ['cape_mid_01_r','cape_mid_02_r','cape_mid_03_r','cape_mid_04_r','cape_mid_05_r','cape_mid_06_r','cape_mid_07_r'] },
        { side:  1.0, outer: true,  names: ['cape_00_r','cape_01_r','cape_02_r','cape_03_r','cape_04_r','cape_05_r','cape_06_r','cape_07_r','cape_08_r'] },
      ];

      this.capeChains = chainDefs.map((def) => ({
        side: def.side,
        outer: def.outer,
        links: def.names
          .filter((n) => !!this.bones[n])
          .map((n, idx, arr) => ({
            name: n,
            t: (idx + 1) / arr.length,
            pitch: 0,
            pitchVel: 0,
            sway: 0,
            swayVel: 0,
          })),
      }));

      this.fbxRoot = fbx;
      this.root.add(fbx);
      this.modelReady = true;

      if (this.onLoaded) this.onLoaded();
    }).catch((err) => {
      console.error('Failed to load Armored Batman FBX:', err);
    });
  }

  /**
   * Rotates any Unreal FBX bone cleanly in intuitive Character-Space Euler angles:
   *  rx: pitch (+X pitches hanging limbs BACK / leans torso FORWARD; -X raises limbs FORWARD)
   *  ry: yaw   (+Y turns LEFT, -Y turns RIGHT)
   *  rz: roll  (+Z raises left arm UP / lowers right arm DOWN; -Z lowers left arm DOWN / raises right arm UP)
   */
  _poseBone(name, targetRx, targetRy, targetRz, blend) {
    const b = this.bones[name];
    const meta = this.boneMeta[name];
    if (!b || !meta) return;

    meta.curRx = THREE.MathUtils.lerp(meta.curRx, targetRx, blend);
    meta.curRy = THREE.MathUtils.lerp(meta.curRy, targetRy, blend);
    meta.curRz = THREE.MathUtils.lerp(meta.curRz, targetRz, blend);

    this._euler.set(meta.curRx, meta.curRy, meta.curRz, 'YXZ');
    this._qChar.setFromEuler(this._euler);

    // L_new = (W_parent^-1 * Q_char * W_parent) * L_rest
    this._qLocalDelta.copy(meta.invParentWorldQ).multiply(this._qChar).multiply(meta.parentWorldQ);
    this._qTarget.copy(this._qLocalDelta).multiply(meta.restLocalQ);
    b.quaternion.copy(this._qTarget);
  }

  /**
   * Rotates a bone cleanly around its OWN LOCAL joint hinge axes (ideal for elbows, knees,
   * wrists, ankles, and finger curl — stays anatomically accurate at any parent limb orientation!).
   */
  _poseBoneLocal(name, targetLx, targetLy, targetLz, blend) {
    const b = this.bones[name];
    const meta = this.boneMeta[name];
    if (!b || !meta) return;

    meta.curLx = THREE.MathUtils.lerp(meta.curLx, targetLx, blend);
    meta.curLy = THREE.MathUtils.lerp(meta.curLy, targetLy, blend);
    meta.curLz = THREE.MathUtils.lerp(meta.curLz, targetLz, blend);

    this._euler.set(meta.curLx, meta.curLy, meta.curLz, 'XYZ');
    this._qLocalDelta.setFromEuler(this._euler);
    b.quaternion.copy(meta.restLocalQ).multiply(this._qLocalDelta);
  }

  /**
   * Curls all fingers & thumbs into crisp clenched Batman combat fists (or relaxed grip when gliding).
   */
  _poseHandsFist(curlLeft, curlRight, blend) {
    const fingers = ['index', 'middle', 'ring', 'pinky'];
    for (let i = 0; i < fingers.length; i++) {
      const f = fingers[i];
      // Natural cascade: pinky curls slightly tighter than index
      const extra = i * 0.08;
      this._poseBoneLocal(`${f}_01_l`, 0, 0, (curlLeft + extra) * 0.88, blend);
      this._poseBoneLocal(`${f}_02_l`, 0, 0, (curlLeft + extra) * 1.05, blend);
      this._poseBoneLocal(`${f}_03_l`, 0, 0, (curlLeft + extra) * 0.85, blend);

      this._poseBoneLocal(`${f}_01_r`, 0, 0, (curlRight + extra) * 0.88, blend);
      this._poseBoneLocal(`${f}_02_r`, 0, 0, (curlRight + extra) * 1.05, blend);
      this._poseBoneLocal(`${f}_03_r`, 0, 0, (curlRight + extra) * 0.85, blend);
    }
    // Tuck thumbs naturally across clenched knuckles
    this._poseBoneLocal('thumb_01_l', 0.25 * curlLeft, 0, 0.35 * curlLeft, blend);
    this._poseBoneLocal('thumb_02_l', 0, 0, 0.55 * curlLeft, blend);
    this._poseBoneLocal('thumb_03_l', 0, 0, 0.55 * curlLeft, blend);

    this._poseBoneLocal('thumb_01_r', 0.25 * curlRight, 0, 0.35 * curlRight, blend);
    this._poseBoneLocal('thumb_02_r', 0, 0, 0.55 * curlRight, blend);
    this._poseBoneLocal('thumb_03_r', 0, 0, 0.55 * curlRight, blend);
  }

  triggerAttack(comboIndex) {
    this.attackComboIndex = comboIndex % 4;
    this.attackTimer = 0.44;
  }

  triggerCounter() { this.counterTimer = 0.50; }
  triggerDodge() { this.dodgeTimer = 0.46; }
  triggerTakedown() { this.takedownTimer = 0.85; }
  triggerBatarang() { this.batarangTimer = 0.34; }
  triggerHardLanding() { this.landImpactTimer = 0.48; }
  triggerSoftLanding() { this.softLandTimer = 0.24; }
  triggerJumpLaunch() { this.jumpAnimTime = 0; }

  setGrappleCable(visible, targetPos = null) {
    this.grappleGun.visible = visible;
    this.grappleLine.visible = visible && !!targetPos;
    if (visible && targetPos) {
      const handWorld = new THREE.Vector3();
      if (this.bones.hand_r) {
        this.bones.hand_r.getWorldPosition(handWorld);
        this.grappleGun.position.copy(this.root.worldToLocal(handWorld.clone()));
      } else {
        this.grappleGun.getWorldPosition(handWorld);
      }
      const arr = this.grappleLine.geometry.attributes.position.array;
      arr[0] = handWorld.x; arr[1] = handWorld.y; arr[2] = handWorld.z;
      arr[3] = targetPos.x; arr[4] = targetPos.y; arr[5] = targetPos.z;
      this.grappleLine.geometry.attributes.position.needsUpdate = true;
    }
  }

  update(dt, time, stateInfo) {
    const {
      position,
      yaw,
      velocity,
      state,
      isCrouching,
      bank = 0,
      pitch = 0,
      wind,
      groundHeight,
      wetness = 0.85,
      detectiveAmount = 0,
    } = stateInfo;

    this.animTime += dt;
    this.animState = state;
    this.root.position.copy(position);
    this.root.rotation.y = yaw;

    // Tick action timers
    this.attackTimer = Math.max(0, this.attackTimer - dt);
    this.counterTimer = Math.max(0, this.counterTimer - dt);
    this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
    this.takedownTimer = Math.max(0, this.takedownTimer - dt);
    this.batarangTimer = Math.max(0, this.batarangTimer - dt);
    this.landImpactTimer = Math.max(0, this.landImpactTimer - dt);
    this.softLandTimer = Math.max(0, this.softLandTimer - dt);
    if (state === 'jump' || state === 'fall') {
      this.jumpAnimTime += dt;
    } else {
      this.jumpAnimTime = 0;
    }

    // Update PBR wetness & glowing cowl eye lenses!
    if (this.materials.body) {
      this.materials.body.roughness = THREE.MathUtils.lerp(0.76, 0.50, wetness);
    }
    if (this.materials.head) {
      this.materials.head.roughness = THREE.MathUtils.lerp(0.56, 0.36, wetness);
      this.materials.head.emissive.setHex(detectiveAmount > 0.3 ? 0x4de6ff : 0xdaf4ff);
      this.materials.head.emissiveIntensity = THREE.MathUtils.lerp(3.6, 6.2, detectiveAmount);
    }
    if (this.materials.cape) {
      this.materials.cape.roughness = THREE.MathUtils.lerp(0.78, 0.58, wetness);
    }

    const blend = Math.min(1, dt * 13.0);
    const horizSpeed = Math.hypot(velocity.x, velocity.z);

    if (this.modelReady) {
      this._animateFBXSkeleton(dt, time, blend, horizSpeed, velocity.y, state, isCrouching, bank, pitch);
      this._simulateFBXCapeBones(dt, time, velocity, wind, state === 'glide', bank);

      // Sync hand-held gadgets to live right hand bone
      if (this.bones.hand_r) {
        const hw = new THREE.Vector3();
        this.bones.hand_r.getWorldPosition(hw);
        this.root.worldToLocal(hw);
        this.handBatarang.position.copy(hw);
        this.handBatarang.visible = this.batarangTimer > 0.14;
      }
    }

    // Update world matrices & step Bat-Glider aerodynamic wing canopy
    this.root.updateMatrixWorld(true);
    if (this.bones.spine_05 && this.bones.upperarm_l && this.bones.upperarm_r) {
      const pL = new THREE.Vector3(), pR = new THREE.Vector3(), pC = new THREE.Vector3();
      this.bones.upperarm_l.getWorldPosition(pL);
      this.bones.upperarm_r.getWorldPosition(pR);
      this.bones.spine_05.getWorldPosition(pC);
      pC.y += 0.12;
      this._anchorWorldVecs[0].copy(pR);
      this._anchorWorldVecs[1].copy(pR).lerp(pC, 0.5);
      this._anchorWorldVecs[2].copy(pC);
      this._anchorWorldVecs[3].copy(pL).lerp(pC, 0.5);
      this._anchorWorldVecs[4].copy(pL);
      this._bodyCenter.copy(pC);
      this.bones.spine_05.getWorldQuaternion(this._bodyQuat);
      // Use root orientation for glider wing canopy basis
      this._bodyQuat.copy(this.root.quaternion);
    } else {
      for (let i = 0; i < this.capeAnchorNodes.length; i++) {
        this.capeAnchorNodes[i].getWorldPosition(this._anchorWorldVecs[i]);
      }
      this._bodyCenter.copy(position).add(new THREE.Vector3(0, 1.45, 0));
      this._bodyQuat.copy(this.root.quaternion);
    }

    this.cape.update(dt, time, {
      anchors: this._anchorWorldVecs,
      bodyCenter: this._bodyCenter,
      bodyQuat: this._bodyQuat,
      playerVel: velocity,
      wind,
      isGliding: state === 'glide',
      groundHeight,
      wetness,
    });
  }

  /**
   * Drives the real 279-bone Unreal Armored Batman skeleton with anatomically verified
   * Character-Space limb swings + Local-Hinge elbows, knees, ankles, wrists & clenched fists!
   * Verified local joint signs:
   *   Elbow bend forward:    poseBoneLocal('lowerarm_l/r', 0, 0, -bend)   (0..2.1 rad)
   *   Knee bend backward:    poseBoneLocal('calf_l/r',     0, 0, -bend)   (0..2.1 rad)
   *   Ankle L toes up/down:  poseBoneLocal('foot_l', +up/-down, 0, 0)
   *   Ankle R toes up/down:  poseBoneLocal('foot_r', 0, 0, -up/+down)
   *   Finger curl into fist: poseBoneLocal('index_01_l/r', 0, 0, +curl)
   */
  _animateFBXSkeleton(dt, time, blend, horizSpeed, velY, state, isCrouching, bank, pitch) {
    const breath = Math.sin(time * 2.3);

    // Default Heroic Brooding Batman Stance
    let pelvisDrop = 0;
    let pelvisRot = [0.02, 0, 0];
    let spine1 = [0.03 + breath * 0.012, 0, 0];
    let spine3 = [0.03 + breath * 0.015, 0, 0];
    let neck = [-0.03, 0, 0];
    let head = [0.04, Math.sin(time * 0.52) * 0.14, 0];
    let clavL = [0, 0, 0], clavR = [0, 0, 0];

    // Arms relaxed at sides (down from A-pose: L=-0.64, R=+0.64) with athletic forearm readiness
    let uArmL = [0.04, 0.0, -0.64], elbowL = 0.36, wristL = [0, 0, 0];
    let uArmR = [0.04, 0.0,  0.64], elbowR = 0.36, wristR = [0, 0, 0];
    let fistL = 0.85, fistR = 0.85;

    let thighL = [-0.04, 0.06, -0.04], kneeL = 0.08, footL = 0;
    let thighR = [0.05, -0.06,  0.04], kneeR = 0.10, footR = 0;

    if (this.takedownTimer > 0) {
      const p = 1 - this.takedownTimer / 0.85;
      pelvisDrop = -24;
      pelvisRot = [0.22, -0.3 + p * 0.75, 0];
      spine1 = [0.25, 0, 0];
      uArmL = [-1.25, 0.3, -0.25]; elbowL = 1.25;
      uArmR = [-1.35, -0.35, 0.25]; elbowR = 1.35;
      thighL = [-0.72, 0, 0]; kneeL = 1.05;
      thighR = [0.3, 0, 0]; kneeR = 0.55;
      fistL = 1.1; fistR = 1.1;
    } else if (this.counterTimer > 0) {
      const p = 1 - this.counterTimer / 0.50;
      pelvisDrop = -10;
      pelvisRot = [0.1, p < 0.4 ? -0.55 : 0.7, 0];
      spine3 = [0.14, p < 0.4 ? -0.25 : 0.45, 0];
      uArmL = [-1.15, 0.4, -0.18]; elbowL = 1.35;
      uArmR = [p < 0.4 ? -0.45 : -1.45, 0, 0.15]; elbowR = p < 0.4 ? 1.25 : 0.28;
      thighL = [-0.45, 0, 0]; kneeL = 0.55;
      thighR = [0.35, 0, 0]; kneeR = 0.38;
      fistL = 1.15; fistR = 1.15;
    } else if (this.attackTimer > 0) {
      const p = 1 - this.attackTimer / 0.44;
      const snap = Math.sin(p * Math.PI);
      fistL = 1.15; fistR = 1.15;
      if (this.attackComboIndex === 0) {
        // Right Cross Haymaker
        pelvisDrop = -8;
        spine1 = [0.14, -0.35 + snap * 0.9, 0];
        spine3 = [0.12, -0.2 + snap * 0.5, 0];
        clavR = [0, 0.22 * snap, 0];
        uArmR = [-1.45 * snap - 0.25, 0.15, 0.22]; elbowR = 0.2 + (1 - snap) * 1.05;
        uArmL = [-0.75, 0.25, -0.35]; elbowL = 1.45;
        thighL = [-0.38, 0, 0]; kneeL = 0.45;
        thighR = [0.32, 0, 0]; kneeR = 0.32;
      } else if (this.attackComboIndex === 1) {
        // Left Hook
        pelvisDrop = -10;
        spine1 = [0.16, 0.4 - snap * 0.95, 0];
        clavL = [0, -0.22 * snap, 0];
        uArmL = [-1.35 * snap - 0.2, -0.35 * snap, -0.1]; elbowL = 1.1;
        uArmR = [-0.65, -0.2, 0.35]; elbowR = 1.35;
        thighR = [-0.42, 0, 0]; kneeR = 0.5;
      } else if (this.attackComboIndex === 2) {
        // Spinning Roundhouse Kick
        pelvisDrop = 4;
        pelvisRot = [0.08, p * Math.PI * 2, -0.2 * snap];
        thighR = [-1.52 * snap, 0, 0.35 * snap]; kneeR = 0.18; footR = -0.35;
        uArmL = [-0.4, 0, -0.15]; elbowL = 1.0;
        uArmR = [-0.4, 0,  0.15]; elbowR = 1.0;
      } else {
        // Leaping Uppercut Smash
        pelvisDrop = 10 * snap;
        spine1 = [-0.16 * snap, -0.3 + snap * 0.8, 0];
        uArmR = [-2.1 * snap - 0.2, 0, 0.25]; elbowR = 0.85;
        uArmL = [0.4, 0, -0.3]; elbowL = 0.9;
        thighL = [-0.65 * snap, 0, 0]; kneeL = 1.05 * snap;
      }
    } else if (this.dodgeTimer > 0) {
      const p = 1 - this.dodgeTimer / 0.46;
      pelvisDrop = -34;
      pelvisRot = [p * Math.PI * 2, 0, 0];
      spine1 = [0.45, 0, 0];
      uArmL = [-1.0, 0, -0.35]; elbowL = 1.45;
      uArmR = [-1.0, 0, 0.35]; elbowR = 1.45;
      thighL = [-1.1, 0, 0]; kneeL = 1.65;
      thighR = [-1.1, 0, 0]; kneeR = 1.65;
    } else if (state === 'glide') {
      // Iconic Wide-Armed Horizontal Arkham Bat-Glider Stance!
      this.bankAngle = THREE.MathUtils.lerp(this.bankAngle, bank, blend);
      this.pitchAngle = THREE.MathUtils.lerp(this.pitchAngle, pitch, blend);
      pelvisDrop = 4;
      pelvisRot = [1.14 + this.pitchAngle * 0.42, 0, this.bankAngle * 0.55];
      spine1 = [-0.14, 0, 0];
      spine3 = [-0.14, 0, 0];
      neck = [-0.32, 0, 0];
      head = [-0.55 - this.pitchAngle * 0.25, 0, -this.bankAngle * 0.25];
      uArmL = [-0.12, 0, 0.65]; elbowL = 0.14;
      uArmR = [-0.12, 0, -0.65]; elbowR = 0.14;
      fistL = 0.25; fistR = 0.25; // Gripping glider cape edges
      thighL = [0.16, 0, -0.08]; kneeL = 0.22; footL = -0.45;
      thighR = [0.22, 0, 0.08]; kneeR = 0.28; footR = -0.45;
    } else if (state === 'grapple') {
      pelvisRot = [0.52, 0, 0];
      spine1 = [-0.1, 0.16, 0];
      head = [-0.38, 0, 0];
      uArmR = [-2.35, 0, 0.35]; elbowR = 0.15;
      uArmL = [0.35, 0, -0.35]; elbowL = 0.65;
      thighL = [0.35, 0, 0]; kneeL = 0.65; footL = -0.35;
      thighR = [-0.35, 0, 0]; kneeR = 0.85; footR = -0.35;
    } else if (state === 'climb') {
      const s = Math.sin(this.animTime * 7.5);
      spine1 = [0.12, 0, 0];
      head = [-0.42, 0, 0];
      uArmL = [-2.0 + s * 0.48, 0, -0.2]; elbowL = 0.75 + s * 0.35;
      uArmR = [-2.0 - s * 0.48, 0, 0.2]; elbowR = 0.75 - s * 0.35;
      thighL = [-0.55 - s * 0.4, 0, 0]; kneeL = 1.0 + s * 0.35;
      thighR = [-0.55 + s * 0.4, 0, 0]; kneeR = 1.0 - s * 0.35;
    } else if (state === 'jump' || state === 'fall') {
      // Dynamic Multi-Stage Superhero Jump: Explosive Launch -> Apex -> Athletic Freefall Prep!
      const riseFactor = THREE.MathUtils.clamp(velY / 9.5, -1, 1); // +1 launching up, 0 apex, -1 falling
      const airSway = Math.sin(this.jumpAnimTime * 5.2) * 0.05;

      if (riseFactor > 0.05) {
        // EXPLOSIVE JUMP TAKEOFF / RISING: lead knee drives high, trailing leg pushes back, arms pump up!
        pelvisDrop = 4 * riseFactor;
        pelvisRot = [0.06, -0.14 * riseFactor, 0];
        spine1 = [-0.08 * riseFactor, 0.1 * riseFactor, 0];
        spine3 = [-0.06 * riseFactor, 0.08 * riseFactor, 0];
        head = [-0.14 * riseFactor, 0, 0];

        // Lead left leg tucked high, push-off right leg extended behind!
        thighL = [-1.02 * riseFactor - 0.25, 0, -0.06];
        kneeL  = 1.48 * riseFactor + 0.35;
        footL  = -0.28;

        thighR = [0.46 * riseFactor, 0, 0.06];
        kneeR  = 0.32 + (1 - riseFactor) * 0.48;
        footR  = -0.52;

        // Right arm pumps strongly upward & forward, left arm counters back!
        clavR = [0, 0, -0.18 * riseFactor];
        clavL = [0, 0,  0.12 * riseFactor];
        uArmR = [-1.42 * riseFactor - 0.25, -0.1, 0.32];
        elbowR = 1.18;
        uArmL = [0.58 * riseFactor - 0.15, 0.1, -0.34];
        elbowL = 0.85;
        fistL = 1.05; fistR = 1.05;
      } else {
        // APEX & FREEFALL DESCENT: athletic tucked knees, arms spread & bent for superhero air balance!
        const fallDepth = Math.min(1, -riseFactor);
        pelvisRot = [0.16 + fallDepth * 0.18, 0, 0];
        spine1 = [0.10 + fallDepth * 0.12, 0, 0];
        spine3 = [0.08, 0, 0];
        head = [-0.18 - fallDepth * 0.12, 0, 0];

        thighL = [-0.82 - airSway, 0, -0.10];
        kneeL  = 1.32;
        footL  = -0.35;

        thighR = [-0.26 + airSway, 0, 0.10];
        kneeR  = 0.88;
        footR  = -0.38;

        // Arms flared wide & slightly forward (ready to snap cape into Bat-Glide!)
        clavL = [0, 0, 0.16];
        clavR = [0, 0, -0.16];
        uArmL = [-0.55 - airSway, 0.15, 0.08 + fallDepth * 0.18];
        elbowL = 0.85;
        uArmR = [-0.55 + airSway, -0.15, -0.08 - fallDepth * 0.18];
        elbowR = 0.85;
        fistL = 0.45; fistR = 0.45;
      }
    } else if (this.landImpactTimer > 0) {
      // Iconic Superhero 3-Point Impact Landing!
      pelvisDrop = -36;
      pelvisRot = [0.25, -0.2, 0];
      spine1 = [0.35, 0, 0];
      spine3 = [0.25, 0, 0];
      head = [-0.45, 0.16, 0];
      uArmR = [-1.15, 0, 0.38]; elbowR = 0.22;
      uArmL = [0.55, 0, -0.15]; elbowL = 0.65;
      thighL = [-1.15, 0, -0.18]; kneeL = 1.62; footL = 0.25;
      thighR = [0.38, 0, 0.14]; kneeR = 1.38; footR = -0.35;
      fistL = 1.05; fistR = 1.15;
    } else if (horizSpeed > 0.25) {
      // BIOMECHANICALLY ACCURATE WALK / JOG / SPRINT CYCLE (Legs + Knees + Ankles + Shoulders + Arms + Elbows + Fists!)
      const sprintFactor = THREE.MathUtils.clamp((horizSpeed - 4.2) / 6.2, 0, 1);
      const walkScale = THREE.MathUtils.clamp(horizSpeed / 3.2, 0.35, 1.0);
      const strideRate = isCrouching ? 6.2 : THREE.MathUtils.lerp(6.4, 11.4, sprintFactor);
      this.stridePhase += dt * strideRate;
      const phase = this.stridePhase;

      // legL_fwd > 0 => left leg swinging FORWARD (-X thigh); cos(phase) > 0 => moving forward (high knee drive!)
      const legLFwd = Math.sin(phase);
      const legRFwd = -legLFwd;
      const driveL = Math.max(0, Math.cos(phase));
      const driveR = Math.max(0, -Math.cos(phase));
      const pushL = Math.max(0, -legLFwd);
      const pushR = Math.max(0, -legRFwd);

      // Synced footstep audio callbacks at exact heel-strike zero-crossings
      const halfCycle = Math.floor((phase + Math.PI * 0.5) / Math.PI);
      if (halfCycle !== this.lastFootstepHalfCycle) {
        this.lastFootstepHalfCycle = halfCycle;
        if (this.onFootstep) this.onFootstep(isCrouching ? 0.35 : 0.65 + sprintFactor * 0.45);
      }

      const legAmp = (isCrouching ? 0.52 : THREE.MathUtils.lerp(0.56, 0.96, sprintFactor)) * walkScale;
      const armAmp = (isCrouching ? 0.42 : THREE.MathUtils.lerp(0.48, 0.86, sprintFactor)) * walkScale;

      // Natural double-frequency vertical stride bob (dips on heel strike, lifts at passing mid-stance!)
      const strideBob = Math.cos(phase * 2.0) * (isCrouching ? 2.0 : THREE.MathUtils.lerp(3.2, 6.2, sprintFactor));
      const softDip = this.softLandTimer > 0 ? -12 * (this.softLandTimer / 0.24) : 0;
      pelvisDrop = (isCrouching ? -24 : THREE.MathUtils.lerp(-3, -8, sprintFactor)) + strideBob + softDip;

      // Pelvis pitch, natural hip rotation & subtle weight-shift roll
      pelvisRot = [
        isCrouching ? 0.20 : THREE.MathUtils.lerp(0.05, 0.16, sprintFactor),
        -legLFwd * (0.09 + sprintFactor * 0.06),
        legLFwd * 0.045,
      ];
      // Upper torso leans athletically forward and counter-twists against the hips!
      spine1 = [
        isCrouching ? 0.24 : THREE.MathUtils.lerp(0.06, 0.16, sprintFactor),
        legLFwd * (0.11 + sprintFactor * 0.07),
        -legLFwd * 0.03,
      ];
      spine3 = [
        isCrouching ? 0.12 : THREE.MathUtils.lerp(0.04, 0.08, sprintFactor),
        legLFwd * (0.10 + sprintFactor * 0.06),
        0,
      ];
      head = [isCrouching ? -0.32 : -THREE.MathUtils.lerp(0.07, 0.18, sprintFactor), -legLFwd * 0.08, 0];

      // Legs: Forward swing (-X), High Knee Drive when swinging forward (+cos), Weight-absorption dip on strike
      thighL = [-legLFwd * legAmp, 0, -0.02];
      kneeL  = (isCrouching ? 0.62 : 0.12) + driveL * (0.85 + sprintFactor * 0.55) + Math.max(0, legLFwd) * 0.15;
      footL  = Math.max(0, legLFwd) * 0.26 - pushL * 0.42;

      thighR = [-legRFwd * legAmp, 0, 0.02];
      kneeR  = (isCrouching ? 0.62 : 0.12) + driveR * (0.85 + sprintFactor * 0.55) + Math.max(0, legRFwd) * 0.15;
      footR  = Math.max(0, legRFwd) * 0.26 - pushR * 0.42;

      // Dynamic Shoulder & Arm Counter-Swing + Crisp Local-Z Elbow Pumping + Clenched Hands!
      const armLFwd = legRFwd; // Left arm swings forward opposite right leg!
      const armRFwd = legLFwd;

      clavL = [0, -armLFwd * 0.12, 0];
      clavR = [0,  armRFwd * 0.12, 0];

      const armAdduct = isCrouching ? 0.50 : THREE.MathUtils.lerp(0.62, 0.54, sprintFactor);
      uArmL = [-armLFwd * armAmp - 0.06 * sprintFactor,  0.06 * Math.max(0, armLFwd), -armAdduct];
      elbowL = (isCrouching ? 0.90 : THREE.MathUtils.lerp(0.32, 0.72, sprintFactor)) + Math.max(0, armLFwd) * (0.42 + sprintFactor * 0.34);
      wristL = [0, 0, 0.08 * armLFwd];

      uArmR = [-armRFwd * armAmp - 0.06 * sprintFactor, -0.06 * Math.max(0, armRFwd),  armAdduct];
      elbowR = (isCrouching ? 0.90 : THREE.MathUtils.lerp(0.32, 0.72, sprintFactor)) + Math.max(0, armRFwd) * (0.42 + sprintFactor * 0.34);
      wristR = [0, 0, -0.08 * armRFwd];

      fistL = 0.92; fistR = 0.92;
    } else if (this.softLandTimer > 0) {
      // Crisp Athletic Soft-Landing Knee-Bend Recovery after regular jumps!
      const p = Math.sin((this.softLandTimer / 0.24) * Math.PI);
      pelvisDrop = -18 * p;
      pelvisRot = [0.16 * p, 0, 0];
      spine1 = [0.18 * p, 0, 0];
      head = [-0.22 * p, 0, 0];
      thighL = [-0.52 * p, 0, -0.06]; kneeL = 0.95 * p + 0.1; footL = 0.18 * p;
      thighR = [-0.45 * p, 0,  0.06]; kneeR = 0.88 * p + 0.1; footR = 0.18 * p;
      uArmL = [-0.25 * p, 0, -0.45]; elbowL = 0.65;
      uArmR = [-0.25 * p, 0,  0.45]; elbowR = 0.65;
      fistL = 0.95; fistR = 0.95;
    } else if (isCrouching) {
      // Predatory Stealth Crouch Idle
      pelvisDrop = -28 + breath * 0.8;
      pelvisRot = [0.16, 0, 0];
      spine1 = [0.24, 0, 0];
      spine3 = [0.16, 0, 0];
      head = [-0.36, Math.sin(time * 0.85) * 0.16, 0];
      uArmL = [-0.35, 0.18, -0.48]; elbowL = 1.05;
      uArmR = [-0.35, -0.18, 0.48]; elbowR = 1.05;
      thighL = [-0.92, 0.08, -0.12]; kneeL = 1.45; footL = 0.18;
      thighR = [-0.68, -0.08, 0.12]; kneeR = 1.25; footR = -0.15;
    }

    // Quick Batarang throw right-arm overlay
    if (this.batarangTimer > 0) {
      const p = 1 - this.batarangTimer / 0.34;
      uArmR = [-1.6 * Math.sin(p * Math.PI) - 0.3, -0.45 + p * 1.0, 0.25];
      elbowR = 0.32;
      fistR = 1.0;
    }

    // Apply pelvis vertical height cleanly (pelvis.position is in armature meters before 100x parent scale,
    // so convert pelvisDrop centimeters -> meters with * 0.01!)
    if (this.bones.pelvis && this.boneMeta.pelvis) {
      const targetY = this.boneMeta.pelvis.restPos.y + pelvisDrop * 0.01;
      this.bones.pelvis.position.y = THREE.MathUtils.lerp(this.bones.pelvis.position.y, targetY, blend);
    }

    // Subtle facial breathing jaw micro-motion
    this._poseBone('C_jaw', Math.max(0, breath * 0.025), 0, 0, blend);

    // Character-space core torso, shoulders & upper limbs
    this._poseBone('pelvis', pelvisRot[0], pelvisRot[1], pelvisRot[2], blend);
    this._poseBone('spine_01', spine1[0], spine1[1], spine1[2], blend);
    this._poseBone('spine_03', spine3[0], spine3[1], spine3[2], blend);
    this._poseBone('neck_01', neck[0], neck[1], neck[2], blend);
    this._poseBone('head', head[0], head[1], head[2], blend);

    this._poseBone('clavicle_l', clavL[0], clavL[1], clavL[2], blend);
    this._poseBone('clavicle_r', clavR[0], clavR[1], clavR[2], blend);

    this._poseBone('upperarm_l', uArmL[0], uArmL[1], uArmL[2], blend);
    this._poseBone('upperarm_r', uArmR[0], uArmR[1], uArmR[2], blend);

    // Pure Local-Axis Hinges for Elbows, Wrists, Hands/Fists, Knees & Ankles!
    this._poseBoneLocal('lowerarm_l', 0, 0, -elbowL, blend);
    this._poseBoneLocal('lowerarm_r', 0, 0, -elbowR, blend);
    this._poseBoneLocal('hand_l', wristL[0], wristL[1], wristL[2], blend);
    this._poseBoneLocal('hand_r', wristR[0], wristR[1], wristR[2], blend);
    this._poseHandsFist(fistL, fistR, blend);

    this._poseBone('thigh_l', thighL[0], thighL[1], thighL[2], blend);
    this._poseBone('thigh_r', thighR[0], thighR[1], thighR[2], blend);
    this._poseBoneLocal('calf_l', 0, 0, -kneeL, blend);
    this._poseBoneLocal('calf_r', 0, 0, -kneeR, blend);
    this._poseBoneLocal('foot_l', footL, 0, 0, blend);
    this._poseBoneLocal('foot_r', 0, 0, -footR, blend);
  }

  /**
   * Real-time 34-bone spring-damper cloth simulation directly driving the high-poly
   * sculpted Armored Batman cape inside the FBX!
   */
  _simulateFBXCapeBones(dt, time, velocity, wind, isGliding, bank) {
    const cDt = Math.min(dt, 0.033);

    // Transform world wind + negative velocity into Batman's local space
    this._worldBack.set(0, 0, -1).applyQuaternion(this.root.quaternion);
    this._worldRight.set(1, 0, 0).applyQuaternion(this.root.quaternion);

    const airX = wind.x - velocity.x * 0.85;
    const airY = wind.y - velocity.y * 0.45;
    const airZ = wind.z - velocity.z * 0.85;

    // Positive backFlow pushes the cape backward/upward behind Batman!
    const backFlow = Math.max(-2.0, Math.min(18.0, airX * this._worldBack.x + airZ * this._worldBack.z));
    const sideFlow = THREE.MathUtils.clamp(airX * this._worldRight.x + airZ * this._worldRight.z, -10.0, 10.0);
    const fallLift = THREE.MathUtils.clamp(airY * 0.08, -0.15, 0.55);

    for (let ci = 0; ci < this.capeChains.length; ci++) {
      const chain = this.capeChains[ci];
      let prevPitch = 0;

      for (let li = 0; li < chain.links.length; li++) {
        const link = chain.links[li];
        const phase = time * (5.2 + backFlow * 0.35) - li * 0.68 + chain.side * 1.4;
        const billowWave = Math.sin(phase) * (0.045 + Math.min(0.12, Math.abs(backFlow) * 0.012)) * link.t;
        const secondaryWave = Math.cos(phase * 1.7 + ci) * 0.03 * link.t;

        let targetPitch, targetSway;
        if (isGliding) {
          // Pelvis is already pitched forward horizontally (+1.14 rad), so cape links stay flat
          // and flare wide outward to form an aerodynamic Bat-Glider wing!
          targetPitch = li === 0 ? -0.05 : (billowWave * 0.45);
          targetSway = (li === 0 && chain.outer) ? (-chain.side * 0.46) : ((li === 0 ? -chain.side * 0.14 : 0) + secondaryWave * 0.4 + bank * 0.05);
        } else {
          // Realistic storm-whipped draped cape with natural cumulative curvature
          const baseLift = (0.032 + Math.max(0, backFlow) * 0.011 + fallLift * 0.12) * (li === 0 ? 1.35 : 0.65);
          targetPitch = THREE.MathUtils.clamp(baseLift + billowWave * 0.8 + prevPitch * 0.08, -0.02, 0.24);
          targetSway = THREE.MathUtils.clamp(sideFlow * 0.014 + secondaryWave, -0.22, 0.22);
        }

        // Damped harmonic spring integration per bone link
        const stiffness = isGliding ? 42.0 : 28.0;
        const damp = isGliding ? 8.5 : 6.2;
        link.pitchVel += ((targetPitch - link.pitch) * stiffness - link.pitchVel * damp) * cDt;
        link.pitch = THREE.MathUtils.clamp(link.pitch + link.pitchVel * cDt, -0.1, 0.68);

        link.swayVel += ((targetSway - link.sway) * stiffness - link.swayVel * damp) * cDt;
        link.sway = THREE.MathUtils.clamp(link.sway + link.swayVel * cDt, -0.75, 0.75);

        prevPitch = link.pitch;

        // Character-space pitch (+X lifts hanging cape backward & up!) and roll (+Z sways sideways)
        this._poseBone(link.name, link.pitch, 0, link.sway, 1.0);
      }
    }
  }
}
