import * as THREE from 'three';

import { createLatheProfile, createRimStandardMaterial } from './models/modelUtils.js';
import { createCatModel } from './models/catModel.js';
import { createSkeletonModel, createSmallDragonModel } from './models/enemiesModels.js';
import {
  createDragonModel,
  createGriffinModel,
  createHorseModel,
  createLionModel,
  createSnakeModel,
} from './models/mountsModels.js';
import {
  createArrowModel,
  createAxeModel,
  createBowModel,
  createShieldModel,
  createSwordModel,
  createWandModel,
} from './models/weaponsModels.js';

// Centralized Stylized Procedural Model Factories
export {
  createCatModel,
  createSkeletonModel,
  createSmallDragonModel,
  createHorseModel,
  createGriffinModel,
  createSnakeModel,
  createLionModel,
  createDragonModel,
  createSwordModel,
  createBowModel,
  createArrowModel,
  createAxeModel,
  createShieldModel,
  createWandModel,
};

/**
 * Player rig factory now delegates directly to the stylized bipedal black cat model.
 */
export function createPlayerRig() {
  return createCatModel();
}

function enableShadow(mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

// Shared procedural geometries & PBR materials for gothic collectible skulls
let sharedSkullAssets = null;

function buildSkullAssetSet() {
  // 1. Smoothly contoured cranial vault (LatheGeometry, 28 radial segs, flatShading: false)
  const craniumGeo = createLatheProfile(
    [
      [0.001, -0.14],
      [0.092, -0.132],
      [0.145, -0.095],
      [0.182, -0.032],
      [0.204, 0.045],
      [0.198, 0.125],
      [0.156, 0.192],
      [0.088, 0.232],
      [0.001, 0.244],
    ],
    28
  );
  craniumGeo.scale(0.95, 1.0, 1.12);

  // 2. Sculpted supraorbital brow ridge arcing smoothly across the forehead
  const browCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.158, 0.042, 0.078),
    new THREE.Vector3(-0.092, 0.072, 0.198),
    new THREE.Vector3(0.0, 0.056, 0.214),
    new THREE.Vector3(0.092, 0.072, 0.198),
    new THREE.Vector3(0.158, 0.042, 0.078),
  ]);
  const browGeo = new THREE.TubeGeometry(browCurve, 26, 0.024, 12, false);

  // 3. Defined zygomatic cheekbone arch (mirrored for left & right sides)
  const cheekCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.048, -0.045, 0.202),
    new THREE.Vector3(0.138, -0.038, 0.172),
    new THREE.Vector3(0.174, -0.032, 0.085),
    new THREE.Vector3(0.152, -0.018, -0.015),
  ]);
  const cheekRightGeo = new THREE.TubeGeometry(cheekCurve, 18, 0.031, 12, false);

  const cheekLeftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.048, -0.045, 0.202),
    new THREE.Vector3(-0.138, -0.038, 0.172),
    new THREE.Vector3(-0.174, -0.032, 0.085),
    new THREE.Vector3(-0.152, -0.018, -0.015),
  ]);
  const cheekLeftGeo = new THREE.TubeGeometry(cheekLeftCurve, 18, 0.031, 12, false);

  // 4. Sculpted upper jaw (maxilla) with organic curve
  const maxillaGeo = createLatheProfile(
    [
      [0.001, -0.086],
      [0.096, -0.084],
      [0.118, -0.048],
      [0.128, 0.008],
      [0.112, 0.048],
      [0.001, 0.062],
    ],
    24
  );
  maxillaGeo.scale(0.96, 1.0, 0.88);

  // 5. Rounded gothic teeth along the maxillary arch
  const toothGeo = new THREE.CapsuleGeometry(0.0145, 0.028, 6, 12);

  // 6. Recessed orbital socket rim & dark cavity
  const socketCavityGeo = new THREE.SphereGeometry(0.056, 18, 14);
  socketCavityGeo.scale(1.06, 0.94, 0.72);

  // 7. Subtle recessed spectral eye glow core (triggers soft Bloom)
  const eyeGlowGeo = new THREE.SphereGeometry(0.025, 14, 12);
  eyeGlowGeo.scale(1.05, 0.88, 0.75);

  // 8. Gothic inverted-teardrop nasal cavity
  const nasalGeo = createLatheProfile(
    [
      [0.001, -0.036],
      [0.022, -0.024],
      [0.026, -0.004],
      [0.014, 0.026],
      [0.001, 0.042],
    ],
    24
  );
  nasalGeo.scale(1.0, 1.0, 0.58);

  // Aged bone / dark ivory PBR material with soft nocturnal Fresnel rim
  const boneMat = createRimStandardMaterial({
    color: 0xc2b69e,
    roughness: 0.64,
    metalness: 0.08,
    emissive: 0x201b14,
    emissiveIntensity: 0.34,
    rimColor: 0xe6dcc8,
    rimPower: 2.35,
    rimIntensity: 0.52,
  });

  // Slightly weathered ivory-ochre accent for brow, cheekbones & maxilla depth
  const boneAccentMat = createRimStandardMaterial({
    color: 0xa4967e,
    roughness: 0.74,
    metalness: 0.06,
    emissive: 0x16120d,
    emissiveIntensity: 0.24,
    rimColor: 0xd6cab2,
    rimPower: 2.5,
    rimIntensity: 0.4,
  });

  // Deep matte dark recess for sockets and nasal aperture
  const cavityMat = new THREE.MeshStandardMaterial({
    color: 0x05060b,
    roughness: 0.95,
    metalness: 0.02,
    flatShading: false,
  });

  // Subtle spectral pale-cyan emissive core inside sockets (clean Bloom read in dark ramparts)
  const eyeGlowMat = new THREE.MeshStandardMaterial({
    color: 0xbef5ff,
    emissive: 0x5eead4,
    emissiveIntensity: 2.15,
    roughness: 0.2,
    metalness: 0.05,
    flatShading: false,
  });

  return {
    geometries: {
      craniumGeo,
      browGeo,
      cheekRightGeo,
      cheekLeftGeo,
      maxillaGeo,
      toothGeo,
      socketCavityGeo,
      eyeGlowGeo,
      nasalGeo,
    },
    materials: {
      boneMat,
      boneAccentMat,
      cavityMat,
      eyeGlowMat,
    },
    dispose() {
      for (const g of Object.values(this.geometries)) g.dispose();
      for (const m of Object.values(this.materials)) m.dispose();
    },
  };
}

