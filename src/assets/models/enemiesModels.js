import * as THREE from 'three';
import {
  createLatheProfile,
  createModelTracker,
  createRimStandardMaterial,
  createTaperedTubeGeometry,
  createWingMembraneGeometry,
} from './modelUtils.js';

/**
 * Enemy 1 — Stylized Gothic Skeleton (createSkeletonModel).
 * Zero BoxGeometry: sculpted LatheGeometry cranium/sternum/pelvis,
 * CatmullRomCurve3 TubeGeometry ribs, clavicles, jaw, and curved limb bones.
 * Exposes { root, headGroup, leftArmPivot, rightArmPivot, leftLegPivot, rightLegPivot, weaponSocket, updateAnimation(dt, isMoving), dispose() }.
 */
export function createSkeletonModel() {
  const tracker = createModelTracker();
  const root = new THREE.Group();
  root.name = 'GothicSkeletonRoot';

  const agedBoneMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x8d877a,
      roughness: 0.76,
      metalness: 0.05,
      rimColor: 0x7da4e6,
      rimPower: 2.5,
      rimIntensity: 0.52,
    })
  );

  const darkBoneMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x4b4740,
      roughness: 0.86,
      metalness: 0.06,
      rimColor: 0x5c7eb8,
      rimPower: 2.7,
      rimIntensity: 0.4,
    })
  );

  const hollowDarkMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x05060a,
      roughness: 0.94,
      metalness: 0.02,
    })
  );

  const spectralEyeMat = tracker.mat(
    createRimStandardMaterial({
      color: 0xa6f9ff,
      emissive: 0x38e4ff,
      emissiveIntensity: 3.1,
      roughness: 0.16,
      metalness: 0.05,
    })
  );

  const tatteredIronMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x171b24,
      roughness: 0.36,
      metalness: 0.88,
      rimColor: 0x7b9cd9,
      rimPower: 2.2,
      rimIntensity: 0.52,
    })
  );

  // --- Torso / Spine / Ribcage ---
  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.84, 0);
  root.add(torsoGroup);

  // Curved spinal column
  const spineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.14, 0.03),
    new THREE.Vector3(0, 0.06, 0.055),
    new THREE.Vector3(0, 0.26, 0.065),
    new THREE.Vector3(0, 0.44, 0.02),
    new THREE.Vector3(0, 0.56, 0.0),
  ]);
  const spineMesh = tracker.mesh(
    createTaperedTubeGeometry(spineCurve, {
      tubularSegments: 24,
      radialSegments: 16,
      radiusFn: (t) => 0.044 - t * 0.012 + Math.sin(t * Math.PI * 12) * 0.006,
    }),
    agedBoneMat
  );
  torsoGroup.add(spineMesh);

  // Sculpted sternum plate
  const sternumGeo = createLatheProfile(
    [
      [0.001, -0.11],
      [0.032, -0.08],
      [0.046, 0.04],
      [0.058, 0.13],
      [0.035, 0.17],
      [0.001, 0.18],
    ],
    24
  );
  const sternum = tracker.mesh(sternumGeo, agedBoneMat);
  sternum.position.set(0, 0.27, -0.125);
  sternum.scale.set(1.15, 1.0, 0.35);
  torsoGroup.add(sternum);

  // 5 pairs of gracefully curved ribs sweeping from thoracic spine to sternum
  for (let i = 0; i < 5; i++) {
    const ry = 0.12 + i * 0.068;
    const widthFactor = 0.175 + Math.sin((i / 4) * Math.PI) * 0.055;
    const frontReach = i === 0 ? -0.055 : -0.125;

    for (const side of [-1, 1]) {
      const ribCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.025, ry + 0.02, 0.055),
        new THREE.Vector3(side * widthFactor * 0.85, ry + 0.01, 0.03),
        new THREE.Vector3(side * widthFactor, ry - 0.015, -0.045),
        new THREE.Vector3(side * (i === 0 ? 0.095 : 0.035), ry - 0.025, frontReach),
      ]);
      const ribMesh = tracker.mesh(
        createTaperedTubeGeometry(ribCurve, {
          tubularSegments: 18,
          radialSegments: 12,
          radiusFn: (t) => 0.016 - t * 0.003,
          scaleX: 1.0,
          scaleY: 0.65,
        }),
        agedBoneMat
      );
      torsoGroup.add(ribMesh);
    }
  }

  // Clavicles & stylized rusted shoulder pauldrons
  for (const side of [-1, 1]) {
    const clavCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.035, 0.43, -0.105),
      new THREE.Vector3(side * 0.145, 0.45, -0.065),
      new THREE.Vector3(side * 0.245, 0.42, 0.0),
    ]);
    const clav = tracker.mesh(
      createTaperedTubeGeometry(clavCurve, {
        tubularSegments: 14,
        radialSegments: 12,
        radiusFn: () => 0.019,
      }),
      agedBoneMat
    );
    torsoGroup.add(clav);
  }

  // Sculpted gothic pelvis (LatheGeometry + smooth hip crests)
  const pelvisGeo = createLatheProfile(
    [
      [0.001, -0.16],
      [0.085, -0.14],
      [0.145, -0.08],
      [0.185, -0.01],
      [0.168, 0.04],
      [0.09, 0.06],
      [0.001, 0.07],
    ],
    28
  );
  const pelvis = tracker.mesh(pelvisGeo, darkBoneMat);
  pelvis.position.set(0, -0.08, 0.01);
  pelvis.scale.set(1.08, 0.92, 0.68);
  torsoGroup.add(pelvis);

  // Darkened wrought-iron gothic waist ring & neck gorget band
  const ironWaistBand = tracker.mesh(new THREE.TorusGeometry(0.17, 0.018, 12, 24), tatteredIronMat);
  ironWaistBand.rotation.x = Math.PI * 0.5;
  ironWaistBand.position.set(0, 0.01, 0.0);
  ironWaistBand.scale.set(1.05, 0.72, 1.0);
  torsoGroup.add(ironWaistBand);

  const ironNeckRing = tracker.mesh(new THREE.TorusGeometry(0.088, 0.016, 12, 24), tatteredIronMat);
  ironNeckRing.rotation.x = Math.PI * 0.5 + 0.12;
  ironNeckRing.position.set(0, 0.46, -0.02);
  torsoGroup.add(ironNeckRing);

  // --- Sculpted Gothic Skull ---
  const headGroup = new THREE.Group();
  headGroup.name = 'headGroup';
  headGroup.position.set(0, 1.48, -0.01);
  root.add(headGroup);

  const craniumGeo = createLatheProfile(
    [
      [0.001, -0.09],
      [0.082, -0.07],
      [0.132, -0.01],
      [0.152, 0.07],
      [0.142, 0.14],
      [0.098, 0.195],
      [0.001, 0.215],
    ],
    28
  );
  const cranium = tracker.mesh(craniumGeo, agedBoneMat);
  cranium.scale.set(0.95, 1.0, 1.08);
  headGroup.add(cranium);

  // Maxilla / upper jaw contour
  const maxillaGeo = createLatheProfile(
    [
      [0.001, -0.065],
      [0.074, -0.055],
      [0.096, -0.01],
      [0.085, 0.04],
      [0.001, 0.05],
    ],
    24
  );
  const maxilla = tracker.mesh(maxillaGeo, agedBoneMat);
  maxilla.position.set(0, -0.05, -0.072);
  maxilla.scale.set(0.95, 0.9, 1.05);
  headGroup.add(maxilla);

  // Zygomatic cheekbones
  for (const side of [-1, 1]) {
    const cheekCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.06, -0.025, -0.14),
      new THREE.Vector3(side * 0.132, -0.015, -0.085),
      new THREE.Vector3(side * 0.122, 0.005, -0.005),
    ]);
    const cheek = tracker.mesh(
      createTaperedTubeGeometry(cheekCurve, {
        tubularSegments: 12,
        radialSegments: 12,
        radiusFn: () => 0.022,
      }),
      agedBoneMat
    );
    headGroup.add(cheek);
  }

  // Mandible (lower jaw) curved arch
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.06, -0.01);
  headGroup.add(jawGroup);

  const jawCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.092, 0.015, -0.02),
    new THREE.Vector3(-0.082, -0.062, -0.095),
    new THREE.Vector3(0.0, -0.075, -0.145),
    new THREE.Vector3(0.082, -0.062, -0.095),
    new THREE.Vector3(0.092, 0.015, -0.02),
  ]);
  const jawMesh = tracker.mesh(
    createTaperedTubeGeometry(jawCurve, {
      tubularSegments: 22,
      radialSegments: 12,
      radiusFn: (t) => 0.02 + Math.sin(t * Math.PI) * 0.01,
    }),
    darkBoneMat
  );
  jawGroup.add(jawMesh);

  // Hollow eye sockets + faint spectral glow pupils
  const socketGeo = new THREE.SphereGeometry(0.044, 18, 14);
  const eyeGlowGeo = new THREE.SphereGeometry(0.018, 14, 12);
  for (const side of [-1, 1]) {
    const socket = tracker.mesh(socketGeo, hollowDarkMat);
    socket.position.set(side * 0.056, 0.024, -0.128);
    socket.scale.set(1.05, 0.88, 0.6);
    headGroup.add(socket);

    const glow = tracker.mesh(eyeGlowGeo, spectralEyeMat);
    glow.position.set(side * 0.056, 0.024, -0.142);
    headGroup.add(glow);
  }

  // Nasal cavity contour
  const nasal = tracker.mesh(new THREE.CapsuleGeometry(0.014, 0.025, 6, 10), hollowDarkMat);
  nasal.position.set(0, -0.024, -0.152);
  headGroup.add(nasal);

  // --- Curved Bone Arms ---
  function buildSkeletonArm(side) {
    const pivot = new THREE.Group();
    pivot.name = side < 0 ? 'leftArmPivot' : 'rightArmPivot';
    pivot.position.set(side * 0.255, 1.25, 0);

    // Rounded iron pauldron + shoulder bone head
    const shoulderHead = tracker.mesh(new THREE.SphereGeometry(0.046, 18, 14), agedBoneMat);
    pivot.add(shoulderHead);

    const pauldronGeo = createLatheProfile(
      [
        [0.001, 0.065],
        [0.068, 0.045],
        [0.096, 0.0],
        [0.082, -0.055],
      ],
      24
    );
    const pauldron = tracker.mesh(pauldronGeo, tatteredIronMat);
    pauldron.position.set(side * 0.012, 0.02, 0);
    pauldron.rotation.z = side * -0.45;
    pivot.add(pauldron);

    // Curved humerus bone
    const humerusCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.02, -0.14, 0.012),
      new THREE.Vector3(side * 0.015, -0.28, -0.005),
    ]);
    const humerus = tracker.mesh(
      createTaperedTubeGeometry(humerusCurve, {
        tubularSegments: 16,
        radialSegments: 14,
        radiusFn: (t) => 0.024 + Math.pow(Math.abs(t - 0.5) * 2, 2.2) * 0.015,
      }),
      agedBoneMat
    );
    pivot.add(humerus);

    const elbow = tracker.mesh(new THREE.SphereGeometry(0.036, 16, 12), darkBoneMat);
    elbow.position.set(side * 0.015, -0.285, -0.005);
    pivot.add(elbow);

    // Curved forearm (radius/ulna silhouette)
    const forearmCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.015, -0.285, -0.005),
      new THREE.Vector3(side * 0.022, -0.42, -0.028),
      new THREE.Vector3(side * 0.012, -0.55, -0.048),
    ]);
    const forearm = tracker.mesh(
      createTaperedTubeGeometry(forearmCurve, {
        tubularSegments: 16,
        radialSegments: 14,
        radiusFn: (t) => 0.021 + Math.pow(Math.abs(t - 0.5) * 2, 2.2) * 0.012,
      }),
      agedBoneMat
    );
    pivot.add(forearm);

    // Skeletal hand
    const handGroup = new THREE.Group();
    handGroup.position.set(side * 0.012, -0.56, -0.052);
    pivot.add(handGroup);

    const palm = tracker.mesh(new THREE.CapsuleGeometry(0.024, 0.04, 8, 14), darkBoneMat);
    palm.scale.set(1.2, 1.0, 0.65);
    handGroup.add(palm);

    return { pivot, handGroup };
  }

  const leftArm = buildSkeletonArm(-1);
  const rightArm = buildSkeletonArm(1);
  root.add(leftArm.pivot);
  root.add(rightArm.pivot);

  const weaponSocket = new THREE.Group();
  weaponSocket.name = 'weaponSocket';
  weaponSocket.position.set(0, -0.03, -0.03);
  rightArm.handGroup.add(weaponSocket);

  // --- Curved Bone Legs ---
  function buildSkeletonLeg(side) {
    const pivot = new THREE.Group();
    pivot.name = side < 0 ? 'leftLegPivot' : 'rightLegPivot';
    pivot.position.set(side * 0.125, 0.72, 0);

    const hipJoint = tracker.mesh(new THREE.SphereGeometry(0.048, 16, 12), darkBoneMat);
    pivot.add(hipJoint);

    const femurCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.012, -0.18, -0.024),
      new THREE.Vector3(0, -0.35, -0.012),
    ]);
    const femur = tracker.mesh(
      createTaperedTubeGeometry(femurCurve, {
        tubularSegments: 16,
        radialSegments: 14,
        radiusFn: (t) => 0.028 + Math.pow(Math.abs(t - 0.5) * 2, 2.2) * 0.018,
      }),
      agedBoneMat
    );
    pivot.add(femur);

    const knee = tracker.mesh(new THREE.SphereGeometry(0.042, 16, 12), darkBoneMat);
    knee.position.set(0, -0.355, -0.012);
    pivot.add(knee);

    const tibiaCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.355, -0.012),
      new THREE.Vector3(0, -0.52, 0.014),
      new THREE.Vector3(0, -0.68, -0.008),
    ]);
    const tibia = tracker.mesh(
      createTaperedTubeGeometry(tibiaCurve, {
        tubularSegments: 16,
        radialSegments: 14,
        radiusFn: (t) => 0.023 + Math.pow(Math.abs(t - 0.5) * 2, 2.2) * 0.014,
      }),
      agedBoneMat
    );
    pivot.add(tibia);

    // Skeletal foot flush at y = 0
    const foot = tracker.mesh(
      createLatheProfile(
        [
          [0.001, -0.036],
          [0.044, -0.03],
          [0.052, -0.004],
          [0.038, 0.024],
          [0.001, 0.034],
        ],
        24
      ),
      darkBoneMat
    );
    foot.position.set(0, -0.684, -0.055);
    foot.scale.set(0.85, 0.9, 1.55);
    pivot.add(foot);

    return pivot;
  }

  const leftLegPivot = buildSkeletonLeg(-1);
  const rightLegPivot = buildSkeletonLeg(1);
  root.add(leftLegPivot);
  root.add(rightLegPivot);

  let animTime = 0;

  function updateAnimation(dt, isMoving = false) {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    animTime += safeDt * (isMoving ? 7.2 : 2.1);

    const alpha = 1 - Math.exp(-10 * safeDt);
    const targetLeg = isMoving ? Math.sin(animTime) * 0.62 : 0;
    const targetArm = isMoving ? -Math.sin(animTime) * 0.56 : Math.sin(animTime) * 0.06;

    leftLegPivot.rotation.x += (targetLeg - leftLegPivot.rotation.x) * alpha;
    rightLegPivot.rotation.x += (-targetLeg - rightLegPivot.rotation.x) * alpha;
    leftArm.pivot.rotation.x += (targetArm - leftArm.pivot.rotation.x) * alpha;
    rightArm.pivot.rotation.x += (-targetArm - rightArm.pivot.rotation.x) * alpha;

    const bob = isMoving ? Math.abs(Math.cos(animTime)) * 0.04 : Math.sin(animTime) * 0.012;
    torsoGroup.position.y += (0.84 + bob - torsoGroup.position.y) * alpha;
    headGroup.position.y += (1.48 + bob - headGroup.position.y) * alpha;
    jawGroup.rotation.x = 0.04 + Math.sin(animTime * 1.4) * 0.045;
  }

  return {
    root,
    torsoGroup,
    headGroup,
    leftArmPivot: leftArm.pivot,
    rightArmPivot: rightArm.pivot,
    leftLegPivot,
    rightLegPivot,
    weaponSocket,
    updateAnimation,
    dispose: () => tracker.dispose(),
  };
}

