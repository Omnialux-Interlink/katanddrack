import * as THREE from 'three';
import {
  createLatheProfile,
  createModelTracker,
  createRimStandardMaterial,
  createSculptedLimbGeometry,
  createTaperedTubeGeometry,
} from './modelUtils.js';

/**
 * Builds a smooth double-sided tattered gothic cloak/scarf geometry anchored at upper back
 * with ragged notched hem and stored per-vertex cloth weights for real-time billowing.
 */
function createTatteredCloakGeometry({ uSegs = 14, vSegs = 16 } = {}) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const clothV = [];
  const clothU = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs; // 0 = upper shoulder anchor, 1 = ragged bottom hem
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs; // 0 = left edge, 1 = right edge
      const s = u * 2 - 1; // -1..+1 across shoulders

      // Ragged notched bottom silhouette (asymmetric gothic tatters near hem)
      const tatterNotch =
        Math.sin(u * Math.PI * 5.0) * 0.055 +
        Math.cos(u * Math.PI * 9.0 + 0.7) * 0.032 +
        Math.abs(s) * 0.04;
      const lengthDrop = 0.74 - tatterNotch * Math.pow(v, 1.5);

      // Width flares gently from shoulders outward toward fluttering hem
      const halfWidth = 0.165 + v * 0.165;
      const x = s * halfWidth;

      // Drape wraps slightly around shoulders at top, hangs gracefully down back (+Z)
      const shoulderWrap = (1 - v) * (1 - s * s) * 0.035;
      const foldWave = Math.sin(u * Math.PI * 3.0) * 0.022 * v;
      const y = 0.375 - v * lengthDrop;
      const z = 0.125 + Math.pow(v, 1.15) * 0.155 - shoulderWrap + foldWave;

      positions.push(x, y, z);
      uvs.push(u, v);
      clothV.push(v);
      clothU.push(s);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = (iv + 1) * stride + iu;
      const c = (iv + 1) * stride + (iu + 1);
      const d = iv * stride + (iu + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  geo.userData.basePositions = new Float32Array(positions);
  geo.userData.clothV = new Float32Array(clothV);
  geo.userData.clothU = new Float32Array(clothU);
  return geo;
}

/**
 * Protagonist — Stylized Bipedal Black Cat with Dark Gothic Armor & Accessories (createCatModel).
 * Hierarchical articulated skeleton for fluid feline kinematics while preserving exact node
 * contracts required by PlayerController.js, CombatSystem.js, MountSystem.js, and PotionSystem.js:
 *   root, pelvisGroup, torsoGroup, headGroup, leftEarPivot, rightEarPivot,
 *   leftArmPivot, rightArmPivot, leftElbowPivot, rightElbowPivot,
 *   leftLegPivot, rightLegPivot, leftKneePivot, rightKneePivot,
 *   tailGroup, weaponSocket, offhandSocket.
 * Pivot sits flush at bottom-center (y = 0) and faces -Z.
 */