function getSharedSkullAssets() {
  if (!sharedSkullAssets) {
    sharedSkullAssets = buildSkullAssetSet();
  }
  return sharedSkullAssets;
}

/**
 * Stylized nocturnal gothic collectible Skull (createSkullModel):
 * - Smooth high-resolution cranium (flatShading: false) in aged bone / dark ivory
 * - Sculpted brow ridge, defined zygomatic cheekbones, inverted-teardrop nasal cavity
 * - Recessed eye sockets with subtle spectral emissive glow for Bloom
 * - Sculpted upper jaw (maxilla) with rounded teeth row
 */
export function createSkullModel({ shared = true } = {}) {
  const assets = shared ? getSharedSkullAssets() : buildSkullAssetSet();
  const { geometries: g, materials: m } = assets;

  const root = new THREE.Group();
  root.name = 'GothicSkullCollectible';

  // Primary cranial vault
  const cranium = enableShadow(new THREE.Mesh(g.craniumGeo, m.boneMat), true, true);
  cranium.position.set(0, 0.04, -0.015);
  root.add(cranium);

  // Supraorbital brow ridge
  const brow = enableShadow(new THREE.Mesh(g.browGeo, m.boneAccentMat), true, true);
  root.add(brow);

  // Prominent cheekbones (left & right zygomatic arches)
  const cheekRight = enableShadow(new THREE.Mesh(g.cheekRightGeo, m.boneAccentMat), true, true);
  root.add(cheekRight);

  const cheekLeft = enableShadow(new THREE.Mesh(g.cheekLeftGeo, m.boneAccentMat), true, true);
  root.add(cheekLeft);

  // Sculpted upper jaw (maxilla)
  const maxilla = enableShadow(new THREE.Mesh(g.maxillaGeo, m.boneMat), true, true);
  maxilla.position.set(0, -0.105, 0.088);
  root.add(maxilla);

  // Upper teeth arc (6 distinct sculpted bone teeth)
  const toothCount = 6;
  for (let i = 0; i < toothCount; i++) {
    const frac = i / (toothCount - 1) - 0.5;
    const angle = frac * Math.PI * 0.62;
    const radiusX = 0.094;
    const radiusZ = 0.082;
    const tooth = enableShadow(new THREE.Mesh(g.toothGeo, m.boneMat), true, true);
    tooth.position.set(
      Math.sin(angle) * radiusX,
      -0.198 + Math.abs(frac) * 0.014,
      0.108 + Math.cos(angle) * radiusZ
    );
    tooth.rotation.y = angle;
    tooth.rotation.x = 0.08;
    root.add(tooth);
  }

  // Recessed eye sockets + subtle recessed emissive Bloom cores
  for (const side of [-1, 1]) {
    const cavity = new THREE.Mesh(g.socketCavityGeo, m.cavityMat);
    cavity.position.set(side * 0.076, 0.012, 0.172);
    cavity.rotation.y = side * 0.24;
    cavity.rotation.z = -side * 0.12;
    root.add(cavity);

    const glow = new THREE.Mesh(g.eyeGlowGeo, m.eyeGlowMat);
    glow.position.set(side * 0.075, 0.012, 0.198);
    root.add(glow);
  }

  // Recessed nasal aperture
  const nasal = new THREE.Mesh(g.nasalGeo, m.cavityMat);
  nasal.position.set(0, -0.052, 0.194);
  nasal.rotation.x = -0.12;
  root.add(nasal);

  // Balanced collectible scale so the gothic skull reads crisply while floating & spinning
  root.scale.setScalar(1.22);

  return {
    root,
    dispose() {
      if (!shared) {
        assets.dispose();
      }
    },
  };
}

