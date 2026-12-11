import * as THREE from 'three';

/**
 * Creates a MeshStandardMaterial (flatShading: false) with an optional subtle
 * view-dependent Fresnel rim light injected via onBeforeCompile so dark gothic
 * silhouettes cut crisply against the nocturnal environment.
 */
export function createRimStandardMaterial({
  color = 0x181c28,
  roughness = 0.82,
  metalness = 0.06,
  emissive = 0x000000,
  emissiveIntensity = 1.0,
  side = THREE.FrontSide,
  rimColor = null,
  rimPower = 2.6,
  rimIntensity = 0.55,
  map = null,
  normalMap = null,
  roughnessMap = null,
  normalScale = null,
} = {}) {
  const matOptions = {
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
    side,
    flatShading: false,
  };

  if (map) matOptions.map = map;
  if (normalMap) matOptions.normalMap = normalMap;
  if (roughnessMap) matOptions.roughnessMap = roughnessMap;
  if (normalScale) matOptions.normalScale = normalScale;

  const material = new THREE.MeshStandardMaterial(matOptions);

  if (rimColor !== null && rimIntensity > 0) {
    const rimCol = new THREE.Color(rimColor);
    const cacheKey = `rim_${rimCol.getHexString()}_${rimPower.toFixed(2)}_${rimIntensity.toFixed(2)}`;
    material.customProgramCacheKey = () => cacheKey;

    material.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = { value: rimCol };
      shader.uniforms.uRimPower = { value: rimPower };
      shader.uniforms.uRimIntensity = { value: rimIntensity };

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
uniform vec3 uRimColor;
uniform float uRimPower;
uniform float uRimIntensity;`
      );

      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `vec3 rimViewDir = normalize( vViewPosition );
float rimNdotV = clamp( abs( dot( normalize( normal ), rimViewDir ) ), 0.0, 1.0 );
float rimFactor = pow( 1.0 - rimNdotV, uRimPower );
outgoingLight += uRimColor * ( rimFactor * uRimIntensity );
#include <opaque_fragment>`
      );
    };
  }

  return material;
}

/**
 * Resource tracker for clean disposal of every geometry & material created inside a model factory.
 */
export function createModelTracker() {
  const geometries = [];
  const materials = [];

  return {
    geo(g) {
      geometries.push(g);
      return g;
    },
    mat(m) {
      materials.push(m);
      return m;
    },
    mesh(geometry, material, { castShadow = true, receiveShadow = true } = {}) {
      geometries.push(geometry);
      const m = new THREE.Mesh(geometry, material);
      m.castShadow = castShadow;
      m.receiveShadow = receiveShadow;
      return m;
    },
    dispose() {
      const seenGeo = new Set();
      for (const g of geometries) {
        if (!seenGeo.has(g)) {
          seenGeo.add(g);
          g.dispose();
        }
      }
      const seenMat = new Set();
      for (const m of materials) {
        if (!seenMat.has(m)) {
          seenMat.add(m);
          m.dispose();
        }
      }
    },
  };
}

/**
 * High-resolution LatheGeometry (>= 24 radial segments) from [radius, y] pairs.
 */
export function createLatheProfile(profilePairs, radialSegments = 28) {
  const segs = Math.max(24, radialSegments);
  const pts = profilePairs.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y));
  const geo = new THREE.LatheGeometry(pts, segs);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smooth, organically tapered tubular BufferGeometry along a CatmullRomCurve3
 * with rounded caps, optional elliptical cross-section, and optional stored spine data
 * for real-time sinusoidal tail/serpent animation.
 */
