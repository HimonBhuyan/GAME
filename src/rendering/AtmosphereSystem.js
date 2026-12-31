import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CONFIG } from '../core/Config.js';

/**
 * Custom Fresnel-softened Volumetric Light Beam Shader (eliminates hard geometric cone edges!).
 */
export function createVolumetricBeamMaterial(colorHex = 0x9ac8ff, opacity = 0.22) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec3 viewDir = normalize(vViewPos);
        // Grazing-angle Fresnel falloff melts cone silhouette edges softly into the air!
        float fresnel = pow(abs(dot(normalize(vNormalView), viewDir)), 2.35);
        // Vertical attenuation along beam length
        float vertical = smoothstep(0.0, 0.16, vUv.y) * pow(smoothstep(1.0, 0.05, vUv.y), 1.25);
        // Subtle animated atmospheric mist shimmer inside light shaft
        float mist = 0.85 + 0.15 * sin(vUv.y * 14.0 - uTime * 1.4 + vUv.x * 6.2831);
        float alpha = fresnel * vertical * mist * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

const SkyShader = {
  uniforms: {
    uTime: { value: 0 },
    uTopColor: { value: new THREE.Color('#040812') },
    uHorizonColor: { value: new THREE.Color('#13243b') },
    uCloudColor: { value: new THREE.Color('#22354e') },
    uMoonDir: { value: new THREE.Vector3(-0.35, 0.62, -0.7).normalize() },
    uLightning: { value: 0 },
    uDayFactor: { value: 0 },
  },
  vertexShader: /* glsl */`
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */`
    uniform float uTime;
    uniform vec3 uTopColor;
    uniform vec3 uHorizonColor;
    uniform vec3 uCloudColor;
    uniform vec3 uMoonDir;
    uniform float uLightning;
    uniform float uDayFactor;
    varying vec3 vWorldPos;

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
    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 5; i++) {
        v += a * noise(p);
        p = p * 2.04 + vec2(17.1, 9.2);
        a *= 0.5;
      }
      return v;
    }

    void main() {
      vec3 dir = normalize(vWorldPos);
      float h = clamp(dir.y, 0.0, 1.0);
      vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.52));

      // Warm-cool Gotham city light-pollution glow rising along the distant skyline
      float horizonGlow = exp(-abs(dir.y) * 7.5);
      col += mix(vec3(0.16, 0.14, 0.18), vec3(0.10, 0.16, 0.25), 0.55) * horizonGlow * (1.0 - uDayFactor * 0.45);

      // Moon / Sun disc + dramatic stormy cloud corona
      float moonDot = max(dot(dir, normalize(uMoonDir)), 0.0);
      float moonHalo = pow(moonDot, 12.0) * 0.34 + pow(moonDot, 160.0) * 1.15;
      float moonDisc = smoothstep(0.9985, 0.9994, moonDot);
      vec3 celestialColor = mix(vec3(0.74, 0.88, 1.0), vec3(1.0, 0.86, 0.65), uDayFactor);
      col += celestialColor * (moonHalo + moonDisc * 1.7);

      // Multi-layered volumetric storm cloud deck with silver-lining moonlight & internal lightning!
      if (dir.y > 0.01) {
        vec2 uv = dir.xz / (dir.y + 0.17);
        float c1 = fbm(uv * 1.05 + vec2(uTime * 0.016, uTime * 0.008));
        float c2 = fbm(uv * 2.35 - vec2(uTime * 0.028, -uTime * 0.012));
        float density = smoothstep(0.28, 0.80, c1 * 0.66 + c2 * 0.42);
        float rim = smoothstep(0.32, 0.55, c1) * (1.0 - smoothstep(0.55, 0.82, c1));

        vec3 cloudCol = uCloudColor * (0.58 + 0.72 * pow(moonDot, 3.5));
        cloudCol += vec3(0.36, 0.48, 0.68) * rim * (0.35 + pow(moonDot, 6.0));
        cloudCol += vec3(0.72, 0.86, 1.0) * uLightning * (0.4 + c2 * 1.35);
        col = mix(col, cloudCol, density * smoothstep(0.01, 0.18, dir.y) * 0.92);
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

const CinematicPostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uDetective: { value: 0 },
    uChroma: { value: 0 },
    uSlowMo: { value: 0 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uDetective;
    uniform float uChroma;
    uniform float uSlowMo;
    varying vec2 vUv;

    float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }

    void main() {
      vec2 uv = vUv;
      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      vec2 fromCenter = uv - 0.5;

      // Subtle chromatic aberration on heavy melee strikes, counters & explosions
      float ca = uChroma * 0.005 + uSlowMo * 0.0018;
      vec3 col;
      if (ca > 0.0001) {
        col.r = texture2D(tDiffuse, uv + fromCenter * ca).r;
        col.g = texture2D(tDiffuse, uv).g;
        col.b = texture2D(tDiffuse, uv - fromCenter * ca).b;
      } else {
        col = texture2D(tDiffuse, uv).rgb;
      }

      // Detective Vision: sharp Sobel architectural edge wireframe + thermal target pop
      if (uDetective > 0.001) {
        float tl = luma(texture2D(tDiffuse, uv + texel * vec2(-1.0,  1.0)).rgb);
        float tr = luma(texture2D(tDiffuse, uv + texel * vec2( 1.0,  1.0)).rgb);
        float bl = luma(texture2D(tDiffuse, uv + texel * vec2(-1.0, -1.0)).rgb);
        float br = luma(texture2D(tDiffuse, uv + texel * vec2( 1.0, -1.0)).rgb);
        float edge = clamp((abs(tl - br) + abs(tr - bl)) * 3.6, 0.0, 1.0);

        float lum = luma(col);
        float heatMask = smoothstep(0.18, 0.45, col.r - col.b * 0.85) + smoothstep(0.25, 0.6, (col.r + col.g) * 0.5 - col.b);
        heatMask = clamp(heatMask, 0.0, 1.0);

        vec3 detBase = vec3(0.012, 0.048, 0.125) + vec3(0.035, 0.19, 0.38) * lum;
        detBase += vec3(0.18, 0.74, 1.0) * edge * 0.88;
        float scan = sin(uv.y * uResolution.y * 0.55 + uTime * 3.0) * 0.022;
        float sweep = exp(-abs(fract(uv.y - uTime * 0.22) - 0.5) * 42.0) * 0.16;
        detBase += vec3(0.12, 0.65, 0.95) * (scan + sweep);

        vec3 thermalHot = mix(vec3(1.0, 0.42, 0.08), vec3(1.0, 0.9, 0.35), clamp(lum * 1.4, 0.0, 1.0));
        vec3 detFinal = mix(detBase, max(col * 1.45, thermalHot), heatMask * 0.88);
        col = mix(col, detFinal, uDetective);
      } else {
        // Arkham-Knight inspired filmic split-tone color grading (deep cool shadows, clean warm highlights)
        float lum = luma(col);
        vec3 shadowTint = vec3(0.88, 0.96, 1.08);
        vec3 highTint   = vec3(1.04, 1.01, 0.96);
        col *= mix(shadowTint, highTint, smoothstep(0.15, 0.82, lum));

        // Subtle crisp S-curve contrast without crushing hero details
        col = mix(col, smoothstep(0.0, 1.0, col), 0.12);
      }

      // Slow-motion finishing move dramatic desaturation focus
      if (uSlowMo > 0.001) {
        float g = luma(col);
        col = mix(col, vec3(g * 0.86, g * 0.94, g * 1.08), 0.38 * uSlowMo);
      }

      // Subtle cinema 35mm micro-grain (eliminates dark gradient banding cleanly!)
      float grain = (fract(sin(dot(uv * uResolution.xy + uTime * 60.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.018;
      col += grain;

      // Soft cinema vignette
      float vig = 1.0 - dot(fromCenter, fromCenter) * (0.44 + uSlowMo * 0.35);
      col *= clamp(vig, 0.46, 1.0);

      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
};

export class AtmosphereSystem {
  constructor(renderer, scene, camera, textures, quality = 'high') {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.textures = textures;
    this.quality = CONFIG.QUALITY[quality] || CONFIG.QUALITY.high;

    this.time = 0;
    this.timeOfDay = 0.02;
    this.dayCycleSpeed = 0.0016;
    this.dayCyclePaused = false;

    this.rainIntensity = 0.92;
    this.wetness = 0.9;
    this.detectiveTarget = 0;
    this.detectiveAmount = 0;
    this.chromaPulse = 0;
    this.slowMoAmount = 0;
    this.underwaterAmount = 0;

    // 4 Real-Time Dynamic Weather Presets ([Z] to cycle!)
    this.weatherOrder = ['storm', 'sunset', 'blizzard', 'bloodmoon'];
    this.weatherPreset = 'storm';
    this.weatherLabels = {
      storm: 'MIDNIGHT THUNDERSTORM',
      sunset: 'GOLDEN-HOUR BEACH SUNSET',
      blizzard: 'GOTHAM WINTER BLIZZARD',
      bloodmoon: 'BLOOD-MOON ARKHAM FOG',
    };

    this.wind = new THREE.Vector3(CONFIG.WEATHER.WIND_BASE_X, 0, CONFIG.WEATHER.WIND_BASE_Z);
    this.lightningIntensity = 0;
    this.nextLightningTimer = 6.5;
    this.onThunderCallback = null;

    this._setupGothamNightIBL();
    this._setupSkyDome();
    this._setupLights();
    this._setupBatSignal();
    this._setupVolumetricFog();
    this._setupRain();
    this._setupPostProcessing();
  }

  /**
   * Builds a custom dark Gotham Night-Sky & Neon Skyline PMREM Environment Map.
   * Completely eliminates the blinding white studio softbox glares caused by RoomEnvironment!
   */
  _setupGothamNightIBL() {
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color('#091322');

    // Gradient sky dome inside the IBL mini-scene
    const domeGeo = new THREE.SphereGeometry(20, 24, 16);
    const domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        varying vec3 vP;
        void main() {
          float y = vP.y;
          vec3 zenith  = vec3(0.05, 0.09, 0.18);
          vec3 midSky  = vec3(0.14, 0.24, 0.38);
          vec3 horizon = vec3(0.24, 0.22, 0.28);
          vec3 ground  = vec3(0.04, 0.05, 0.08);
          vec3 c = y >= 0.0
            ? mix(horizon, mix(midSky, zenith, smoothstep(0.15, 0.85, y)), smoothstep(0.0, 0.4, y))
            : mix(horizon, ground, smoothstep(0.0, -0.35, y));
          // Soft distant moon glow patch & soft cyan/amber urban bounce
          float moon = pow(max(dot(vP, normalize(vec3(-0.35, 0.65, -0.65))), 0.0), 8.0);
          c += vec3(0.32, 0.46, 0.68) * moon;
          float neonCyan = pow(max(dot(vP, normalize(vec3(0.8, 0.08, 0.55))), 0.0), 6.0);
          float neonAmber = pow(max(dot(vP, normalize(vec3(-0.75, 0.05, 0.65))), 0.0), 6.0);
          c += vec3(0.14, 0.42, 0.62) * neonCyan + vec3(0.45, 0.28, 0.10) * neonAmber;
          gl_FragColor = vec4(c, 1.0);
        }
      `,
    });
    envScene.add(new THREE.Mesh(domeGeo, domeMat));

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(envScene, 0.06).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.85;
    pmrem.dispose();
    domeGeo.dispose();
    domeMat.dispose();

    this.scene.fog = new THREE.FogExp2(0x0a1322, 0.0068);
  }

  _setupSkyDome() {
    const skyGeo = new THREE.SphereGeometry(560, 32, 20);
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(SkyShader.uniforms),
      vertexShader: SkyShader.vertexShader,
      fragmentShader: SkyShader.fragmentShader,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(this.skyMesh);
  }

  _setupLights() {
    // Rich Global Illumination hemisphere: cool stormy sky above, warm urban amber/slate below
    this.hemiLight = new THREE.HemisphereLight(0x527bb0, 0x26202a, 1.05);
    this.scene.add(this.hemiLight);

    // Primary Moon / Sun directional shadow-casting key light
    this.sunLight = new THREE.DirectionalLight(0x98c2f8, 1.95);
    this.sunLight.castShadow = true;
    const sm = this.quality.shadowMapSize;
    this.sunLight.shadow.mapSize.set(sm, sm);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 250;
    const d = 74;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.035;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Warm-slate urban bounce backlight so Batman's armored silhouette separates from dark rooftops
    this.cityRimLight = new THREE.DirectionalLight(0x4b74a8, 0.85);
    this.cityRimLight.position.set(70, 45, 95);
    this.scene.add(this.cityRimLight);

    // Storm Lightning Flash light
    this.lightningLight = new THREE.DirectionalLight(0xcde6ff, 0);
    this.lightningLight.position.set(-80, 160, -40);
    this.scene.add(this.lightningLight);

    // Subtle soft hero fill/rim light (sculpts Armored Batman's chest & cowl without blowing out speculars)
    this.heroRimLight = new THREE.PointLight(0x7cc0ff, 1.35, 11, 2.0);
    this.scene.add(this.heroRimLight);
  }

  _setupBatSignal() {
    const gcpd = CONFIG.LANDMARKS.GCPD;
    this.batSignalGroup = new THREE.Group();
    this.batSignalGroup.position.set(gcpd.x, gcpd.height + 1.5, gcpd.z);

    // Fresnel-softened Volumetric Light Shaft (NO hard geometric diagonal edges!)
    const beamGeo = new THREE.ConeGeometry(28, 210, 32, 1, true);
    beamGeo.translate(0, 105, 0);
    this.batBeamMat = createVolumetricBeamMaterial(0x9bcaff, 0.24);
    this.batBeam = new THREE.Mesh(beamGeo, this.batBeamMat);
    this.batBeam.rotation.z = -0.44;
    this.batBeam.rotation.x = -0.18;
    this.batSignalGroup.add(this.batBeam);

    // Iconic Bat-Signal projected prominently onto the storm cloud deck in view of Wayne Tower!
    const emblemGeo = new THREE.PlaneGeometry(54, 54);
    const emblemMat = new THREE.MeshBasicMaterial({
      map: this.textures.getBatSignalTexture(),
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    this.batEmblem = new THREE.Mesh(emblemGeo, emblemMat);
    this.batEmblem.position.set(82, 152, -34);
    this.batEmblem.lookAt(0, 68, -86);
    this.batSignalGroup.add(this.batEmblem);

    this.scene.add(this.batSignalGroup);
  }

  _setupVolumetricFog() {
    const puffTex = this.textures.getFogPuffTexture();
    this.fogSprites = [];
    this.fogGroup = new THREE.Group();

    const count = this.quality.fogClouds;
    const hotSpots = [
      { x: 0, z: -8, y: 3.5, spread: 24, scale: 26 },
      { x: 0, z: -86, y: 58, spread: 26, scale: 32 },
      { x: 66, z: 76, y: 4.5, spread: 38, scale: 30 },
      { x: -86, z: -20, y: 5, spread: 32, scale: 28 },
      { x: 96, z: -34, y: 12, spread: 34, scale: 34 },
      { x: -42, z: 42, y: 2.5, spread: 18, scale: 22 },
    ];

    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: puffTex,
        color: i % 4 === 0 ? 0x264160 : 0x1a2a3e,
        transparent: true,
        opacity: 0.12 + Math.random() * 0.10,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      const spot = hotSpots[i % hotSpots.length];
      const basePos = new THREE.Vector3(
        spot.x + (Math.random() - 0.5) * spot.spread * 2.2,
        spot.y + Math.random() * 14,
        spot.z + (Math.random() - 0.5) * spot.spread * 2.2
      );
      sprite.position.copy(basePos);
      const sc = spot.scale * (0.75 + Math.random() * 0.75);
      sprite.scale.set(sc * 1.45, sc * 0.70, 1);
      this.fogGroup.add(sprite);
      this.fogSprites.push({
        sprite,
        basePos,
        speed: 0.45 + Math.random() * 1.2,
        phase: Math.random() * Math.PI * 2,
        baseOpacity: mat.opacity,
      });
    }
    this.scene.add(this.fogGroup);
  }

  _setupRain() {
    this.rainCount = this.quality.rainCount;
    this.rainBox = { width: 68, height: 52, depth: 68 };

    const positions = new Float32Array(this.rainCount * 2 * 3);
    this.rainDrops = new Float32Array(this.rainCount * 4);

    for (let i = 0; i < this.rainCount; i++) {
      this.rainDrops[i * 4]     = (Math.random() - 0.5) * this.rainBox.width;
      this.rainDrops[i * 4 + 1] = Math.random() * this.rainBox.height;
      this.rainDrops[i * 4 + 2] = (Math.random() - 0.5) * this.rainBox.depth;
      this.rainDrops[i * 4 + 3] = 28 + Math.random() * 14;
    }

    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.rainMat = new THREE.LineBasicMaterial({
      color: 0x98bee2,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.rainMesh = new THREE.LineSegments(rainGeo, this.rainMat);
    this.rainMesh.frustumCulled = false;
    this.scene.add(this.rainMesh);

    // Puddle splash ripples
    const rippleCount = CONFIG.WEATHER.SPLASH_COUNT;
    const planeGeo = new THREE.PlaneGeometry(0.55, 0.55);
    planeGeo.rotateX(-Math.PI / 2);
    const rippleMat = new THREE.MeshBasicMaterial({
      map: this.textures.getRippleTexture(),
      color: 0x8cc2f2,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.rippleMesh = new THREE.InstancedMesh(planeGeo, rippleMat, rippleCount);
    this.rippleMesh.frustumCulled = false;
    this.ripples = [];
    this._dummy = new THREE.Object3D();
    for (let i = 0; i < rippleCount; i++) {
      this.ripples.push({
        ox: (Math.random() - 0.5) * 32,
        oz: (Math.random() - 0.5) * 32,
        age: Math.random(),
        speed: 1.5 + Math.random() * 1.4,
        y: 0.05,
      });
    }
    this.scene.add(this.rippleMesh);
  }

  _setupPostProcessing() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    // Higher threshold (0.86) + cleaner radius so ONLY true emissives (eyes, neon, lamps, fire) bloom!
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(w, h),
      0.42,
      0.48,
      0.86
    );
    this.composer.addPass(this.bloomPass);

    this.postPass = new ShaderPass(CinematicPostShader);
    this.postPass.uniforms.uResolution.value.set(w, h);
    this.composer.addPass(this.postPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  setDetectiveVision(enabled) { this.detectiveTarget = enabled ? 1 : 0; }
  triggerImpactChroma(amount = 1.0) { this.chromaPulse = Math.max(this.chromaPulse, amount); }
  setSlowMo(amount) { this.slowMoAmount = THREE.MathUtils.clamp(amount, 0, 1); }
  setUnderwater(submerged) { this.underwaterAmount = submerged ? 1 : 0; }

  cycleWeatherPreset() {
    const idx = (this.weatherOrder.indexOf(this.weatherPreset) + 1) % this.weatherOrder.length;
    this.weatherPreset = this.weatherOrder[idx];
    if (this.weatherPreset === 'sunset') {
      this.rainIntensity = 0.0;
      this.timeOfDay = 0.27;
    } else if (this.weatherPreset === 'blizzard') {
      this.rainIntensity = 1.0;
      this.timeOfDay = 0.04;
    } else if (this.weatherPreset === 'bloodmoon') {
      this.rainIntensity = 0.45;
      this.timeOfDay = 0.02;
    } else {
      this.rainIntensity = 0.92;
      this.timeOfDay = 0.02;
    }
    return this.weatherLabels[this.weatherPreset];
  }

  triggerLightning(manual = false) {
    this.lightningIntensity = 1.0;
    const delay = manual ? 0.4 : 0.45 + Math.random() * 1.4;
    if (this.onThunderCallback) {
      this.onThunderCallback(delay, 0.75 + Math.random() * 0.25);
    }
  }

  setQuality(level) {
    const preset = CONFIG.QUALITY[level];
    if (!preset) return;
    this.quality = preset;
    this.renderer.setPixelRatio(preset.pixelRatio);
    this.bloomPass.strength = level === 'ultra' ? 0.46 : (level === 'high' ? 0.40 : 0.32);
    this.resize(window.innerWidth, window.innerHeight);
  }

  resize(w, h) {
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
    this.postPass.uniforms.uResolution.value.set(w, h);
  }

  getTimeOfDayLabel() {
    const hours = Math.floor(((this.timeOfDay * 24) + 23.5) % 24);
    const mins = Math.floor((((this.timeOfDay * 24) + 23.5) % 1) * 60);
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  }

  update(dt, realDt, playerPos, getSurfaceHeightAt) {
    this.time += realDt;

    if (!this.dayCyclePaused) {
      this.timeOfDay = (this.timeOfDay + realDt * this.dayCycleSpeed) % 1.0;
    }

    const sunAngle = this.timeOfDay * Math.PI * 2;
    const dayFactor = THREE.MathUtils.clamp((-Math.cos(sunAngle) + 0.25) * 0.7, 0, 1);
    this.skyMat.uniforms.uDayFactor.value = dayFactor;
    this.skyMat.uniforms.uTime.value = this.time;

    const wp = this.weatherPreset;
    let nightTop = new THREE.Color('#040812');
    let dawnTop = new THREE.Color('#1d2e47');
    let nightHor = new THREE.Color('#122238');
    let dawnHor = new THREE.Color('#515e72');
    let nightCloud = new THREE.Color('#1c2e46');
    let dawnCloud = new THREE.Color('#647182');
    let fogBase = new THREE.Color('#0a1322');

    if (wp === 'sunset') {
      nightTop.set('#1a1433'); dawnTop.set('#2b2048');
      nightHor.set('#c45b2c'); dawnHor.set('#ff863b');
      nightCloud.set('#7a3b42'); dawnCloud.set('#e88450');
      fogBase.set('#38222a');
    } else if (wp === 'blizzard') {
      nightTop.set('#122030'); dawnTop.set('#2a3e54');
      nightHor.set('#3c5268'); dawnHor.set('#7289a0');
      nightCloud.set('#485e74'); dawnCloud.set('#8ca2b8');
      fogBase.set('#243648');
    } else if (wp === 'bloodmoon') {
      nightTop.set('#180408'); dawnTop.set('#300a10');
      nightHor.set('#68121c'); dawnHor.set('#961e2a');
      nightCloud.set('#481018'); dawnCloud.set('#741c24');
      fogBase.set('#24080c');
    }

    this.skyMat.uniforms.uTopColor.value.copy(nightTop).lerp(dawnTop, dayFactor);
    this.skyMat.uniforms.uHorizonColor.value.copy(nightHor).lerp(dawnHor, dayFactor);
    this.skyMat.uniforms.uCloudColor.value.copy(nightCloud).lerp(dawnCloud, dayFactor);

    const fogColor = fogBase.clone().lerp(new THREE.Color('#384558'), wp === 'storm' ? dayFactor : dayFactor * 0.35);
    if (this.detectiveAmount > 0.05) {
      fogColor.lerp(new THREE.Color('#041529'), this.detectiveAmount);
    }
    if (this.underwaterAmount > 0.5) {
      fogColor.set('#053445');
      this.scene.fog.density = 0.036;
    } else {
      const baseFog = wp === 'blizzard' ? 0.0115 : (wp === 'bloodmoon' ? 0.0095 : THREE.MathUtils.lerp(0.0066, 0.0046, dayFactor));
      this.scene.fog.density = baseFog * (0.75 + this.rainIntensity * 0.35);
    }
    this.scene.fog.color.copy(fogColor);

    this.skyMesh.position.copy(playerPos);

    const lightDir = new THREE.Vector3(
      Math.sin(sunAngle) * 0.65 - 0.35,
      0.58 + dayFactor * 0.28,
      -0.62
    ).normalize();
    this.skyMat.uniforms.uMoonDir.value.copy(lightDir);

    this.sunLight.position.copy(playerPos).addScaledVector(lightDir, 105);
    this.sunLight.target.position.copy(playerPos);
    this.sunLight.target.updateMatrixWorld();
    this.sunLight.intensity = wp === 'sunset' ? 2.65 : THREE.MathUtils.lerp(1.95, 2.55, dayFactor);
    if (wp === 'sunset') this.sunLight.color.set('#ff9b54');
    else if (wp === 'bloodmoon') this.sunLight.color.set('#ff4a58');
    else if (wp === 'blizzard') this.sunLight.color.set('#c4e0ff');
    else this.sunLight.color.set('#96c2fa').lerp(new THREE.Color('#e2e8f2'), dayFactor);
    this.hemiLight.intensity = THREE.MathUtils.lerp(1.05, 1.45, dayFactor);

    // Hero fill/rim follows Batman softly from front-left/above to highlight Armored Batsuit details
    this.heroRimLight.position.set(playerPos.x + 1.8, playerPos.y + 2.6, playerPos.z + 2.4);

    // Smooth Fresnel Bat-Signal animation & daylight fade
    const signalVis = THREE.MathUtils.clamp(1.0 - dayFactor * 1.4, 0.0, 1.0);
    this.batBeamMat.uniforms.uOpacity.value = 0.24 * signalVis;
    this.batBeamMat.uniforms.uTime.value = this.time;
    this.batEmblem.material.opacity = 0.72 * signalVis;
    this.batSignalGroup.rotation.y = Math.sin(this.time * 0.14) * 0.14;

    // Gusty Gotham wind
    const altitudeBoost = 1.0 + THREE.MathUtils.clamp(playerPos.y / 55, 0, 1.6);
    const gust = Math.sin(this.time * 0.7) * 0.55 + Math.sin(this.time * 1.9) * 0.35;
    this.wind.set(
      (CONFIG.WEATHER.WIND_BASE_X + gust * 2.4) * altitudeBoost,
      Math.sin(this.time * 1.3) * 0.4,
      (CONFIG.WEATHER.WIND_BASE_Z + Math.cos(this.time * 0.55) * 1.6) * altitudeBoost
    );

    // Thunderstorm Lightning
    if (this.rainIntensity > 0.35) {
      this.nextLightningTimer -= realDt;
      if (this.nextLightningTimer <= 0) {
        this.triggerLightning(false);
        this.nextLightningTimer =
          CONFIG.WEATHER.LIGHTNING_MIN_INTERVAL +
          Math.random() * (CONFIG.WEATHER.LIGHTNING_MAX_INTERVAL - CONFIG.WEATHER.LIGHTNING_MIN_INTERVAL);
      }
    }
    if (this.lightningIntensity > 0.001) {
      this.lightningIntensity = Math.max(0, this.lightningIntensity - realDt * 2.6);
      const flicker = this.lightningIntensity > 0.5 ? 1.0 : (Math.sin(this.time * 55) > 0 ? 1.0 : 0.35);
      const val = this.lightningIntensity * flicker;
      this.lightningLight.intensity = val * 7.2;
      this.skyMat.uniforms.uLightning.value = val;
    } else {
      this.lightningLight.intensity = 0;
      this.skyMat.uniforms.uLightning.value = 0;
    }

    // Volumetric Fog drift
    for (let i = 0; i < this.fogSprites.length; i++) {
      const f = this.fogSprites[i];
      f.sprite.position.x = f.basePos.x + Math.sin(this.time * 0.14 * f.speed + f.phase) * 9.0;
      f.sprite.position.z = f.basePos.z + Math.cos(this.time * 0.11 * f.speed + f.phase) * 7.0;
      f.sprite.position.y = f.basePos.y + Math.sin(this.time * 0.25 + f.phase) * 1.0;
      f.sprite.material.opacity = f.baseOpacity * (0.4 + this.rainIntensity * 0.7) * (1.0 - this.detectiveAmount * 0.65);
    }

    // 3D Rain streaks (OR swirling Blizzard Snowflakes when weatherPreset === 'blizzard'!)
    const isSnow = wp === 'blizzard';
    this.rainMat.color.setHex(isSnow ? 0xe6f4ff : (wp === 'bloodmoon' ? 0xd88892 : 0x98bee2));
    this.rainMat.opacity = (isSnow ? 0.58 : 0.28) * this.rainIntensity;
    this.rainMesh.visible = this.rainIntensity > 0.04 && this.underwaterAmount < 0.5;
    if (this.rainMesh.visible) {
      const posArr = this.rainMesh.geometry.attributes.position.array;
      const bw = this.rainBox.width;
      const bh = this.rainBox.height;
      const bd = this.rainBox.depth;
      const wx = this.wind.x * (isSnow ? 0.55 : 0.24);
      const wz = this.wind.z * (isSnow ? 0.55 : 0.24);
      const center = playerPos;
      const rainDt = Math.min(dt, 0.05);
      const fallMult = isSnow ? 0.20 : 1.0;
      const streakY = isSnow ? 0.14 : 0.85;

      for (let i = 0; i < this.rainCount; i++) {
        const bi = i * 4;
        let rx = this.rainDrops[bi] + wx * rainDt * 2.2;
        let ry = this.rainDrops[bi + 1] - this.rainDrops[bi + 3] * fallMult * rainDt;
        let rz = this.rainDrops[bi + 2] + wz * rainDt * 2.2;

        if (ry < -10) ry += bh;
        if (rx > bw * 0.5) rx -= bw; else if (rx < -bw * 0.5) rx += bw;
        if (rz > bd * 0.5) rz -= bd; else if (rz < -bd * 0.5) rz += bd;

        this.rainDrops[bi] = rx;
        this.rainDrops[bi + 1] = ry;
        this.rainDrops[bi + 2] = rz;

        const wxPos = center.x + rx;
        const wyPos = center.y + ry - 8;
        const wzPos = center.z + rz;

        const pi = i * 6;
        posArr[pi] = wxPos;
        posArr[pi + 1] = wyPos;
        posArr[pi + 2] = wzPos;
        posArr[pi + 3] = wxPos - wx * (isSnow ? 0.04 : 0.08);
        posArr[pi + 4] = wyPos + streakY;
        posArr[pi + 5] = wzPos - wz * (isSnow ? 0.04 : 0.08);
      }
      this.rainMesh.geometry.attributes.position.needsUpdate = true;

      this.rippleMesh.visible = true;
      for (let i = 0; i < this.ripples.length; i++) {
        const rp = this.ripples[i];
        rp.age += realDt * rp.speed;
        if (rp.age >= 1.0) {
          rp.age = 0;
          rp.ox = (Math.random() - 0.5) * 32;
          rp.oz = (Math.random() - 0.5) * 32;
          const sx = center.x + rp.ox;
          const sz = center.z + rp.oz;
          rp.y = getSurfaceHeightAt ? getSurfaceHeightAt(sx, sz, center.y + 4) + 0.035 : 0.035;
        }
        const scale = (0.18 + rp.age * 0.95) * this.rainIntensity;
        this._dummy.position.set(center.x + rp.ox, rp.y, center.z + rp.oz);
        this._dummy.scale.set(scale, 1, scale);
        this._dummy.updateMatrix();
        this.rippleMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.rippleMesh.instanceMatrix.needsUpdate = true;
    } else {
      this.rippleMesh.visible = false;
    }

    // Smooth Post FX uniforms
    this.detectiveAmount = THREE.MathUtils.lerp(this.detectiveAmount, this.detectiveTarget, Math.min(1, realDt * 6.5));
    this.chromaPulse = Math.max(0, this.chromaPulse - realDt * 3.8);

    this.postPass.uniforms.uTime.value = this.time;
    this.postPass.uniforms.uDetective.value = this.detectiveAmount;
    this.postPass.uniforms.uChroma.value = this.chromaPulse;
    this.postPass.uniforms.uSlowMo.value = this.slowMoAmount;
  }

  render() {
    this.composer.render();
  }
}
