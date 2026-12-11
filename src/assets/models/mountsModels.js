import * as THREE from 'three';
import {
  createLatheProfile,
  createModelTracker,
  createRimStandardMaterial,
  createSculptedLimbGeometry,
  createTaperedTubeGeometry,
  createWingMembraneGeometry,
} from './modelUtils.js';

function createSaddleMesh(tracker, leatherMat, metalMat) {
  const saddle = new THREE.Group();
  const seatGeo = createLatheProfile(
    [
      [0.001, -0.04],
      [0.24, -0.02],
      [0.32, 0.03],
      [0.26, 0.07],
      [0.001, 0.05],
    ],
    24
  );
  const seat = tracker.mesh(seatGeo, leatherMat);
  seat.scale.set(0.95, 1.0, 1.32);
  saddle.add(seat);

  const pommelCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 0.04, -0.26),
    new THREE.Vector3(0, 0.14, -0.32),
    new THREE.Vector3(0.22, 0.04, -0.26),
  ]);
  const pommel = tracker.mesh(
    createTaperedTubeGeometry(pommelCurve, {
      tubularSegments: 14,
      radialSegments: 12,
      radiusFn: () => 0.032,
    }),
    metalMat
  );
  saddle.add(pommel);

  const cantleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.24, 0.04, 0.28),
    new THREE.Vector3(0, 0.16, 0.34),
    new THREE.Vector3(0.24, 0.04, 0.28),
  ]);
  const cantle = tracker.mesh(
    createTaperedTubeGeometry(cantleCurve, {
      tubularSegments: 14,
      radialSegments: 12,
      radiusFn: () => 0.036,
    }),
    leatherMat
  );
  saddle.add(cantle);

  return saddle;
}

/**
 * Mount 1 — Stylized Gothic Horse (createHorseModel).
 * Returns { root, saddleSocket, updateAnimation(dt, speed, isAirborne), dispose() }.
 */
export function createHorseModel() {
  const tracker = createModelTracker();
  const root = new THREE.Group();
  root.name = 'GothicHorseRoot';

  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 1.24, 0);
  root.add(bodyGroup);

  const coatMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x100f15,
      roughness: 0.68,
      metalness: 0.08,
      rimColor: 0x769ae0,
      rimPower: 2.35,
      rimIntensity: 0.65,
    })
  );
  const maneMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x07080d,
      roughness: 0.86,
      metalness: 0.05,
      rimColor: 0x6b8fd4,
      rimPower: 2.2,
      rimIntensity: 0.68,
    })
  );
  const hoofMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x0e0f14,
      roughness: 0.34,
      metalness: 0.35,
    })
  );
  const leatherMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x2b1118,
      roughness: 0.68,
      metalness: 0.1,
      rimColor: 0x7c4054,
      rimPower: 2.6,
      rimIntensity: 0.4,
    })
  );
  const silverMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x3c4559,
      roughness: 0.26,
      metalness: 0.9,
      rimColor: 0xa6c2f5,
      rimPower: 2.0,
      rimIntensity: 0.55,
    })
  );
  const eyeMat = tracker.mat(
    createRimStandardMaterial({
      color: 0xffd166,
      emissive: 0xd98a1c,
      emissiveIntensity: 2.7,
      roughness: 0.12,
    })
  );

  // Sculpted equine torso (high-res LatheGeometry oriented along Z)
  const torsoGeo = createLatheProfile(
    [
      [0.001, -0.94],
      [0.24, -0.84],
      [0.39, -0.58], // muscular chest
      [0.37, -0.22],
      [0.34, 0.12], // slight saddle dip
      [0.39, 0.48], // powerful croup/hindquarters
      [0.34, 0.74],
      [0.18, 0.9],
      [0.001, 0.96],
    ],
    32
  );
  const torso = tracker.mesh(torsoGeo, coatMat);
  torso.rotation.x = Math.PI * 0.5;
  torso.scale.set(0.86, 1.0, 1.05);
  bodyGroup.add(torso);

  // Arched equine neck + head group
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.14, -0.68);
  bodyGroup.add(neckGroup);

  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.05, 0.08),
    new THREE.Vector3(0, 0.32, -0.14),
    new THREE.Vector3(0, 0.66, -0.34),
    new THREE.Vector3(0, 0.84, -0.44),
  ]);
  const neckMesh = tracker.mesh(
    createTaperedTubeGeometry(neckCurve, {
      tubularSegments: 24,
      radialSegments: 24,
      radiusFn: (t) => 0.24 * (1 - t * 0.44),
      scaleX: 0.78,
      scaleY: 1.08,
    }),
    coatMat
  );
  neckGroup.add(neckMesh);

  // Flowing stylized mane locks sweeping along neck crest
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const basePt = neckCurve.getPointAt(0.15 + t * 0.8);
    const lockCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, basePt.y + 0.09, basePt.z + 0.06),
      new THREE.Vector3((i % 2 === 0 ? 1 : -1) * 0.07, basePt.y + 0.04, basePt.z + 0.2),
      new THREE.Vector3((i % 2 === 0 ? 1 : -1) * 0.11, basePt.y - 0.12, basePt.z + 0.34),
    ]);
    const lock = tracker.mesh(
      createTaperedTubeGeometry(lockCurve, {
        tubularSegments: 12,
        radialSegments: 10,
        radiusFn: (u) => 0.048 * (1 - u * 0.82),
      }),
      maneMat
    );
    neckGroup.add(lock);
  }

  // Sculpted equine head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.84, -0.44);
  neckGroup.add(headGroup);

  const headGeo = createLatheProfile(
    [
      [0.001, -0.18],
      [0.14, -0.12],
      [0.165, 0.0], // cheekbone / jaw
      [0.125, 0.18],
      [0.092, 0.36],
      [0.088, 0.48], // sculpted muzzle
      [0.055, 0.54],
      [0.001, 0.56],
    ],
    28
  );
  const headMesh = tracker.mesh(headGeo, coatMat);
  headMesh.rotation.x = -Math.PI * 0.66;
  headMesh.scale.set(0.84, 1.0, 0.94);
  headGroup.add(headMesh);

  // Alert curved horse ears + expressive eyes
  for (const side of [-1, 1]) {
    const earCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.075, 0.1, 0.04),
      new THREE.Vector3(side * 0.095, 0.22, 0.02),
      new THREE.Vector3(side * 0.085, 0.29, -0.01),
    ]);
    const ear = tracker.mesh(
      createTaperedTubeGeometry(earCurve, {
        tubularSegments: 10,
        radialSegments: 12,
        radiusFn: (t) => 0.036 * (1 - t * 0.82),
        scaleY: 0.55,
      }),
      coatMat
    );
    headGroup.add(ear);

    const eye = tracker.mesh(new THREE.SphereGeometry(0.028, 16, 12), eyeMat);
    eye.position.set(side * 0.108, 0.02, -0.11);
    headGroup.add(eye);
  }

  // Dark gothic blackened-steel forehead chamfron crest on horse head
  const chamfronCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.11, -0.04),
    new THREE.Vector3(0, 0.04, -0.22),
    new THREE.Vector3(0, -0.1, -0.4),
  ]);
  const chamfron = tracker.mesh(
    createTaperedTubeGeometry(chamfronCurve, {
      tubularSegments: 14,
      radialSegments: 12,
      radiusFn: (t) => 0.036 * (1 - t * 0.45),
      scaleX: 1.35,
      scaleY: 0.42,
    }),
    silverMat
  );
  headGroup.add(chamfron);

  // Flowing horse tail (CatmullRomCurve3 + live sinusoidal wave)
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.14, 0.88),
    new THREE.Vector3(0, 0.04, 1.12),
    new THREE.Vector3(0, -0.34, 1.24),
    new THREE.Vector3(0, -0.78, 1.18),
  ]);
  const tailGeo = createTaperedTubeGeometry(tailCurve, {
    tubularSegments: 28,
    radialSegments: 18,
    radiusFn: (t) => 0.042 + Math.sin(t * Math.PI) * 0.068 * (1 - t * 0.25),
    storeSpineData: true,
  });
  const tailMesh = tracker.mesh(tailGeo, maneMat);
  bodyGroup.add(tailMesh);

  // Sculpted gothic saddle & rider socket
  const saddle = createSaddleMesh(tracker, leatherMat, silverMat);
  saddle.position.set(0, 0.36, -0.02);
  bodyGroup.add(saddle);

  const saddleSocket = new THREE.Group();
  saddleSocket.name = 'saddleSocket';
  saddleSocket.position.set(0, 0.42, -0.02);
  bodyGroup.add(saddleSocket);

  // 4 Articulated Equine Legs (grounded flush at y = 0)
  function buildHorseLeg(x, z, isFront) {
    const hipPivot = new THREE.Group();
    hipPivot.position.set(x, -0.04, z);

    const shoulderBall = tracker.mesh(new THREE.SphereGeometry(isFront ? 0.14 : 0.165, 20, 16), coatMat);
    hipPivot.add(shoulderBall);

    const upperLen = 0.54;
    const upper = tracker.mesh(
      createSculptedLimbGeometry(upperLen, isFront ? 0.125 : 0.15, 0.095, 0.068, 24),
      coatMat
    );
    upper.rotation.x = isFront ? -0.06 : 0.16;
    hipPivot.add(upper);

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -upperLen + 0.02, isFront ? 0.03 : -0.08);
    hipPivot.add(kneePivot);

    const kneeBall = tracker.mesh(new THREE.SphereGeometry(0.064, 16, 12), coatMat);
    kneePivot.add(kneeBall);

    const lowerLen = 0.54;
    const lower = tracker.mesh(createSculptedLimbGeometry(lowerLen, 0.062, 0.048, 0.056, 24), coatMat);
    lower.rotation.x = isFront ? 0.06 : -0.14;
    kneePivot.add(lower);

    const hoofGeo = createLatheProfile(
      [
        [0.072, -0.13],
        [0.068, -0.05],
        [0.056, 0.0],
        [0.001, 0.015],
      ],
      24
    );
    const hoof = tracker.mesh(hoofGeo, hoofMat);
    hoof.position.set(0, -lowerLen + 0.01, isFront ? -0.03 : 0.07);
    kneePivot.add(hoof);

    return { hipPivot, kneePivot };
  }

  const legs = [
    { ...buildHorseLeg(-0.24, -0.58, true), phase: 0.0 },
    { ...buildHorseLeg(0.24, -0.58, true), phase: 0.55 },
    { ...buildHorseLeg(-0.25, 0.62, false), phase: Math.PI },
    { ...buildHorseLeg(0.25, 0.62, false), phase: Math.PI + 0.55 },
  ];
  for (const leg of legs) bodyGroup.add(leg.hipPivot);

  let gallopPhase = 0;

  function updateAnimation(dt, speed = 0, isAirborne = false) {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    const speedRatio = Math.min(1, Math.max(0, speed / 12));
    gallopPhase += safeDt * (2.2 + speedRatio * 10.5);

    const alpha = 1 - Math.exp(-10 * safeDt);

    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      let targetHip = 0;
      let targetKnee = 0;

      if (isAirborne) {
        const isFront = i < 2;
        targetHip = isFront ? 0.58 : -0.52;
        targetKnee = isFront ? -0.65 : 0.35;
      } else if (speedRatio > 0.04) {
        const s = Math.sin(gallopPhase + leg.phase);
        const c = Math.cos(gallopPhase + leg.phase);
        targetHip = s * (0.28 + speedRatio * 0.52);
        targetKnee = Math.min(0, -Math.max(0, c) * (0.32 + speedRatio * 0.58));
      }

      leg.hipPivot.rotation.x += (targetHip - leg.hipPivot.rotation.x) * alpha;
      leg.kneePivot.rotation.x += (targetKnee - leg.kneePivot.rotation.x) * alpha;
    }

    const targetPitch = isAirborne ? -0.14 : Math.cos(gallopPhase) * 0.08 * speedRatio;
    const targetBob = isAirborne ? 0.08 : Math.abs(Math.sin(gallopPhase)) * 0.1 * speedRatio;
    bodyGroup.rotation.x += (targetPitch - bodyGroup.rotation.x) * alpha;
    bodyGroup.position.y += (1.24 + targetBob - bodyGroup.position.y) * alpha;
    neckGroup.rotation.x += (Math.sin(gallopPhase - 0.5) * 0.11 * speedRatio - neckGroup.rotation.x) * alpha;

    // Flowing tail undulation
    const posAttr = tailGeo.attributes.position;
    const base = tailGeo.userData.basePositions;
    const spineT = tailGeo.userData.spineT;
    for (let i = 0; i < spineT.length; i++) {
      const t = spineT[i];
      const idx = i * 3;
      const w = t * t;
      posAttr.array[idx] = base[idx] + Math.sin(gallopPhase * 0.7 - t * 3.5) * (0.08 + speedRatio * 0.12) * w;
      posAttr.array[idx + 1] = base[idx + 1] + speedRatio * 0.25 * w;
      posAttr.array[idx + 2] = base[idx + 2] + speedRatio * 0.22 * w;
    }
    posAttr.needsUpdate = true;
    tailGeo.computeVertexNormals();
  }

  return {
    root,
    saddleSocket,
    updateAnimation,
    dispose: () => tracker.dispose(),
  };
}