export function createCatModel() {
  const tracker = createModelTracker();
  const root = new THREE.Group();
  root.name = 'BlackCatRoot';

  // --- Materials (all MeshStandardMaterial, flatShading: false, dark nocturnal palette) ---
  const blackFurMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x0a0c13,
      roughness: 0.87,
      metalness: 0.05,
      rimColor: 0x769ce8,
      rimPower: 2.25,
      rimIntensity: 0.78,
    })
  );

  const softCharcoalMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x131722,
      roughness: 0.85,
      metalness: 0.04,
      rimColor: 0x6f94d9,
      rimPower: 2.4,
      rimIntensity: 0.62,
    })
  );

  const innerEarMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x2c1a28,
      roughness: 0.9,
      metalness: 0.02,
      rimColor: 0x5d4460,
      rimPower: 3.0,
      rimIntensity: 0.35,
    })
  );

  const noseMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x221822,
      roughness: 0.4,
      metalness: 0.08,
      rimColor: 0x7d6b88,
      rimPower: 2.8,
      rimIntensity: 0.35,
    })
  );

  const eyeGlowMat = tracker.mat(
    createRimStandardMaterial({
      color: 0xffdb6e,
      emissive: 0xffae24,
      emissiveIntensity: 2.65,
      roughness: 0.14,
      metalness: 0.05,
    })
  );

  const pupilMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x05060a,
      roughness: 0.18,
      metalness: 0.1,
    })
  );

  // Darkened gothic armor & accessory materials
  const blackenedSteelMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x1b202d,
      roughness: 0.3,
      metalness: 0.9,
      rimColor: 0x8db2f5,
      rimPower: 2.1,
      rimIntensity: 0.62,
    })
  );

  const darkTrimMetalMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x454e66,
      roughness: 0.24,
      metalness: 0.92,
      rimColor: 0xc2d8ff,
      rimPower: 2.0,
      rimIntensity: 0.56,
    })
  );

  const darkLeatherMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x161117,
      roughness: 0.78,
      metalness: 0.08,
      rimColor: 0x5c4c66,
      rimPower: 2.7,
      rimIntensity: 0.38,
    })
  );

  const amuletGemMat = tracker.mat(
    createRimStandardMaterial({
      color: 0xc896ff,
      emissive: 0x8f3dff,
      emissiveIntensity: 2.35,
      roughness: 0.12,
      metalness: 0.2,
    })
  );

  const tatteredCloakMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x11121c,
      roughness: 0.9,
      metalness: 0.05,
      side: THREE.DoubleSide,
      rimColor: 0x5a6ea8,
      rimPower: 2.4,
      rimIntensity: 0.52,
    })
  );

  const whiskerMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x8f9db8,
      roughness: 0.55,
      metalness: 0.1,
      rimColor: 0xc8dcff,
      rimPower: 2.0,
      rimIntensity: 0.45,
    })
  );

  // =========================================================================
  // 0. PELVIS ROOT (center of mass at hip height y = 0.68 for elastic bob,
  //    squash & stretch, hip counter-rotation, and cohesive upper/lower motion)
  // =========================================================================
  const pelvisGroup = new THREE.Group();
  pelvisGroup.name = 'pelvisGroup';
  pelvisGroup.position.set(0, 0.68, 0);
  root.add(pelvisGroup);

  // =========================================================================
  // 1. TORSO GROUP (child of pelvisGroup at y = +0.16 -> world y = 0.84)
  //    Visual meshes sit inside torsoVisualGroup so 1st-person hides torso
  //    without hiding articulated arms or mounted weapons/shield.
  // =========================================================================
  const torsoGroup = new THREE.Group();
  torsoGroup.name = 'torsoGroup';
  torsoGroup.position.set(0, 0.16, 0);
  pelvisGroup.add(torsoGroup);

  const torsoVisualGroup = new THREE.Group();
  torsoVisualGroup.name = 'torsoVisualGroup';
  torsoGroup.add(torsoVisualGroup);

  // Tapered athletic pelvis -> slim waist -> sculpted ribcage -> smooth shoulder slope
  const torsoGeo = createLatheProfile(
    [
      [0.001, -0.24],
      [0.11, -0.22],
      [0.185, -0.16],
      [0.178, -0.07],
      [0.142, 0.05], // athletic tapered waist
      [0.175, 0.18],
      [0.212, 0.29], // athletic chest / shoulders
      [0.192, 0.36],
      [0.125, 0.41],
      [0.082, 0.44], // base of neck
      [0.001, 0.46],
    ],
    32
  );
  const torsoMesh = tracker.mesh(torsoGeo, blackFurMat);
  torsoMesh.scale.set(1.06, 1.0, 0.82);
  torsoVisualGroup.add(torsoMesh);

  // Light blackened-steel gothic cuirass contoured tightly over upper ribcage
  const cuirassGeo = createLatheProfile(
    [
      [0.156, 0.04],
      [0.182, 0.12],
      [0.218, 0.24],
      [0.226, 0.31],
      [0.194, 0.365],
      [0.132, 0.4],
    ],
    32
  );
  const cuirassMesh = tracker.mesh(cuirassGeo, blackenedSteelMat);
  cuirassMesh.scale.set(1.07, 1.0, 0.84);
  torsoVisualGroup.add(cuirassMesh);

  // Sculpted central gothic sternum ridge & upper gorget trim on cuirass
  const sternumCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.055, -0.135),
    new THREE.Vector3(0, 0.18, -0.178),
    new THREE.Vector3(0, 0.31, -0.188),
    new THREE.Vector3(0, 0.39, -0.132),
  ]);
  const sternumRidge = tracker.mesh(
    createTaperedTubeGeometry(sternumCurve, {
      tubularSegments: 16,
      radialSegments: 14,
      radiusFn: (t) => 0.016 + Math.sin(t * Math.PI) * 0.012,
      scaleX: 0.72,
      scaleY: 1.15,
    }),
    darkTrimMetalMat
  );
  torsoVisualGroup.add(sternumRidge);

  // Decorative arched gothic chest ribs flanking sternum
  for (const side of [-1, 1]) {
    const ribCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.018, 0.295, -0.184),
      new THREE.Vector3(side * 0.125, 0.26, -0.16),
      new THREE.Vector3(side * 0.198, 0.21, -0.05),
    ]);
    const ribTrim = tracker.mesh(
      createTaperedTubeGeometry(ribCurve, {
        tubularSegments: 14,
        radialSegments: 10,
        radiusFn: (t) => 0.012 * (1 - t * 0.38),
      }),
      darkTrimMetalMat
    );
    torsoVisualGroup.add(ribTrim);

    // Lower armored waist fauld plate flaring slightly over hips
    const fauldCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.025, 0.045, -0.132),
      new THREE.Vector3(side * 0.145, 0.025, -0.105),
      new THREE.Vector3(side * 0.188, -0.015, 0.02),
    ]);
    const fauldTrim = tracker.mesh(
      createTaperedTubeGeometry(fauldCurve, {
        tubularSegments: 14,
        radialSegments: 10,
        radiusFn: (t) => 0.016 * (1 - t * 0.28),
      }),
      blackenedSteelMat
    );
    torsoVisualGroup.add(fauldTrim);
  }

  // Sculpted neck connecting chest smoothly into cranium
  const neckGeo = createLatheProfile(
    [
      [0.095, 0.0],
      [0.084, 0.06],
      [0.078, 0.13],
      [0.084, 0.19],
    ],
    24
  );
  const neckMesh = tracker.mesh(neckGeo, blackFurMat);
  neckMesh.position.set(0, 0.38, -0.01);
  torsoVisualGroup.add(neckMesh);

  // Dark leather riveted gothic collar + central glowing arcane amulet
  const collarGeo = new THREE.TorusGeometry(0.114, 0.026, 16, 32);
  const collarMesh = tracker.mesh(collarGeo, darkLeatherMat);
  collarMesh.rotation.x = Math.PI * 0.5 + 0.12;
  collarMesh.position.set(0, 0.415, -0.015);
  torsoVisualGroup.add(collarMesh);

  const rivetGeo = new THREE.SphereGeometry(0.01, 10, 8);
  const rivetCount = 10;
  for (let i = 0; i < rivetCount; i++) {
    const a = (i / rivetCount) * Math.PI * 2;
    const rx = Math.sin(a) * 0.134;
    const rz = -Math.cos(a) * 0.134;
    const ry = 0.415 - Math.cos(a) * 0.014;
    const rivet = tracker.mesh(rivetGeo, darkTrimMetalMat);
    rivet.position.set(rx, ry, rz - 0.015);
    torsoVisualGroup.add(rivet);
  }

  // Ornate metal amulet bezel + softly glowing arcane gem (Bloom)
  const bezelGeo = createLatheProfile(
    [
      [0.001, -0.044],
      [0.028, -0.028],
      [0.036, 0.0],
      [0.028, 0.028],
      [0.001, 0.042],
    ],
    24
  );
  const bezelMesh = tracker.mesh(bezelGeo, darkTrimMetalMat);
  bezelMesh.position.set(0, 0.37, -0.148);
  bezelMesh.scale.set(1.0, 1.05, 0.42);
  torsoVisualGroup.add(bezelMesh);

  const gemGeo = createLatheProfile(
    [
      [0.001, -0.028],
      [0.018, -0.012],
      [0.022, 0.0],
      [0.018, 0.012],
      [0.001, 0.028],
    ],
    24
  );
  const amuletGem = tracker.mesh(gemGeo, amuletGemMat, { castShadow: false, receiveShadow: false });
  amuletGem.position.set(0, 0.37, -0.16);
  amuletGem.scale.set(0.95, 1.0, 0.52);
  torsoVisualGroup.add(amuletGem);

  // Dark leather gothic waist belt + iron buckle + hanging chain swags & pendants
  const beltGeo = new THREE.TorusGeometry(0.162, 0.024, 14, 32);
  const beltMesh = tracker.mesh(beltGeo, darkLeatherMat);
  beltMesh.rotation.x = Math.PI * 0.5;
  beltMesh.position.set(0, 0.028, 0.0);
  beltMesh.scale.set(1.06, 0.86, 1.0);
  torsoVisualGroup.add(beltMesh);

  const buckleRing = tracker.mesh(new THREE.TorusGeometry(0.032, 0.009, 12, 24), darkTrimMetalMat);
  buckleRing.position.set(0, 0.028, -0.156);
  buckleRing.scale.set(1.15, 0.92, 0.7);
  torsoVisualGroup.add(buckleRing);

  const charmPendantGeo = createLatheProfile(
    [
      [0.001, -0.048],
      [0.016, -0.024],
      [0.02, 0.0],
      [0.01, 0.022],
      [0.001, 0.03],
    ],
    24
  );

  for (const side of [-1, 1]) {
    // Sweeping gothic hip chain swag
    const chainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.045, 0.022, -0.145),
      new THREE.Vector3(side * 0.14, -0.055, -0.115),
      new THREE.Vector3(side * 0.19, -0.032, -0.01),
      new THREE.Vector3(side * 0.155, 0.018, 0.105),
    ]);
    const chainSwag = tracker.mesh(
      createTaperedTubeGeometry(chainCurve, {
        tubularSegments: 20,
        radialSegments: 10,
        radiusFn: (t) => 0.0075 + Math.sin(t * Math.PI * 10) * 0.0025,
      }),
      darkTrimMetalMat
    );
    torsoVisualGroup.add(chainSwag);

    // Small sculpted metallic gothic pendant dangling on each hip
    const pendant = tracker.mesh(charmPendantGeo, darkTrimMetalMat);
    pendant.position.set(side * 0.172, -0.085, -0.068);
    pendant.rotation.z = side * -0.16;
    torsoVisualGroup.add(pendant);
  }

  // Tattered dark gothic cloak draped behind shoulders with real-time animation
  const cloakGeo = createTatteredCloakGeometry({ uSegs: 14, vSegs: 16 });
  const cloakMesh = tracker.mesh(cloakGeo, tatteredCloakMat);
  torsoVisualGroup.add(cloakMesh);

  // Twin cloak shoulder clasps anchoring cloak to cuirass
  const claspGeo = new THREE.SphereGeometry(0.022, 16, 12);
  for (const side of [-1, 1]) {
    const clasp = tracker.mesh(claspGeo, darkTrimMetalMat);
    clasp.position.set(side * 0.135, 0.372, -0.072);
    clasp.scale.set(1.0, 0.85, 0.72);
    torsoVisualGroup.add(clasp);
  }

  // Organic shoulder deltoid blends so arm pivots connect seamlessly
  const deltoidGeo = new THREE.CapsuleGeometry(0.078, 0.08, 10, 20);
  for (const side of [-1, 1]) {
    const deltoid = tracker.mesh(deltoidGeo, blackFurMat);
    deltoid.position.set(side * 0.18, 0.32, 0);
    deltoid.rotation.z = side * 0.65;
    torsoVisualGroup.add(deltoid);
  }

  // =========================================================================
  // 2. HEAD GROUP (child of torsoGroup at y = +0.58 -> world y = 1.42)
  //    With dedicated leftEarPivot & rightEarPivot for living micro-twitches.
  // =========================================================================
  const headGroup = new THREE.Group();
  headGroup.name = 'headGroup';
  headGroup.position.set(0, 0.58, -0.015);
  torsoGroup.add(headGroup);

  // Sculpted feline cranium (high-res LatheGeometry, slightly widened at cheeks)
  const craniumGeo = createLatheProfile(
    [
      [0.001, -0.14],
      [0.095, -0.13],
      [0.162, -0.07],
      [0.188, 0.0],
      [0.182, 0.08],
      [0.152, 0.15],
      [0.092, 0.195],
      [0.001, 0.21],
    ],
    32
  );
  const craniumMesh = tracker.mesh(craniumGeo, blackFurMat);
  craniumMesh.scale.set(1.08, 0.96, 0.98);
  headGroup.add(craniumMesh);

  // Integrated rounded feline muzzle
  const muzzleGeo = createLatheProfile(
    [
      [0.001, 0.0],
      [0.068, 0.015],
      [0.094, 0.055],
      [0.098, 0.105],
      [0.082, 0.145],
      [0.001, 0.165],
    ],
    24
  );
  const muzzleMesh = tracker.mesh(muzzleGeo, softCharcoalMat);
  muzzleMesh.rotation.x = Math.PI * 0.52;
  muzzleMesh.position.set(0, -0.042, -0.085);
  muzzleMesh.scale.set(1.12, 1.0, 0.78);
  headGroup.add(muzzleMesh);

  // Smooth soft feline cheek pads blended organically into sides of muzzle
  const cheekGeo = new THREE.SphereGeometry(0.076, 24, 18);
  for (const side of [-1, 1]) {
    const cheek = tracker.mesh(cheekGeo, blackFurMat);
    cheek.position.set(side * 0.095, -0.048, -0.105);
    cheek.scale.set(1.18, 0.84, 0.92);
    headGroup.add(cheek);
  }

  // Sculpted chin pad
  const chinGeo = new THREE.SphereGeometry(0.048, 20, 14);
  const chinMesh = tracker.mesh(chinGeo, softCharcoalMat);
  chinMesh.position.set(0, -0.095, -0.155);
  chinMesh.scale.set(1.05, 0.65, 0.9);
  headGroup.add(chinMesh);

  // Delicate feline nose
  const noseGeo = createLatheProfile(
    [
      [0.001, -0.018],
      [0.022, -0.005],
      [0.028, 0.012],
      [0.012, 0.02],
      [0.001, 0.022],
    ],
    24
  );
  const noseMesh = tracker.mesh(noseGeo, noseMat);
  noseMesh.position.set(0, -0.025, -0.228);
  noseMesh.scale.set(1.15, 0.85, 0.72);
  headGroup.add(noseMesh);

  // Expressive glowing feline eyes + vertical slit pupils
  const eyeGeo = new THREE.SphereGeometry(0.042, 24, 18);
  const pupilGeo = new THREE.CapsuleGeometry(0.007, 0.036, 6, 12);
  const browGeo = new THREE.CapsuleGeometry(0.02, 0.068, 8, 16);

  for (const side of [-1, 1]) {
    const eye = tracker.mesh(eyeGeo, eyeGlowMat);
    eye.position.set(side * 0.078, 0.026, -0.154);
    eye.scale.set(1.12, 0.82, 0.56);
    eye.rotation.y = side * -0.26;
    eye.rotation.z = side * 0.14;
    headGroup.add(eye);

    const pupil = tracker.mesh(pupilGeo, pupilMat);
    pupil.position.set(side * 0.082, 0.026, -0.176);
    pupil.rotation.y = side * -0.26;
    pupil.scale.set(0.85, 1.0, 0.45);
    headGroup.add(pupil);

    // Subtle sculpted brow ridge framing expressive silhouette
    const brow = tracker.mesh(browGeo, blackFurMat);
    brow.position.set(side * 0.082, 0.072, -0.156);
    brow.rotation.z = Math.PI * 0.5 - side * 0.22;
    brow.rotation.y = side * -0.24;
    headGroup.add(brow);
  }

  // Pointed slightly curved cat ears mounted on individual base pivots for ear micro-movements
  function buildEar(side) {
    const earPivot = new THREE.Group();
    earPivot.name = side < 0 ? 'leftEarPivot' : 'rightEarPivot';
    earPivot.position.set(side * 0.105, 0.125, -0.015);
    headGroup.add(earPivot);

    const earCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.04, 0.1, 0.01),
      new THREE.Vector3(side * 0.067, 0.19, 0.033),
      new THREE.Vector3(side * 0.063, 0.24, 0.047),
    ]);
    const outerEarGeo = createTaperedTubeGeometry(earCurve, {
      tubularSegments: 18,
      radialSegments: 24,
      radiusFn: (t) => 0.064 * Math.pow(1 - t, 0.85) + 0.006,
      scaleX: 1.0,
      scaleY: 0.52,
    });
    const outerEar = tracker.mesh(outerEarGeo, blackFurMat);
    earPivot.add(outerEar);

    // Inner ear recessed pinna
    const innerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.007, 0.02, -0.021),
      new THREE.Vector3(side * 0.04, 0.1, -0.01),
      new THREE.Vector3(side * 0.057, 0.18, 0.011),
    ]);
    const innerGeo = createTaperedTubeGeometry(innerCurve, {
      tubularSegments: 14,
      radialSegments: 18,
      radiusFn: (t) => 0.034 * (1 - t * 0.88),
      scaleX: 0.9,
      scaleY: 0.32,
    });
    const innerEar = tracker.mesh(innerGeo, innerEarMat);
    earPivot.add(innerEar);

    return earPivot;
  }

  const leftEarPivot = buildEar(-1);
  const rightEarPivot = buildEar(1);

  // Delicate curved whiskers on both cheeks
  for (const side of [-1, 1]) {
    for (let w = 0; w < 3; w++) {
      const yOff = -0.042 - w * 0.016;
      const wCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.075, yOff, -0.18),
        new THREE.Vector3(side * 0.165, yOff + (1 - w) * 0.012, -0.168),
        new THREE.Vector3(side * 0.245, yOff + (1 - w) * 0.022 - 0.012, -0.128),
      ]);
      const wGeo = new THREE.TubeGeometry(wCurve, 12, 0.0032, 8, false);
      const whisker = tracker.mesh(wGeo, whiskerMat, { castShadow: false, receiveShadow: false });
      headGroup.add(whisker);
    }
  }

  // =========================================================================
  // 3. ARTICULATED ARMS (children of torsoGroup at y = +0.35 -> world y = 1.19)
  //    Dedicated elbow pivots (forearmGroup) carry bracers, paws, weaponSocket & offhandSocket
  //    so elbow flexion bends smoothly without detaching hands or weapons.
  // =========================================================================
  const pauldronShellGeo = createLatheProfile(
    [
      [0.001, 0.088],
      [0.058, 0.072],
      [0.102, 0.024],
      [0.114, -0.032],
      [0.098, -0.078],
    ],
    24
  );

  const bracerGeo = createLatheProfile(
    [
      [0.056, -0.04],
      [0.058, -0.07],
      [0.054, -0.14],
      [0.049, -0.2],
      [0.053, -0.22],
    ],
    24
  );

  function buildArm(side) {
    const pivot = new THREE.Group();
    pivot.name = side < 0 ? 'leftArmPivot' : 'rightArmPivot';
    pivot.position.set(side * 0.235, 0.35, 0);

    // Overlapping rounded shoulder cap at exact pivot origin
    const shoulderCap = tracker.mesh(new THREE.SphereGeometry(0.066, 20, 16), blackFurMat);
    pivot.add(shoulderCap);

    // Sharp Gothic Pauldron coupled directly to shoulder pivot
    const pauldronGroup = new THREE.Group();
    pauldronGroup.position.set(side * 0.018, 0.022, 0);
    pauldronGroup.rotation.z = side * -0.44;
    pivot.add(pauldronGroup);

    const pauldronShell = tracker.mesh(pauldronShellGeo, blackenedSteelMat);
    pauldronShell.scale.set(1.06, 1.0, 1.14);
    pauldronGroup.add(pauldronShell);

    // Sweeping pointed gothic pauldron crest / sharp outer fin
    const finCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.068, -0.075),
      new THREE.Vector3(side * 0.036, 0.115, 0.0),
      new THREE.Vector3(side * 0.092, 0.095, 0.082),
    ]);
    const finMesh = tracker.mesh(
      createTaperedTubeGeometry(finCurve, {
        tubularSegments: 14,
        radialSegments: 12,
        radiusFn: (t) => 0.02 * (1 - t * 0.82),
        scaleX: 0.45,
        scaleY: 1.25,
      }),
      darkTrimMetalMat
    );
    pauldronGroup.add(finMesh);

    const pauldronRim = tracker.mesh(new THREE.TorusGeometry(0.098, 0.0085, 10, 24), darkTrimMetalMat);
    pauldronRim.rotation.x = Math.PI * 0.5;
    pauldronRim.position.y = -0.072;
    pauldronRim.scale.set(1.05, 1.12, 1.0);
    pauldronGroup.add(pauldronRim);

    // Sculpted upper arm extending down from shoulder pivot
    const upperArm = tracker.mesh(createSculptedLimbGeometry(0.24, 0.062, 0.055, 0.049, 24), blackFurMat);
    upperArm.position.set(side * 0.008, 0, 0);
    upperArm.rotation.z = side * 0.06;
    pivot.add(upperArm);

    // Organic overlapping elbow joint
    const elbowCap = tracker.mesh(new THREE.SphereGeometry(0.048, 18, 14), blackFurMat);
    elbowCap.position.set(side * 0.022, -0.245, -0.01);
    pivot.add(elbowCap);

    // Articulated elbow pivot carrying forearm, bracer & paw seamlessly
    const elbowPivot = new THREE.Group();
    elbowPivot.name = side < 0 ? 'leftElbowPivot' : 'rightElbowPivot';
    elbowPivot.position.set(side * 0.022, -0.24, -0.01);
    elbowPivot.rotation.x = 0.14;
    pivot.add(elbowPivot);

    const forearm = tracker.mesh(createSculptedLimbGeometry(0.24, 0.05, 0.046, 0.039, 24), blackFurMat);
    elbowPivot.add(forearm);

    // Metallic gothic forearm bracer + forged rim rings
    const bracer = tracker.mesh(bracerGeo, blackenedSteelMat);
    elbowPivot.add(bracer);

    const upperBracerRing = tracker.mesh(new THREE.TorusGeometry(0.056, 0.007, 10, 24), darkTrimMetalMat);
    upperBracerRing.rotation.x = Math.PI * 0.5;
    upperBracerRing.position.y = -0.046;
    elbowPivot.add(upperBracerRing);

    const lowerBracerRing = tracker.mesh(new THREE.TorusGeometry(0.051, 0.007, 10, 24), darkTrimMetalMat);
    lowerBracerRing.rotation.x = Math.PI * 0.5;
    lowerBracerRing.position.y = -0.214;
    elbowPivot.add(lowerBracerRing);

    // Subtle gothic outer vambrace ridge along forearm
    const ridgeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.054, -0.045, 0),
      new THREE.Vector3(side * 0.057, -0.13, 0),
      new THREE.Vector3(side * 0.05, -0.215, 0),
    ]);
    const vambraceRidge = tracker.mesh(
      createTaperedTubeGeometry(ridgeCurve, {
        tubularSegments: 10,
        radialSegments: 10,
        radiusFn: (t) => 0.009 * (1 - Math.abs(t - 0.5) * 0.4),
      }),
      darkTrimMetalMat
    );
    elbowPivot.add(vambraceRidge);

    // Integrated rounded feline paw parented to elbowPivot so bending elbow moves paw & weapon together
    const pawGroup = new THREE.Group();
    pawGroup.position.set(0, -0.257, 0);
    pawGroup.rotation.x = -0.14; // Keeps weaponSocket rest orientation identical to Paso A/B
    elbowPivot.add(pawGroup);

    const pawPalm = tracker.mesh(
      createLatheProfile(
        [
          [0.001, -0.045],
          [0.042, -0.035],
          [0.052, 0.0],
          [0.044, 0.036],
          [0.001, 0.048],
        ],
        24
      ),
      softCharcoalMat
    );
    pawPalm.scale.set(0.95, 1.0, 1.12);
    pawGroup.add(pawPalm);

    const toeGeo = new THREE.CapsuleGeometry(0.014, 0.028, 6, 12);
    for (let t = -1; t <= 1; t++) {
      const toe = tracker.mesh(toeGeo, blackFurMat);
      toe.position.set(t * 0.022, -0.026, -0.028);
      toe.rotation.x = 0.45;
      pawGroup.add(toe);
    }

    return { pivot, elbowPivot, pawGroup };
  }

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  const leftArmPivot = leftArm.pivot;
  const rightArmPivot = rightArm.pivot;
  const leftElbowPivot = leftArm.elbowPivot;
  const rightElbowPivot = rightArm.elbowPivot;
  torsoGroup.add(leftArmPivot);
  torsoGroup.add(rightArmPivot);

  // Primary hand socket mounted directly on right paw oriented forward (-Z)
  const weaponSocket = new THREE.Group();
  weaponSocket.name = 'weaponSocket';
  weaponSocket.position.set(0.012, -0.012, -0.044);
  rightArm.pawGroup.add(weaponSocket);

  // Offhand socket mounted cleanly on left paw/forearm with outward clearance for Bow & Shield
  const offhandSocket = new THREE.Group();
  offhandSocket.name = 'offhandSocket';
  offhandSocket.position.set(-0.028, -0.012, -0.044);
  leftArm.pawGroup.add(offhandSocket);

  // =========================================================================
  // 4. ARTICULATED LEGS (children of pelvisGroup at y = 0 -> world y = 0.68)
  //    Dedicated knee pivots allow natural backward flexion during stride
  //    recovery, jumping, and elastic landing compression.
  // =========================================================================
  function buildLeg(side) {
    const pivot = new THREE.Group();
    pivot.name = side < 0 ? 'leftLegPivot' : 'rightLegPivot';
    pivot.position.set(side * 0.115, 0, 0);

    // Smooth hip overlap ball
    const hipBall = tracker.mesh(new THREE.SphereGeometry(0.082, 20, 16), blackFurMat);
    pivot.add(hipBall);

    // Muscular feline thigh (LatheGeometry 24 segs)
    const thigh = tracker.mesh(createSculptedLimbGeometry(0.32, 0.086, 0.078, 0.058, 24), blackFurMat);
    thigh.rotation.x = 0.14;
    pivot.add(thigh);

    // Articulated knee pivot carrying knee guard, agile shin & grounded feline foot paw
    const kneePivot = new THREE.Group();
    kneePivot.name = side < 0 ? 'leftKneePivot' : 'rightKneePivot';
    kneePivot.position.set(0, -0.315, -0.042);
    pivot.add(kneePivot);

    // Smooth knee overlap + dark knee guard stud
    const knee = tracker.mesh(new THREE.SphereGeometry(0.058, 18, 14), blackFurMat);
    kneePivot.add(knee);

    const kneeGuard = tracker.mesh(new THREE.SphereGeometry(0.042, 16, 12), blackenedSteelMat);
    kneeGuard.position.set(0, 0.005, -0.034);
    kneeGuard.scale.set(0.95, 1.15, 0.45);
    kneePivot.add(kneeGuard);

    // Agile curved lower shin (CatmullRomCurve3 tapered tube down to ankle, local to kneePivot)
    const shinCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.015, 0.0),
      new THREE.Vector3(0, -0.135, 0.057),
      new THREE.Vector3(0, -0.295, 0.03),
    ]);
    const shinGeo = createTaperedTubeGeometry(shinCurve, {
      tubularSegments: 18,
      radialSegments: 24,
      radiusFn: (t) => 0.056 * (1 - t * 0.34),
    });
    const shin = tracker.mesh(shinGeo, blackFurMat);
    kneePivot.add(shin);

    // Grounded sculpted feline foot paw flush at y = 0 (pelvis 0.68 - knee 0.315 - foot 0.365 = 0)
    const footBody = tracker.mesh(
      createLatheProfile(
        [
          [0.001, -0.042],
          [0.055, -0.038],
          [0.068, -0.01],
          [0.054, 0.032],
          [0.001, 0.045],
        ],
        24
      ),
      softCharcoalMat
    );
    footBody.position.set(0, -0.323, -0.006);
    footBody.scale.set(0.95, 1.0, 1.48);
    kneePivot.add(footBody);

    const toeGeo = new THREE.CapsuleGeometry(0.017, 0.032, 6, 12);
    for (let t = -1; t <= 1; t++) {
      const toe = tracker.mesh(toeGeo, blackFurMat);
      toe.position.set(t * 0.028, -0.339, -0.076 + Math.abs(t) * 0.012);
      toe.rotation.x = Math.PI * 0.5;
      kneePivot.add(toe);
    }

    return { pivot, kneePivot };
  }

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  const leftLegPivot = leftLeg.pivot;
  const rightLegPivot = rightLeg.pivot;
  const leftKneePivot = leftLeg.kneePivot;
  const rightKneePivot = rightLeg.kneePivot;
  pelvisGroup.add(leftLegPivot);
  pelvisGroup.add(rightLegPivot);

  // =========================================================================
  // 5. CONTINUOUS REACTIVE MULTI-SEGMENT TAIL + TATTERED CLOAK BILLOW
  //    Mounted on pelvisGroup so tail stays locked seamlessly during bob/squash.
  // =========================================================================
  const tailGroup = new THREE.Group();
  tailGroup.name = 'tailGroup';
  tailGroup.position.set(0, 0.01, 0.145);
  pelvisGroup.add(tailGroup);

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0.0),
    new THREE.Vector3(0, -0.04, 0.22),
    new THREE.Vector3(0, 0.04, 0.48),
    new THREE.Vector3(0, 0.22, 0.7),
    new THREE.Vector3(0, 0.36, 0.84),
  ]);

  const tailGeo = createTaperedTubeGeometry(tailCurve, {
    tubularSegments: 36,
    radialSegments: 24,
    radiusFn: (t) => 0.042 * (1 - t * 0.44) + Math.sin(t * Math.PI) * 0.006,
    capStart: true,
    capEnd: true,
    storeSpineData: true,
  });
  const tailMesh = tracker.mesh(tailGeo, blackFurMat);
  tailGroup.add(tailMesh);

  let tailPhase = 0;
  let cloakPhase = 0;
  let smoothTailExtend = 0;
  let smoothAirTrail = 0;
  let smoothTurnCounter = 0;

  /**
   * Multi-harmonic reactive feline tail undulation + gothic cloak billowing.
   * - Idle: sinuous S-curve traveling smoothly along tail segments to the curling tip
   * - Running: extends rearward and flattens horizontally for agile feline counterbalance,
   *   counter-sweeping into lateral turns (bankAmount)
   * - Airborne: trails downward during ascent and whips upward during fall righting reflex
   */
  function updateTail(
    dt,
    elapsedTime,
    speedRatio = 0,
    isGrounded = true,
    verticalVel = 0,
    bankAmount = 0
  ) {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    const freq = isGrounded ? 2.6 + speedRatio * 4.9 : 5.2;
    tailPhase += safeDt * freq;
    cloakPhase += safeDt * (2.3 + speedRatio * 6.0 + (isGrounded ? 0 : 2.4));

    const smoothAlpha = 1 - Math.exp(-8.5 * safeDt);
    const targetExtend = isGrounded ? speedRatio : Math.max(0.35, speedRatio * 0.85);
    const targetAirTrail = isGrounded ? 0 : THREE.MathUtils.clamp(-verticalVel / 12.0, -1, 1);
    smoothTailExtend += (targetExtend - smoothTailExtend) * smoothAlpha;
    smoothAirTrail += (targetAirTrail - smoothAirTrail) * smoothAlpha;
    smoothTurnCounter += (bankAmount - smoothTurnCounter) * smoothAlpha;

    // --- Multi-segment reactive tail undulation ---
    const posAttr = tailGeo.attributes.position;
    const base = tailGeo.userData.basePositions;
    const spineT = tailGeo.userData.spineT;

    const swayAmpX = isGrounded ? 0.13 + speedRatio * 0.11 : 0.16;
    const tipCurlAmpX = 0.045 * (1 - smoothTailExtend * 0.55);
    const waveAmpY = isGrounded ? 0.048 + speedRatio * 0.052 : 0.075;

    for (let i = 0; i < spineT.length; i++) {
      const t = spineT[i];
      const w = t * t; // Root stays firmly anchored into lower back
      const tipWeight = t * t * t;
      const idx = i * 3;

      // Primary S-wave + higher-frequency harmonic near tip for organic feline flick
      const primaryX = Math.sin(tailPhase - t * 4.5) * swayAmpX * w;
      const harmonicX = Math.sin(tailPhase * 1.75 - t * 7.4) * tipCurlAmpX * tipWeight;
      const turnCounterX = -smoothTurnCounter * 0.42 * w;

      // Running extends the tail horizontally backward (lowers idle curl, pushes +Z rearward)
      const runFlattenY = -smoothTailExtend * 0.27 * t * t;
      const runExtendZ = smoothTailExtend * 0.17 * t;

      // Airborne velocity reaction: trails down on jump ascent, lifts up on descent
      const airPitchY = smoothAirTrail * 0.28 * w;
      const airWaveY = Math.cos(tailPhase * 0.9 - t * 3.8) * waveAmpY * w;

      posAttr.array[idx] = base[idx] + primaryX + harmonicX + turnCounterX;
      posAttr.array[idx + 1] = base[idx + 1] + runFlattenY + airPitchY + airWaveY;
      posAttr.array[idx + 2] = base[idx + 2] + runExtendZ;
    }
    posAttr.needsUpdate = true;
    tailGeo.computeVertexNormals();

    // --- Tattered cloak flutter & run billow ---
    const cPos = cloakGeo.attributes.position;
    const cBase = cloakGeo.userData.basePositions;
    const cV = cloakGeo.userData.clothV;
    const cU = cloakGeo.userData.clothU;

    const runStreamZ = isGrounded ? speedRatio * 0.36 : 0.44;
    const runLiftY = isGrounded ? speedRatio * 0.11 : 0.17 + Math.max(0, smoothAirTrail) * 0.1;
    const flutterAmp = 0.025 + speedRatio * 0.05 + (isGrounded ? 0 : 0.028);

    for (let i = 0; i < cV.length; i++) {
      const v = cV[i];
      const u = cU[i];
      const weight = v * v;
      const idx = i * 3;

      const rippleZ = Math.sin(cloakPhase - v * 5.2 + u * 2.1) * flutterAmp * weight;
      const rippleX =
        Math.cos(cloakPhase * 0.8 - v * 3.8 + u * 1.4) * (flutterAmp * 0.55) * weight -
        smoothTurnCounter * 0.14 * weight;

      cPos.array[idx] = cBase[idx] + rippleX;
      cPos.array[idx + 1] = cBase[idx + 1] + runLiftY * weight + rippleZ * 0.25;
      cPos.array[idx + 2] = cBase[idx + 2] + runStreamZ * weight + rippleZ;
    }
    cPos.needsUpdate = true;
    cloakGeo.computeVertexNormals();
  }

  function setFirstPersonVisibility(isFirstPerson) {
    headGroup.visible = !isFirstPerson;
    torsoVisualGroup.visible = !isFirstPerson;
    tailGroup.visible = !isFirstPerson;
  }

  return {
    root,
    pelvisGroup,
    torsoGroup,
    headGroup,
    leftEarPivot,
    rightEarPivot,
    leftArmPivot,
    rightArmPivot,
    leftElbowPivot,
    rightElbowPivot,
    leftLegPivot,
    rightLegPivot,
    leftKneePivot,
    rightKneePivot,
    tailGroup,
    weaponSocket,
    offhandSocket,
    updateTail,
    setFirstPersonVisibility,
    dispose: () => tracker.dispose(),
  };
}