// Shared static geometries for gothic architectural props
let sharedPropGeos = null;

function getSharedPropGeos() {
  if (sharedPropGeos) return sharedPropGeos;

  sharedPropGeos = {
    torchPlate: new THREE.BoxGeometry(0.14, 0.36, 0.06),
    torchArm: new THREE.BoxGeometry(0.06, 0.06, 0.32),
    torchShaft: new THREE.CylinderGeometry(0.042, 0.028, 0.56, 7),
    torchCage: new THREE.CylinderGeometry(0.11, 0.06, 0.2, 6, 1, true),
    torchFlameCore: new THREE.ConeGeometry(0.065, 0.22, 7),
    torchFlameOuter: new THREE.ConeGeometry(0.11, 0.32, 7),
    brazierBase: new THREE.CylinderGeometry(0.46, 0.58, 0.42, 8),
    brazierShaft: new THREE.CylinderGeometry(0.28, 0.38, 0.72, 8),
    brazierBowl: new THREE.CylinderGeometry(0.5, 0.24, 0.32, 8),
    brazierRing: new THREE.TorusGeometry(0.48, 0.035, 6, 12),
    brazierCrystal: new THREE.OctahedronGeometry(0.22, 0),
    finialSpike: new THREE.ConeGeometry(0.06, 0.9, 6),
    finialCross: new THREE.BoxGeometry(0.42, 0.06, 0.06),
  };

  return sharedPropGeos;
}

/**
 * Multi-part wrought-iron gothic torch mounted on rampart posts or walls.
 */
