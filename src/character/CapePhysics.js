import * as THREE from 'three';

/**
 * Verlet cloth glider wing / cape physics with strict stretch clamping
 * so high-speed 38 m/s freefalls never elongate the cloth into a ribbon.
 * Used as the wide aerodynamic Bat-Glider wing canopy that seamlessly unfurls
 * beneath Armored Batman's rigged FBX cape during Bat-Glide (and as full fallback
 * cape before the FBX finishes loading).
 */
export class CapePhysics {
  constructor(scene, textures) {
    this.scene = scene;
    this.cols = 13;
    this.rows = 12;
    this.count = this.cols * this.rows;

    this.particles = [];
    this.constraints = [];
    this.glideBlend = 0;
    this.initialized = false;
    this.gliderOnlyMode = false; // True once FBX Armored Batman's own 34-bone sculpted cape is active!

    const capePbr = textures.getCapePBR();
    this.material = new THREE.MeshStandardMaterial({
      color: 0x161920,
      map: capePbr.map,
      normalMap: capePbr.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.68,
      metalness: 0.12,
      side: THREE.DoubleSide,
      envMapIntensity: 0.85,
      transparent: true,
      opacity: 1.0,
    });

    this._initParticlesAndGeometry();
  }

  /**
   * Bind the real Armored Batman backpack/cape 2K textures to the glider canopy!
   */
  applyBatmanCapeTextures(diffuseTex, normalTex) {
    this.material.color.setHex(0x8892a0);
    this.material.map = diffuseTex;
    if (normalTex) {
      this.material.normalMap = normalTex;
      this.material.normalScale.set(0.9, -0.9);
    }
    this.material.roughness = 0.72;
    this.material.metalness = 0.10;
    this.material.needsUpdate = true;
    this.gliderOnlyMode = true;
  }

  _idx(c, r) {
    return r * this.cols + c;
  }

