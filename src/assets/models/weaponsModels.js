import * as THREE from 'three';
import {
  createLatheProfile,
  createModelTracker,
  createRimStandardMaterial,
  createTaperedTubeGeometry,
} from './modelUtils.js';

/**
 * Weapon 1 — Refined Stylized Gothic Longsword (createSwordModel).
 * Origin (0,0,0) sits cleanly at the center of the wrapped grip for weaponSocket:
 *   - Blade extends straight forward along -Z with vertical cutting edges (±Y)
 *   - Pointed gothic arched crossguard aligns coplanar with the cutting edges (±Y)
 *   - Faceted steel pommel counterweights at +Z
 */
export function createSwordModel() {
  const tracker = createModelTracker();
  const root = new THREE.Group();
  root.name = 'GothicSwordRoot';

  const steelBladeMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x9aa8bf,
      roughness: 0.2,
      metalness: 0.94,
      rimColor: 0xcce2ff,
      rimPower: 1.9,
      rimIntensity: 0.68,
    })
  );

  const blackenedIronMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x1a1f2b,
      roughness: 0.3,
      metalness: 0.9,
      rimColor: 0x82a6e8,
      rimPower: 2.2,
      rimIntensity: 0.56,
    })
  );

  const gripLeatherMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x261118,
      roughness: 0.78,
      metalness: 0.06,
      rimColor: 0x6b3a4a,
      rimPower: 2.6,
      rimIntensity: 0.32,
    })
  );

  const gemAccentMat = tracker.mat(
    createRimStandardMaterial({
      color: 0xb692ff,
      emissive: 0x7c3aed,
      emissiveIntensity: 2.4,
      roughness: 0.12,
      metalness: 0.2,
    })
  );

  // Ribbed ergonomic wrapped leather grip centered at (0,0,0) along Z (+0.12 to -0.10)
  const gripGeo = createLatheProfile(
    [
      [0.001, -0.115],
      [0.02, -0.1],
      [0.023, -0.065],
      [0.02, -0.03],
      [0.024, 0.005],
      [0.02, 0.04],
      [0.023, 0.075],
      [0.025, 0.11],
      [0.001, 0.125],
    ],
    24
  );
  const grip = tracker.mesh(gripGeo, gripLeatherMat);
  grip.rotation.x = Math.PI * 0.5;
  root.add(grip);

  // Forged metal grip collars
  for (const zPos of [-0.095, 0.098]) {
    const collar = tracker.mesh(new THREE.TorusGeometry(0.025, 0.006, 10, 24), blackenedIronMat);
    collar.position.z = zPos;
    root.add(collar);
  }

  // Sculpted gothic pointed teardrop pommel (+Z end)
  const pommelGeo = createLatheProfile(
    [
      [0.001, 0.0],
      [0.022, 0.014],
      [0.042, 0.048],
      [0.034, 0.088],
      [0.012, 0.126],
      [0.001, 0.142],
    ],
    24
  );
  const pommel = tracker.mesh(pommelGeo, blackenedIronMat);
  pommel.rotation.x = Math.PI * 0.5;
  pommel.position.z = 0.105;
  root.add(pommel);

  // Sharp ornate gothic arched crossguard aligned coplanar with vertical blade edges (±Y)
  const guardCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.22, -0.175),
    new THREE.Vector3(0, -0.105, -0.118),
    new THREE.Vector3(0, 0.0, -0.102),
    new THREE.Vector3(0, 0.105, -0.118),
    new THREE.Vector3(0, 0.22, -0.175),
  ]);
  const guardMesh = tracker.mesh(
    createTaperedTubeGeometry(guardCurve, {
      tubularSegments: 28,
      radialSegments: 16,
      radiusFn: (t) => 0.009 + Math.sin(t * Math.PI) * 0.02,
      scaleX: 0.7,
      scaleY: 1.15,
    }),
    blackenedIronMat
  );
  root.add(guardMesh);

  // Central gothic crossguard medallion & twin glowing arcane rune gems on flat sides (±X)
  const boss = tracker.mesh(new THREE.SphereGeometry(0.035, 20, 16), blackenedIronMat);
  boss.position.set(0, 0, -0.108);
  boss.scale.set(0.84, 1.32, 1.12);
  root.add(boss);

  const gemGeo = new THREE.OctahedronGeometry(0.015, 0);
  for (const side of [-1, 1]) {
    const gem = tracker.mesh(gemGeo, gemAccentMat, { castShadow: false, receiveShadow: false });
    gem.position.set(side * 0.025, 0, -0.108);
    gem.scale.set(0.45, 0.95, 1.35);
    root.add(gem);
  }

  // Straight stylized double-edged gothic blade extending cleanly along -Z (-0.11 to -1.17)
  // Shape built in 2D: X = blade edge width, Y = blade length (0 -> 1.06).
  // Baked rotation: rotateX(-PI/2) puts +Y tip along -Z; rotateZ(+PI/2) aligns edges vertically (±Y).
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.lineTo(0.048, 0.025);
  bladeShape.lineTo(0.043, 0.14);
  bladeShape.lineTo(0.036, 0.84);
  bladeShape.quadraticCurveTo(0.02, 0.98, 0, 1.06);
  bladeShape.quadraticCurveTo(-0.02, 0.98, -0.036, 0.84);
  bladeShape.lineTo(-0.043, 0.14);
  bladeShape.lineTo(-0.048, 0.025);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.006,
    bevelEnabled: true,
    bevelThickness: 0.011,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 16,
  });
  bladeGeo.center();
  bladeGeo.rotateX(-Math.PI * 0.5);
  bladeGeo.rotateZ(Math.PI * 0.5);
  bladeGeo.computeVertexNormals();

  const blade = tracker.mesh(bladeGeo, steelBladeMat);
  blade.position.set(0, 0, -0.64);
  root.add(blade);

  // Recessed dark forged central fuller ridge hugging both flat sides (±X) along -Z
  const fullerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, -0.135),
    new THREE.Vector3(0, 0, -0.84),
  ]);
  const fuller = tracker.mesh(
    createTaperedTubeGeometry(fullerCurve, {
      tubularSegments: 14,
      radialSegments: 12,
      radiusFn: (t) => 0.0145 * (1 - t * 0.6),
      scaleX: 0.55,
      scaleY: 1.15,
    }),
    blackenedIronMat
  );
  root.add(fuller);

  return {
    root,
    dispose: () => tracker.dispose(),
  };
}

