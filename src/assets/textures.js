import * as THREE from 'three';

/**
 * Deterministic PRNG (Mulberry32) for repeatable procedural PBR textures.
 */
function createSeededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2D(ix, iy, periodX, periodY, seed) {
  const x = ((ix % periodX) + periodX) % periodX;
  const y = ((iy % periodY) + periodY) % periodY;
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

function tileableValueNoise(u, v, freqX, freqY, seed) {
  const x = u * freqX;
  const y = v * freqY;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = smoothstep(x - x0);
  const fy = smoothstep(y - y0);

  const a = hash2D(x0, y0, freqX, freqY, seed);
  const b = hash2D(x0 + 1, y0, freqX, freqY, seed);
  const c = hash2D(x0, y0 + 1, freqX, freqY, seed);
  const d = hash2D(x0 + 1, y0 + 1, freqX, freqY, seed);

  const top = a + (b - a) * fx;
  const bottom = c + (d - c) * fx;
  return top + (bottom - top) * fy;
}

function tileableFbm(u, v, baseFreqX, baseFreqY, octaves, seed) {
  let value = 0;
  let amplitude = 0.5;
  let norm = 0;
  let fx = baseFreqX;
  let fy = baseFreqY;

  for (let i = 0; i < octaves; i++) {
    value += tileableValueNoise(u, v, fx, fy, seed + i * 97) * amplitude;
    norm += amplitude;
    amplitude *= 0.5;
    fx *= 2;
    fy *= 2;
  }
  return value / norm;
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Converts a scalar heightfield Float32Array [0..1] into a tileable tangent-space Normal Map Canvas.
 */
function buildNormalMapCanvas(heightField, size, strength) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const sample = (x, y) => {
    const wx = (x + size) % size;
    const wy = (y + size) % size;
    return heightField[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Sobel 3x3 gradient for crisp, low-artifact normals
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;

      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);
      const nx = -dx * invLen;
      const ny = -dy * invLen;
      const nz = dz * invLen;

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

function buildGrayscaleCanvas(values, size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let i = 0; i < size * size; i++) {
    const v = Math.round(clamp01(values[i]) * 255);
    const idx = i * 4;
    data[idx] = v;
    data[idx + 1] = v;
    data[idx + 2] = v;
    data[idx + 3] = 255;
  }

  ctx.putImageData(img, 0, 0);
  return canvas;
}

function configureTexture(canvas, { isColor, anisotropy, repeatX = 1, repeatY = 1 }) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, anisotropy);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates weathered gothic ashlar stone PBR maps (albedo, normalMap, roughnessMap).
 */
export function generateGothicStoneTextures(size = 512, anisotropy = 4, variant = 'wall') {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const pixels = img.data;

  const heightField = new Float32Array(size * size);
  const roughnessField = new Float32Array(size * size);

  const rows = variant === 'floor' ? 6 : 8;
  const colsPerRow = variant === 'floor' ? 4 : 4;
  const seedBase = variant === 'floor' ? 4109 : variant === 'trim' ? 7919 : 1337;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const rowPos = v * rows;
    const rowIdx = Math.floor(rowPos);
    const rowFrac = rowPos - rowIdx;

    // Stagger alternate courses
    const stagger = (rowIdx % 2) * 0.5 + (hash2D(rowIdx, 3, rows, 8, seedBase) - 0.5) * 0.14;

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const colPos = ((u * colsPerRow + stagger) % colsPerRow + colsPerRow) % colsPerRow;
      const colIdx = Math.floor(colPos);
      const colFrac = colPos - colIdx;

      const blockSeed = hash2D(colIdx, rowIdx, colsPerRow, rows, seedBase + 11);
      const blockTone = (blockSeed - 0.5) * 0.24;

      const fineNoise = tileableFbm(u, v, 16, 16, 4, seedBase + 29);
      const macroWeather = tileableFbm(u, v, 4, 4, 3, seedBase + 71);
      const pitNoise = tileableValueNoise(u, v, 48, 48, seedBase + 113);

      // Slight mortar irregularity
      const mortarWarp = (fineNoise - 0.5) * 0.045;
      const mortarH = 0.055;
      const mortarV = 0.038;

      const distY = Math.min(rowFrac, 1 - rowFrac) + mortarWarp;
      const distX = Math.min(colFrac, 1 - colFrac) + mortarWarp * 0.7;

      const edgeY = clamp01((distY - mortarH * 0.5) / (mortarH * 1.4));
      const edgeX = clamp01((distX - mortarV * 0.5) / (mortarV * 1.4));
      const bevel = Math.min(edgeX, edgeY);
      const isMortar = bevel < 0.08;

      // Chiseled stone height + pitting + cracks
      const crackSignal = Math.abs(tileableFbm(u, v, 8, 8, 3, seedBase + 211) - 0.5);
      const crackDip = crackSignal < 0.018 ? (0.018 - crackSignal) * 14.0 : 0.0;

      const blockElevation = 0.72 + blockSeed * 0.14;
      let h = isMortar
        ? 0.14 + fineNoise * 0.12
        : 0.2 + bevel * blockElevation * 0.72 + (fineNoise - 0.5) * 0.18 - (pitNoise > 0.86 ? 0.16 : 0) - crackDip;
      h = clamp01(h);

      const i = y * size + x;
      heightField[i] = h;

      // Dark blackened & damp gothic nocturnal slate / basalt palette
      let baseR = variant === 'trim' ? 35 : variant === 'floor' ? 46 : 42;
      let baseG = variant === 'trim' ? 38 : variant === 'floor' ? 50 : 45;
      let baseB = variant === 'trim' ? 48 : variant === 'floor' ? 62 : 56;

      if (isMortar) {
        baseR = 13;
        baseG = 15;
        baseB = 20;
      } else {
        const shade = 0.8 + blockTone + (fineNoise - 0.5) * 0.3 + (macroWeather - 0.5) * 0.24 - crackDip * 0.5;
        const bevelHighlight = bevel > 0.1 && bevel < 0.65 ? 1.08 : 1.0;
        baseR *= shade * bevelHighlight;
        baseG *= shade * bevelHighlight;
        baseB *= shade * bevelHighlight;

        // Damp blackened lichen/soot stains along crevices
        const dampMask = clamp01((1.0 - bevel) * 0.92 + (macroWeather - 0.52) * 1.6);
        if (dampMask > 0.32 && variant !== 'trim') {
          const m = (dampMask - 0.32) * 0.52;
          baseR = baseR * (1 - m) + 18 * m;
          baseG = baseG * (1 - m) + 28 * m;
          baseB = baseB * (1 - m) + 27 * m;
        }
      }

      const idx = i * 4;
      pixels[idx] = Math.round(clamp01(baseR / 255) * 255);
      pixels[idx + 1] = Math.round(clamp01(baseG / 255) * 255);
      pixels[idx + 2] = Math.round(clamp01(baseB / 255) * 255);
      pixels[idx + 3] = 255;

      // Roughness: mortar matte, wet damp stone pockets glossier for dramatic torch/moonlight sheen
      let rough = isMortar
        ? 0.96
        : (variant === 'floor' ? 0.54 : 0.66) + (1 - fineNoise) * 0.2 - (macroWeather > 0.56 ? 0.22 : 0);
      roughnessField[i] = clamp01(rough);
    }
  }

  ctx.putImageData(img, 0, 0);

  const normalCanvas = buildNormalMapCanvas(heightField, size, 3.2);
  const roughnessCanvas = buildGrayscaleCanvas(roughnessField, size);

  return {
    map: configureTexture(albedoCanvas, { isColor: true, anisotropy }),
    normalMap: configureTexture(normalCanvas, { isColor: false, anisotropy }),
    roughnessMap: configureTexture(roughnessCanvas, { isColor: false, anisotropy }),
  };
}

