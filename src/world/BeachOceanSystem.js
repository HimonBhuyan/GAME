import * as THREE from 'three';
import { createVolumetricBeamMaterial } from '../rendering/AtmosphereSystem.js';

/**
 * GOTHAM BAY BEACH & ATLANTIC OCEAN COASTLINE
 * Stretches across the entire south waterfront (Z = 114 -> horizon Z = 760):
 * - Organic curving sandy beach (dry golden sand -> wet reflective surf sand -> seabed)
 * - Custom real-time GLSL 3D Ocean Shader with multi-octave rolling Gerstner waves,
 *   Fresnel sky/moon reflection, shallow turquoise tint, shimmering moonlight glitter,
 *   storm lightning flashes, and animated surging shoreline surf foam!
 * - Walkable Gotham Boardwalk Pier (with lanterns, pilings, neon archway & Bat-grapple)
 * - 28m Gotham Point Lighthouse on coastal cliff rocks with revolving volumetric beam
 * - Lifeguard Tower, crackling Beach Bonfire, coastal boulders, weathered pines,
 *   and wave-bobbing Harbor Speedboat & red/green Channel Buoys!
 */
export class BeachOceanSystem {
  constructor(scene, city, textures) {
    this.scene = scene;
    this.city = city;
    this.textures = textures;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.COAST_START_Z = 114;
    this.WATER_LEVEL = -1.35;
    this.bobbingProps = [];
    this.bonfireEmbers = [];
    this.lighthouseBeamGroup = null;
    this.oceanMat = null;

    this._sandTextures = this._createSandPBR();
    this._buildSeawallAndBeach();
    this._buildOceanShaderMesh();
    this._buildBoardwalkPier();
    this._buildLighthouseAndCliff();
    this._buildBeachPropsAndBonfire();
    this._buildFloatingBoatAndBuoys();
  }

  /**
   * Natural curving shoreline offset so the beach wraps like a real Atlantic cove.
   */
  getShoreZOffset(x) {
    return Math.sin(x * 0.022) * 5.5 + Math.cos(x * 0.055) * 2.4;
  }

  /**
   * Exact analytical terrain elevation (meters) for Z >= 114 so the player,
   * Batmobile, puddles, and scorch decals hug the sloping sand seamlessly!
   */
  getTerrainHeight(x, z) {
    if (z <= this.COAST_START_Z) return 0;
    const localZ = z - this.COAST_START_Z - this.getShoreZOffset(x);
    if (localZ <= 0) return 0;

    // Gentle promenade ramp down onto beach (0 -> 8m)
    if (localZ < 8) {
      const t = localZ / 8;
      return -0.25 * t;
    }
    // Wide gently sloping sandy beach into shallow surf & ocean seabed
    const beachDist = localZ - 8;
    const dunes = Math.sin(x * 0.08 + localZ * 0.11) * 0.12 * Math.max(0, 1 - beachDist / 45);
    const slope = -0.25 - beachDist * 0.036;
    return Math.max(-7.5, slope + dunes);
  }

  /**
   * Analytical wave height matching the GLSL ocean shader so swimming players,
   * moored boats, and buoys bob in exact sync with the 3D water surface!
   */
  getWaveHeight(x, z, time) {
    const w1 = Math.sin(z * 0.13 + time * 1.65 + x * 0.03) * 0.22;
    const w2 = Math.sin(x * 0.17 - z * 0.09 + time * 1.25) * 0.12;
    const w3 = Math.cos(z * 0.27 - time * 2.2 + x * 0.11) * 0.07;
    const shoreFade = THREE.MathUtils.clamp((z - 145) / 28, 0.22, 1.0);
    return this.WATER_LEVEL + (w1 + w2 + w3) * shoreFade;
  }

  getWaterDepth(x, z, time = 0) {
    if (z < this.COAST_START_Z + 12) return 0;
    const sandY = this.getTerrainHeight(x, z);
    const waterY = this.getWaveHeight(x, z, time);
    return Math.max(0, waterY - sandY);
  }