/**
 * Weapon 2 — Refined Dark Gothic Recurve Bow (createBowModel).
 * Designed for left-hand offhandSocket:
 *   - Origin (0,0,0) at leather riser grip
 *   - Curved charred-yew limbs extend vertically along Y (-0.64 to +0.64)
 *   - Bowstring sits cleanly on +Z facing back toward the cat's body without clipping
 * Exposes { root, arrowNockSocket, setDrawAmount(amount), dispose() }.
 */
export function createBowModel() {
  const tracker = createModelTracker();
  const root = new THREE.Group();
  root.name = 'GothicBowRoot';

  const darkYewMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x221612,
      roughness: 0.66,
      metalness: 0.08,
      rimColor: 0x85748c,
      rimPower: 2.4,
      rimIntensity: 0.48,
    })
  );

  const forgedTipMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x2c3446,
      roughness: 0.26,
      metalness: 0.9,
      rimColor: 0xb0cbff,
      rimPower: 2.0,
      rimIntensity: 0.55,
    })
  );

  const gripMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x281018,
      roughness: 0.82,
      metalness: 0.06,
    })
  );

  const stringMat = tracker.mat(
    createRimStandardMaterial({
      color: 0xd0d8e8,
      roughness: 0.5,
      metalness: 0.08,
      emissive: 0x5876b0,
      emissiveIntensity: 0.65,
    })
  );

  // Symmetrical gothic double-recurve limbs via CatmullRomCurve3 (limbs arch forward -Z, string on +Z)
  const bowCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.64, 0.145), // lower recurve tip
    new THREE.Vector3(0, -0.5, 0.01),
    new THREE.Vector3(0, -0.3, -0.145),
    new THREE.Vector3(0, -0.11, -0.055),
    new THREE.Vector3(0, 0.0, 0.0), // hand riser grip
    new THREE.Vector3(0, 0.11, -0.055),
    new THREE.Vector3(0, 0.3, -0.145),
    new THREE.Vector3(0, 0.5, 0.01),
    new THREE.Vector3(0, 0.64, 0.145), // upper recurve tip
  ]);

  const limbsGeo = createTaperedTubeGeometry(bowCurve, {
    tubularSegments: 44,
    radialSegments: 16,
    radiusFn: (t) => {
      const distFromCenter = Math.abs(t - 0.5) * 2;
      return 0.026 * (1 - distFromCenter * 0.52);
    },
    scaleX: 0.72,
    scaleY: 1.18,
  });
  const limbs = tracker.mesh(limbsGeo, darkYewMat);
  root.add(limbs);

  // Sculpted leather-wrapped riser grip
  const riserGeo = createLatheProfile(
    [
      [0.001, -0.105],
      [0.026, -0.085],
      [0.03, 0.0],
      [0.026, 0.085],
      [0.001, 0.105],
    ],
    24
  );
  const riser = tracker.mesh(riserGeo, gripMat);
  root.add(riser);

  // Forged blackened-steel gothic limb tips, decorative collars & small front arrow rest
  for (const sign of [-1, 1]) {
    const tipCap = tracker.mesh(
      createLatheProfile(
        [
          [0.001, -0.02],
          [0.019, 0.0],
          [0.014, 0.055],
          [0.001, 0.088],
        ],
        24
      ),
      forgedTipMat
    );
    tipCap.position.set(0, sign * 0.635, 0.145);
    tipCap.rotation.x = sign * 0.74;
    root.add(tipCap);

    const collar = tracker.mesh(new THREE.TorusGeometry(0.025, 0.007, 12, 24), forgedTipMat);
    collar.position.set(0, sign * 0.115, -0.052);
    collar.rotation.x = Math.PI * 0.5;
    root.add(collar);
  }

  // Dynamic 2-segment bowstring meeting at arrowNockSocket on +Z
  const topNock = new THREE.Vector3(0, 0.625, 0.155);
  const botNock = new THREE.Vector3(0, -0.625, 0.155);

  const upperStrGeo = new THREE.CylinderGeometry(0.0038, 0.0038, 1, 8);
  const lowerStrGeo = new THREE.CylinderGeometry(0.0038, 0.0038, 1, 8);
  const upperString = tracker.mesh(upperStrGeo, stringMat, { castShadow: false, receiveShadow: false });
  const lowerString = tracker.mesh(lowerStrGeo, stringMat, { castShadow: false, receiveShadow: false });
  root.add(upperString, lowerString);

  const arrowNockSocket = new THREE.Group();
  arrowNockSocket.name = 'arrowNockSocket';
  root.add(arrowNockSocket);

  const _mid = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  const _nockPos = new THREE.Vector3();

  function positionSegment(mesh, a, b) {
    _mid.addVectors(a, b).multiplyScalar(0.5);
    _dir.subVectors(b, a);
    const len = _dir.length();
    mesh.position.copy(_mid);
    mesh.scale.set(1, Math.max(0.001, len), 1);
    if (len > 1e-6) {
      mesh.quaternion.setFromUnitVectors(_up, _dir.divideScalar(len));
    }
  }

  function setDrawAmount(amount = 0) {
    const t = Math.min(1, Math.max(0, amount));
    _nockPos.set(0, 0, 0.155 + t * 0.42);
    positionSegment(upperString, topNock, _nockPos);
    positionSegment(lowerString, botNock, _nockPos);
    arrowNockSocket.position.copy(_nockPos);
  }

  setDrawAmount(0);

  return {
    root,
    arrowNockSocket,
    setDrawAmount,
    dispose: () => tracker.dispose(),
  };
}