/**
 * Generates dark aged gothic oak wood PBR maps (albedo, normalMap, roughnessMap).
 */
export function generateDarkWoodTextures(size = 512, anisotropy = 4) {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const pixels = img.data;

  const heightField = new Float32Array(size * size);
  const roughnessField = new Float32Array(size * size);
  const plankCount = 6;
  const seedBase = 9041;

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const plankPos = v * plankCount;
    const plankIdx = Math.floor(plankPos);
    const plankFrac = plankPos - plankIdx;
    const plankHash = hash2D(plankIdx, 1, plankCount, 4, seedBase);

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const seamDist = Math.min(plankFrac, 1 - plankFrac);
      const isSeam = seamDist < 0.032;

      // Cross-plank butt joint staggered per plank
      const jointU = (u + plankHash) % 1;
      const isCrossJoint = Math.min(jointU, 1 - jointU) < 0.008;

      // Elongated wood grain fibers
      const warp = tileableFbm(u, v, 4, 12, 3, seedBase + 19) * 0.14;
      const grainWave = Math.sin((v * plankCount * 9.0 + warp * 18.0 + plankHash * 12.0) * Math.PI);
      const fineFiber = tileableFbm(u, v, 6, 48, 3, seedBase + 53);
      const grain = clamp01(0.5 + grainWave * 0.28 + (fineFiber - 0.5) * 0.52);

      // Subtle wrought-iron nails near plank ends
      const nailDistU = Math.abs(jointU - 0.045);
      const nailDistV1 = Math.abs(plankFrac - 0.25);
      const nailDistV2 = Math.abs(plankFrac - 0.75);
      const nailR1 = Math.hypot(nailDistU * 6.5, nailDistV1);
      const nailR2 = Math.hypot(nailDistU * 6.5, nailDistV2);
      const isNail = Math.min(nailR1, nailR2) < 0.075;

      const i = y * size + x;
      let h;
      let r;
      let g;
      let b;
      let rough;

      if (isSeam || isCrossJoint) {
        h = 0.08;
        r = 10;
        g = 8;
        b = 7;
        rough = 0.96;
      } else if (isNail) {
        h = 0.94;
        r = 34;
        g = 37;
        b = 44;
        rough = 0.32;
      } else {
        const edgeBevel = clamp01((seamDist - 0.032) / 0.06);
        const plankTone = 0.76 + (plankHash - 0.5) * 0.28;
        h = clamp01(0.32 + edgeBevel * 0.42 + grain * 0.24);

        // Burned / charred dark gothic oak
        const shade = plankTone * (0.64 + grain * 0.56);
        r = 40 * shade;
        g = 28 * shade;
        b = 21 * shade;
        rough = clamp01(0.68 + (1 - grain) * 0.24);
      }

      heightField[i] = h;
      roughnessField[i] = rough;

      const idx = i * 4;
      pixels[idx] = Math.round(clamp01(r / 255) * 255);
      pixels[idx + 1] = Math.round(clamp01(g / 255) * 255);
      pixels[idx + 2] = Math.round(clamp01(b / 255) * 255);
      pixels[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  const normalCanvas = buildNormalMapCanvas(heightField, size, 2.8);
  const roughnessCanvas = buildGrayscaleCanvas(roughnessField, size);

  return {
    map: configureTexture(albedoCanvas, { isColor: true, anisotropy }),
    normalMap: configureTexture(normalCanvas, { isColor: false, anisotropy }),
    roughnessMap: configureTexture(roughnessCanvas, { isColor: false, anisotropy }),
  };
}

/**
 * Generates forged hammered wrought-iron PBR maps (albedo, normalMap, roughnessMap).
 */
export function generateWroughtIronTextures(size = 512, anisotropy = 4) {
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const pixels = img.data;

  const heightField = new Float32Array(size * size);
  const roughnessField = new Float32Array(size * size);
  const seedBase = 3307;

  // Pre-generate tileable hammer dimple centers
  const rng = createSeededRandom(seedBase);
  const cellGrid = 10;
  const centers = [];
  for (let cy = 0; cy < cellGrid; cy++) {
    for (let cx = 0; cx < cellGrid; cx++) {
      centers.push({
        x: (cx + 0.15 + rng() * 0.7) / cellGrid,
        y: (cy + 0.15 + rng() * 0.7) / cellGrid,
      });
    }
  }

  for (let y = 0; y < size; y++) {
    const v = y / size;
    const gY = Math.floor(v * cellGrid);

    for (let x = 0; x < size; x++) {
      const u = x / size;
      const gX = Math.floor(u * cellGrid);

      // Nearest hammered dimple distance (tileable 3x3 neighborhood)
      let minDistSq = 999;
      for (let oy = -1; oy <= 1; oy++) {
        const ny = (gY + oy + cellGrid) % cellGrid;
        for (let ox = -1; ox <= 1; ox++) {
          const nx = (gX + ox + cellGrid) % cellGrid;
          const c = centers[ny * cellGrid + nx];
          let dx = u - c.x;
          let dy = v - c.y;
          if (dx > 0.5) dx -= 1;
          if (dx < -0.5) dx += 1;
          if (dy > 0.5) dy -= 1;
          if (dy < -0.5) dy += 1;
          const dSq = dx * dx + dy * dy;
          if (dSq < minDistSq) minDistSq = dSq;
        }
      }

      const dimple = clamp01(Math.sqrt(minDistSq) * cellGrid * 1.18);
      const micro = tileableFbm(u, v, 24, 24, 3, seedBase + 61);
      const patina = tileableFbm(u, v, 6, 6, 3, seedBase + 131);

      const h = clamp01(0.28 + dimple * 0.52 + (micro - 0.5) * 0.22);
      const i = y * size + x;
      heightField[i] = h;

      // Dark oxidized blackened wrought iron with weathered forge rust in pits
      const ridgeBoost = 0.74 + dimple * 0.46 + (micro - 0.5) * 0.18;
      const rustMask = clamp01((1.0 - dimple) * 0.82 + (patina - 0.52) * 1.7);

      let r = 36 * ridgeBoost;
      let g = 40 * ridgeBoost;
      let b = 49 * ridgeBoost;

      if (rustMask > 0.4) {
        const rm = (rustMask - 0.4) * 0.52;
        r = r * (1 - rm) + 64 * rm;
        g = g * (1 - rm) + 34 * rm;
        b = b * (1 - rm) + 24 * rm;
      }

      const idx = i * 4;
      pixels[idx] = Math.round(clamp01(r / 255) * 255);
      pixels[idx + 1] = Math.round(clamp01(g / 255) * 255);
      pixels[idx + 2] = Math.round(clamp01(b / 255) * 255);
      pixels[idx + 3] = 255;

      roughnessField[i] = clamp01(0.24 + (1 - dimple) * 0.36 + rustMask * 0.28);
    }
  }

  ctx.putImageData(img, 0, 0);

  const normalCanvas = buildNormalMapCanvas(heightField, size, 2.4);
  const roughnessCanvas = buildGrayscaleCanvas(roughnessField, size);

  return {
    map: configureTexture(albedoCanvas, { isColor: true, anisotropy }),
    normalMap: configureTexture(normalCanvas, { isColor: false, anisotropy }),
    roughnessMap: configureTexture(roughnessCanvas, { isColor: false, anisotropy }),
  };
}

/**
 * Creates the full PBR material library shared across world geometry, props, and player rig.
 */
export function createMaterialLibrary(maxAnisotropy = 4) {
  const stoneWallTex = generateGothicStoneTextures(512, maxAnisotropy, 'wall');
  const stoneFloorTex = generateGothicStoneTextures(512, maxAnisotropy, 'floor');
  const stoneTrimTex = generateGothicStoneTextures(512, maxAnisotropy, 'trim');
  const woodTex = generateDarkWoodTextures(512, maxAnisotropy);
  const ironTex = generateWroughtIronTextures(512, maxAnisotropy);

  // Set pleasant world tiling scales
  stoneWallTex.map.repeat.set(2, 2);
  stoneWallTex.normalMap.repeat.set(2, 2);
  stoneWallTex.roughnessMap.repeat.set(2, 2);

  stoneFloorTex.map.repeat.set(2, 2);
  stoneFloorTex.normalMap.repeat.set(2, 2);
  stoneFloorTex.roughnessMap.repeat.set(2, 2);

  woodTex.map.repeat.set(2, 1);
  woodTex.normalMap.repeat.set(2, 1);
  woodTex.roughnessMap.repeat.set(2, 1);

  const materials = {
    gothicStone: new THREE.MeshStandardMaterial({
      map: stoneWallTex.map,
      normalMap: stoneWallTex.normalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: stoneWallTex.roughnessMap,
      roughness: 1.0,
      metalness: 0.06,
    }),
    gothicFloor: new THREE.MeshStandardMaterial({
      map: stoneFloorTex.map,
      normalMap: stoneFloorTex.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: stoneFloorTex.roughnessMap,
      roughness: 0.92,
      metalness: 0.08,
    }),
    gothicTrim: new THREE.MeshStandardMaterial({
      map: stoneTrimTex.map,
      normalMap: stoneTrimTex.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: stoneTrimTex.roughnessMap,
      roughness: 0.95,
      metalness: 0.1,
    }),
    darkWood: new THREE.MeshStandardMaterial({
      map: woodTex.map,
      normalMap: woodTex.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: woodTex.roughnessMap,
      roughness: 1.0,
      metalness: 0.05,
    }),
    wroughtIron: new THREE.MeshStandardMaterial({
      map: ironTex.map,
      normalMap: ironTex.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: ironTex.roughnessMap,
      roughness: 0.9,
      metalness: 0.85,
    }),
    distantSilhouette: new THREE.MeshStandardMaterial({
      color: 0x060711,
      roughness: 0.96,
      metalness: 0.04,
    }),
    torchFlameCore: new THREE.MeshStandardMaterial({
      color: 0xfff2c2,
      emissive: 0xffa834,
      emissiveIntensity: 3.9,
      roughness: 0.2,
      metalness: 0.0,
    }),
    torchFlameOuter: new THREE.MeshStandardMaterial({
      color: 0xff6e1a,
      emissive: 0xff4b12,
      emissiveIntensity: 2.5,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
      roughness: 0.3,
    }),
    checkpointCrystalIdle: new THREE.MeshStandardMaterial({
      color: 0x5c7aa8,
      emissive: 0x3b63a8,
      emissiveIntensity: 1.25,
      roughness: 0.25,
      metalness: 0.2,
    }),
    checkpointCrystalActive: new THREE.MeshStandardMaterial({
      color: 0xa8dcff,
      emissive: 0x62b6ff,
      emissiveIntensity: 2.8,
      roughness: 0.15,
      metalness: 0.2,
    }),
    // Provisional hero materials
    heroCloak: new THREE.MeshStandardMaterial({
      color: 0x20273b,
      roughness: 0.84,
      metalness: 0.08,
    }),
    heroFur: new THREE.MeshStandardMaterial({
      color: 0x343d52,
      roughness: 0.78,
      metalness: 0.04,
    }),
    heroAccent: new THREE.MeshStandardMaterial({
      color: 0x9e3447,
      roughness: 0.62,
      metalness: 0.14,
    }),
    heroMetal: new THREE.MeshStandardMaterial({
      color: 0xaab4c8,
      roughness: 0.3,
      metalness: 0.88,
    }),
    heroEyes: new THREE.MeshStandardMaterial({
      color: 0xffd26a,
      emissive: 0xffb733,
      emissiveIntensity: 2.4,
      roughness: 0.2,
    }),
  };

  const allTextureSets = [stoneWallTex, stoneFloorTex, stoneTrimTex, woodTex, ironTex];

  function dispose() {
    for (const set of allTextureSets) {
      set.map.dispose();
      set.normalMap.dispose();
      set.roughnessMap.dispose();
    }
    for (const mat of Object.values(materials)) {
      mat.dispose();
    }
  }

  return {
    materials,
    dispose,
  };
}