  _createSandPBR() {
    const size = 256;
    const colCanvas = document.createElement('canvas');
    colCanvas.width = size; colCanvas.height = size;
    const ctx = colCanvas.getContext('2d');
    ctx.fillStyle = '#8b7b62';
    ctx.fillRect(0, 0, size, size);

    // Organic wind-rippled beach sand grains & subtle dark pebbles
    for (let y = 0; y < size; y++) {
      const ripple = Math.sin(y * 0.24) * 9;
      ctx.fillStyle = `rgba(${148 + ripple}, ${132 + ripple}, ${106 + ripple}, 0.22)`;
      ctx.fillRect(0, y, size, 1);
    }
    for (let i = 0; i < 6500; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const v = Math.random() > 0.5 ? 25 : -24;
      ctx.fillStyle = `rgba(${138 + v}, ${122 + v}, ${96 + v}, 0.35)`;
      ctx.fillRect(x, y, 2, 2);
    }

    const map = new THREE.CanvasTexture(colCanvas);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(36, 16);
    map.colorSpace = THREE.SRGBColorSpace;
    return { map };
  }

  _buildSeawallAndBeach() {
    // 1. Stone Gotham Seawall Promenade curbing along Z = 114 (with wide central & side vehicle ramps!)
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x353c48, roughness: 0.72, metalness: 0.14 });
    const wallSegments = [
      { x1: -240, x2: -64 },
      { x1: -44,  x2: -14 },
      { x1: 14,   x2: 46 },
      { x1: 68,   x2: 240 },
    ];
    for (const seg of wallSegments) {
      const w = seg.x2 - seg.x1;
      const cx = (seg.x1 + seg.x2) * 0.5;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 0.85, 1.3), curbMat);
      wall.position.set(cx, 0.42, this.COAST_START_Z);
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.root.add(wall);
      this.city._addCollider(seg.x1, seg.x2, 0, 0.85, this.COAST_START_Z - 0.65, this.COAST_START_Z + 0.65, {
        climbable: false,
        tag: 'seawall',
      });
    }

    // Glowing promenade walkway bollard lamps along the beach overlook!
    const bollardGeo = new THREE.CylinderGeometry(0.12, 0.16, 1.15, 8);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffc86b });
    for (let x = -150; x <= 150; x += 22) {
      if (Math.abs(x) < 12) continue;
      const post = new THREE.Mesh(bollardGeo, this.city.matDarkSteel);
      post.position.set(x, 0.58, this.COAST_START_Z - 1.4);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), bulbMat);
      bulb.position.set(x, 1.18, this.COAST_START_Z - 1.4);
      this.root.add(post, bulb);
    }

    // 2. High-Resolution Sculpted Sandy Beach & Underwater Seabed Mesh (Z = 113 -> 310, X = -420 -> +420)
    const width = 840;
    const depth = 200;
    const segX = 128;
    const segZ = 72;
    const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
    geo.rotateX(-Math.PI / 2);

    const posAttr = geo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const dryCol = new THREE.Color('#a49070');
    const wetCol = new THREE.Color('#5a4e3c');
    const deepCol = new THREE.Color('#192834');
    const tmpCol = new THREE.Color();

    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i) + this.COAST_START_Z + depth * 0.5 - 1;
      const vy = this.getTerrainHeight(vx, vz);
      posAttr.setXYZ(i, vx, vy, vz);

      // Vertex color gradient: warm dry golden sand -> wet darkened surf sand -> dark seabed!
      const aboveWater = vy - this.WATER_LEVEL;
      if (aboveWater > 0.55) {
        tmpCol.copy(dryCol);
      } else if (aboveWater > -0.35) {
        const t = (aboveWater + 0.35) / 0.9;
        tmpCol.copy(wetCol).lerp(dryCol, t);
      } else {
        const t = THREE.MathUtils.clamp((-aboveWater - 0.35) / 3.0, 0, 1);
        tmpCol.copy(wetCol).lerp(deepCol, t);
      }
      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const beachMat = new THREE.MeshStandardMaterial({
      map: this._sandTextures.map,
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.08,
      envMapIntensity: 0.9,
    });
    const beachMesh = new THREE.Mesh(geo, beachMat);
    beachMesh.receiveShadow = true;
    this.root.add(beachMesh);
  }

  _buildOceanShaderMesh() {
    // Expansive Atlantic Ocean plane stretching from shoreline out to distant horizon!
    const oceanGeo = new THREE.PlaneGeometry(1200, 660, 160, 120);
    oceanGeo.rotateX(-Math.PI / 2);
    // Position from Z = 132 -> Z = 792
    oceanGeo.translate(0, this.WATER_LEVEL, 132 + 330);

    this.oceanMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uWaterLevel: { value: this.WATER_LEVEL },
        uCoastStartZ: { value: this.COAST_START_Z },
        uMoonDir: { value: new THREE.Vector3(-0.35, 0.58, -0.62).normalize() },
        uDayFactor: { value: 0 },
        uLightning: { value: 0 },
        uDeepColor: { value: new THREE.Color('#041528') },
        uShallowColor: { value: new THREE.Color('#0f4e63') },
        uSkyReflect: { value: new THREE.Color('#1d3a5c') },
      },
      vertexShader: /* glsl */`
        uniform float uTime;
        uniform float uWaterLevel;
        uniform float uCoastStartZ;
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying float vWaveCrest;
        varying float vDepth;

        float shoreOffset(float x) {
          return sin(x * 0.022) * 5.5 + cos(x * 0.055) * 2.4;
        }

        float sandHeight(float x, float z) {
          float localZ = z - uCoastStartZ - shoreOffset(x);
          if (localZ <= 0.0) return 0.0;
          if (localZ < 8.0) return -0.25 * (localZ / 8.0);
          float bd = localZ - 8.0;
          return max(-7.5, -0.25 - bd * 0.036);
        }

        void main() {
          vec3 p = position;
          float shoreFade = clamp((p.z - 145.0) / 28.0, 0.22, 1.0);

          float w1 = sin(p.z * 0.13 + uTime * 1.65 + p.x * 0.03) * 0.22;
          float w2 = sin(p.x * 0.17 - p.z * 0.09 + uTime * 1.25) * 0.12;
          float w3 = cos(p.z * 0.27 - uTime * 2.20 + p.x * 0.11) * 0.07;
          float h = (w1 + w2 + w3) * shoreFade;
          p.y += h;

          // Analytic surface slope for crisp specular wave highlights!
          float dhdx = (cos(p.z * 0.13 + uTime * 1.65 + p.x * 0.03) * 0.22 * 0.03
                      + cos(p.x * 0.17 - p.z * 0.09 + uTime * 1.25) * 0.12 * 0.17
                      - sin(p.z * 0.27 - uTime * 2.20 + p.x * 0.11) * 0.07 * 0.11) * shoreFade;
          float dhdz = (cos(p.z * 0.13 + uTime * 1.65 + p.x * 0.03) * 0.22 * 0.13
                      - cos(p.x * 0.17 - p.z * 0.09 + uTime * 1.25) * 0.12 * 0.09
                      - sin(p.z * 0.27 - uTime * 2.20 + p.x * 0.11) * 0.07 * 0.27) * shoreFade;

          vNormal = normalize(vec3(-dhdx * 2.2, 1.0, -dhdz * 2.2));
          vWaveCrest = clamp((h + 0.18) * 1.8, 0.0, 1.0);
          vDepth = p.y - sandHeight(p.x, p.z);

          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */`
        uniform float uTime;
        uniform vec3 uMoonDir;
        uniform float uDayFactor;
        uniform float uLightning;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uSkyReflect;
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying float vWaveCrest;
        varying float vDepth;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          // Micro water ripples for shimmering wet reflections
          vec2 uv1 = vWorldPos.xz * 0.18 + vec2(uTime * 0.14, -uTime * 0.22);
          vec2 uv2 = vWorldPos.xz * 0.42 + vec2(-uTime * 0.18, uTime * 0.16);
          float r1 = noise(uv1) - 0.5;
          float r2 = noise(uv2) - 0.5;
          vec3 N = normalize(vNormal + vec3(r1 * 0.18 + r2 * 0.10, 0.0, r2 * 0.18 - r1 * 0.10));
          vec3 V = normalize(cameraPosition - vWorldPos);

          // Fresnel reflection of moonlit storm sky & distant Gotham glow
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
          float depthT = clamp(vDepth / 3.8, 0.0, 1.0);
          vec3 waterBase = mix(uShallowColor, uDeepColor, depthT);

          vec3 skyCol = mix(uSkyReflect, vec3(0.45, 0.58, 0.72), uDayFactor);
          skyCol += vec3(0.58, 0.74, 0.96) * uLightning * 1.1;
          vec3 col = mix(waterBase, skyCol, clamp(fresnel * 0.82 + 0.12, 0.0, 0.92));

          // Moonlight / Sunlight specular glitter path across choppy ocean waves!
          vec3 L = normalize(vec3(uMoonDir.x, max(0.28, uMoonDir.y), abs(uMoonDir.z)));
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 96.0) * 1.45 + pow(max(dot(N, H), 0.0), 18.0) * 0.26;
          vec3 specCol = mix(vec3(0.76, 0.90, 1.0), vec3(1.0, 0.92, 0.72), uDayFactor);
          col += specCol * spec * (1.0 + uLightning * 0.9);

          // Subtle turquoise subsurface glow on steep wave crests
          col += vec3(0.06, 0.24, 0.30) * pow(vWaveCrest, 2.2) * (1.0 - depthT * 0.4);

          // Animated surging white shoreline surf foam lapping back & forth along the beach!
          float foamNoise = noise(vWorldPos.xz * 0.35 + vec2(0.0, uTime * 0.65));
          float shoreWave = sin(vDepth * 9.5 - uTime * 3.1 + foamNoise * 3.5);
          float shoreFoam = smoothstep(0.62, 0.02, vDepth) * smoothstep(0.05, 0.75, foamNoise + 0.35);
          float surfBands = smoothstep(1.35, 0.15, vDepth) * smoothstep(0.55, 0.92, shoreWave) * 0.65;
          float crestWhitecap = smoothstep(0.78, 0.98, vWaveCrest * (0.7 + foamNoise * 0.5)) * 0.35;
          float foam = clamp(shoreFoam + surfBands + crestWhitecap, 0.0, 1.0);
          vec3 foamCol = mix(vec3(0.68, 0.80, 0.92), vec3(0.95, 0.97, 1.0), uDayFactor + uLightning * 0.5);
          col = mix(col, foamCol, foam * 0.82);

          // Distance atmospheric fog blend into dark horizon
          float dist = length(cameraPosition - vWorldPos);
          float fogF = 1.0 - exp(-pow(dist * 0.0024, 2.0));
          vec3 fogCol = mix(vec3(0.04, 0.08, 0.14), vec3(0.24, 0.30, 0.38), uDayFactor);
          col = mix(col, fogCol, clamp(fogF, 0.0, 0.94));

          // Soft alpha fade right at the wet shoreline edge so water blends seamlessly onto wet sand!
          float alpha = smoothstep(-0.08, 0.24, vDepth);
          gl_FragColor = vec4(col, alpha * 0.94);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    this.oceanMesh = new THREE.Mesh(oceanGeo, this.oceanMat);
    this.oceanMesh.renderOrder = 2;
    this.root.add(this.oceanMesh);
  }

  _buildBoardwalkPier() {
    // Classic Gotham Harbor Wooden Boardwalk Pier extending from Z = 114 out over the ocean to Z = 196!
    const pierX = 0;
    const zStart = 114;
    const zEnd = 196;
    const len = zEnd - zStart;
    const w = 10.5;
    const deckY = 1.45;

    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x3b2c20,
      roughness: 0.84,
      metalness: 0.06,
    });
    const pilingMat = new THREE.MeshStandardMaterial({
      color: 0x261d16,
      roughness: 0.92,
      metalness: 0.04,
    });

    // Main pier deck + gentle approach ramp from Z = 110 -> 118
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.36, len), woodMat);
    deck.position.set(pierX, deckY - 0.18, (zStart + zEnd) * 0.5);
    deck.castShadow = true;
    deck.receiveShadow = true;
    this.root.add(deck);

    // Walkable pier deck collider!
    this.city._addCollider(pierX - w * 0.5, pierX + w * 0.5, -1, deckY, zStart, zEnd, {
      climbable: false,
      tag: 'gotham_pier',
    });

    // Approach ramp steps so Batman & Batmobile can smoothly ascend onto the pier!
    for (let s = 0; s < 5; s++) {
      const h = ((s + 1) / 5) * deckY;
      const rz = zStart - 5 + s;
      const step = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.1), woodMat);
      step.position.set(pierX, h * 0.5, rz);
      step.receiveShadow = true;
      this.root.add(step);
      this.city._addCollider(pierX - w * 0.5, pierX + w * 0.5, 0, h, rz - 0.55, rz + 0.55, { climbable: false });
    }

    // Timber support pilings, railings & warm glowing amber harbor lanterns!
    const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xffc864 });
    for (let z = zStart + 4; z <= zEnd - 2; z += 11) {
      for (const sx of [-w * 0.45, w * 0.45]) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 7.5, 8), pilingMat);
        piling.position.set(pierX + sx, deckY - 3.6, z);
        this.root.add(piling);

        const railPost = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.25, 0.22), woodMat);
        railPost.position.set(pierX + sx, deckY + 0.62, z);
        this.root.add(railPost);

        if ((z - zStart) % 22 === 4) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 3.6, 6), this.city.matDarkSteel);
          pole.position.set(pierX + sx, deckY + 1.8, z);
          const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), lampBulbMat);
          lantern.position.set(pierX + sx, deckY + 3.65, z);
          this.root.add(pole, lantern);
          if (sx > 0 && z < 185) {
            const pl = new THREE.PointLight(0xffb44c, 12, 22, 1.6);
            pl.position.set(pierX, deckY + 3.6, z);
            this.root.add(pl);
          }
        }
      }
    }

    // Iconic illuminated GOTHAM PIER entrance archway + grapple perch!
    const archH = 6.2;
    for (const sx of [-w * 0.46, w * 0.46]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, archH, 0.55), this.city.matDarkSteel);
      col.position.set(pierX + sx, deckY + archH * 0.5, zStart + 2.5);
      this.root.add(col);
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(w, 0.55, 0.55), this.city.matDarkSteel);
    cross.position.set(pierX, deckY + archH, zStart + 2.5);
    this.root.add(cross);

    this.city._addNeonSign('GOTHAM PIER', 'ATLANTIC WATERFRONT', '#48e6ff', pierX, deckY + archH + 1.2, zStart + 2.5, 0, 8.6, 2.2);
    this.city.addGrapplePoint(pierX, deckY + archH + 0.4, zStart + 2.5, pierX, deckY + archH + 0.3, zStart + 2.5, 'GOTHAM PIER ARCH');
    this.city.addGrapplePoint(pierX, deckY + 2.2, zEnd - 2, pierX, deckY + 0.2, zEnd - 4, 'PIER OVERLOOK');
  }

  _buildLighthouseAndCliff() {
    // 28m Gotham Point Lighthouse perched on rocky headland boulders at X = -86, Z = 156!
    const lx = -86;
    const lz = 156;
    const baseH = 4.2;

    const rockMat = new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.9, metalness: 0.08 });
    // Sculpted rocky headland cliff boulders
    const rockSpecs = [
      [0, 1.8, 0, 10.5, 4.8],
      [-7, 1.1, 4, 6.2, 3.4],
      [7.5, 0.9, 3, 5.8, 3.2],
      [2, 0.8, 8.5, 6.5, 3.0],
      [-5, 1.0, -7, 5.5, 3.2],
    ];
    for (const [ox, oy, oz, r, h] of rockSpecs) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), rockMat);
      rock.scale.set(1, h / r, 1);
      rock.position.set(lx + ox, oy, lz + oz);
      rock.castShadow = true;
      rock.receiveShadow = true;
      this.root.add(rock);
    }

    // Striped stone lighthouse tower
    const towerH = 24;
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd4, roughness: 0.72, metalness: 0.08 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0x8a1e24, roughness: 0.65, metalness: 0.1 });

    const towerLower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.9, towerH * 0.55, 16), whiteMat);
    towerLower.position.set(lx, baseH + towerH * 0.275, lz);
    towerLower.castShadow = true;
    const towerBand = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.6, towerH * 0.25, 16), redMat);
    towerBand.position.set(lx, baseH + towerH * 0.675, lz);
    const towerUpper = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.15, towerH * 0.2, 16), whiteMat);
    towerUpper.position.set(lx, baseH + towerH * 0.9, lz);

    // Gallery deck + glowing glass lantern room + domed cap
    const galY = baseH + towerH;
    const gallery = new THREE.Mesh(new THREE.CylinderGeometry(2.85, 2.5, 0.7, 16), this.city.matDarkSteel);
    gallery.position.set(lx, galY, lz);
    const lanternGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(1.65, 1.65, 2.8, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff0b0 })
    );
    lanternGlass.position.set(lx, galY + 1.75, lz);
    const dome = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2.4, 16), redMat);
    dome.position.set(lx, galY + 4.2, lz);

    // Revolving Fresnel Volumetric Lighthouse Searchlight sweeping across the ocean!
    this.lighthouseBeamGroup = new THREE.Group();
    this.lighthouseBeamGroup.position.set(lx, galY + 1.75, lz);
    const beamGeo = new THREE.ConeGeometry(14, 125, 24, 1, true);
    beamGeo.translate(0, 62.5, 0);
    beamGeo.rotateX(Math.PI / 2);
    this.lighthouseBeamMat = createVolumetricBeamMaterial(0xffe090, 0.30);
    const beamA = new THREE.Mesh(beamGeo, this.lighthouseBeamMat);
    const beamB = new THREE.Mesh(beamGeo, this.lighthouseBeamMat);
    beamB.rotation.y = Math.PI;
    const lanternLight = new THREE.PointLight(0xffdc88, 22, 42);
    this.lighthouseBeamGroup.add(beamA, beamB, lanternLight);

    this.root.add(towerLower, towerBand, towerUpper, gallery, lanternGlass, dome, this.lighthouseBeamGroup);

    // Solid tower collider + Batman grapple vantage point atop the Lighthouse Gallery!
    this.city._addCollider(lx - 3.8, lx + 3.8, 0, galY + 0.35, lz - 3.8, lz + 3.8, { climbable: true, tag: 'lighthouse' });
    this.city.addGrapplePoint(lx + 2.4, galY + 0.8, lz, lx + 2.2, galY + 0.45, lz, 'GOTHAM LIGHTHOUSE');
  }

  _buildBeachPropsAndBonfire() {
    // 1. Coastal Lifeguard Watchtower on stilts (X = 48, Z = 136) — Grappleable!
    const tx = 48, tz = 136;
    const ty = this.getTerrainHeight(tx, tz);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c4a38, roughness: 0.82 });
    const cabinMat = new THREE.MeshStandardMaterial({ color: 0xd4dbe4, roughness: 0.6 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x9e2228, roughness: 0.6 });
    const lg = new THREE.Group();
    lg.position.set(tx, ty, tz);
    for (const sx of [-1.4, 1.4]) {
      for (const sz of [-1.4, 1.4]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 4.2, 0.24), woodMat);
        leg.position.set(sx, 2.1, sz);
        lg.add(leg);
      }
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.28, 4.2), woodMat);
    deck.position.y = 4.1;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.4, 2.9), cabinMat);
    cabin.position.y = 5.4;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.3, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 7.25;
    lg.add(deck, cabin, roof);
    this.root.add(lg);
    this.city._addCollider(tx - 1.7, tx + 1.7, ty, ty + 6.7, tz - 1.7, tz + 1.7, { climbable: true });
    this.city.addGrapplePoint(tx, ty + 7.2, tz, tx, ty + 6.8, tz, 'LIFEGUARD TOWER');

    // 2. Crackling Beach Bonfire with flickering firelight & rising glowing embers (X = -32, Z = 138)!
    const bx = -32, bz = 138;
    const by = this.getTerrainHeight(bx, bz);
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.9 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), stoneMat);
      st.position.set(bx + Math.cos(a) * 1.15, by + 0.16, bz + Math.sin(a) * 1.15);
      this.root.add(st);
    }
    for (let i = 0; i < 5; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.4, 6), woodMat);
      log.position.set(bx, by + 0.35, bz);
      log.rotation.set(0.65, (i / 5) * Math.PI * 2, 0.25);
      this.root.add(log);
    }
    this.bonfireCore = new THREE.Mesh(
      new THREE.ConeGeometry(0.62, 1.65, 8),
      new THREE.MeshBasicMaterial({ color: 0xff7a22, transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending })
    );
    this.bonfireCore.position.set(bx, by + 0.9, bz);
    this.bonfireLight = new THREE.PointLight(0xff7224, 18, 22, 1.5);
    this.bonfireLight.position.set(bx, by + 1.6, bz);
    this.root.add(this.bonfireCore, this.bonfireLight);

    for (let i = 0; i < 14; i++) {
      const emb = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: 0xffaa38 }));
      emb.position.set(bx, by + 0.5, bz);
      this.root.add(emb);
      this.bonfireEmbers.push({ mesh: emb, origin: new THREE.Vector3(bx, by + 0.5, bz), phase: Math.random() * 10, spd: 0.9 + Math.random() * 1.1 });
    }

    // 3. Coastal Wind-Swept Pine & Palm Trees + Shoreline Boulders lining the beach!
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2c1e, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x163826, roughness: 0.82 });
    const treeCoords = [
      [-120, 130], [-104, 135], [-66, 128], [-48, 132], [-22, 126],
      [24, 128], [36, 132], [68, 130], [88, 134], [112, 129], [132, 136],
    ];
    for (let i = 0; i < treeCoords.length; i++) {
      const [x, z] = treeCoords[i];
      const y = this.getTerrainHeight(x, z);
      const t = new THREE.Group();
      t.position.set(x, y, z);
      const h = 6.2 + (i % 3) * 1.4;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, h, 7), trunkMat);
      trunk.position.y = h * 0.5;
      trunk.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.09;
      t.add(trunk);
      // Graceful curved palm/coastal canopy fronds
      for (let f = 0; f < 6; f++) {
        const ang = (f / 6) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 3.1), leafMat);
        frond.position.set(Math.sin(ang) * 1.35, h - 0.15, Math.cos(ang) * 1.35);
        frond.rotation.y = ang;
        frond.rotation.x = 0.35;
        t.add(frond);
      }
      this.root.add(t);
    }

    // Natural wet coastal boulders along both ends of the bay
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x2a313a, roughness: 0.88 });
    const boulders = [
      [-132, 152, 4.2], [-115, 162, 3.4], [96, 154, 4.8], [114, 164, 5.2], [126, 150, 3.6], [76, 148, 2.8],
    ];
    for (const [rx, rz, rr] of boulders) {
      const ry = this.getTerrainHeight(rx, rz);
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(rr, 1), rockMat);
      b.scale.set(1.2, 0.65, 1.1);
      b.position.set(rx, ry + rr * 0.25, rz);
      this.root.add(b);
    }
  }

  _buildFloatingBoatAndBuoys() {
    // 1. Moored Wayne-Tech / Gotham Harbor Patrol Speedboat bobbing beside the Pier!
    const boat = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x161c24, roughness: 0.32, metalness: 0.65 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xd0d8e2, roughness: 0.45 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 6.8), hullMat);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.4, 2.4, 4), hullMat);
    bow.rotation.x = Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.position.z = 4.4;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.0, 2.6), deckMat);
    cabin.position.set(0, 0.85, -0.4);
    const navLight = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshBasicMaterial({ color: 0x42e8ff }));
    navLight.position.set(0, 1.5, -0.4);
    boat.add(hull, bow, cabin, navLight);
    boat.position.set(-46, this.WATER_LEVEL, 196);
    this.root.add(boat);
    this.bobbingProps.push({ mesh: boat, x: -46, z: 196, yOff: 0.2, yaw: 0.55 });

    // 2. Blinking Red & Green Atlantic Channel Buoys bobbing out in Gotham Bay!
    const buoySpecs = [
      { x: -34, z: 205, col: 0xff2c42 },
      { x:  42, z: 212, col: 0x2cff72 },
      { x: -64, z: 228, col: 0xff2c42 },
      { x:  84, z: 220, col: 0x2cff72 },
    ];
    for (const bs of buoySpecs) {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 1.1, 10), new THREE.MeshStandardMaterial({ color: bs.col, roughness: 0.45 }));
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 2.1, 6), this.city.matDarkSteel);
      mast.position.y = 1.4;
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: bs.col }));
      lamp.position.y = 2.55;
      g.add(base, mast, lamp);
      g.position.set(bs.x, this.WATER_LEVEL, bs.z);
      this.root.add(g);
      this.bobbingProps.push({ mesh: g, x: bs.x, z: bs.z, yOff: 0.15, yaw: 0, lamp, phase: bs.x * 0.1 });
    }
  }

  update(dt, time, atmosphere) {
    // 1. Update animated GLSL Ocean uniforms (syncs waves, moon glitter, day/night & storm lightning!)
    if (this.oceanMat) {
      this.oceanMat.uniforms.uTime.value = time;
      if (atmosphere) {
        this.oceanMat.uniforms.uDayFactor.value = atmosphere.skyMat.uniforms.uDayFactor.value;
        this.oceanMat.uniforms.uLightning.value = atmosphere.skyMat.uniforms.uLightning.value;
        this.oceanMat.uniforms.uMoonDir.value.copy(atmosphere.skyMat.uniforms.uMoonDir.value);
      }
    }

    // 2. Revolve Gotham Point Lighthouse volumetric searchlight beam!
    if (this.lighthouseBeamGroup) {
      this.lighthouseBeamGroup.rotation.y += dt * 0.55;
      if (this.lighthouseBeamMat) this.lighthouseBeamMat.uniforms.uTime.value = time;
    }

    // 3. Flicker Beach Bonfire & float glowing sparks into the night breeze!
    if (this.bonfireCore) {
      const flick = 0.85 + Math.sin(time * 22) * 0.16 + Math.cos(time * 37) * 0.08;
      this.bonfireCore.scale.set(flick, 0.9 + Math.sin(time * 18) * 0.22, flick);
      this.bonfireLight.intensity = 14 + Math.sin(time * 24) * 5;
      for (const e of this.bonfireEmbers) {
        const t = (time * e.spd + e.phase) % 2.4;
        e.mesh.position.set(
          e.origin.x + Math.sin(time * 3 + e.phase) * 0.55 + t * 0.35,
          e.origin.y + t * 1.45,
          e.origin.z + Math.cos(time * 2.5 + e.phase) * 0.45
        );
        e.mesh.scale.setScalar(Math.max(0.05, 1 - t / 2.4));
      }
    }

    // 4. Bob moored Boat & Harbor Buoys in exact lock-step with the 3D ocean waves!
    for (const bp of this.bobbingProps) {
      const wy = this.getWaveHeight(bp.x, bp.z, time);
      const wyF = this.getWaveHeight(bp.x, bp.z + 1.5, time);
      const wyR = this.getWaveHeight(bp.x + 1.5, bp.z, time);
      bp.mesh.position.y = wy + bp.yOff;
      bp.mesh.rotation.set((wy - wyF) * 0.32, bp.yaw, (wyR - wy) * 0.32);
      if (bp.lamp) bp.lamp.visible = Math.sin(time * 3.2 + (bp.phase || 0)) > 0.1;
    }
  }
}