/**
 * Weapon 3 — Detailed Dark Gothic Arrow (createArrowModel).
 * Oriented along -Z (nock at +0.41 Z, dark steel broadhead at -0.44 Z).
 */
export function createArrowModel() {
  const tracker = createModelTracker();
  const root = new THREE.Group();
  root.name = 'GothicArrowRoot';

  const shaftWoodMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x2b1d16,
      roughness: 0.72,
      metalness: 0.05,
    })
  );

  const steelHeadMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x9eb0cc,
      roughness: 0.22,
      metalness: 0.92,
      rimColor: 0xd8eaff,
      rimPower: 2.0,
      rimIntensity: 0.58,
    })
  );

  const featherMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x5c1424,
      roughness: 0.76,
      metalness: 0.04,
      side: THREE.DoubleSide,
      rimColor: 0xb84862,
      rimPower: 2.3,
      rimIntensity: 0.42,
    })
  );

  // Tapered charred wooden shaft
  const shaftGeo = createLatheProfile(
    [
      [0.001, -0.34],
      [0.0085, -0.32],
      [0.0095, 0.0],
      [0.0085, 0.36],
      [0.011, 0.39],
      [0.001, 0.41],
    ],
    24
  );
  const shaft = tracker.mesh(shaftGeo, shaftWoodMat);
  shaft.rotation.x = Math.PI * 0.5;
  root.add(shaft);

  // Forged steel barbed broadhead arrowhead at -Z tip
  const headShape = new THREE.Shape();
  headShape.moveTo(0, 0.14);
  headShape.lineTo(0.032, 0.015);
  headShape.lineTo(0.012, 0.032);
  headShape.lineTo(0.008, 0.0);
  headShape.lineTo(-0.008, 0.0);
  headShape.lineTo(-0.012, 0.032);
  headShape.lineTo(-0.032, 0.015);
  headShape.closePath();

  const headGeo = new THREE.ExtrudeGeometry(headShape, {
    depth: 0.004,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  headGeo.center();
  headGeo.rotateX(-Math.PI * 0.5);
  headGeo.computeVertexNormals();

  const arrowhead = tracker.mesh(headGeo, steelHeadMat);
  arrowhead.position.set(0, 0, -0.39);
  root.add(arrowhead);

  // 3 Curved nocturnal fletching feathers arranged at 120° around shaft tail
  const fletchShape = new THREE.Shape();
  fletchShape.moveTo(0, 0);
  fletchShape.lineTo(0.004, 0.038);
  fletchShape.quadraticCurveTo(0.075, 0.044, 0.14, 0.006);
  fletchShape.lineTo(0.145, 0);
  fletchShape.closePath();

  const fletchGeo = new THREE.ExtrudeGeometry(fletchShape, {
    depth: 0.002,
    bevelEnabled: false,
    curveSegments: 10,
  });
  fletchGeo.computeVertexNormals();

  for (let i = 0; i < 3; i++) {
    const vaneHolder = new THREE.Group();
    vaneHolder.rotation.z = (i / 3) * Math.PI * 2;
    const vane = tracker.mesh(fletchGeo, featherMat);
    vane.rotation.y = Math.PI * 0.5;
    vane.position.set(0, 0.007, 0.36);
    vaneHolder.add(vane);
    root.add(vaneHolder);
  }

  return {
    root,
    dispose: () => tracker.dispose(),
  };
}

/**
 * Weapon 4 — Gothic Battle Axe (createAxeModel).
 * Origin (0,0,0) sits cleanly at the wrapped lower-mid grip for weaponSocket:
 *   - Long charred-wood & iron-reinforced haft extends along -Z (+0.32 to -0.94)
 *   - Wide sculpted crescent battle blade (+Y) & sharp gothic counterweight spike (-Y)
 *   - Top pointed forged spear finial at -Z tip
 */
export function createAxeModel() {
  const tracker = createModelTracker();
  const root = new THREE.Group();
  root.name = 'GothicAxeRoot';

  const charredWoodMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x241712,
      roughness: 0.74,
      metalness: 0.06,
      rimColor: 0x6e5b68,
      rimPower: 2.6,
      rimIntensity: 0.36,
    })
  );

  const blackenedIronMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x1c212e,
      roughness: 0.32,
      metalness: 0.9,
      rimColor: 0x86a8ea,
      rimPower: 2.15,
      rimIntensity: 0.58,
    })
  );

  const honedSteelMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x8d9cb5,
      roughness: 0.22,
      metalness: 0.94,
      rimColor: 0xcce2ff,
      rimPower: 1.9,
      rimIntensity: 0.66,
    })
  );

  const gripWrapMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x291118,
      roughness: 0.82,
      metalness: 0.05,
    })
  );

  // Long sculpted wooden haft oriented along Z (from +0.30 pommel to -0.90 head)
  const haftGeo = createLatheProfile(
    [
      [0.001, -0.92],
      [0.025, -0.88],
      [0.024, -0.58],
      [0.021, -0.2],
      [0.024, 0.0],
      [0.021, 0.22],
      [0.026, 0.3],
      [0.001, 0.32],
    ],
    24
  );
  const haft = tracker.mesh(haftGeo, charredWoodMat);
  haft.rotation.x = Math.PI * 0.5;
  root.add(haft);

  // Ribbed leather hand grip centered around (0,0,0)
  const gripGeo = createLatheProfile(
    [
      [0.023, -0.14],
      [0.027, -0.09],
      [0.024, -0.03],
      [0.027, 0.03],
      [0.024, 0.09],
      [0.027, 0.14],
    ],
    24
  );
  const grip = tracker.mesh(gripGeo, gripWrapMat);
  grip.rotation.x = Math.PI * 0.5;
  root.add(grip);

  // Forged iron pommel spike (+Z butt) and reinforcement bands along haft
  const pommelGeo = createLatheProfile(
    [
      [0.001, 0.0],
      [0.028, 0.015],
      [0.034, 0.042],
      [0.016, 0.09],
      [0.001, 0.128],
    ],
    24
  );
  const pommel = tracker.mesh(pommelGeo, blackenedIronMat);
  pommel.rotation.x = Math.PI * 0.5;
  pommel.position.z = 0.295;
  root.add(pommel);

  for (const zBand of [-0.145, 0.145, -0.56, -0.87]) {
    const band = tracker.mesh(new THREE.TorusGeometry(0.028, 0.0075, 10, 24), blackenedIronMat);
    band.position.z = zBand;
    root.add(band);
  }

  // Heavy forged eye/collar housing the axe head around z = -0.74
  const headCollarGeo = createLatheProfile(
    [
      [0.028, -0.12],
      [0.044, -0.075],
      [0.048, 0.0],
      [0.044, 0.075],
      [0.028, 0.12],
    ],
    24
  );
  const headCollar = tracker.mesh(headCollarGeo, blackenedIronMat);
  headCollar.rotation.x = Math.PI * 0.5;
  headCollar.position.z = -0.74;
  headCollar.scale.set(0.88, 1.0, 1.38);
  root.add(headCollar);

  // Sculpted gothic curved crescent broad battle blade (+Y) & barbed counterweight beak (-Y)
  // Shape 2D: X = offset along haft (+X -> -Z after rotateY(+PI/2)), Y = vertical blade reach
  const mainBladeShape = new THREE.Shape();
  mainBladeShape.moveTo(-0.08, 0.025);
  mainBladeShape.quadraticCurveTo(-0.14, 0.16, -0.24, 0.25); // lower beard hook
  mainBladeShape.quadraticCurveTo(-0.04, 0.36, 0.24, 0.31); // wide sweeping crescent edge
  mainBladeShape.quadraticCurveTo(0.14, 0.17, 0.095, 0.025); // upper throat
  mainBladeShape.closePath();

  const mainBladeGeo = new THREE.ExtrudeGeometry(mainBladeShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.009,
    bevelSegments: 3,
    curveSegments: 18,
  });
  mainBladeGeo.translate(0, 0, -0.004);
  mainBladeGeo.rotateY(Math.PI * 0.5);
  mainBladeGeo.computeVertexNormals();

  const mainBlade = tracker.mesh(mainBladeGeo, honedSteelMat);
  mainBlade.position.set(0, 0, -0.74);
  root.add(mainBlade);

  // Sharp gothic counterweight pick/fluke on opposite side (-Y)
  const backFlukeShape = new THREE.Shape();
  backFlukeShape.moveTo(-0.06, -0.025);
  backFlukeShape.quadraticCurveTo(-0.1, -0.11, -0.14, -0.2);
  backFlukeShape.quadraticCurveTo(-0.01, -0.17, 0.075, -0.025);
  backFlukeShape.closePath();

  const backFlukeGeo = new THREE.ExtrudeGeometry(backFlukeShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.007,
    bevelSegments: 2,
    curveSegments: 14,
  });
  backFlukeGeo.translate(0, 0, -0.004);
  backFlukeGeo.rotateY(Math.PI * 0.5);
  backFlukeGeo.computeVertexNormals();

  const backFluke = tracker.mesh(backFlukeGeo, blackenedIronMat);
  backFluke.position.set(0, 0, -0.74);
  root.add(backFluke);

  // Decorative forged gothic scroll ridge along axe cheek (both sides ±X)
  for (const side of [-1, 1]) {
    const cheekCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.022, 0.04, -0.68),
      new THREE.Vector3(side * 0.024, 0.14, -0.75),
      new THREE.Vector3(side * 0.02, 0.04, -0.82),
    ]);
    const cheekRib = tracker.mesh(
      createTaperedTubeGeometry(cheekCurve, {
        tubularSegments: 14,
        radialSegments: 10,
        radiusFn: (t) => 0.009 * (1 - Math.abs(t - 0.5) * 0.6),
      }),
      blackenedIronMat
    );
    root.add(cheekRib);
  }

  // Pointed gothic spear finial crowning the tip (-Z)
  const finialGeo = createLatheProfile(
    [
      [0.001, 0.0],
      [0.028, 0.02],
      [0.018, 0.08],
      [0.009, 0.16],
      [0.001, 0.21],
    ],
    24
  );
  const finial = tracker.mesh(finialGeo, honedSteelMat);
  finial.rotation.x = -Math.PI * 0.5;
  finial.position.z = -0.88;
  root.add(finial);

  return {
    root,
    dispose: () => tracker.dispose(),
  };
}