export function createWallTorch(materials, phaseOffset = 0) {
  const geos = getSharedPropGeos();
  const group = new THREE.Group();

  const plate = enableShadow(new THREE.Mesh(geos.torchPlate, materials.wroughtIron), true, true);
  group.add(plate);

  const arm = enableShadow(new THREE.Mesh(geos.torchArm, materials.wroughtIron), true, false);
  arm.position.set(0, -0.02, 0.16);
  group.add(arm);

  const shaft = enableShadow(new THREE.Mesh(geos.torchShaft, materials.darkWood), true, false);
  shaft.position.set(0, 0.12, 0.34);
  shaft.rotation.x = 0.22;
  group.add(shaft);

  const cage = enableShadow(new THREE.Mesh(geos.torchCage, materials.wroughtIron), true, false);
  cage.position.set(0, 0.42, 0.41);
  group.add(cage);

  const flameCore = new THREE.Mesh(geos.torchFlameCore, materials.torchFlameCore);
  flameCore.position.set(0, 0.54, 0.41);
  group.add(flameCore);

  const flameOuter = new THREE.Mesh(geos.torchFlameOuter, materials.torchFlameOuter);
  flameOuter.position.set(0, 0.58, 0.41);
  group.add(flameOuter);

  return {
    group,
    flameCore,
    flameOuter,
    lightLocalPos: new THREE.Vector3(0, 0.72, 0.44),
    phase: phaseOffset,
  };
}

/**
 * Diegetic gothic checkpoint brazier — ignites with luminous moonfire when activated.
 */
export function createCheckpointBrazier(materials) {
  const geos = getSharedPropGeos();
  const group = new THREE.Group();

  const base = enableShadow(new THREE.Mesh(geos.brazierBase, materials.gothicTrim));
  base.position.y = 0.21;
  group.add(base);

  const shaft = enableShadow(new THREE.Mesh(geos.brazierShaft, materials.gothicStone));
  shaft.position.y = 0.76;
  group.add(shaft);

  const bowl = enableShadow(new THREE.Mesh(geos.brazierBowl, materials.wroughtIron));
  bowl.position.y = 1.24;
  group.add(bowl);

  const ring = enableShadow(new THREE.Mesh(geos.brazierRing, materials.wroughtIron));
  ring.rotation.x = Math.PI * 0.5;
  ring.position.y = 1.38;
  group.add(ring);

  const crystal = new THREE.Mesh(geos.brazierCrystal, materials.checkpointCrystalIdle);
  crystal.position.y = 1.64;
  group.add(crystal);

  let activated = false;

  function setActivated(isActive) {
    if (activated === isActive) return;
    activated = isActive;
    crystal.material = isActive
      ? materials.checkpointCrystalActive
      : materials.checkpointCrystalIdle;
  }

  return {
    group,
    crystal,
    setActivated,
    isActivated: () => activated,
  };
}

/**
 * Pointed gothic stone archway spanning across ramparts and galleries.
 */