export function createTaperedTubeGeometry(
  curve,
  {
    tubularSegments = 32,
    radialSegments = 20,
    radiusFn = (t) => 0.1 * (1 - t * 0.7),
    scaleX = 1.0,
    scaleY = 1.0,
    capStart = true,
    capEnd = true,
    storeSpineData = false,
  } = {}
) {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const ringStride = radialSegments + 1;

  const positions = [];
  const uvs = [];
  const indices = [];
  const spineT = storeSpineData ? [] : null;
  const basePositions = storeSpineData ? [] : null;

  const P = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const V = new THREE.Vector3();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    curve.getPointAt(t, P);
    N.copy(frames.normals[i]);
    B.copy(frames.binormals[i]);

    const r = Math.max(0.001, radiusFn(t));

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sinV = Math.sin(v);
      const cosV = -Math.cos(v);

      V.x = P.x + r * (cosV * scaleX * N.x + sinV * scaleY * B.x);
      V.y = P.y + r * (cosV * scaleX * N.y + sinV * scaleY * B.y);
      V.z = P.z + r * (cosV * scaleX * N.z + sinV * scaleY * B.z);

      positions.push(V.x, V.y, V.z);
      uvs.push(t, j / radialSegments);

      if (storeSpineData) {
        spineT.push(t);
        basePositions.push(V.x, V.y, V.z);
      }
    }
  }

  for (let i = 1; i <= tubularSegments; i++) {
    for (let j = 1; j <= radialSegments; j++) {
      const a = ringStride * (i - 1) + (j - 1);
      const b = ringStride * i + (j - 1);
      const c = ringStride * i + j;
      const d = ringStride * (i - 1) + j;
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Smooth tip caps so tube ends are fully sealed
  if (capStart) {
    const startPt = curve.getPointAt(0);
    const startTan = curve.getTangentAt(0);
    const r0 = Math.max(0.001, radiusFn(0));
    const capCenterIdx = positions.length / 3;
    const cx = startPt.x - startTan.x * r0 * 0.45;
    const cy = startPt.y - startTan.y * r0 * 0.45;
    const cz = startPt.z - startTan.z * r0 * 0.45;
    positions.push(cx, cy, cz);
    uvs.push(0, 0.5);
    if (storeSpineData) {
      spineT.push(0);
      basePositions.push(cx, cy, cz);
    }
    for (let j = 0; j < radialSegments; j++) {
      indices.push(capCenterIdx, j, j + 1);
    }
  }

  if (capEnd) {
    const endPt = curve.getPointAt(1);
    const endTan = curve.getTangentAt(1);
    const r1 = Math.max(0.001, radiusFn(1));
    const capCenterIdx = positions.length / 3;
    const cx = endPt.x + endTan.x * r1 * 0.55;
    const cy = endPt.y + endTan.y * r1 * 0.55;
    const cz = endPt.z + endTan.z * r1 * 0.55;
    positions.push(cx, cy, cz);
    uvs.push(1, 0.5);
    if (storeSpineData) {
      spineT.push(1);
      basePositions.push(cx, cy, cz);
    }
    const lastRing = tubularSegments * ringStride;
    for (let j = 0; j < radialSegments; j++) {
      indices.push(capCenterIdx, lastRing + j + 1, lastRing + j);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  if (storeSpineData) {
    geo.userData.basePositions = new Float32Array(basePositions);
    geo.userData.spineT = new Float32Array(spineT);
  }

  return geo;
}

/**
 * Creates a smooth double-sided sculpted wing membrane stretched between two spar curves
 * with subtle camber and scalloped trailing edge.
 */
export function createWingMembraneGeometry(
  curveA,
  curveB,
  { uSegments = 14, vSegments = 10, camber = 0.08, scallop = 0.14 } = {}
) {
  const positions = [];
  const uvs = [];
  const indices = [];

  const ptA = new THREE.Vector3();
  const ptB = new THREE.Vector3();
  const pt = new THREE.Vector3();

  for (let iu = 0; iu <= uSegments; iu++) {
    const u = iu / uSegments;
    curveA.getPointAt(u, ptA);
    curveB.getPointAt(u, ptB);

    for (let iv = 0; iv <= vSegments; iv++) {
      const v = iv / vSegments;
      pt.lerpVectors(ptA, ptB, v);

      // Subtle aerodynamic upward camber + scalloped curve along the outer wing edge (u -> 1)
      const arch = Math.sin(v * Math.PI);
      pt.y += arch * camber * Math.sin(u * Math.PI * 0.85);
      if (u > 0.35) {
        const edgeFactor = (u - 0.35) / 0.65;
        pt.x *= 1 - arch * scallop * edgeFactor * edgeFactor * 0.15;
        pt.z -= arch * scallop * edgeFactor * edgeFactor;
      }

      positions.push(pt.x, pt.y, pt.z);
      uvs.push(u, v);
    }
  }

  const stride = vSegments + 1;
  for (let iu = 0; iu < uSegments; iu++) {
    for (let iv = 0; iv < vSegments; iv++) {
      const a = iu * stride + iv;
      const b = (iu + 1) * stride + iv;
      const c = (iu + 1) * stride + (iv + 1);
      const d = iu * stride + (iv + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to create an organic tapered limb segment using LatheGeometry (>= 24 radial segments)
 * extending from y = 0 downward to y = -length so pivots at the top rotate cleanly.
 */
export function createSculptedLimbGeometry(length, topRadius, midRadius, bottomRadius, radialSegments = 24) {
  const pts = [
    [0.001, topRadius * 0.65],
    [topRadius * 0.72, topRadius * 0.45],
    [topRadius, 0.0],
    [topRadius * 0.96, -length * 0.18],
    [midRadius, -length * 0.48],
    [bottomRadius * 1.06, -length * 0.82],
    [bottomRadius, -length],
    [bottomRadius * 0.68, -length - bottomRadius * 0.42],
    [0.001, -length - bottomRadius * 0.62],
  ];
  return createLatheProfile(pts, radialSegments);
}