/**
 * Weapon 5 — Gothic Pointed Heraldic Shield (createShieldModel).
 * Designed for left-hand offhandSocket:
 *   - Origin (0,0,0) sits cleanly at the inner forearm/paw grip straps
 *   - Pointed armored kite face guards defensively forward (-Z) with outward clearance
 *   - Features riveted forged steel rim, central gothic cross relief & domed boss
 */
export function createShieldModel() {
  const tracker = createModelTracker();
  const root = new THREE.Group();
  root.name = 'GothicShieldRoot';

  const shieldPlateMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x161a24,
      roughness: 0.42,
      metalness: 0.78,
      rimColor: 0x7398de,
      rimPower: 2.3,
      rimIntensity: 0.56,
    })
  );

  const forgedRimMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x3b4459,
      roughness: 0.26,
      metalness: 0.92,
      rimColor: 0xb8d2ff,
      rimPower: 2.0,
      rimIntensity: 0.6,
    })
  );

  const accentInlayMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x4a1626,
      roughness: 0.58,
      metalness: 0.24,
      rimColor: 0x99425a,
      rimPower: 2.5,
      rimIntensity: 0.42,
    })
  );

  const strapLeatherMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x1d1216,
      roughness: 0.84,
      metalness: 0.05,
    })
  );

  // Slight defensive offset group so shield clears left forearm & faces forward (-Z)
  const body = new THREE.Group();
  body.position.set(-0.045, 0.03, -0.055);
  root.add(body);

  // Pointed gothic kite shield silhouette
  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(0, -0.39); // sharp gothic bottom point
  shieldShape.quadraticCurveTo(0.19, -0.22, 0.245, 0.06);
  shieldShape.quadraticCurveTo(0.255, 0.24, 0.215, 0.31);
  shieldShape.quadraticCurveTo(0.1, 0.36, 0, 0.345); // subtle gothic peaked top arch
  shieldShape.quadraticCurveTo(-0.1, 0.36, -0.215, 0.31);
  shieldShape.quadraticCurveTo(-0.255, 0.24, -0.245, 0.06);
  shieldShape.quadraticCurveTo(-0.19, -0.22, 0, -0.39);
  shieldShape.closePath();

  const plateGeo = new THREE.ExtrudeGeometry(shieldShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 20,
  });
  plateGeo.translate(0, 0, -0.011);
  plateGeo.computeVertexNormals();
  const plateMesh = tracker.mesh(plateGeo, shieldPlateMat);
  body.add(plateMesh);

  // Deep oxblood-enamel recessed heraldic field inset on front face (-Z)
  const insetShape = new THREE.Shape();
  insetShape.moveTo(0, -0.31);
  insetShape.quadraticCurveTo(0.145, -0.17, 0.19, 0.05);
  insetShape.quadraticCurveTo(0.195, 0.2, 0.165, 0.255);
  insetShape.quadraticCurveTo(0.08, 0.295, 0, 0.285);
  insetShape.quadraticCurveTo(-0.08, 0.295, -0.165, 0.255);
  insetShape.quadraticCurveTo(-0.195, 0.2, -0.19, 0.05);
  insetShape.quadraticCurveTo(-0.145, -0.17, 0, -0.31);
  insetShape.closePath();

  const insetGeo = new THREE.ExtrudeGeometry(insetShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 16,
  });
  insetGeo.computeVertexNormals();
  const insetMesh = tracker.mesh(insetGeo, accentInlayMat);
  insetMesh.position.z = -0.025;
  body.add(insetMesh);

  // Raised riveted forged-metal border tracing the shield's perimeter
  const rimPts2D = shieldShape.getSpacedPoints(36);
  const rimPts3D = rimPts2D.map((p) => new THREE.Vector3(p.x, p.y, -0.018));
  const rimCurve = new THREE.CatmullRomCurve3(rimPts3D, true);
  const rimGeo = new THREE.TubeGeometry(rimCurve, 56, 0.016, 12, true);
  const rimMesh = tracker.mesh(rimGeo, forgedRimMat);
  body.add(rimMesh);

  // Forged perimeter rivets around front border
  const rivetGeo = new THREE.SphereGeometry(0.011, 10, 8);
  const rivetCount = 12;
  for (let i = 0; i < rivetCount; i++) {
    const pt = rimCurve.getPointAt(i / rivetCount);
    const rivet = tracker.mesh(rivetGeo, forgedRimMat);
    rivet.position.set(pt.x * 0.96, pt.y * 0.96, -0.032);
    body.add(rivet);
  }

  // Raised gothic pointed cross relief ribs spanning the front face (-Z)
  const vRibCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.34, -0.028),
    new THREE.Vector3(0, 0.02, -0.044),
    new THREE.Vector3(0, 0.31, -0.028),
  ]);
  const vRib = tracker.mesh(
    createTaperedTubeGeometry(vRibCurve, {
      tubularSegments: 16,
      radialSegments: 12,
      radiusFn: (t) => 0.013 + Math.sin(t * Math.PI) * 0.009,
    }),
    forgedRimMat
  );
  body.add(vRib);

  const hRibCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.21, 0.08, -0.028),
    new THREE.Vector3(0, 0.08, -0.044),
    new THREE.Vector3(0.21, 0.08, -0.028),
  ]);
  const hRib = tracker.mesh(
    createTaperedTubeGeometry(hRibCurve, {
      tubularSegments: 16,
      radialSegments: 12,
      radiusFn: (t) => 0.012 + Math.sin(t * Math.PI) * 0.008,
    }),
    forgedRimMat
  );
  body.add(hRib);

  // Central sculpted domed gothic shield boss (umbo) on front (-Z)
  const bossGeo = createLatheProfile(
    [
      [0.082, 0.0],
      [0.072, 0.018],
      [0.046, 0.044],
      [0.016, 0.068],
      [0.001, 0.078],
    ],
    24
  );
  const boss = tracker.mesh(bossGeo, forgedRimMat);
  boss.rotation.x = -Math.PI * 0.5;
  boss.position.set(0, 0.06, -0.024);
  body.add(boss);

  // Inner dark-leather forearm strap & hand grip handle on back (+Z)
  for (const yStrap of [-0.08, 0.14]) {
    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.075, yStrap, 0.02),
      new THREE.Vector3(0, yStrap, 0.072),
      new THREE.Vector3(0.075, yStrap, 0.02),
    ]);
    const strap = tracker.mesh(
      createTaperedTubeGeometry(strapCurve, {
        tubularSegments: 14,
        radialSegments: 10,
        radiusFn: () => 0.013,
        scaleX: 0.7,
        scaleY: 1.4,
      }),
      strapLeatherMat
    );
    body.add(strap);
  }

  return {
    root,
    dispose: () => tracker.dispose(),
  };
}