/**
 * Mount 2 — Stylized Gothic Griffin (createGriffinModel).
 * Feline hindquarters, eagle chest & curved raptor beak, crest, and wide feathered wings.
 * Returns { root, saddleSocket, updateAnimation(dt, speed, isAirborne), dispose() }.
 */
export function createGriffinModel() {
  const tracker = createModelTracker();
  const root = new THREE.Group();
  root.name = 'GothicGriffinRoot';

  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 1.18, 0);
  root.add(bodyGroup);

  const felineCoatMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x2b2421,
      roughness: 0.82,
      metalness: 0.05,
      rimColor: 0x8599cc,
      rimPower: 2.4,
      rimIntensity: 0.56,
    })
  );
  const featherWhiteMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x5c667d,
      roughness: 0.72,
      metalness: 0.06,
      rimColor: 0x99bef8,
      rimPower: 2.2,
      rimIntensity: 0.6,
    })
  );
  const featherDarkMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x161a26,
      roughness: 0.76,
      metalness: 0.1,
      side: THREE.DoubleSide,
      rimColor: 0x769ce0,
      rimPower: 2.2,
      rimIntensity: 0.62,
    })
  );
  const beakGoldMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x8f6626,
      roughness: 0.34,
      metalness: 0.45,
      rimColor: 0xe6be68,
      rimPower: 2.3,
      rimIntensity: 0.48,
    })
  );
  const eyeMat = tracker.mat(
    createRimStandardMaterial({
      color: 0xffe066,
      emissive: 0xffa812,
      emissiveIntensity: 3.0,
      roughness: 0.12,
    })
  );
  const leatherMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x221218,
      roughness: 0.72,
      metalness: 0.1,
    })
  );
  const silverMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x3a4358,
      roughness: 0.28,
      metalness: 0.9,
      rimColor: 0x9bb8eb,
      rimPower: 2.1,
      rimIntensity: 0.48,
    })
  );

  // Rear feline hindquarters + waist
  const rearGeo = createLatheProfile(
    [
      [0.001, -0.1],
      [0.32, 0.0],
      [0.34, 0.28],
      [0.38, 0.58],
      [0.32, 0.82],
      [0.16, 0.94],
      [0.001, 0.98],
    ],
    32
  );
  const rearTorso = tracker.mesh(rearGeo, felineCoatMat);
  rearTorso.rotation.x = Math.PI * 0.5;
  rearTorso.scale.set(0.88, 1.0, 0.96);
  bodyGroup.add(rearTorso);

  // Broad feathered eagle chest overlapping feline torso
  const chestGeo = createLatheProfile(
    [
      [0.001, -0.92],
      [0.24, -0.82],
      [0.44, -0.52],
      [0.43, -0.18],
      [0.34, 0.08],
      [0.001, 0.14],
    ],
    32
  );
  const chest = tracker.mesh(chestGeo, featherWhiteMat);
  chest.rotation.x = Math.PI * 0.5;
  chest.scale.set(0.95, 1.0, 1.05);
  bodyGroup.add(chest);

  // Feathered neck & eagle head
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.18, -0.68);
  bodyGroup.add(neckGroup);

  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.06, 0.12),
    new THREE.Vector3(0, 0.24, -0.1),
    new THREE.Vector3(0, 0.54, -0.24),
    new THREE.Vector3(0, 0.68, -0.32),
  ]);
  const neckMesh = tracker.mesh(
    createTaperedTubeGeometry(neckCurve, {
      tubularSegments: 20,
      radialSegments: 24,
      radiusFn: (t) => 0.24 * (1 - t * 0.36),
    }),
    featherWhiteMat
  );
  neckGroup.add(neckMesh);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.68, -0.33);
  neckGroup.add(headGroup);

  const skull = tracker.mesh(
    createLatheProfile(
      [
        [0.001, -0.16],
        [0.145, -0.11],
        [0.175, 0.02],
        [0.145, 0.16],
        [0.001, 0.22],
      ],
      28
    ),
    featherWhiteMat
  );
  skull.rotation.x = Math.PI * 0.5;
  headGroup.add(skull);

  // Sharp hooked eagle beak
  const beakCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.015, -0.14),
    new THREE.Vector3(0, 0.005, -0.31),
    new THREE.Vector3(0, -0.065, -0.42),
    new THREE.Vector3(0, -0.14, -0.43),
  ]);
  const beak = tracker.mesh(
    createTaperedTubeGeometry(beakCurve, {
      tubularSegments: 18,
      radialSegments: 16,
      radiusFn: (t) => 0.075 * Math.pow(1 - t, 0.85) + 0.006,
      scaleX: 0.72,
      scaleY: 1.05,
    }),
    beakGoldMat
  );
  headGroup.add(beak);

  // Swept eagle crest feathers + glowing eyes
  for (const side of [-1, 1]) {
    for (let c = 0; c < 2; c++) {
      const crestCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * (0.07 + c * 0.03), 0.11 - c * 0.02, 0.01),
        new THREE.Vector3(side * (0.14 + c * 0.03), 0.18 - c * 0.03, 0.16),
        new THREE.Vector3(side * (0.17 + c * 0.04), 0.19 - c * 0.05, 0.3),
      ]);
      const crest = tracker.mesh(
        createTaperedTubeGeometry(crestCurve, {
          tubularSegments: 12,
          radialSegments: 10,
          radiusFn: (t) => 0.03 * (1 - t * 0.82),
          scaleY: 0.45,
        }),
        featherWhiteMat
      );
      headGroup.add(crest);
    }

    const eye = tracker.mesh(new THREE.SphereGeometry(0.032, 16, 12), eyeMat);
    eye.position.set(side * 0.118, 0.04, -0.11);
    headGroup.add(eye);
  }

  // Sculpted saddle & socket
  const saddle = createSaddleMesh(tracker, leatherMat, silverMat);
  saddle.position.set(0, 0.36, 0.04);
  bodyGroup.add(saddle);

  const saddleSocket = new THREE.Group();
  saddleSocket.name = 'saddleSocket';
  saddleSocket.position.set(0, 0.42, 0.04);
  bodyGroup.add(saddleSocket);

  // Sweeping feline tail with feathered/furred tuft
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.12, 0.88),
    new THREE.Vector3(0, -0.05, 1.28),
    new THREE.Vector3(0, -0.14, 1.66),
    new THREE.Vector3(0, 0.02, 1.98),
  ]);
  const tailGeo = createTaperedTubeGeometry(tailCurve, {
    tubularSegments: 28,
    radialSegments: 16,
    radiusFn: (t) => (t > 0.82 ? 0.045 + Math.sin(((t - 0.82) / 0.18) * Math.PI) * 0.05 : 0.065 * (1 - t * 0.45)),
    storeSpineData: true,
  });
  const tailMesh = tracker.mesh(tailGeo, felineCoatMat);
  bodyGroup.add(tailMesh);

  // Large articulated eagle wings
  function buildGriffinWing(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.35, 0.24, -0.34);

    const leadingSpar = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.72, 0.32, -0.18),
      new THREE.Vector3(side * 1.56, 0.44, -0.08),
      new THREE.Vector3(side * 2.24, 0.2, 0.18),
    ]);
    const midFeatherEdge = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.05, 0.24),
      new THREE.Vector3(side * 0.72, 0.1, 0.32),
      new THREE.Vector3(side * 1.48, 0.08, 0.46),
      new THREE.Vector3(side * 2.1, -0.06, 0.58),
    ]);
    const trailingEdge = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.1, 0.56),
      new THREE.Vector3(side * 0.68, -0.08, 0.78),
      new THREE.Vector3(side * 1.38, -0.12, 0.94),
      new THREE.Vector3(side * 1.95, -0.18, 0.86),
    ]);

    const sparMesh = tracker.mesh(
      createTaperedTubeGeometry(leadingSpar, {
        tubularSegments: 22,
        radialSegments: 14,
        radiusFn: (t) => 0.082 * (1 - t * 0.62),
      }),
      featherWhiteMat
    );
    pivot.add(sparMesh);

    const upperDeck = tracker.mesh(
      createWingMembraneGeometry(leadingSpar, midFeatherEdge, { camber: 0.14, scallop: 0.08 }),
      featherWhiteMat
    );
    const primaryTier = tracker.mesh(
      createWingMembraneGeometry(midFeatherEdge, trailingEdge, { camber: 0.08, scallop: 0.18 }),
      featherDarkMat
    );
    pivot.add(upperDeck, primaryTier);

    // Individual swept primary wingtip pinions
    for (let f = 0; f < 5; f++) {
      const u = 0.55 + (f / 4) * 0.42;
      const start = leadingSpar.getPointAt(u);
      const end = trailingEdge.getPointAt(u);
      const fCurve = new THREE.CatmullRomCurve3([
        start.clone(),
        start.clone().lerp(end, 0.55).add(new THREE.Vector3(side * 0.16, -0.03, 0.06)),
        end.clone().add(new THREE.Vector3(side * (0.28 + f * 0.05), -0.06, 0.18)),
      ]);
      const feather = tracker.mesh(
        createTaperedTubeGeometry(fCurve, {
          tubularSegments: 10,
          radialSegments: 10,
          radiusFn: (t) => 0.044 * (1 - t * 0.72),
          scaleY: 0.28,
        }),
        featherDarkMat
      );
      pivot.add(feather);
    }

    return pivot;
  }

  const leftWing = buildGriffinWing(-1);
  const rightWing = buildGriffinWing(1);
  bodyGroup.add(leftWing, rightWing);

  // 4 Articulated Legs (front eagle talons, rear lion paws, flush at y = 0)
  function buildGriffinLeg(x, z, isFront) {
    const pivot = new THREE.Group();
    pivot.position.set(x, -0.04, z);

    const upper = tracker.mesh(
      createSculptedLimbGeometry(0.5, isFront ? 0.14 : 0.155, 0.105, 0.072, 24),
      isFront ? featherWhiteMat : felineCoatMat
    );
    upper.rotation.x = isFront ? -0.1 : 0.18;
    pivot.add(upper);

    const lower = tracker.mesh(
      createSculptedLimbGeometry(0.56, 0.068, 0.054, 0.052, 24),
      isFront ? beakGoldMat : felineCoatMat
    );
    lower.position.set(0, -0.48, isFront ? 0.05 : -0.09);
    lower.rotation.x = isFront ? 0.12 : -0.15;
    pivot.add(lower);

    const foot = tracker.mesh(
      createLatheProfile(
        [
          [0.001, -0.05],
          [0.08, -0.04],
          [0.09, 0.0],
          [0.065, 0.045],
          [0.001, 0.055],
        ],
        24
      ),
      isFront ? beakGoldMat : felineCoatMat
    );
    foot.position.set(0, -1.08, isFront ? -0.06 : -0.02);
    foot.scale.set(1.0, 0.85, 1.5);
    pivot.add(foot);

    return pivot;
  }

  const legs = [
    { pivot: buildGriffinLeg(-0.27, -0.52, true), phase: 0.0 },
    { pivot: buildGriffinLeg(0.27, -0.52, true), phase: 0.45 },
    { pivot: buildGriffinLeg(-0.26, 0.58, false), phase: Math.PI },
    { pivot: buildGriffinLeg(0.26, 0.58, false), phase: Math.PI + 0.45 },
  ];
  for (const leg of legs) bodyGroup.add(leg.pivot);

  let animTime = 0;

  function updateAnimation(dt, speed = 0, isAirborne = false) {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    const speedRatio = Math.min(1, Math.max(0, speed / 12));
    animTime += safeDt * (isAirborne ? 5.2 : 2.5 + speedRatio * 9.5);
    const alpha = 1 - Math.exp(-9 * safeDt);

    // Majestic wing flap + glide cycle when airborne, folded gracefully on ground
    if (isAirborne) {
      const glideCycle = Math.sin(animTime * 0.28);
      const flapWeight = glideCycle > -0.25 ? 1.0 : 0.18;
      const targetWingZ = (Math.sin(animTime) * 0.62 + 0.08) * flapWeight;
      const targetWingY = Math.cos(animTime) * 0.12 * flapWeight;
      leftWing.rotation.z += (-targetWingZ - leftWing.rotation.z) * alpha;
      rightWing.rotation.z += (targetWingZ - rightWing.rotation.z) * alpha;
      leftWing.rotation.y += (targetWingY - leftWing.rotation.y) * alpha;
      rightWing.rotation.y += (-targetWingY - rightWing.rotation.y) * alpha;
    } else {
      const breathe = Math.sin(animTime * 0.7) * 0.05;
      leftWing.rotation.z += (-0.52 - breathe - leftWing.rotation.z) * alpha;
      rightWing.rotation.z += (0.52 + breathe - rightWing.rotation.z) * alpha;
      leftWing.rotation.y += (0.58 - leftWing.rotation.y) * alpha;
      rightWing.rotation.y += (-0.58 - rightWing.rotation.y) * alpha;
    }

    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      const target = isAirborne
        ? i < 2
          ? -0.58
          : -0.72
        : speedRatio > 0.04
          ? Math.sin(animTime + leg.phase) * (0.32 + speedRatio * 0.48)
          : 0;
      leg.pivot.rotation.x += (target - leg.pivot.rotation.x) * alpha;
    }

    const bob = isAirborne ? -Math.cos(animTime) * 0.1 : Math.abs(Math.sin(animTime)) * 0.09 * speedRatio;
    bodyGroup.position.y += (1.18 + bob - bodyGroup.position.y) * alpha;
  }

  return {
    root,
    saddleSocket,
    updateAnimation,
    dispose: () => tracker.dispose(),
  };
}