  _initParticlesAndGeometry() {
    const restTopWidth = 0.56;
    const restBottomWidth = 1.56;
    const baseLength = 1.52;

    for (let r = 0; r < this.rows; r++) {
      const v = r / (this.rows - 1);
      const rowWidth = THREE.MathUtils.lerp(restTopWidth, restBottomWidth, Math.pow(v, 0.85));

      for (let c = 0; c < this.cols; c++) {
        const u = (c / (this.cols - 1)) * 2 - 1;
        const scallopWave = Math.abs(Math.cos(u * Math.PI * 2.0));
        const wingPoint = Math.pow(Math.abs(u), 1.5) * 0.15;
        const scallopDrop = (1.0 - scallopWave) * 0.16 * Math.pow(v, 2.0) + wingPoint * v;

        const restX = u * rowWidth * 0.5;
        const restY = -(v * baseLength + scallopDrop);
        const restZ = -0.14 - v * 0.16;

        // Wide aerodynamic Bat-Glider wing profile (~3.2m wingspan!)
        const glideSpan = THREE.MathUtils.lerp(0.65, 3.25, Math.pow(v, 0.58));
        const glideX = u * glideSpan * 0.5;
        const glideY = 0.14 - Math.abs(u) * 0.14 + Math.sin(v * Math.PI) * 0.16 - v * 0.22;
        const glideZ = -0.16 - v * 1.48 - (1.0 - scallopWave) * 0.20 * v;

        this.particles.push({
          pos: new THREE.Vector3(restX, restY, restZ),
          prev: new THREE.Vector3(restX, restY, restZ),
          pinned: r === 0,
          u,
          v,
          maxDistFromTop: Math.hypot(restX, restY, restZ) + 0.32,
          glideLocal: new THREE.Vector3(glideX, glideY, glideZ),
        });
      }
    }

    const addConstraint = (i1, i2, stiffness = 1.0) => {
      const dist = this.particles[i1].pos.distanceTo(this.particles[i2].pos);
      this.constraints.push({ i1, i2, rest: dist, stiffness });
    };

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const i = this._idx(c, r);
        if (c < this.cols - 1) addConstraint(i, this._idx(c + 1, r), 0.94);
        if (r < this.rows - 1) addConstraint(i, this._idx(c, r + 1), 1.0);
        if (c < this.cols - 1 && r < this.rows - 1) {
          addConstraint(i, this._idx(c + 1, r + 1), 0.65);
          addConstraint(this._idx(c + 1, r), this._idx(c, r + 1), 0.65);
        }
        if (c < this.cols - 2) addConstraint(i, this._idx(c + 2, r), 0.35);
        if (r < this.rows - 2) addConstraint(i, this._idx(c, r + 2), 0.42);
      }
    }

    const positions = new Float32Array(this.count * 3);
    const uvs = new Float32Array(this.count * 2);
    const indices = [];

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const i = this._idx(c, r);
        uvs[i * 2] = c / (this.cols - 1);
        uvs[i * 2 + 1] = 1 - r / (this.rows - 1);
        if (c < this.cols - 1 && r < this.rows - 1) {
          const a = i;
          const b = this._idx(c + 1, r);
          const d = this._idx(c, r + 1);
          const e = this._idx(c + 1, r + 1);
          indices.push(a, d, b, b, d, e);
        }
      }
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    this.geometry.setIndex(indices);
    this.geometry.computeVertexNormals();

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);

    this._tmpA = new THREE.Vector3();
    this._worldBack = new THREE.Vector3();
    this._worldRight = new THREE.Vector3();
    this._worldUp = new THREE.Vector3();
    this._targetWingPos = new THREE.Vector3();
    this._clampedVel = new THREE.Vector3();
  }

  resetToAnchors(anchors, facingDir) {
    const back = facingDir.clone().negate().normalize();
    for (let r = 0; r < this.rows; r++) {
      const v = r / (this.rows - 1);
      for (let c = 0; c < this.cols; c++) {
        const i = this._idx(c, r);
        const anchor = this._sampleAnchor(anchors, c / (this.cols - 1), this._tmpA);
        const p = this.particles[i];
        p.pos.copy(anchor);
        p.pos.y -= v * 1.48;
        p.pos.addScaledVector(back, 0.14 + v * 0.22);
        p.prev.copy(p.pos);
      }
    }
    this.initialized = true;
    this._syncGeometry();
  }

  _sampleAnchor(anchors, t, out) {
    const maxIdx = anchors.length - 1;
    const f = t * maxIdx;
    const idx0 = Math.floor(f);
    const idx1 = Math.min(maxIdx, idx0 + 1);
    return out.copy(anchors[idx0]).lerp(anchors[idx1], f - idx0);
  }

  update(dt, time, {
    anchors,
    bodyCenter,
    bodyQuat,
    playerVel,
    wind,
    isGliding,
    groundHeight,
    wetness = 0.85,
  }) {
    if (!anchors || anchors.length < 2) return;

    const clampedDt = Math.min(dt, 0.033);
    const targetGlide = isGliding ? 1.0 : 0.0;
    this.glideBlend = THREE.MathUtils.lerp(this.glideBlend, targetGlide, Math.min(1, clampedDt * 8.5));

    // When the real FBX 34-bone sculpted cape is loaded, only smoothly unfurl the wide
    // glider wing canopy during Bat-Glide so there's zero double-cape Z-fighting on foot!
    if (this.gliderOnlyMode) {
      this.mesh.visible = this.glideBlend > 0.04;
      this.material.opacity = THREE.MathUtils.clamp(this.glideBlend * 1.15, 0, 0.98);
      if (!this.mesh.visible) {
        this.initialized = false;
        return;
      }
    } else {
      this.mesh.visible = true;
      this.material.opacity = 1.0;
    }

    // Wet cloth gets realistic low sheen without harsh specular sparkle
    this.material.roughness = THREE.MathUtils.lerp(0.76, 0.56, wetness);

    this._worldBack.set(0, 0, -1).applyQuaternion(bodyQuat).normalize();
    this._worldRight.set(1, 0, 0).applyQuaternion(bodyQuat).normalize();
    this._worldUp.set(0, 1, 0).applyQuaternion(bodyQuat).normalize();

    if (!this.initialized) {
      this.resetToAnchors(anchors, this._worldBack.clone().negate());
    }

    const dtSq = clampedDt * clampedDt;

    // Pin top row to skeletal shoulder anchors
    for (let c = 0; c < this.cols; c++) {
      const p = this.particles[this._idx(c, 0)];
      this._sampleAnchor(anchors, c / (this.cols - 1), p.pos);
      p.prev.copy(p.pos);
    }

    // Clamp airspeed drag vector so 38 m/s freefall billows smoothly instead of stretching off-screen!
    this._clampedVel.copy(playerVel);
    if (this._clampedVel.length() > 13.0) {
      this._clampedVel.setLength(13.0);
    }
    const speed = this._clampedVel.length();
    const damping = isGliding ? 0.92 : 0.955;

    for (let i = this.cols; i < this.count; i++) {
      const p = this.particles[i];
      const dx = p.pos.x - p.prev.x;
      const dy = p.pos.y - p.prev.y;
      const dz = p.pos.z - p.prev.z;
      const stepDistSq = dx * dx + dy * dy + dz * dz;
      const velScale = stepDistSq > 1.2 ? 0.2 : damping;

      const vx = dx * velScale;
      const vy = dy * velScale;
      const vz = dz * velScale;
      p.prev.copy(p.pos);

      let ax = 0;
      let ay = -18.5 * (1.0 - this.glideBlend * 0.9);
      let az = 0;

      const wave = Math.sin(time * 5.8 + p.u * 3.1 + p.v * 5.2);
      const flutter = Math.cos(time * 9.5 - p.v * 7.5 + p.u * 2.4) * (0.4 + p.v * 0.9);
      const windInf = 1.2 + p.v * 1.9;

      ax += wind.x * windInf + wave * 2.0 * p.v;
      ay += wind.y * 0.8 + flutter * 0.9;
      az += wind.z * windInf + flutter * 1.4;

      ax += (-this._clampedVel.x * 0.95 + this._worldBack.x * (1.4 + speed * 0.42)) * (0.4 + p.v * 0.8);
      ay += (-this._clampedVel.y * 0.45) * (0.3 + p.v * 0.65);
      az += (-this._clampedVel.z * 0.95 + this._worldBack.z * (1.4 + speed * 0.42)) * (0.4 + p.v * 0.8);

      p.pos.x += vx + ax * dtSq;
      p.pos.y += vy + ay * dtSq;
      p.pos.z += vz + az * dtSq;

      if (this.glideBlend > 0.01) {
        const g = p.glideLocal;
        const wingFlutter = Math.sin(time * 18.0 + p.v * 6.0 + Math.abs(p.u) * 4.0) * 0.045 * p.v;
        this._targetWingPos.copy(bodyCenter)
          .addScaledVector(this._worldRight, g.x)
          .addScaledVector(this._worldUp, g.y + wingFlutter)
          .addScaledVector(this._worldBack, -g.z);
        p.pos.lerp(this._targetWingPos, this.glideBlend * (0.38 + (1 - p.v) * 0.42));
      }
    }

    // Constraint relaxation + strict maximum tether clamp (prevents freefall ribbon stretch!)
    const iterations = 6;
    for (let iter = 0; iter < iterations; iter++) {
      for (let k = 0; k < this.constraints.length; k++) {
        const c = this.constraints[k];
        const p1 = this.particles[c.i1];
        const p2 = this.particles[c.i2];

        const diffX = p2.pos.x - p1.pos.x;
        const diffY = p2.pos.y - p1.pos.y;
        const diffZ = p2.pos.z - p1.pos.z;
        const dist = Math.sqrt(diffX * diffX + diffY * diffY + diffZ * diffZ) || 0.0001;
        const targetRest = c.rest * (1.0 + this.glideBlend * 0.58);
        const correction = ((dist - targetRest) / dist) * c.stiffness;

        if (p1.pinned && !p2.pinned) {
          p2.pos.x -= diffX * correction;
          p2.pos.y -= diffY * correction;
          p2.pos.z -= diffZ * correction;
        } else if (!p1.pinned && p2.pinned) {
          p1.pos.x += diffX * correction;
          p1.pos.y += diffY * correction;
          p1.pos.z += diffZ * correction;
        } else if (!p1.pinned && !p2.pinned) {
          const half = correction * 0.5;
          p1.pos.x += diffX * half;
          p1.pos.y += diffY * half;
          p1.pos.z += diffZ * half;
          p2.pos.x -= diffX * half;
          p2.pos.y -= diffY * half;
          p2.pos.z -= diffZ * half;
        }
      }

      if (iter >= iterations - 2) {
        const floorY = groundHeight + 0.05;
        for (let r = 1; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            const p = this.particles[this._idx(c, r)];
            const topAnchor = this.particles[this._idx(c, 0)].pos;
            const maxLen = p.maxDistFromTop * (1.0 + this.glideBlend * 0.65);
            const rx = p.pos.x - topAnchor.x;
            const ry = p.pos.y - topAnchor.y;
            const rz = p.pos.z - topAnchor.z;
            const d = Math.sqrt(rx * rx + ry * ry + rz * rz);
            if (d > maxLen) {
              const s = maxLen / d;
              p.pos.set(topAnchor.x + rx * s, topAnchor.y + ry * s, topAnchor.z + rz * s);
            }
            if (p.pos.y < floorY) p.pos.y = floorY;
          }
        }
      }
    }

    this._syncGeometry();
  }

  _syncGeometry() {
    const posAttr = this.geometry.attributes.position;
    const arr = posAttr.array;
    for (let i = 0; i < this.count; i++) {
      const p = this.particles[i].pos;
      arr[i * 3] = p.x;
      arr[i * 3 + 1] = p.y;
      arr[i * 3 + 2] = p.z;
    }
    posAttr.needsUpdate = true;
    this.geometry.computeVertexNormals();
  }
}