/**
 * Enemy 2 — Stylized Small Gothic Dragon / Wyvern (createSmallDragonModel).
 * Agile sculpted torso, sinuous TubeGeometry neck & tail, horned head,
 * and articulated membranous wings with continuous flapping updateAnimation(dt).
 */
export function createSmallDragonModel() {
  const tracker = createModelTracker();
  const root = new THREE.Group();
  root.name = 'SmallDragonRoot';

  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 0.85, 0);
  root.add(bodyGroup);

  const scaleMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x100d17,
      roughness: 0.58,
      metalness: 0.22,
      rimColor: 0x8155d8,
      rimPower: 2.3,
      rimIntensity: 0.68,
    })
  );

  const bellyMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x261018,
      roughness: 0.72,
      metalness: 0.1,
      rimColor: 0x9c485c,
      rimPower: 2.7,
      rimIntensity: 0.38,
    })
  );

  const wingMembraneMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x300a18,
      roughness: 0.7,
      metalness: 0.06,
      side: THREE.DoubleSide,
      rimColor: 0xba4868,
      rimPower: 2.2,
      rimIntensity: 0.52,
    })
  );

  const hornMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x121018,
      roughness: 0.38,
      metalness: 0.32,
      rimColor: 0x7b90c4,
      rimPower: 2.4,
      rimIntensity: 0.45,
    })
  );

  const eyeMat = tracker.mat(
    createRimStandardMaterial({
      color: 0xffc454,
      emissive: 0xff540e,
      emissiveIntensity: 3.3,
      roughness: 0.12,
    })
  );

  // Sculpted agile dragon body oriented along -Z
  const torsoGeo = createLatheProfile(
    [
      [0.001, -0.42],
      [0.11, -0.34],
      [0.19, -0.15],
      [0.24, 0.06],
      [0.21, 0.25],
      [0.14, 0.38],
      [0.001, 0.44],
    ],
    28
  );
  const torso = tracker.mesh(torsoGeo, scaleMat);
  torso.rotation.x = Math.PI * 0.5;
  torso.scale.set(0.88, 1.0, 1.06);
  bodyGroup.add(torso);

  // Ridged ventral keel
  const keel = tracker.mesh(new THREE.CapsuleGeometry(0.11, 0.34, 10, 20), bellyMat);
  keel.rotation.x = Math.PI * 0.5;
  keel.position.set(0, -0.12, -0.02);
  keel.scale.set(0.85, 1.0, 0.65);
  bodyGroup.add(keel);

  // Sinuous CatmullRomCurve3 neck sweeping forward and up
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.04, -0.3),
    new THREE.Vector3(0, 0.19, -0.52),
    new THREE.Vector3(0, 0.34, -0.68),
    new THREE.Vector3(0, 0.37, -0.82),
  ]);
  const neckMesh = tracker.mesh(
    createTaperedTubeGeometry(neckCurve, {
      tubularSegments: 24,
      radialSegments: 20,
      radiusFn: (t) => 0.135 * (1 - t * 0.42),
    }),
    scaleMat
  );
  bodyGroup.add(neckMesh);

  // Sculpted horned dragon head
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.37, -0.83);
  bodyGroup.add(headGroup);

  const skullGeo = createLatheProfile(
    [
      [0.001, -0.12],
      [0.105, -0.08],
      [0.115, 0.03],
      [0.078, 0.18],
      [0.045, 0.28],
      [0.001, 0.31],
    ],
    24
  );
  const skull = tracker.mesh(skullGeo, scaleMat);
  skull.rotation.x = -Math.PI * 0.48;
  skull.scale.set(0.88, 1.0, 0.78);
  headGroup.add(skull);

  // Lower jaw
  const jawGeo = createLatheProfile(
    [
      [0.001, -0.04],
      [0.072, 0.01],
      [0.056, 0.14],
      [0.028, 0.23],
      [0.001, 0.25],
    ],
    24
  );
  const jaw = tracker.mesh(jawGeo, bellyMat);
  jaw.rotation.x = -Math.PI * 0.43;
  jaw.position.set(0, -0.055, -0.02);
  jaw.scale.set(0.82, 1.0, 0.55);
  headGroup.add(jaw);

  // Curved swept-back horns + glowing eyes
  for (const side of [-1, 1]) {
    const hornCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.055, 0.055, 0.02),
      new THREE.Vector3(side * 0.12, 0.13, 0.14),
      new THREE.Vector3(side * 0.155, 0.21, 0.28),
    ]);
    const horn = tracker.mesh(
      createTaperedTubeGeometry(hornCurve, {
        tubularSegments: 16,
        radialSegments: 14,
        radiusFn: (t) => 0.032 * (1 - t * 0.85),
      }),
      hornMat
    );
    headGroup.add(horn);

    const eye = tracker.mesh(new THREE.SphereGeometry(0.028, 16, 12), eyeMat);
    eye.position.set(side * 0.076, 0.028, -0.095);
    eye.scale.set(0.75, 0.85, 1.15);
    headGroup.add(eye);
  }

  // Long undulating whip tail with spade tip
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0.34),
    new THREE.Vector3(0, -0.04, 0.72),
    new THREE.Vector3(0, 0.02, 1.12),
    new THREE.Vector3(0, 0.12, 1.48),
  ]);
  const tailGeo = createTaperedTubeGeometry(tailCurve, {
    tubularSegments: 32,
    radialSegments: 18,
    radiusFn: (t) => 0.115 * Math.pow(1 - t, 0.88) + 0.012,
    storeSpineData: true,
  });
  const tailMesh = tracker.mesh(tailGeo, scaleMat);
  bodyGroup.add(tailMesh);

  // Subtle dorsal crest spikes along back
  const spineGeo = createLatheProfile(
    [
      [0.028, 0],
      [0.018, 0.055],
      [0.001, 0.11],
    ],
    24
  );
  for (let i = 0; i < 6; i++) {
    const fin = tracker.mesh(spineGeo, hornMat);
    fin.position.set(0, 0.17 - i * 0.014, -0.22 + i * 0.12);
    fin.rotation.x = -0.35;
    fin.scale.set(0.45, 1.0, 1.2);
    bodyGroup.add(fin);
  }

  // Articulated membranous wings (left & right shoulder pivots)
  function buildSmallWing(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.17, 0.11, -0.12);

    const leadingSpar = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.42, 0.22, -0.14),
      new THREE.Vector3(side * 0.88, 0.34, -0.06),
      new THREE.Vector3(side * 1.24, 0.14, 0.12),
    ]);
    const midSpar = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.42, 0.22, -0.14),
      new THREE.Vector3(side * 0.78, 0.06, 0.22),
      new THREE.Vector3(side * 1.02, -0.12, 0.56),
    ]);
    const innerSpar = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.42, 0.22, -0.14),
      new THREE.Vector3(side * 0.46, -0.02, 0.26),
      new THREE.Vector3(side * 0.44, -0.14, 0.62),
    ]);
    const bodyRootEdge = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.04, -0.05, 0.26),
      new THREE.Vector3(side * 0.02, -0.08, 0.52),
    ]);

    for (const spar of [leadingSpar, midSpar, innerSpar]) {
      const sparMesh = tracker.mesh(
        createTaperedTubeGeometry(spar, {
          tubularSegments: 16,
          radialSegments: 12,
          radiusFn: (t) => 0.028 * (1 - t * 0.68),
        }),
        scaleMat
      );
      pivot.add(sparMesh);
    }

    // Smooth curved wing membranes stretched between spars
    const outerWeb = tracker.mesh(
      createWingMembraneGeometry(leadingSpar, midSpar, { camber: 0.09, scallop: 0.14 }),
      wingMembraneMat
    );
    const midWeb = tracker.mesh(
      createWingMembraneGeometry(midSpar, innerSpar, { camber: 0.07, scallop: 0.14 }),
      wingMembraneMat
    );
    const innerWeb = tracker.mesh(
      createWingMembraneGeometry(innerSpar, bodyRootEdge, { camber: 0.05, scallop: 0.12 }),
      wingMembraneMat
    );
    pivot.add(outerWeb, midWeb, innerWeb);

    return pivot;
  }

  const leftWingPivot = buildSmallWing(-1);
  const rightWingPivot = buildSmallWing(1);
  bodyGroup.add(leftWingPivot, rightWingPivot);

  // Agile tucked hind legs
  for (const side of [-1, 1]) {
    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.15, -0.06, 0.18),
      new THREE.Vector3(side * 0.19, -0.24, 0.12),
      new THREE.Vector3(side * 0.17, -0.4, 0.22),
      new THREE.Vector3(side * 0.16, -0.48, 0.14),
    ]);
    const leg = tracker.mesh(
      createTaperedTubeGeometry(legCurve, {
        tubularSegments: 16,
        radialSegments: 14,
        radiusFn: (t) => 0.058 * (1 - t * 0.58),
      }),
      scaleMat
    );
    bodyGroup.add(leg);
  }

  let flapTime = 0;

  function updateAnimation(dt) {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    flapTime += safeDt * 6.8;

    // Energetic asymmetric wingbeat
    const wave = Math.sin(flapTime) + 0.18 * Math.sin(flapTime * 2.0);
    const flapAngle = wave * 0.68;

    leftWingPivot.rotation.z = -flapAngle;
    rightWingPivot.rotation.z = flapAngle;
    leftWingPivot.rotation.y = Math.cos(flapTime) * 0.12;
    rightWingPivot.rotation.y = -Math.cos(flapTime) * 0.12;

    // Hover lift counter-phase to wing downstroke
    bodyGroup.position.y = 0.85 - Math.cos(flapTime) * 0.11;
    bodyGroup.rotation.x = Math.sin(flapTime) * 0.06;
    headGroup.rotation.x = -Math.sin(flapTime) * 0.05;

    // Sinuous tail wave
    const posAttr = tailGeo.attributes.position;
    const base = tailGeo.userData.basePositions;
    const spineT = tailGeo.userData.spineT;
    for (let i = 0; i < spineT.length; i++) {
      const t = spineT[i];
      const idx = i * 3;
      const w = t * t;
      posAttr.array[idx] = base[idx] + Math.sin(flapTime * 0.85 - t * 4.0) * 0.14 * w;
      posAttr.array[idx + 1] = base[idx + 1] + Math.cos(flapTime - t * 3.2) * 0.09 * w;
      posAttr.array[idx + 2] = base[idx + 2];
    }
    posAttr.needsUpdate = true;
    tailGeo.computeVertexNormals();
  }

  return {
    root,
    bodyGroup,
    headGroup,
    leftWingPivot,
    rightWingPivot,
    updateAnimation,
    dispose: () => tracker.dispose(),
  };
}