/**
 * Mount 3 — Giant Stylized Gothic Viper Serpent (createSnakeModel).
 * Long thick tapered body deformed smoothly along a sinusoidal wave + fanged viper head.
 * Returns { root, saddleSocket, updateAnimation(dt, speed, isAirborne), dispose() }.
 */
export function createSnakeModel() {
  const tracker = createModelTracker();
  const root = new THREE.Group();
  root.name = 'GiantSnakeRoot';

  const scaleBodyMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x091614,
      roughness: 0.44,
      metalness: 0.24,
      rimColor: 0x34d399,
      rimPower: 2.25,
      rimIntensity: 0.68,
    })
  );
  const bellyScaleMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x192220,
      roughness: 0.66,
      metalness: 0.12,
    })
  );
  const fangMat = tracker.mat(
    createRimStandardMaterial({
      color: 0xbdb7a8,
      roughness: 0.24,
      metalness: 0.14,
    })
  );
  const eyeMat = tracker.mat(
    createRimStandardMaterial({
      color: 0xc2ff62,
      emissive: 0x64f01d,
      emissiveIntensity: 3.2,
      roughness: 0.1,
    })
  );
  const tongueMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x7d1426,
      emissive: 0x450814,
      emissiveIntensity: 0.85,
      roughness: 0.42,
    })
  );

  // Continuous thick, tapered serpent body resting flush at y = 0 along Z (-1.6 to +3.6)
  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.72, -1.65), // raised viper neck crest
    new THREE.Vector3(0, 0.5, -1.12),
    new THREE.Vector3(0, 0.32, -0.35), // thick saddle torso
    new THREE.Vector3(0, 0.27, 0.75),
    new THREE.Vector3(0, 0.2, 1.95),
    new THREE.Vector3(0, 0.11, 3.05),
    new THREE.Vector3(0, 0.05, 3.85), // whip tail tip
  ]);

  const bodyGeo = createTaperedTubeGeometry(spineCurve, {
    tubularSegments: 64,
    radialSegments: 24,
    radiusFn: (t) => {
      if (t < 0.14) return 0.2 + (t / 0.14) * 0.12;
      return 0.34 * Math.pow(1 - (t - 0.14) / 0.86, 0.85) + 0.025;
    },
    scaleX: 1.06,
    scaleY: 0.92,
    storeSpineData: true,
  });
  const bodyMesh = tracker.mesh(bodyGeo, scaleBodyMat);
  root.add(bodyMesh);

  // Sculpted menacing viper head mounted on neck tip
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.74, -1.7);
  root.add(headGroup);

  // Broad triangular viper skull (high-res LatheGeometry scaled for angular viper profile)
  const skullGeo = createLatheProfile(
    [
      [0.001, -0.24],
      [0.24, -0.18], // flared venom glands
      [0.27, -0.04],
      [0.2, 0.18],
      [0.12, 0.36],
      [0.055, 0.46],
      [0.001, 0.49],
    ],
    28
  );
  const skull = tracker.mesh(skullGeo, scaleBodyMat);
  skull.rotation.x = -Math.PI * 0.5;
  skull.scale.set(1.18, 1.0, 0.58);
  headGroup.add(skull);

  // Lower jaw
  const jawGeo = createLatheProfile(
    [
      [0.001, -0.14],
      [0.18, -0.06],
      [0.14, 0.16],
      [0.075, 0.36],
      [0.001, 0.41],
    ],
    24
  );
  const jaw = tracker.mesh(jawGeo, bellyScaleMat);
  jaw.rotation.x = -Math.PI * 0.46;
  jaw.position.set(0, -0.09, -0.02);
  jaw.scale.set(1.04, 1.0, 0.42);
  headGroup.add(jaw);

  // Curved venomous fangs + glowing slit eyes + brow hoods
  for (const side of [-1, 1]) {
    const fangCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.072, -0.03, -0.34),
      new THREE.Vector3(side * 0.068, -0.12, -0.36),
      new THREE.Vector3(side * 0.062, -0.19, -0.32),
    ]);
    const fang = tracker.mesh(
      createTaperedTubeGeometry(fangCurve, {
        tubularSegments: 10,
        radialSegments: 10,
        radiusFn: (t) => 0.022 * (1 - t * 0.85),
      }),
      fangMat
    );
    headGroup.add(fang);

    const browCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.11, 0.09, -0.26),
      new THREE.Vector3(side * 0.2, 0.12, -0.08),
      new THREE.Vector3(side * 0.24, 0.07, 0.1),
    ]);
    const brow = tracker.mesh(
      createTaperedTubeGeometry(browCurve, {
        tubularSegments: 12,
        radialSegments: 10,
        radiusFn: (t) => 0.034 * (1 - Math.abs(t - 0.5)),
      }),
      scaleBodyMat
    );
    headGroup.add(brow);

    const eye = tracker.mesh(new THREE.SphereGeometry(0.044, 18, 14), eyeMat);
    eye.position.set(side * 0.155, 0.055, -0.15);
    eye.scale.set(0.75, 0.82, 1.25);
    headGroup.add(eye);
  }

  // Forked viper tongue
  const tongueGroup = new THREE.Group();
  tongueGroup.position.set(0, -0.04, -0.42);
  headGroup.add(tongueGroup);
  for (const side of [-1, 1]) {
    const tCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.02, -0.16),
      new THREE.Vector3(side * 0.05, -0.03, -0.28),
    ]);
    const fork = tracker.mesh(
      createTaperedTubeGeometry(tCurve, {
        tubularSegments: 10,
        radialSegments: 8,
        radiusFn: (t) => 0.011 * (1 - t * 0.65),
      }),
      tongueMat
    );
    tongueGroup.add(fork);
  }

  // Saddle socket dynamically riding atop the sinuous back
  const saddleSocket = new THREE.Group();
  saddleSocket.name = 'saddleSocket';
  saddleSocket.position.set(0, 0.66, -0.35);
  root.add(saddleSocket);

  let slitherPhase = 0;

  function updateAnimation(dt, speed = 0, isAirborne = false) {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    const speedRatio = Math.min(1, Math.max(0, speed / 12));
    slitherPhase += safeDt * (2.4 + speedRatio * 7.8);

    const amp = (isAirborne ? 0.24 : 0.16 + speedRatio * 0.36);
    const waveFreq = 9.2;

    const posAttr = bodyGeo.attributes.position;
    const base = bodyGeo.userData.basePositions;
    const spineT = bodyGeo.userData.spineT;

    for (let i = 0; i < spineT.length; i++) {
      const t = spineT[i];
      const idx = i * 3;
      const envelope = 0.22 + Math.pow(t, 0.72) * 0.95;
      const swayX = Math.sin(slitherPhase - t * waveFreq) * amp * envelope;
      const liftY = isAirborne ? Math.cos(slitherPhase - t * 5.0) * 0.12 * t : 0;

      posAttr.array[idx] = base[idx] + swayX;
      posAttr.array[idx + 1] = base[idx + 1] + liftY;
      posAttr.array[idx + 2] = base[idx + 2];
    }

    posAttr.needsUpdate = true;
    bodyGeo.computeVertexNormals();

    // Sync head and saddleSocket smoothly with the live sinusoidal spine wave
    const headX = Math.sin(slitherPhase) * amp * 0.22;
    headGroup.position.set(headX, 0.74 + Math.sin(slitherPhase * 0.8) * 0.04, -1.7);
    headGroup.rotation.y = Math.cos(slitherPhase) * 0.16;

    const saddleT = 0.24;
    const saddleX = Math.sin(slitherPhase - saddleT * waveFreq) * amp * (0.22 + Math.pow(saddleT, 0.72) * 0.95);
    saddleSocket.position.set(saddleX, 0.66, -0.35);

    const flick = Math.max(0, Math.sin(slitherPhase * 1.4) - 0.5) * 2.0;
    tongueGroup.scale.set(1, 1, 0.2 + flick * 0.95);
  }

  return {
    root,
    saddleSocket,
    updateAnimation,
    dispose: () => tracker.dispose(),
  };
}