export function createGothicArch(materials, spanWidth = 5.6, archHeight = 5.2, geometriesToDispose = []) {
  const group = new THREE.Group();
  const halfSpan = spanWidth * 0.5;
  const pillarW = 0.72;
  const pillarH = archHeight * 0.64;

  const track = (g) => {
    geometriesToDispose.push(g);
    return g;
  };

  const pillarGeo = track(new THREE.BoxGeometry(pillarW, pillarH, 0.92));
  const capGeo = track(new THREE.BoxGeometry(pillarW + 0.24, 0.28, 1.14));
  const plinthGeo = track(new THREE.BoxGeometry(pillarW + 0.26, 0.42, 1.16));

  for (const side of [-1, 1]) {
    const x = side * (halfSpan - pillarW * 0.35);

    const plinth = enableShadow(new THREE.Mesh(plinthGeo, materials.gothicTrim));
    plinth.position.set(x, 0.21, 0);
    group.add(plinth);

    const pillar = enableShadow(new THREE.Mesh(pillarGeo, materials.gothicStone));
    pillar.position.set(x, pillarH * 0.5, 0);
    group.add(pillar);

    const cap = enableShadow(new THREE.Mesh(capGeo, materials.gothicTrim));
    cap.position.set(x, pillarH + 0.14, 0);
    group.add(cap);
  }

  const ribLen = Math.hypot(halfSpan * 0.96, archHeight - pillarH);
  const ribAngle = Math.atan2(archHeight - pillarH, halfSpan * 0.96);
  const ribGeo = track(new THREE.BoxGeometry(ribLen, 0.54, 0.82));

  const leftRib = enableShadow(new THREE.Mesh(ribGeo, materials.gothicTrim));
  leftRib.position.set(-halfSpan * 0.46, pillarH + (archHeight - pillarH) * 0.52, 0);
  leftRib.rotation.z = ribAngle;
  group.add(leftRib);

  const rightRib = enableShadow(new THREE.Mesh(ribGeo, materials.gothicTrim));
  rightRib.position.set(halfSpan * 0.46, pillarH + (archHeight - pillarH) * 0.52, 0);
  rightRib.rotation.z = -ribAngle;
  group.add(rightRib);

  const keystone = enableShadow(
    new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.86, 0.98)), materials.gothicTrim)
  );
  keystone.position.set(0, archHeight + 0.12, 0);
  group.add(keystone);

  const tieRod = enableShadow(
    new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.035, 0.035, spanWidth - 0.8, 6)),
      materials.wroughtIron
    ),
    false,
    false
  );
  tieRod.rotation.z = Math.PI * 0.5;
  tieRod.position.set(0, pillarH + 0.16, 0);
  group.add(tieRod);

  return group;
}

/**
 * Multi-part octagonal gothic watchtower flanking the ramparts.
 */
export function createWatchtower(
  materials,
  { radius = 2.6, height = 13.5, withSpire = true } = {},
  geometriesToDispose = []
) {
  const group = new THREE.Group();
  const geos = getSharedPropGeos();
  const track = (g) => {
    geometriesToDispose.push(g);
    return g;
  };

  const shaft = enableShadow(
    new THREE.Mesh(track(new THREE.CylinderGeometry(radius, radius * 1.12, height, 8)), materials.gothicStone)
  );
  shaft.position.y = height * 0.5;
  group.add(shaft);

  const cornice = enableShadow(
    new THREE.Mesh(
      track(new THREE.CylinderGeometry(radius * 1.18, radius * 1.02, 0.85, 8)),
      materials.gothicTrim
    )
  );
  cornice.position.y = height + 0.35;
  group.add(cornice);

  const merlonGeo = track(new THREE.BoxGeometry(0.75, 0.95, 0.48));
  const crownRadius = radius * 1.06;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const merlon = enableShadow(new THREE.Mesh(merlonGeo, materials.gothicTrim));
    merlon.position.set(Math.cos(a) * crownRadius, height + 1.18, Math.sin(a) * crownRadius);
    merlon.rotation.y = -a + Math.PI * 0.5;
    group.add(merlon);
  }

  if (withSpire) {
    const spireH = radius * 2.45;
    const spire = enableShadow(
      new THREE.Mesh(track(new THREE.ConeGeometry(radius * 1.08, spireH, 8)), materials.darkWood)
    );
    spire.position.y = height + 0.8 + spireH * 0.5;
    group.add(spire);

    const finial = new THREE.Mesh(geos.finialSpike, materials.wroughtIron);
    finial.position.y = height + 0.8 + spireH + 0.38;
    group.add(finial);

    const cross = new THREE.Mesh(geos.finialCross, materials.wroughtIron);
    cross.position.y = height + 0.8 + spireH + 0.48;
    group.add(cross);
  }

  return group;
}

export function disposeSharedPropGeos() {
  if (sharedPropGeos) {
    for (const geo of Object.values(sharedPropGeos)) {
      geo.dispose();
    }
    sharedPropGeos = null;
  }
  if (sharedSkullAssets) {
    sharedSkullAssets.dispose();
    sharedSkullAssets = null;
  }
}