/**
 * Weapon 6 — Gothic Arcane Magic Wand (createWandModel).
 * Origin (0,0,0) sits cleanly at the hand grip for weaponSocket:
 *   - Twisted dark-wood / obsidian rod extends forward along -Z (+0.14 to -0.72)
 *   - Intertwined forged dark-silver filigree rings & 3-prong gothic crown cradle
 *   - Floating glowing emissive arcane crystal + subtle halo ring at tip (Bloom)
 * Exposes { root, crystalMesh, haloRing, updateAnimation(dt), dispose() }.
 */
export function createWandModel() {
  const tracker = createModelTracker();
  const root = new THREE.Group();
  root.name = 'GothicWandRoot';

  const obsidianWoodMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x16121c,
      roughness: 0.56,
      metalness: 0.22,
      rimColor: 0x8f6de8,
      rimPower: 2.3,
      rimIntensity: 0.58,
    })
  );

  const forgedSilverMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x3b445c,
      roughness: 0.24,
      metalness: 0.92,
      rimColor: 0xbcd4ff,
      rimPower: 2.0,
      rimIntensity: 0.62,
    })
  );

  const arcaneCrystalMat = tracker.mat(
    createRimStandardMaterial({
      color: 0xd8b4fe,
      emissive: 0x9333ea,
      emissiveIntensity: 2.85,
      roughness: 0.08,
      metalness: 0.15,
    })
  );

  const arcaneHaloMat = tracker.mat(
    createRimStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.2,
      roughness: 0.14,
      metalness: 0.2,
    })
  );

  // Twisted organic dark-wood / obsidian wand core spiraling gently forward along -Z
  const rodPts = [];
  const rodSamples = 18;
  for (let i = 0; i <= rodSamples; i++) {
    const t = i / rodSamples;
    const z = 0.14 - t * 0.84;
    const twist = t * Math.PI * 3.0;
    const wobble = Math.sin(t * Math.PI) * 0.011;
    rodPts.push(new THREE.Vector3(Math.cos(twist) * wobble, Math.sin(twist) * wobble, z));
  }
  const rodCurve = new THREE.CatmullRomCurve3(rodPts);
  const rodMesh = tracker.mesh(
    createTaperedTubeGeometry(rodCurve, {
      tubularSegments: 36,
      radialSegments: 16,
      radiusFn: (t) => 0.023 * (1 - t * 0.48) + Math.sin(t * Math.PI * 6) * 0.0022,
    }),
    obsidianWoodMat
  );
  root.add(rodMesh);

  // Intertwined forged metallic helix filament spiraling around the upper wand shaft
  const vinePts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const z = -0.06 - t * 0.62;
    const a = t * Math.PI * 5.0;
    const r = (0.025 - t * 0.008);
    vinePts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, z));
  }
  const vineCurve = new THREE.CatmullRomCurve3(vinePts);
  const vineMesh = tracker.mesh(
    createTaperedTubeGeometry(vineCurve, {
      tubularSegments: 32,
      radialSegments: 10,
      radiusFn: (t) => 0.0055 * (1 - t * 0.35),
    }),
    forgedSilverMat
  );
  root.add(vineMesh);

  // Sculpted gothic pommel cap (+Z) & forged metallic grip rings
  const pommelGeo = createLatheProfile(
    [
      [0.001, 0.0],
      [0.022, 0.016],
      [0.028, 0.042],
      [0.014, 0.072],
      [0.001, 0.09],
    ],
    24
  );
  const pommel = tracker.mesh(pommelGeo, forgedSilverMat);
  pommel.rotation.x = Math.PI * 0.5;
  pommel.position.z = 0.135;
  root.add(pommel);

  for (const [zRing, rad] of [
    [0.06, 0.025],
    [-0.08, 0.024],
    [-0.36, 0.021],
    [-0.66, 0.02],
  ]) {
    const ring = tracker.mesh(new THREE.TorusGeometry(rad, 0.006, 10, 24), forgedSilverMat);
    ring.position.z = zRing;
    root.add(ring);
  }

  // 3-prong curved gothic metal crown cradle framing the floating arcane crystal
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const prongCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ca * 0.016, sa * 0.016, -0.66),
      new THREE.Vector3(ca * 0.068, sa * 0.068, -0.74),
      new THREE.Vector3(ca * 0.054, sa * 0.054, -0.83),
      new THREE.Vector3(ca * 0.032, sa * 0.032, -0.87),
    ]);
    const prong = tracker.mesh(
      createTaperedTubeGeometry(prongCurve, {
        tubularSegments: 16,
        radialSegments: 10,
        radiusFn: (t) => 0.01 * (1 - t * 0.68),
      }),
      forgedSilverMat
    );
    root.add(prong);
  }

  // Floating glowing arcane crystal + delicate orbiting rune halo (UnrealBloomPass highlight)
  const crystalAnchor = new THREE.Group();
  crystalAnchor.position.set(0, 0, -0.81);
  root.add(crystalAnchor);

  const crystalGeo = createLatheProfile(
    [
      [0.001, -0.082],
      [0.038, -0.012],
      [0.044, 0.01],
      [0.028, 0.046],
      [0.001, 0.088],
    ],
    24
  );
  const crystalMesh = tracker.mesh(crystalGeo, arcaneCrystalMat, {
    castShadow: false,
    receiveShadow: false,
  });
  crystalMesh.rotation.x = Math.PI * 0.5;
  crystalAnchor.add(crystalMesh);

  const haloRing = tracker.mesh(
    new THREE.TorusGeometry(0.072, 0.0045, 10, 28),
    arcaneHaloMat,
    { castShadow: false, receiveShadow: false }
  );
  haloRing.rotation.set(0.65, 0.35, 0);
  crystalAnchor.add(haloRing);

  let animTime = 0;

  function updateAnimation(dt) {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    animTime += safeDt;
    crystalAnchor.position.z = -0.81 + Math.sin(animTime * 3.4) * 0.016;
    crystalMesh.rotation.y = animTime * 2.2;
    crystalMesh.rotation.z = Math.sin(animTime * 1.8) * 0.16;
    haloRing.rotation.z = animTime * 2.6;
    haloRing.rotation.x = 0.65 + Math.cos(animTime * 1.9) * 0.25;
  }

  return {
    root,
    crystalMesh,
    haloRing,
    updateAnimation,
    dispose: () => tracker.dispose(),
  };
}