/**
 * Mount 4 — Stylized Gothic Lion (createLionModel).
 * Muscular feline physique, layered sculpted mane, 4 articulated legs, tufted tail.
 * Returns { root, saddleSocket, updateAnimation(dt, speed, isAirborne), dispose() }.
 */
export function createLionModel() {
  const tracker = createModelTracker();
  const root = new THREE.Group();
  root.name = 'GothicLionRoot';

  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 1.06, 0);
  root.add(bodyGroup);

  const furMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x463425,
      roughness: 0.8,
      metalness: 0.05,
      rimColor: 0xb59b78,
      rimPower: 2.4,
      rimIntensity: 0.56,
    })
  );
  const maneMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x150d0a,
      roughness: 0.88,
      metalness: 0.05,
      rimColor: 0x7c543c,
      rimPower: 2.3,
      rimIntensity: 0.62,
    })
  );
  const noseMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x140e0f,
      roughness: 0.4,
      metalness: 0.08,
    })
  );
  const eyeMat = tracker.mat(
    createRimStandardMaterial({
      color: 0xffd552,
      emissive: 0xff9414,
      emissiveIntensity: 3.0,
      roughness: 0.12,
    })
  );
  const leatherMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x281016,
      roughness: 0.72,
      metalness: 0.1,
    })
  );
  const goldMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x5c4728,
      roughness: 0.28,
      metalness: 0.88,
      rimColor: 0xd4ad5b,
      rimPower: 2.2,
      rimIntensity: 0.45,
    })
  );

  // Muscular feline torso (broad powerful chest, lean athletic waist, strong hindquarters)
  const torsoGeo = createLatheProfile(
    [
      [0.001, -0.88],
      [0.28, -0.76],
      [0.42, -0.48], // deep muscular chest
      [0.37, -0.14],
      [0.3, 0.18], // lean feline waist
      [0.35, 0.54], // strong hips
      [0.29, 0.78],
      [0.14, 0.9],
      [0.001, 0.94],
    ],
    32
  );
  const torso = tracker.mesh(torsoGeo, furMat);
  torso.rotation.x = Math.PI * 0.5;
  torso.scale.set(0.92, 1.0, 0.98);
  bodyGroup.add(torso);

  // Head & Layered Sculpted Mane Group
  const headAnchor = new THREE.Group();
  headAnchor.position.set(0, 0.24, -0.78);
  bodyGroup.add(headAnchor);

  // Inner voluminous mane collar (LatheGeometry sculpted ruff)
  const maneCoreGeo = createLatheProfile(
    [
      [0.001, -0.32],
      [0.34, -0.26],
      [0.48, -0.08],
      [0.46, 0.14],
      [0.34, 0.32],
      [0.001, 0.38],
    ],
    28
  );
  const maneCore = tracker.mesh(maneCoreGeo, maneMat);
  maneCore.rotation.x = Math.PI * 0.5;
  maneCore.position.set(0, 0.02, 0.06);
  maneCore.scale.set(0.95, 1.0, 1.04);
  headAnchor.add(maneCore);

  // Two concentric rings of sculpted sweeping mane locks (CatmullRomCurve3 tapered locks)
  const lockRings = [
    { count: 14, radius: 0.3, zStart: -0.12, zEnd: 0.26, spread: 0.48, thickness: 0.072 },
    { count: 16, radius: 0.38, zStart: 0.02, zEnd: 0.44, spread: 0.54, thickness: 0.082 },
  ];
  for (const ring of lockRings) {
    for (let i = 0; i < ring.count; i++) {
      const angle = (i / ring.count) * Math.PI * 2;
      const cx = Math.cos(angle);
      const sy = Math.sin(angle);
      const lockCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx * ring.radius * 0.72, sy * ring.radius * 0.72, ring.zStart),
        new THREE.Vector3(cx * ring.spread * 0.95, sy * ring.spread * 0.95 - 0.04, (ring.zStart + ring.zEnd) * 0.5),
        new THREE.Vector3(cx * ring.spread * 0.82, sy * ring.spread * 0.82 - 0.12, ring.zEnd),
      ]);
      const lock = tracker.mesh(
        createTaperedTubeGeometry(lockCurve, {
          tubularSegments: 10,
          radialSegments: 10,
          radiusFn: (t) => ring.thickness * (1 - t * 0.78),
        }),
        maneMat
      );
      headAnchor.add(lock);
    }
  }

  // Regal sculpted lion face emerging cleanly from mane
  const skull = tracker.mesh(
    createLatheProfile(
      [
        [0.001, -0.18],
        [0.19, -0.12],
        [0.23, 0.02],
        [0.19, 0.16],
        [0.001, 0.22],
      ],
      28
    ),
    furMat
  );
  skull.position.set(0, 0.06, -0.24);
  skull.scale.set(1.06, 0.96, 1.02);
  headAnchor.add(skull);

  // Broad lion muzzle + chin + nose
  const muzzle = tracker.mesh(
    createLatheProfile(
      [
        [0.001, 0.0],
        [0.125, 0.03],
        [0.145, 0.14],
        [0.12, 0.24],
        [0.001, 0.27],
      ],
      24
    ),
    furMat
  );
  muzzle.rotation.x = Math.PI * 0.54;
  muzzle.position.set(0, -0.02, -0.34);
  muzzle.scale.set(1.12, 1.0, 0.86);
  headAnchor.add(muzzle);

  const nose = tracker.mesh(new THREE.SphereGeometry(0.056, 18, 14), noseMat);
  nose.position.set(0, 0.015, -0.58);
  nose.scale.set(1.2, 0.75, 0.75);
  headAnchor.add(nose);

  for (const side of [-1, 1]) {
    const ear = tracker.mesh(new THREE.SphereGeometry(0.068, 18, 14), furMat);
    ear.position.set(side * 0.17, 0.24, -0.16);
    ear.scale.set(0.95, 1.05, 0.5);
    headAnchor.add(ear);

    const eye = tracker.mesh(new THREE.SphereGeometry(0.036, 16, 12), eyeMat);
    eye.position.set(side * 0.115, 0.1, -0.41);
    eye.scale.set(1.1, 0.78, 0.65);
    headAnchor.add(eye);
  }

  // Saddle & socket
  const saddle = createSaddleMesh(tracker, leatherMat, goldMat);
  saddle.position.set(0, 0.34, 0.06);
  bodyGroup.add(saddle);

  const saddleSocket = new THREE.Group();
  saddleSocket.name = 'saddleSocket';
  saddleSocket.position.set(0, 0.4, 0.06);
  bodyGroup.add(saddleSocket);

  // Curved lion tail + sculpted dark tail tuft
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.1, 0.86),
    new THREE.Vector3(0, -0.06, 1.24),
    new THREE.Vector3(0, -0.14, 1.62),
    new THREE.Vector3(0, 0.04, 1.94),
  ]);
  const tailGeo = createTaperedTubeGeometry(tailCurve, {
    tubularSegments: 28,
    radialSegments: 16,
    radiusFn: (t) => 0.056 * (1 - t * 0.48),
    storeSpineData: true,
  });
  const tailMesh = tracker.mesh(tailGeo, furMat);
  bodyGroup.add(tailMesh);

  const tuftMesh = tracker.mesh(
    createLatheProfile(
      [
        [0.001, -0.14],
        [0.075, -0.06],
        [0.095, 0.04],
        [0.055, 0.15],
        [0.001, 0.22],
      ],
      24
    ),
    maneMat
  );
  tuftMesh.position.set(0, 0.04, 1.98);
  tuftMesh.rotation.x = Math.PI * 0.36;
  bodyGroup.add(tuftMesh);

  // 4 Muscular Feline Legs (flush at y = 0)
  function buildLionLeg(x, z, isFront) {
    const pivot = new THREE.Group();
    pivot.position.set(x, -0.02, z);

    const upper = tracker.mesh(
      createSculptedLimbGeometry(0.46, isFront ? 0.16 : 0.17, 0.125, 0.088, 24),
      furMat
    );
    upper.rotation.x = isFront ? -0.08 : 0.18;
    pivot.add(upper);

    const lower = tracker.mesh(createSculptedLimbGeometry(0.48, 0.086, 0.074, 0.068, 24), furMat);
    lower.position.set(0, -0.44, isFront ? 0.04 : -0.08);
    lower.rotation.x = isFront ? 0.08 : -0.14;
    pivot.add(lower);

    const paw = tracker.mesh(
      createLatheProfile(
        [
          [0.001, -0.06],
          [0.105, -0.05],
          [0.118, -0.005],
          [0.09, 0.05],
          [0.001, 0.065],
        ],
        24
      ),
      furMat
    );
    paw.position.set(0, -0.98, isFront ? -0.06 : -0.02);
    paw.scale.set(1.0, 0.9, 1.4);
    pivot.add(paw);

    return pivot;
  }

  const legs = [
    { pivot: buildLionLeg(-0.29, -0.52, true), phase: 0.0 },
    { pivot: buildLionLeg(0.29, -0.52, true), phase: 0.35 },
    { pivot: buildLionLeg(-0.27, 0.56, false), phase: Math.PI },
    { pivot: buildLionLeg(0.27, 0.56, false), phase: Math.PI + 0.35 },
  ];
  for (const leg of legs) bodyGroup.add(leg.pivot);

  let stridePhase = 0;

  function updateAnimation(dt, speed = 0, isAirborne = false) {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    const speedRatio = Math.min(1, Math.max(0, speed / 12));
    stridePhase += safeDt * (2.4 + speedRatio * 9.8);
    const alpha = 1 - Math.exp(-10 * safeDt);

    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      const target = isAirborne
        ? i < 2
          ? 0.68
          : -0.68
        : speedRatio > 0.04
          ? Math.sin(stridePhase + leg.phase) * (0.34 + speedRatio * 0.56)
          : 0;
      leg.pivot.rotation.x += (target - leg.pivot.rotation.x) * alpha;
    }

    const bob = isAirborne ? 0.1 : Math.abs(Math.sin(stridePhase)) * 0.11 * speedRatio;
    const pitch = isAirborne ? -0.15 : Math.cos(stridePhase) * 0.1 * speedRatio;
    bodyGroup.position.y += (1.06 + bob - bodyGroup.position.y) * alpha;
    bodyGroup.rotation.x += (pitch - bodyGroup.rotation.x) * alpha;

    // Fluid tail wave + tuft tracking
    const posAttr = tailGeo.attributes.position;
    const base = tailGeo.userData.basePositions;
    const spineT = tailGeo.userData.spineT;
    for (let i = 0; i < spineT.length; i++) {
      const t = spineT[i];
      const idx = i * 3;
      const w = t * t;
      posAttr.array[idx] = base[idx] + Math.sin(stridePhase * 0.75 - t * 3.8) * 0.18 * w;
      posAttr.array[idx + 1] = base[idx + 1] + Math.cos(stridePhase * 0.65 - t * 3.0) * 0.07 * w;
      posAttr.array[idx + 2] = base[idx + 2];
    }
    posAttr.needsUpdate = true;
    tailGeo.computeVertexNormals();
    tuftMesh.position.x = Math.sin(stridePhase * 0.75 - 3.8) * 0.18;
  }

  return {
    root,
    saddleSocket,
    updateAnimation,
    dispose: () => tracker.dispose(),
  };
}

