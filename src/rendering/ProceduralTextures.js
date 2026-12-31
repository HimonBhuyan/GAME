import * as THREE from 'three';

function hash2D(x, y, seed = 1337) {
  let n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise(x, y, seed = 1337) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm(x, y, octaves = 4, seed = 1337) {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * valueNoise(x * freq, y * freq, seed + i * 31);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

function heightCanvasToNormalTexture(heightCanvas, strength = 1.6, repeatX = 1, repeatY = 1) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const ctx = heightCanvas.getContext('2d', { willReadFrequently: true });
  const src = ctx.getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);

  const sample = (x, y) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t  = sample(x,     y - 1);
      const tr = sample(x + 1, y - 1);
      const l  = sample(x - 1, y);
      const r  = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b  = sample(x,     y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;

      const idx = (y * w + x) * 4;
      out[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, isColor = true, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export class ProceduralTextures {
  constructor() {
    this.cache = new Map();
  }

  get(key, builder) {
    if (!this.cache.has(key)) {
      this.cache.set(key, builder());
    }
    return this.cache.get(key);
  }

  getBatsuitPBR() {
    return this.get('batsuit', () => {
      const size = 256;
      const albedoC = makeCanvas(size, size);
      const heightC = makeCanvas(size, size);
      const roughC = makeCanvas(size, size);
      const aCtx = albedoC.getContext('2d');
      const hCtx = heightC.getContext('2d');
      const rCtx = roughC.getContext('2d');

      aCtx.fillStyle = '#181c24'; aCtx.fillRect(0, 0, size, size);
      hCtx.fillStyle = '#707070'; hCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = '#9e9e9e'; rCtx.fillRect(0, 0, size, size);

      const step = 8;
      for (let y = 0; y < size; y += step) {
        for (let x = 0; x < size; x += step) {
          const alt = ((x / step) + (y / step)) % 2 === 0;
          aCtx.fillStyle = alt ? '#232934' : '#141820';
          aCtx.fillRect(x, y, step - 1, step - 1);
          hCtx.fillStyle = alt ? '#a8a8a8' : '#525252';
          hCtx.fillRect(x + 1, y + 1, step - 2, step - 2);
          rCtx.fillStyle = alt ? '#888888' : '#b8b8b8';
          rCtx.fillRect(x, y, step - 1, step - 1);
        }
      }

      return {
        map: finalizeTexture(albedoC, { repeatX: 4, repeatY: 4, isColor: true }),
        normalMap: heightCanvasToNormalTexture(heightC, 1.3, 4, 4),
        roughnessMap: finalizeTexture(roughC, { repeatX: 4, repeatY: 4, isColor: false }),
      };
    });
  }

  getCapePBR() {
    return this.get('cape', () => {
      const size = 256;
      const albedoC = makeCanvas(size, size);
      const heightC = makeCanvas(size, size);
      const roughC = makeCanvas(size, size);
      const aCtx = albedoC.getContext('2d');
      const hCtx = heightC.getContext('2d');
      const rCtx = roughC.getContext('2d');

      const aImg = aCtx.createImageData(size, size);
      const hImg = hCtx.createImageData(size, size);
      const rImg = rCtx.createImageData(size, size);

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const n = fbm(x * 0.06, y * 0.06, 4, 71);
          const idx = (y * size + x) * 4;
          const c = Math.max(10, Math.min(34, Math.round(14 + n * 16)));
          aImg.data[idx] = c; aImg.data[idx + 1] = c + 2; aImg.data[idx + 2] = c + 5; aImg.data[idx + 3] = 255;
          const hVal = Math.round(115 + n * 65);
          hImg.data[idx] = hImg.data[idx + 1] = hImg.data[idx + 2] = hVal; hImg.data[idx + 3] = 255;
          const rVal = Math.round(150 + (1 - n) * 70);
          rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rVal; rImg.data[idx + 3] = 255;
        }
      }
      aCtx.putImageData(aImg, 0, 0);
      hCtx.putImageData(hImg, 0, 0);
      rCtx.putImageData(rImg, 0, 0);

      return {
        map: finalizeTexture(albedoC, { repeatX: 2, repeatY: 2, isColor: true }),
        normalMap: heightCanvasToNormalTexture(heightC, 1.1, 2, 2),
        roughnessMap: finalizeTexture(roughC, { repeatX: 2, repeatY: 2, isColor: false }),
      };
    });
  }

  /**
   * Photorealistic Rain-Slicked Gotham Asphalt with realistic dampness & puddle roughness.
   */
  getWetAsphaltPBR() {
    return this.get('wetAsphalt', () => {
      const size = 512;
      const albedoC = makeCanvas(size, size);
      const heightC = makeCanvas(size, size);
      const roughC = makeCanvas(size, size);
      const aCtx = albedoC.getContext('2d');
      const hCtx = heightC.getContext('2d');
      const rCtx = roughC.getContext('2d');

      const aImg = aCtx.createImageData(size, size);
      const hImg = hCtx.createImageData(size, size);
      const rImg = rCtx.createImageData(size, size);

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const grain = hash2D(x, y, 22);
          const macro = fbm(x * 0.015, y * 0.015, 4, 41);
          const puddleMask = fbm(x * 0.012, y * 0.012, 3, 189);
          const isPuddle = puddleMask > 0.58;

          const base = 20 + macro * 18 + grain * 10;
          const idx = (y * size + x) * 4;
          const dampDark = isPuddle ? 0.62 : 0.88;
          aImg.data[idx] = Math.round(base * dampDark);
          aImg.data[idx + 1] = Math.round((base + 2) * dampDark);
          aImg.data[idx + 2] = Math.round((base + 5) * dampDark);
          aImg.data[idx + 3] = 255;

          const hVal = isPuddle ? 126 : Math.round(115 + grain * 45 + macro * 35);
          hImg.data[idx] = hImg.data[idx + 1] = hImg.data[idx + 2] = hVal;
          hImg.data[idx + 3] = 255;

          // Smooth organic puddles (roughness ~0.16) vs damp aggregate (~0.56)
          const rVal = isPuddle ? 42 : Math.round(115 + (1 - puddleMask) * 95);
          rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rVal;
          rImg.data[idx + 3] = 255;
        }
      }
      aCtx.putImageData(aImg, 0, 0);
      hCtx.putImageData(hImg, 0, 0);
      rCtx.putImageData(rImg, 0, 0);

      // Worn double amber street divider + white lane dashes
      aCtx.fillStyle = 'rgba(195, 145, 48, 0.52)';
      aCtx.fillRect(size * 0.486, 0, 4, size);
      aCtx.fillRect(size * 0.504, 0, 4, size);
      aCtx.fillStyle = 'rgba(175, 185, 198, 0.24)';
      aCtx.fillRect(20, 0, 5, size);
      aCtx.fillRect(size - 25, 0, 5, size);

      return {
        map: finalizeTexture(albedoC, { repeatX: 1, repeatY: 1, isColor: true }),
        normalMap: heightCanvasToNormalTexture(heightC, 1.35, 1, 1),
        roughnessMap: finalizeTexture(roughC, { repeatX: 1, repeatY: 1, isColor: false }),
      };
    });
  }

  /**
   * Weathered Dark Tar-and-Gravel Gotham Rooftop Concrete (replaces glossy tile grid!).
   */
  getRooftopPBR() {
    return this.get('rooftop', () => {
      const size = 512;
      const albedoC = makeCanvas(size, size);
      const heightC = makeCanvas(size, size);
      const roughC = makeCanvas(size, size);
      const aCtx = albedoC.getContext('2d');
      const hCtx = heightC.getContext('2d');
      const rCtx = roughC.getContext('2d');

      const aImg = aCtx.createImageData(size, size);
      const hImg = hCtx.createImageData(size, size);
      const rImg = rCtx.createImageData(size, size);

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const fine = hash2D(x, y, 77);
          const gravel = fbm(x * 0.045, y * 0.045, 4, 33);
          const damp = fbm(x * 0.014, y * 0.014, 3, 91);
          const isWetPatch = damp > 0.58;

          const base = 26 + gravel * 24 + fine * 10;
          const dark = isWetPatch ? 0.72 : 1.0;
          const idx = (y * size + x) * 4;
          aImg.data[idx] = Math.round(base * dark);
          aImg.data[idx + 1] = Math.round((base + 3) * dark);
          aImg.data[idx + 2] = Math.round((base + 7) * dark);
          aImg.data[idx + 3] = 255;

          const hVal = isWetPatch ? 124 : Math.round(110 + gravel * 55 + fine * 28);
          hImg.data[idx] = hImg.data[idx + 1] = hImg.data[idx + 2] = hVal;
          hImg.data[idx + 3] = 255;

          // Realistic damp stone/tar (no blinding mirror glare!)
          const rVal = isWetPatch ? 72 : Math.round(158 + (1 - damp) * 72);
          rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rVal;
          rImg.data[idx + 3] = 255;
        }
      }
      aCtx.putImageData(aImg, 0, 0);
      hCtx.putImageData(hImg, 0, 0);
      rCtx.putImageData(rImg, 0, 0);

      // Subtle dark tar expansion joints (thin, low-contrast)
      aCtx.strokeStyle = 'rgba(10, 12, 16, 0.45)';
      aCtx.lineWidth = 2;
      hCtx.strokeStyle = '#505050';
      hCtx.lineWidth = 2;
      for (let i = 0; i < size; i += 128) {
        aCtx.beginPath(); aCtx.moveTo(i, 0); aCtx.lineTo(i, size); aCtx.stroke();
        aCtx.beginPath(); aCtx.moveTo(0, i); aCtx.lineTo(size, i); aCtx.stroke();
        hCtx.beginPath(); hCtx.moveTo(i, 0); hCtx.lineTo(i, size); hCtx.stroke();
        hCtx.beginPath(); hCtx.moveTo(0, i); hCtx.lineTo(size, i); hCtx.stroke();
      }

      return {
        map: finalizeTexture(albedoC, { repeatX: 2, repeatY: 2, isColor: true }),
        normalMap: heightCanvasToNormalTexture(heightC, 1.15, 2, 2),
        roughnessMap: finalizeTexture(roughC, { repeatX: 2, repeatY: 2, isColor: false }),
      };
    });
  }

  getSidewalkPBR() {
    return this.get('sidewalk', () => {
      const size = 256;
      const albedoC = makeCanvas(size, size);
      const heightC = makeCanvas(size, size);
      const roughC = makeCanvas(size, size);
      const aCtx = albedoC.getContext('2d');
      const hCtx = heightC.getContext('2d');
      const rCtx = roughC.getContext('2d');

      aCtx.fillStyle = '#262b34'; aCtx.fillRect(0, 0, size, size);
      hCtx.fillStyle = '#909090'; hCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = '#a8a8a8'; rCtx.fillRect(0, 0, size, size);

      for (let y = 0; y < size; y += 64) {
        for (let x = 0; x < size; x += 64) {
          const shade = 34 + Math.floor(hash2D(x, y, 5) * 14);
          aCtx.fillStyle = `rgb(${shade},${shade + 3},${shade + 7})`;
          aCtx.fillRect(x + 2, y + 2, 60, 60);
          const rough = 120 + Math.floor(hash2D(x, y, 9) * 80);
          rCtx.fillStyle = `rgb(${rough},${rough},${rough})`;
          rCtx.fillRect(x + 2, y + 2, 60, 60);
        }
      }
      aCtx.strokeStyle = '#12161d'; aCtx.lineWidth = 2;
      hCtx.strokeStyle = '#454545'; hCtx.lineWidth = 2;
      for (let i = 0; i <= size; i += 64) {
        aCtx.beginPath(); aCtx.moveTo(i, 0); aCtx.lineTo(i, size); aCtx.stroke();
        aCtx.beginPath(); aCtx.moveTo(0, i); aCtx.lineTo(size, i); aCtx.stroke();
        hCtx.beginPath(); hCtx.moveTo(i, 0); hCtx.lineTo(i, size); hCtx.stroke();
        hCtx.beginPath(); hCtx.moveTo(0, i); hCtx.lineTo(size, i); hCtx.stroke();
      }

      return {
        map: finalizeTexture(albedoC, { repeatX: 3, repeatY: 3, isColor: true }),
        normalMap: heightCanvasToNormalTexture(heightC, 1.25, 3, 3),
        roughnessMap: finalizeTexture(roughC, { repeatX: 3, repeatY: 3, isColor: false }),
      };
    });
  }

  /**
   * High-Resolution Architectural Gotham Building Facade PBR + Emissive Window Maps.
   * Designed for clean world-space UV tiling (~16m wide x 24m tall per tile).
   */
  getBuildingFacadePBR(variant = 'gothic', seed = 1) {
    return this.get(`facade_${variant}_${seed}`, () => {
      const w = 512;
      const h = 512;
      const albedoC = makeCanvas(w, h);
      const heightC = makeCanvas(w, h);
      const roughC = makeCanvas(w, h);
      const emissiveC = makeCanvas(w, h);

      const aCtx = albedoC.getContext('2d');
      const hCtx = heightC.getContext('2d');
      const rCtx = roughC.getContext('2d');
      const eCtx = emissiveC.getContext('2d');

      const styles = {
        gothic:     { wall: '#1d222c', trim: '#29303f', cols: 8,  rows: 10, litChance: 0.34, warmBias: 0.68 },
        skyscraper: { wall: '#141b27', trim: '#223044', cols: 10, rows: 12, litChance: 0.42, warmBias: 0.36 },
        industrial: { wall: '#281f1d', trim: '#382c28', cols: 6,  rows: 8,  litChance: 0.25, warmBias: 0.80 },
        gcpd:       { wall: '#222833', trim: '#313a4a', cols: 8,  rows: 8,  litChance: 0.48, warmBias: 0.30 },
      };
      const st = styles[variant] || styles.gothic;

      aCtx.fillStyle = st.wall; aCtx.fillRect(0, 0, w, h);
      hCtx.fillStyle = '#929292'; hCtx.fillRect(0, 0, w, h);
      rCtx.fillStyle = variant === 'skyscraper' ? '#959595' : '#c8c8c8'; rCtx.fillRect(0, 0, w, h);
      eCtx.fillStyle = '#000000'; eCtx.fillRect(0, 0, w, h);

      // Subtle architectural concrete/limestone texture & rain weathering
      for (let i = 0; i < 85; i++) {
        const sx = hash2D(i, seed, 101) * w;
        const sw = 3 + hash2D(i, seed, 102) * 16;
        const alpha = 0.05 + hash2D(i, seed, 103) * 0.14;
        aCtx.fillStyle = `rgba(5, 8, 12, ${alpha})`;
        aCtx.fillRect(sx, 0, sw, h);
      }

      const cellW = w / st.cols;
      const cellH = h / st.rows;

      for (let r = 0; r < st.rows; r++) {
        const y = r * cellH;
        // Carved stone spandrel ledge
        aCtx.fillStyle = st.trim;
        aCtx.fillRect(0, y, w, 5);
        hCtx.fillStyle = '#b4b4b4';
        hCtx.fillRect(0, y, w, 5);

        for (let c = 0; c < st.cols; c++) {
          const x = c * cellW;
          const padX = cellW * 0.20;
          const padY = cellH * 0.18;
          const ww = cellW - padX * 2;
          const wh = cellH - padY * 2;

          // Recessed window shadow frame (AO)
          aCtx.fillStyle = '#090c12';
          aCtx.fillRect(x + padX - 2, y + padY - 2, ww + 4, wh + 4);
          hCtx.fillStyle = '#404040';
          hCtx.fillRect(x + padX, y + padY, ww, wh);
          // Window glass moderate glossy reflection (no harsh blowout)
          rCtx.fillStyle = '#4c4c4c';
          rCtx.fillRect(x + padX, y + padY, ww, wh);

          const rnd = hash2D(c + seed * 17, r + seed * 31, 55);
          const lit = rnd < st.litChance;

          if (lit) {
            const warm = hash2D(c, r, seed * 9 + 3) < st.warmBias;
            const bright = 0.35 + hash2D(c, r, seed * 13 + 7) * 0.55;
            let topCol, botCol;
            if (variant === 'gcpd' && !warm) {
              topCol = `rgb(${Math.round(65 * bright)}, ${Math.round(145 * bright)}, ${Math.round(220 * bright)})`;
              botCol = `rgb(${Math.round(35 * bright)}, ${Math.round(90 * bright)}, ${Math.round(160 * bright)})`;
            } else if (warm) {
              topCol = `rgb(${Math.round(235 * bright)}, ${Math.round(168 * bright)}, ${Math.round(86 * bright)})`;
              botCol = `rgb(${Math.round(165 * bright)}, ${Math.round(104 * bright)}, ${Math.round(44 * bright)})`;
            } else {
              topCol = `rgb(${Math.round(115 * bright)}, ${Math.round(178 * bright)}, ${Math.round(225 * bright)})`;
              botCol = `rgb(${Math.round(60 * bright)}, ${Math.round(110 * bright)}, ${Math.round(158 * bright)})`;
            }

            // Vertical room interior gradient (ceiling brighter than floor = authentic depth!)
            const grad = eCtx.createLinearGradient(0, y + padY, 0, y + padY + wh);
            grad.addColorStop(0, topCol);
            grad.addColorStop(1, botCol);
            aCtx.fillStyle = grad;
            aCtx.fillRect(x + padX, y + padY, ww, wh);
            eCtx.fillStyle = grad;
            eCtx.fillRect(x + padX + 1, y + padY + 1, ww - 2, wh - 2);

            // Realistic cross mullions & partial venetian blinds
            eCtx.fillStyle = 'rgba(0, 0, 0, 0.58)';
            eCtx.fillRect(x + padX, y + padY + wh * 0.5, ww, 2);
            eCtx.fillRect(x + padX + ww * 0.5 - 1, y + padY, 2, wh);
            if (hash2D(c, r, 88) > 0.45) {
              eCtx.fillStyle = 'rgba(0, 0, 0, 0.42)';
              eCtx.fillRect(x + padX, y + padY, ww, wh * 0.36);
            }
          } else {
            // Subtle dark indigo night-sky reflection on unlit windows
            const g = 12 + Math.floor(hash2D(c, r, 61) * 14);
            const grad = aCtx.createLinearGradient(0, y + padY, 0, y + padY + wh);
            grad.addColorStop(0, `rgb(${g + 6}, ${g + 12}, ${g + 24})`);
            grad.addColorStop(1, `rgb(${g}, ${g + 3}, ${g + 8})`);
            aCtx.fillStyle = grad;
            aCtx.fillRect(x + padX, y + padY, ww, wh);
          }

          if (variant === 'gothic' || variant === 'gcpd') {
            aCtx.fillStyle = st.trim;
            aCtx.fillRect(x, y, 4, cellH);
            hCtx.fillStyle = '#aeaeae';
            hCtx.fillRect(x, y, 4, cellH);
          }
        }
      }

      return {
        map: finalizeTexture(albedoC, { isColor: true }),
        normalMap: heightCanvasToNormalTexture(heightC, 1.15),
        roughnessMap: finalizeTexture(roughC, { isColor: false }),
        emissiveMap: finalizeTexture(emissiveC, { isColor: true }),
      };
    });
  }

  getConcreteTunnelPBR() {
    return this.get('tunnelConcrete', () => {
      const size = 256;
      const albedoC = makeCanvas(size, size);
      const heightC = makeCanvas(size, size);
      const roughC = makeCanvas(size, size);
      const aCtx = albedoC.getContext('2d');
      const hCtx = heightC.getContext('2d');
      const rCtx = roughC.getContext('2d');

      const aImg = aCtx.createImageData(size, size);
      const hImg = hCtx.createImageData(size, size);
      const rImg = rCtx.createImageData(size, size);

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const n = fbm(x * 0.04, y * 0.04, 4, 211);
          const stain = fbm(x * 0.05, y * 0.012, 3, 223);
          const v = Math.round(38 + n * 34 - stain * 18);
          const idx = (y * size + x) * 4;
          aImg.data[idx] = Math.max(12, v);
          aImg.data[idx + 1] = Math.max(14, v + 3);
          aImg.data[idx + 2] = Math.max(16, v + 6);
          aImg.data[idx + 3] = 255;

          const hv = Math.round(95 + n * 85);
          hImg.data[idx] = hImg.data[idx + 1] = hImg.data[idx + 2] = hv; hImg.data[idx + 3] = 255;
          const rv = Math.round(115 + (1 - stain) * 105);
          rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rv; rImg.data[idx + 3] = 255;
        }
      }
      aCtx.putImageData(aImg, 0, 0);
      hCtx.putImageData(hImg, 0, 0);
      rCtx.putImageData(rImg, 0, 0);

      aCtx.fillStyle = '#b88a22';
      aCtx.fillRect(0, size - 26, size, 16);
      aCtx.fillStyle = '#181818';
      for (let x = -24; x < size + 24; x += 28) {
        aCtx.beginPath();
        aCtx.moveTo(x, size - 26); aCtx.lineTo(x + 14, size - 26);
        aCtx.lineTo(x + 2, size - 10); aCtx.lineTo(x - 12, size - 10);
        aCtx.closePath(); aCtx.fill();
      }

      return {
        map: finalizeTexture(albedoC, { repeatX: 2, repeatY: 1, isColor: true }),
        normalMap: heightCanvasToNormalTexture(heightC, 1.35, 2, 1),
        roughnessMap: finalizeTexture(roughC, { repeatX: 2, repeatY: 1, isColor: false }),
      };
    });
  }

  createNeonSignTexture(title, color = '#38d2ff', subtitle = 'GOTHAM CITY') {
    return this.get(`neon_${title}_${color}`, () => {
      const c = makeCanvas(512, 192);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#06090f';
      ctx.fillRect(0, 0, 512, 192);

      ctx.strokeStyle = color;
      ctx.lineWidth = 6;
      ctx.shadowColor = color;
      ctx.shadowBlur = 24;
      ctx.strokeRect(12, 12, 488, 168);

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(12, 12, 488, 168);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 54px "Segoe UI", Arial, sans-serif';
      ctx.fillStyle = color;
      ctx.shadowBlur = 28;
      ctx.fillText(title, 256, 86);

      ctx.fillStyle = '#ffffff';
      ctx.shadowBlur = 8;
      ctx.fillText(title, 256, 86);

      if (subtitle) {
        ctx.font = 'bold 20px Consolas, monospace';
        ctx.fillStyle = color;
        ctx.shadowBlur = 14;
        ctx.fillText(subtitle, 256, 144);
      }

      const tex = finalizeTexture(c, { isColor: true });
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  getBatcomputerTexture() {
    return this.get('batcomputer', () => {
      const c = makeCanvas(512, 256);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#041220';
      ctx.fillRect(0, 0, 512, 256);

      ctx.strokeStyle = 'rgba(56, 198, 255, 0.25)';
      ctx.lineWidth = 1;
      for (let x = 0; x < 512; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke(); }
      for (let y = 0; y < 256; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke(); }

      ctx.fillStyle = 'rgba(40, 175, 240, 0.28)';
      ctx.fillRect(14, 14, 484, 34);
      ctx.fillStyle = '#7ce4ff';
      ctx.font = 'bold 18px Consolas, monospace';
      ctx.fillText('WAYNE-TECH / BLACK MASK ENCRYPTED UPLINK', 26, 37);

      ctx.strokeStyle = '#58d5ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(110, 148, 66, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(110, 148, 38, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ff4b5c';
      ctx.beginPath(); ctx.arc(132, 134, 6, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = '#f5b342'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let x = 210; x < 486; x += 6) {
        const y = 112 + Math.sin(x * 0.12) * 20 * Math.cos(x * 0.03);
        if (x === 210) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = '#8de0ff';
      ctx.font = '13px Consolas, monospace';
      ['> NODE: DOCKSIDE WAREHOUSE 04', '> SECURITY GRID: ACTIVE', '> SHIPMENT MANIFEST: ENCRYPTED', '> TRACE ROUTE: CRIME ALLEY -> DOCKS', '> ACCESS: PRESS [E] TO DECRYPT']
        .forEach((l, i) => ctx.fillText(l, 210, 156 + i * 18));

      const tex = finalizeTexture(c, { isColor: true });
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  getFogPuffTexture() {
    return this.get('fogPuff', () => {
      const size = 256;
      const c = makeCanvas(size, size);
      const ctx = c.getContext('2d');
      const img = ctx.createImageData(size, size);
      const half = size * 0.5;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dx = (x - half) / half;
          const dy = (y - half) / half;
          const radial = Math.max(0, 1 - Math.hypot(dx, dy));
          const cloud = fbm(x * 0.025, y * 0.025, 4, 307);
          const alpha = Math.pow(radial, 2.2) * (0.42 + cloud * 0.65);
          const idx = (y * size + x) * 4;
          img.data[idx] = 155; img.data[idx + 1] = 185; img.data[idx + 2] = 222;
          img.data[idx + 3] = Math.min(255, Math.round(alpha * 255));
        }
      }
      ctx.putImageData(img, 0, 0);
      const tex = finalizeTexture(c, { isColor: true });
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  getRippleTexture() {
    return this.get('ripple', () => {
      const size = 128;
      const c = makeCanvas(size, size);
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, size, size);
      ctx.strokeStyle = 'rgba(175, 215, 255, 0.72)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(64, 64, 48, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(175, 215, 255, 0.25)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(64, 64, 30, 0, Math.PI * 2); ctx.stroke();
      const tex = finalizeTexture(c, { isColor: true });
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  getBatSignalTexture() {
    return this.get('batSignal', () => {
      const size = 512;
      const c = makeCanvas(size, size);
      const ctx = c.getContext('2d');

      const grad = ctx.createRadialGradient(256, 256, 24, 256, 256, 242);
      grad.addColorStop(0, 'rgba(225, 240, 255, 0.92)');
      grad.addColorStop(0.62, 'rgba(175, 208, 248, 0.72)');
      grad.addColorStop(0.84, 'rgba(105, 155, 220, 0.20)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      ctx.save();
      ctx.translate(256, 256);
      ctx.scale(1.55, 1.55);
      ctx.fillStyle = 'rgba(6, 10, 18, 0.92)';
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.lineTo(10, -24); ctx.lineTo(16, -42); ctx.lineTo(24, -18);
      ctx.quadraticCurveTo(56, -34, 98, -28);
      ctx.quadraticCurveTo(78, 0, 90, 20);
      ctx.quadraticCurveTo(56, 8, 42, 24);
      ctx.quadraticCurveTo(22, 12, 0, 44);
      ctx.quadraticCurveTo(-22, 12, -42, 24);
      ctx.quadraticCurveTo(-56, 8, -90, 20);
      ctx.quadraticCurveTo(-78, 0, -98, -28);
      ctx.quadraticCurveTo(-56, -34, -24, -18);
      ctx.lineTo(-16, -42); ctx.lineTo(-10, -24);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const tex = finalizeTexture(c, { isColor: true });
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      return tex;
    });
  }

  getCrateTexture() {
    return this.get('crate', () => {
      const s = 256;
      const c = makeCanvas(s, s);
      const h = makeCanvas(s, s);
      const ctx = c.getContext('2d');
      const hCtx = h.getContext('2d');

      ctx.fillStyle = '#4e3927'; ctx.fillRect(0, 0, s, s);
      hCtx.fillStyle = '#909090'; hCtx.fillRect(0, 0, s, s);

      for (let y = 0; y < s; y += 32) {
        ctx.fillStyle = (y / 32) % 2 === 0 ? '#5b432e' : '#4a3524';
        ctx.fillRect(0, y, s, 30);
        ctx.fillStyle = '#24180e'; ctx.fillRect(0, y + 30, s, 2);
        hCtx.fillStyle = '#383838'; hCtx.fillRect(0, y + 30, s, 3);
      }
      ctx.strokeStyle = '#6c5036'; ctx.lineWidth = 22;
      ctx.strokeRect(11, 11, s - 22, s - 22);
      ctx.beginPath(); ctx.moveTo(16, 16); ctx.lineTo(s - 16, s - 16); ctx.stroke();
      hCtx.strokeStyle = '#cccccc'; hCtx.lineWidth = 20;
      hCtx.strokeRect(11, 11, s - 22, s - 22);

      return {
        map: finalizeTexture(c, { isColor: true }),
        normalMap: heightCanvasToNormalTexture(h, 1.5),
      };
    });
  }
}