/**
 * Mount 5 — Grand Gothic Dragon Mount (createDragonModel).
 * Imposing gothic wyrm with curved horns, dorsal spine crests, long sinuous tail,
 * 4 muscular clawed legs, and huge articulated membranous wings (flap & glide).
 * Returns { root, saddleSocket, updateAnimation(dt, speed, isAirborne), dispose() }.
 */
export function createDragonModel() {
  const tracker = createModelTracker();
  const root = new THREE.Group();
  root.name = 'GothicDragonMountRoot';

  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 1.48, 0);
  root.add(bodyGroup);

  const obsidianScaleMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x0a0c14,
      roughness: 0.48,
      metalness: 0.32,
      rimColor: 0x5c84ea,
      rimPower: 2.15,
      rimIntensity: 0.76,
    })
  );
  const bellyPlateMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x241219,
      roughness: 0.64,
      metalness: 0.2,
      rimColor: 0x994a5c,
      rimPower: 2.5,
      rimIntensity: 0.4,
    })
  );
  const wingMembraneMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x220814,
      roughness: 0.66,
      metalness: 0.1,
      side: THREE.DoubleSide,
      rimColor: 0xb84260,
      rimPower: 2.15,
      rimIntensity: 0.56,
    })
  );
  const hornMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x121118,
      roughness: 0.34,
      metalness: 0.4,
      rimColor: 0x869ec9,
      rimPower: 2.3,
      rimIntensity: 0.48,
    })
  );
  const fireEyeMat = tracker.mat(
    createRimStandardMaterial({
      color: 0xffcc52,
      emissive: 0xff540e,
      emissiveIntensity: 3.5,
      roughness: 0.08,
    })
  );
  const saddleLeatherMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x1c0e15,
      roughness: 0.68,
      metalness: 0.14,
    })
  );
  const ironTrimMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x384156,
      roughness: 0.28,
      metalness: 0.9,
      rimColor: 0x94b2eb,
      rimPower: 2.1,
      rimIntensity: 0.5,
    })
  );

  // Imposing vaulted dragon torso (32-seg LatheGeometry)
  const torsoGeo = createLatheProfile(
    [
      [0.001, -1.28],
      [0.34, -1.12],
      [0.58, -0.68], // massive winged chest
      [0.54, -0.18],
      [0.44, 0.28],
      [0.5, 0.78], // muscular hips
      [0.38, 1.12],
      [0.2, 1.32],
      [0.001, 1.38],
    ],
    32
  );
  const torso = tracker.mesh(torsoGeo, obsidianScaleMat);
  torso.rotation.x = Math.PI * 0.5;
  torso.scale.set(0.92, 1.0, 1.06);
  bodyGroup.add(torso);

  // Armored ventral keel
  const keel = tracker.mesh(new THREE.CapsuleGeometry(0.28, 1.35, 12, 24), bellyPlateMat);
  keel.rotation.x = Math.PI * 0.5;
  keel.position.set(0, -0.32, -0.05);
  keel.scale.set(0.9, 1.0, 0.55);
  bodyGroup.add(keel);

  // Sinuous muscular dragon neck sweeping high
  const neckGroup = new THREE.Group();
  neckGroup.position.set(0, 0.22, -0.96);
  bodyGroup.add(neckGroup);

  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.08, 0.14),
    new THREE.Vector3(0, 0.42, -0.35),
    new THREE.Vector3(0, 0.96, -0.78),
    new THREE.Vector3(0, 1.18, -1.16),
  ]);
  const neckMesh = tracker.mesh(
    createTaperedTubeGeometry(neckCurve, {
      tubularSegments: 28,
      radialSegments: 24,
      radiusFn: (t) => 0.34 * (1 - t * 0.44),
      scaleX: 0.86,
      scaleY: 1.08,
    }),
    obsidianScaleMat
  );
  neckGroup.add(neckMesh);

  // Sweeping dorsal neck crest spines
  const crestSpineGeo = createLatheProfile(
    [
      [0.065, 0],
      [0.042, 0.14],
      [0.001, 0.28],
    ],
    24
  );
  for (let i = 0; i < 6; i++) {
    const pt = neckCurve.getPointAt(0.15 + i * 0.14);
    const sp = tracker.mesh(crestSpineGeo, hornMat);
    sp.position.set(0, pt.y + 0.18, pt.z + 0.14);
    sp.rotation.x = -0.62;
    sp.scale.set(0.42, 1.0 - i * 0.06, 1.15);
    neckGroup.add(sp);
  }

  // Imposing sculpted gothic dragon head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.18, -1.2);
  neckGroup.add(headGroup);

  const skull = tracker.mesh(
    createLatheProfile(
      [
        [0.001, -0.26],
        [0.24, -0.18],
        [0.27, 0.02],
        [0.2, 0.34],
        [0.14, 0.62],
        [0.085, 0.74],
        [0.001, 0.78],
      ],
      28
    ),
    obsidianScaleMat
  );
  skull.rotation.x = -Math.PI * 0.5;
  skull.scale.set(0.92, 1.0, 0.78);
  headGroup.add(skull);

  const lowerJaw = tracker.mesh(
    createLatheProfile(
      [
        [0.001, -0.12],
        [0.18, 0.0],
        [0.14, 0.36],
        [0.075, 0.64],
        [0.001, 0.68],
      ],
      24
    ),
    bellyPlateMat
  );
  lowerJaw.rotation.x = -Math.PI * 0.45;
  lowerJaw.position.set(0, -0.12, -0.02);
  lowerJaw.scale.set(0.84, 1.0, 0.54);
  headGroup.add(lowerJaw);

  // Twin sweeping gothic horns, cheek horns, and blazing eyes
  for (const side of [-1, 1]) {
    const mainHornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.12, 0.14, 0.08),
      new THREE.Vector3(side * 0.28, 0.34, 0.42),
      new THREE.Vector3(side * 0.38, 0.54, 0.82),
      new THREE.Vector3(side * 0.32, 0.68, 1.08),
    ]);
    const mainHorn = tracker.mesh(
      createTaperedTubeGeometry(mainHornCurve, {
        tubularSegments: 20,
        radialSegments: 16,
        radiusFn: (t) => 0.078 * (1 - t * 0.86),
      }),
      hornMat
    );
    headGroup.add(mainHorn);

    const cheekHornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.19, -0.02, 0.04),
      new THREE.Vector3(side * 0.32, -0.06, 0.28),
      new THREE.Vector3(side * 0.36, -0.04, 0.46),
    ]);
    const cheekHorn = tracker.mesh(
      createTaperedTubeGeometry(cheekHornCurve, {
        tubularSegments: 12,
        radialSegments: 12,
        radiusFn: (t) => 0.042 * (1 - t * 0.84),
      }),
      hornMat
    );
    headGroup.add(cheekHorn);

    const eye = tracker.mesh(new THREE.SphereGeometry(0.056, 18, 14), fireEyeMat);
    eye.position.set(side * 0.185, 0.07, -0.22);
    eye.scale.set(0.7, 0.78, 1.25);
    headGroup.add(eye);
  }

  // Dorsal spine ridges along dragon back
  for (let i = 0; i < 6; i++) {
    const spine = tracker.mesh(crestSpineGeo, hornMat);
    spine.position.set(0, 0.46 - Math.abs(i - 2.5) * 0.025, -0.62 + i * 0.34);
    spine.rotation.x = -0.35;
    spine.scale.set(0.45, 0.9, 1.25);
    bodyGroup.add(spine);
  }

  // Long heavy undulating dragon tail + arrowhead blade tip
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.06, 1.15),
    new THREE.Vector3(0, -0.08, 2.05),
    new THREE.Vector3(0, -0.14, 3.05),
    new THREE.Vector3(0, 0.04, 4.05),
    new THREE.Vector3(0, 0.18, 4.85),
  ]);
  const tailGeo = createTaperedTubeGeometry(tailCurve, {
    tubularSegments: 42,
    radialSegments: 20,
    radiusFn: (t) => 0.28 * Math.pow(1 - t, 0.88) + 0.032,
    storeSpineData: true,
  });
  const tailMesh = tracker.mesh(tailGeo, obsidianScaleMat);
  bodyGroup.add(tailMesh);

  // Saddle & socket
  const saddle = createSaddleMesh(tracker, saddleLeatherMat, ironTrimMat);
  saddle.position.set(0, 0.54, -0.08);
  saddle.scale.set(1.18, 1.15, 1.18);
  bodyGroup.add(saddle);

  const saddleSocket = new THREE.Group();
  saddleSocket.name = 'saddleSocket';
  saddleSocket.position.set(0, 0.62, -0.08);
  bodyGroup.add(saddleSocket);

  // Enormous articulated gothic dragon wings
  function buildDragonWing(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.48, 0.32, -0.45);

    const armLeading = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.96, 0.54, -0.28),
      new THREE.Vector3(side * 2.05, 0.82, -0.14),
      new THREE.Vector3(side * 3.15, 0.36, 0.24),
    ]);
    const finger1 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.96, 0.54, -0.28),
      new THREE.Vector3(side * 1.98, 0.34, 0.42),
      new THREE.Vector3(side * 2.75, -0.06, 1.18),
    ]);
    const finger2 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.96, 0.54, -0.28),
      new THREE.Vector3(side * 1.48, 0.14, 0.58),
      new THREE.Vector3(side * 1.78, -0.24, 1.48),
    ]);
    const finger3 = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.96, 0.54, -0.28),
      new THREE.Vector3(side * 0.82, 0.04, 0.62),
      new THREE.Vector3(side * 0.72, -0.26, 1.52),
    ]);
    const flankAnchor = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.06, -0.12, 0.58),
      new THREE.Vector3(side * 0.02, -0.2, 1.24),
    ]);

    for (const spar of [armLeading, finger1, finger2, finger3]) {
      const sparMesh = tracker.mesh(
        createTaperedTubeGeometry(spar, {
          tubularSegments: 18,
          radialSegments: 14,
          radiusFn: (t) => (spar === armLeading ? 0.095 : 0.052) * (1 - t * 0.68),
        }),
        obsidianScaleMat
      );
      pivot.add(sparMesh);
    }

    pivot.add(
      tracker.mesh(createWingMembraneGeometry(armLeading, finger1, { camber: 0.18, scallop: 0.24 }), wingMembraneMat),
      tracker.mesh(createWingMembraneGeometry(finger1, finger2, { camber: 0.16, scallop: 0.26 }), wingMembraneMat),
      tracker.mesh(createWingMembraneGeometry(finger2, finger3, { camber: 0.14, scallop: 0.26 }), wingMembraneMat),
      tracker.mesh(createWingMembraneGeometry(finger3, flankAnchor, { camber: 0.1, scallop: 0.2 }), wingMembraneMat)
    );

    return pivot;
  }

  const leftWing = buildDragonWing(-1);
  const rightWing = buildDragonWing(1);
  bodyGroup.add(leftWing, rightWing);

  // 4 Sturdy Clawed Dragon Legs (grounded flush at y = 0)
  function buildDragonLeg(x, z, isFront) {
    const pivot = new THREE.Group();
    pivot.position.set(x, -0.12, z);

    const upper = tracker.mesh(
      createSculptedLimbGeometry(0.62, isFront ? 0.21 : 0.24, 0.165, 0.12, 24),
      obsidianScaleMat
    );
    upper.rotation.x = isFront ? -0.1 : 0.22;
    pivot.add(upper);

    const lower = tracker.mesh(createSculptedLimbGeometry(0.64, 0.115, 0.095, 0.092, 24), obsidianScaleMat);
    lower.position.set(0, -0.58, isFront ? 0.06 : -0.13);
    lower.rotation.x = isFront ? 0.14 : -0.18;
    pivot.add(lower);

    const foot = tracker.mesh(
      createLatheProfile(
        [
          [0.001, -0.075],
          [0.145, -0.06],
          [0.16, 0.0],
          [0.12, 0.065],
          [0.001, 0.08],
        ],
        24
      ),
      obsidianScaleMat
    );
    foot.position.set(0, -1.28, isFront ? -0.08 : -0.04);
    foot.scale.set(1.05, 0.85, 1.5);
    pivot.add(foot);

    // 3 curved obsidian claws
    for (let c = -1; c <= 1; c++) {
      const clawCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(c * 0.085, -1.27, isFront ? -0.22 : -0.18),
        new THREE.Vector3(c * 0.1, -1.32, isFront ? -0.34 : -0.3),
      ]);
      const claw = tracker.mesh(
        createTaperedTubeGeometry(clawCurve, {
          tubularSegments: 8,
          radialSegments: 10,
          radiusFn: (t) => 0.028 * (1 - t * 0.82),
        }),
        hornMat
      );
      pivot.add(claw);
    }

    return pivot;
  }

  const legs = [
    { pivot: buildDragonLeg(-0.42, -0.68, true), phase: 0.0 },
    { pivot: buildDragonLeg(0.42, -0.68, true), phase: Math.PI },
    { pivot: buildDragonLeg(-0.4, 0.78, false), phase: Math.PI },
    { pivot: buildDragonLeg(0.4, 0.78, false), phase: 0.0 },
  ];
  for (const leg of legs) bodyGroup.add(leg.pivot);

  let animTime = 0;

  function updateAnimation(dt, speed = 0, isAirborne = false) {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    const speedRatio = Math.min(1, Math.max(0, speed / 12));
    animTime += safeDt * (isAirborne ? 4.2 : 2.0 + speedRatio * 6.8);
    const alpha = 1 - Math.exp(-8 * safeDt);

    if (isAirborne) {
      const soarWave = Math.sin(animTime * 0.25);
      const flapPower = soarWave > -0.3 ? 1.0 : 0.15;
      const flapZ = (Math.sin(animTime) * 0.66 + 0.06) * flapPower;
      const sweepY = Math.cos(animTime) * 0.14 * flapPower;

      leftWing.rotation.z += (-flapZ - leftWing.rotation.z) * alpha;
      rightWing.rotation.z += (flapZ - rightWing.rotation.z) * alpha;
      leftWing.rotation.y += (sweepY - leftWing.rotation.y) * alpha;
      rightWing.rotation.y += (-sweepY - rightWing.rotation.y) * alpha;
    } else {
      const breathe = Math.sin(animTime * 0.7) * 0.05;
      leftWing.rotation.z += (-0.56 - breathe - leftWing.rotation.z) * alpha;
      rightWing.rotation.z += (0.56 + breathe - rightWing.rotation.z) * alpha;
      leftWing.rotation.y += (0.52 - leftWing.rotation.y) * alpha;
      rightWing.rotation.y += (-0.52 - rightWing.rotation.y) * alpha;
    }

    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i];
      const target = isAirborne
        ? -0.68
        : speedRatio > 0.04
          ? Math.sin(animTime + leg.phase) * (0.28 + speedRatio * 0.42)
          : 0;
      leg.pivot.rotation.x += (target - leg.pivot.rotation.x) * alpha;
    }

    const bob = isAirborne ? -Math.cos(animTime) * 0.16 : Math.abs(Math.sin(animTime)) * 0.09 * speedRatio;
    bodyGroup.position.y += (1.48 + bob - bodyGroup.position.y) * alpha;
    neckGroup.rotation.x += (Math.sin(animTime * 0.8) * 0.06 - neckGroup.rotation.x) * alpha;

    // Sweeping sinuous tail wave
    const posAttr = tailGeo.attributes.position;
    const base = tailGeo.userData.basePositions;
    const spineT = tailGeo.userData.spineT;
    for (let i = 0; i < spineT.length; i++) {
      const t = spineT[i];
      const idx = i * 3;
      const w = t * t;
      posAttr.array[idx] = base[idx] + Math.sin(animTime * 0.72 - t * 4.2) * 0.34 * w;
      posAttr.array[idx + 1] = base[idx + 1] + Math.cos(animTime * 0.85 - t * 3.4) * 0.14 * w;
      posAttr.array[idx + 2] = base[idx + 2];
    }
    posAttr.needsUpdate = true;
    tailGeo.computeVertexNormals();
  }

  return {
    root,
    saddleSocket,
    updateAnimation,
    dispose: () => tracker.dispose(),
  };
}
