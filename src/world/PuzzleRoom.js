import * as THREE from 'three';
import { createOrientedCollider, localToWorldXZ } from './WorldGenerator.js';
import { MathCurriculum } from '../math/MathCurriculum.js';
import { createMathMuralTexture } from '../math/MathMurals.js';

const _ndc = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();

/**
 * Wraps one or more source lines so no line exceeds maxWidth pixels at the current ctx.font.
 */
function wrapCanvasLines(ctx, sourceLines, maxWidth) {
  const result = [];
  for (let i = 0; i < sourceLines.length; i++) {
    const raw = String(sourceLines[i] || '').trim();
    if (!raw) continue;

    if (ctx.measureText(raw).width <= maxWidth) {
      result.push(raw);
      continue;
    }

    const words = raw.split(/\s+/);
    let current = '';
    for (let w = 0; w < words.length; w++) {
      const candidate = current ? `${current} ${words[w]}` : words[w];
      if (ctx.measureText(candidate).width <= maxWidth || !current) {
        current = candidate;
      } else {
        result.push(current);
        current = words[w];
      }
    }
    if (current) result.push(current);
  }
  return result.length > 0 ? result : [''];
}

/**
 * Generates a crisp high-res parchment plaque texture for any ESO math problem.
 * Automatically wraps multi-line prompts (2x2 systems, proportionality word problems,
 * quadratic equations, etc.) with large legible typography inside ornate gothic borders.
 */
function createProblemPlaqueTexture(problem, solved = false, anisotropy = 4) {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Aged gothic parchment background (emerald-slate when solved)
  ctx.fillStyle = solved ? '#162d26' : '#e9dec4';
  ctx.fillRect(0, 0, w, h);

  // Subtle radial vignette
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 70, w * 0.5, h * 0.5, w * 0.62);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  grad.addColorStop(1, solved ? 'rgba(6, 18, 14, 0.48)' : 'rgba(92, 68, 38, 0.34)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Double ornate gothic border
  ctx.strokeStyle = solved ? '#6ee7b7' : '#3b2d22';
  ctx.lineWidth = 14;
  ctx.strokeRect(16, 16, w - 32, h - 32);

  ctx.strokeStyle = solved ? '#d4af37' : '#8b6f47';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, w - 72, h - 72);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const maxTextW = w - 128;
  const baseLines =
    Array.isArray(problem.lines) && problem.lines.length > 0
      ? problem.lines
      : String(problem.prompt || '').split('\n');

  if (solved) {
    ctx.fillStyle = '#a7f3d0';
    if (baseLines.length === 1 && baseLines[0].length <= 15) {
      ctx.font = 'bold 98px Georgia, "Times New Roman", serif';
      ctx.fillText(`${baseLines[0]} = ${problem.displayAnswer}`, w * 0.5, h * 0.52);
    } else {
      ctx.font = '600 48px Georgia, "Times New Roman", serif';
      const wrapped = wrapCanvasLines(ctx, baseLines, maxTextW).slice(0, 2);
      const topY = wrapped.length > 1 ? h * 0.25 : h * 0.32;
      for (let i = 0; i < wrapped.length; i++) {
        ctx.fillText(wrapped[i], w * 0.5, topY + i * 56);
      }
      ctx.fillStyle = '#fde68a';
      ctx.font = 'bold 92px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(`= ${problem.displayAnswer}`, w * 0.5, h * 0.72);
    }
  } else {
    ctx.fillStyle = '#18141c';
    const hasHint = Boolean(problem.hint);
    const contentAreaH = hasHint ? 276 : 368;
    const contentCenterY = hasHint ? 204 : h * 0.52;

    // Choose the largest font size whose wrapped lines fit comfortably in contentAreaH
    let chosenFont = 52;
    let wrapped = baseLines;
    const candidateSizes = baseLines.length === 1 ? [116, 94, 78, 66, 56, 48, 42] : [72, 62, 54, 48, 42, 38];

    for (let s = 0; s < candidateSizes.length; s++) {
      const size = candidateSizes[s];
      ctx.font = `bold ${size}px Georgia, "Times New Roman", serif`;
      const lines = wrapCanvasLines(ctx, baseLines, maxTextW);
      const lineStep = size * 1.24;
      const totalH = lines.length * lineStep;
      const fitsWidth = lines.every((l) => ctx.measureText(l).width <= maxTextW + 4);
      if (fitsWidth && totalH <= contentAreaH && lines.length <= 3) {
        chosenFont = size;
        wrapped = lines;
        break;
      }
      chosenFont = size;
      wrapped = lines;
    }

    ctx.font = `bold ${chosenFont}px Georgia, "Times New Roman", serif`;
    const lineStep = chosenFont * 1.24;
    const startY = contentCenterY - ((wrapped.length - 1) * lineStep) * 0.5;
    for (let i = 0; i < wrapped.length; i++) {
      ctx.fillText(wrapped[i], w * 0.5, startY + i * lineStep);
    }

    if (hasHint) {
      // Subtle engraved divider above instruction
      ctx.strokeStyle = 'rgba(104, 78, 46, 0.42)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(150, 368);
      ctx.lineTo(w - 150, 368);
      ctx.stroke();

      ctx.fillStyle = '#533a20';
      ctx.font = '700 38px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillText(problem.hint, w * 0.5, 422);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, Math.min(anisotropy, 8));
  tex.needsUpdate = true;
  return tex;
}

function createPortalCoreTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size * 0.5;
  const cy = size * 0.5;

  const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, cx);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.98)');
  grad.addColorStop(0.35, 'rgba(215, 230, 255, 0.88)');
  grad.addColorStop(0.7, 'rgba(150, 170, 255, 0.52)');
  grad.addColorStop(1.0, 'rgba(60, 80, 180, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.arc(38, 0, 52, 0.2, Math.PI * 1.15);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Symmetric spatial portal arrangement based on the dynamic count returned by MathCurriculum:
 * - 1 portal: centered majestically before the exit gate
 * - 2 portals: balanced left & right pair
 * - 3 portals: uniform curved arc facing the player
 */
function getPortalLayout(portalCount) {
  if (portalCount === 1) {
    return [{ lx: 0.0, lz: -4.25 }];
  }
  if (portalCount === 2) {
    return [
      { lx: -2.4, lz: -3.85 },
      { lx: 2.4, lz: -3.85 },
    ];
  }
  return [
    { lx: -2.95, lz: -3.15 },
    { lx: 0.0, lz: -4.65 },
    { lx: 2.95, lz: -3.15 },
  ];
}

/**
 * 300-meter Gothic ESO Math Puzzle Room System.
 * - Pulls roomSpec (topicLevel, 70/30 review interleaving, 1/2/3 portals) from MathCurriculum
 * - Renders high-resolution (1280x1024) educational math mural on the interior side wall
 *   via createMathMuralTexture(roomSpec.topicLevel) with a dedicated soft gallery reading light
 * - Positions 1, 2, or 3 portals symmetrically with multi-line adaptive parchment plaques
 * - Disposes all per-room CanvasTextures, Materials, Geometries, and Lights when chunks unload
 */
export class PuzzleRoomSystem {
  constructor({
    scene,
    camera,
    domElement,
    worldGenerator,
    inputState,
    mathCurriculum = null,
    maxAnisotropy = 4,
    mountParent = document.body,
  }) {
    this.scene = scene;
    this.camera = camera;
    this.domElement = domElement;
    this.world = worldGenerator;
    this.inputState = inputState;
    this.mathCurriculum = mathCurriculum || new MathCurriculum();
    this.maxAnisotropy = maxAnisotropy;
    this.mountParent = mountParent;

    this.rooms = [];
    this._hitMeshes = [];
    this._bursts = [];
    this._activePortal = null;
    this._modalEl = null;
    this._inputEl = null;
    this._hintEl = null;

    // Shared portal & chamber geometries (5:4 mural aspect matches 1280x1024 CanvasTexture cleanly)
    this._portalCoreTex = createPortalCoreTexture();
    this._portalRingGeo = new THREE.TorusGeometry(0.74, 0.085, 12, 28);
    this._portalInnerRingGeo = new THREE.TorusGeometry(0.64, 0.032, 8, 28);
    this._portalCoreGeo = new THREE.CircleGeometry(0.66, 28);
    this._portalHitGeo = new THREE.SphereGeometry(1.26, 12, 10);
    this._portalHitMat = new THREE.MeshBasicMaterial({ visible: false });
    this._plinthGeo = new THREE.CylinderGeometry(0.84, 1.0, 0.24, 20);
    this._muralPlaneGeo = new THREE.PlaneGeometry(6.25, 5.0);
    this._sparkGeo = new THREE.SphereGeometry(0.09, 10, 8);

    // Register 300m special room builder & GPU disposal tracker
    this.world.registerSpecialRoomBuilder((anchor) => this._buildPuzzleRoom(anchor));
    this._unsubscribeChunks = this.world.registerChunkLifecycle({
      onDispose: (chunk) => this._onChunkDisposed(chunk),
    });

    this._onKeyDown = this._handleKeyDown.bind(this);
    window.addEventListener('keydown', this._onKeyDown);
  }

  _buildPuzzleRoom(anchor) {
    const { group, colliders, materials, geometries, origin, width, length, index } = anchor;
    const yaw = anchor.yaw || 0;
    const halfW = width * 0.5;
    const halfL = length * 0.5;
    const wallH = 7.2;
    const wallThick = 0.65;

    const roomResources = []; // per-room CanvasTextures, Materials & disposable objects
    const roomSpec = this.mathCurriculum.generateRoomSpec();

    const addLocalBox = ({
      lx,
      ly,
      lz,
      w,
      h,
      d,
      material,
      collider = true,
      walkable = false,
      castShadow = true,
      receiveShadow = true,
    }) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      geometries.push(geo);
      const mesh = new THREE.Mesh(geo, material);
      mesh.position.set(lx, ly, lz);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      group.add(mesh);

      let box = null;
      if (collider) {
        const wPos = localToWorldXZ(origin, yaw, lx, ly, lz);
        box = createOrientedCollider({
          cx: wPos.x,
          cy: wPos.y,
          cz: wPos.z,
          hx: w * 0.5,
          hy: h * 0.5,
          hz: d * 0.5,
          yaw,
          walkable,
          disabled: false,
        });
        colliders.push(box);
      }
      return { mesh, box };
    };

    // 1. Enclosed gothic chamber side walls, interior stone ribs & ceiling slab
    for (const side of [-1, 1]) {
      addLocalBox({
        lx: side * (halfW - wallThick * 0.5),
        ly: wallH * 0.5,
        lz: 0,
        w: wallThick,
        h: wallH,
        d: length - 0.4,
        material: materials.gothicStone,
        collider: true,
        walkable: false,
      });

      // Decorative stone buttress ribs along interior chamber walls (clear of left mural span)
      const ribPositions = side === -1 ? [-7.5, -3.2, 6.2] : [-7.5, -2.5, 2.5, 7.5];
      for (const rz of ribPositions) {
        addLocalBox({
          lx: side * (halfW - wallThick - 0.14),
          ly: wallH * 0.5,
          lz: rz,
          w: 0.32,
          h: wallH,
          d: 0.52,
          material: materials.gothicTrim,
          collider: false,
        });
      }
    }

    // Vaulted chamber ceiling slab
    addLocalBox({
      lx: 0,
      ly: wallH + 0.35,
      lz: 0,
      w: width + 0.4,
      h: 0.7,
      d: length,
      material: materials.gothicStone,
      collider: true,
      walkable: false,
      castShadow: false,
    });

    // Upper facade lintels above entrance (+Z) and exit (-Z) openings
    addLocalBox({
      lx: 0,
      ly: wallH - 0.85,
      lz: halfL - 0.4,
      w: width - 1.0,
      h: 1.7,
      d: 0.7,
      material: materials.gothicTrim,
      collider: false,
    });
    addLocalBox({
      lx: 0,
      ly: wallH - 0.85,
      lz: -halfL + 0.4,
      w: width - 1.0,
      h: 1.7,
      d: 0.7,
      material: materials.gothicTrim,
      collider: false,
    });

    // 2. High-Resolution 1280x1024 ESO Mathematical Mural on the interior left wall (+X facing)
    const muralTex = createMathMuralTexture(roomSpec.topicLevel, {
      anisotropy: this.maxAnisotropy,
      isReview: roomSpec.isReview,
      isMasterReview: roomSpec.isMasterReview,
    });
    const muralMat = new THREE.MeshStandardMaterial({
      map: muralTex,
      roughness: 0.82,
      metalness: 0.04,
      emissive: new THREE.Color(0x1f1d17),
      emissiveMap: muralTex,
      emissiveIntensity: 0.28, // Gentle self-readability without clipping Bloom threshold
    });
    roomResources.push(muralTex, muralMat);

    const muralZ = 1.45;
    const muralY = 3.35;
    const muralFrame = new THREE.Group();
    muralFrame.position.set(-halfW + wallThick + 0.1, muralY, muralZ);
    muralFrame.rotation.y = Math.PI * 0.5;
    group.add(muralFrame);

    // Ornate dark timber backing + antique brass border frame
    const backingGeo = new THREE.BoxGeometry(6.6, 5.36, 0.16);
    geometries.push(backingGeo);
    const backingMesh = new THREE.Mesh(backingGeo, materials.darkWood);
    backingMesh.position.z = -0.09;
    backingMesh.receiveShadow = true;
    muralFrame.add(backingMesh);

    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xb6934f,
      roughness: 0.42,
      metalness: 0.68,
    });
    roomResources.push(trimMat);
    const trimTopBotGeo = new THREE.BoxGeometry(6.52, 0.12, 0.14);
    const trimSideGeo = new THREE.BoxGeometry(0.12, 5.28, 0.14);
    geometries.push(trimTopBotGeo, trimSideGeo);

    for (const ty of [2.58, -2.58]) {
      const rail = new THREE.Mesh(trimTopBotGeo, trimMat);
      rail.position.set(0, ty, -0.02);
      muralFrame.add(rail);
    }
    for (const tx of [-3.2, 3.2]) {
      const stile = new THREE.Mesh(trimSideGeo, trimMat);
      stile.position.set(tx, 0, -0.02);
      muralFrame.add(stile);
    }

    const muralMesh = new THREE.Mesh(this._muralPlaneGeo, muralMat);
    muralMesh.position.z = 0.015;
    muralFrame.add(muralMesh);

    // Subtle wrought-iron gallery lamp hood mounted over the mural
    const sconceGeo = new THREE.BoxGeometry(2.2, 0.14, 0.52);
    geometries.push(sconceGeo);
    const sconceMesh = new THREE.Mesh(sconceGeo, materials.wroughtIron);
    sconceMesh.position.set(0, 2.86, 0.34);
    muralFrame.add(sconceMesh);

    // Dedicated soft warm reading PointLight strictly in front of the mural (calibrated below Bloom burn)
    const muralLight = new THREE.PointLight(0xffe7c2, 4.4, 11.5, 1.45);
    muralLight.position.set(-halfW + wallThick + 2.4, muralY + 0.65, muralZ);
    muralLight.castShadow = false;
    group.add(muralLight);

    // 3. Physically Locked Gothic Exit Gate at the far -Z end
    const gateZ = -halfL + 1.5;
    const gateGroup = new THREE.Group();
    gateGroup.position.set(0, 0, gateZ);
    group.add(gateGroup);

    const beamGeo = new THREE.BoxGeometry(width - 1.4, 0.34, 0.28);
    geometries.push(beamGeo);
    for (const by of [0.22, 2.75, 5.35]) {
      const beam = new THREE.Mesh(beamGeo, materials.wroughtIron);
      beam.position.set(0, by, 0);
      beam.castShadow = true;
      gateGroup.add(beam);
    }

    const barGeo = new THREE.CylinderGeometry(0.075, 0.075, 5.4, 12);
    geometries.push(barGeo);
    const barCount = 11;
    const gateSpan = width - 2.0;
    for (let i = 0; i < barCount; i++) {
      const bx = -gateSpan * 0.5 + (i / (barCount - 1)) * gateSpan;
      const bar = new THREE.Mesh(barGeo, materials.wroughtIron);
      bar.position.set(bx, 2.75, 0);
      bar.castShadow = true;
      gateGroup.add(bar);
    }

    const sealGeo = new THREE.OctahedronGeometry(0.46, 0);
    geometries.push(sealGeo);
    const sealMat = new THREE.MeshStandardMaterial({
      color: 0xd946ef,
      emissive: new THREE.Color(0xc026d3),
      emissiveIntensity: 2.2,
      roughness: 0.2,
      metalness: 0.3,
    });
    roomResources.push(sealMat);
    const gateSeal = new THREE.Mesh(sealGeo, sealMat);
    gateSeal.position.set(0, 2.75, 0.16);
    gateGroup.add(gateSeal);

    const gateCenterWorld = localToWorldXZ(origin, yaw, 0, 3.2, gateZ);
    const gateCollider = createOrientedCollider({
      cx: gateCenterWorld.x,
      cy: gateCenterWorld.y,
      cz: gateCenterWorld.z,
      hx: halfW - 0.5,
      hy: 3.2,
      hz: 0.45,
      yaw,
      walkable: false,
      disabled: false,
    });
    colliders.push(gateCollider);

    // 4. Symmetric Dynamic Interactive Math Portals (1, 2, or 3 according to topicLevel)
    const portalCoords = getPortalLayout(roomSpec.portalCount);
    const plaqueW = roomSpec.portalCount === 1 ? 2.55 : roomSpec.portalCount === 2 ? 2.15 : 1.66;
    const plaqueH = plaqueW * 0.5;
    const plaqueGeo = new THREE.PlaneGeometry(plaqueW, plaqueH);
    const plaqueBackGeo = new THREE.BoxGeometry(plaqueW + 0.14, plaqueH + 0.14, 0.08);
    geometries.push(plaqueGeo, plaqueBackGeo);

    const room = {
      index,
      chunkGroup: group,
      origin: origin.clone(),
      yaw,
      roomSpec,
      topicLevel: roomSpec.topicLevel,
      isReview: roomSpec.isReview,
      muralLight,
      gateGroup,
      gateSeal,
      sealMat,
      gateCollider,
      gateWorldPos: localToWorldXZ(origin, yaw, 0, 2.6, gateZ),
      unlocked: false,
      gateOpenProgress: 0,
      unlockFlashTimer: 0,
      portals: [],
      resources: roomResources,
    };

    for (let i = 0; i < roomSpec.problems.length; i++) {
      const prob = roomSpec.problems[i];
      const pos = portalCoords[i] || { lx: 0, lz: -4.0 };
      const portalGroup = new THREE.Group();
      portalGroup.position.set(pos.lx, 0, pos.lz);
      group.add(portalGroup);

      const plinth = new THREE.Mesh(this._plinthGeo, materials.gothicTrim);
      plinth.position.y = 0.12;
      plinth.castShadow = true;
      plinth.receiveShadow = true;
      portalGroup.add(plinth);

      const ironRing = new THREE.Mesh(this._portalRingGeo, materials.wroughtIron);
      ironRing.position.y = 1.12;
      ironRing.castShadow = true;
      portalGroup.add(ironRing);

      // Subtle tint differentiation: cyan-violet for review rooms, violet for active level
      const coreColor = roomSpec.isReview
        ? new THREE.Color(0.68, 1.55, 2.35)
        : new THREE.Color(1.25, 0.72, 2.35);
      const ringColor = roomSpec.isReview
        ? new THREE.Color(0.75, 1.8, 2.5)
        : new THREE.Color(1.4, 0.8, 2.5);

      const coreMat = new THREE.MeshBasicMaterial({
        map: this._portalCoreTex,
        color: coreColor,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const glowRingMat = new THREE.MeshBasicMaterial({
        color: ringColor,
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      roomResources.push(coreMat, glowRingMat);

      const glowRing = new THREE.Mesh(this._portalInnerRingGeo, glowRingMat);
      glowRing.position.y = 1.12;
      portalGroup.add(glowRing);

      const coreMesh = new THREE.Mesh(this._portalCoreGeo, coreMat);
      coreMesh.position.y = 1.12;
      portalGroup.add(coreMesh);

      const plaqueTex = createProblemPlaqueTexture(prob, false, this.maxAnisotropy);
      const plaqueMat = new THREE.MeshStandardMaterial({
        map: plaqueTex,
        emissive: new THREE.Color(0x3a3226),
        emissiveMap: plaqueTex,
        emissiveIntensity: 0.36,
        roughness: 0.8,
        metalness: 0.04,
      });
      roomResources.push(plaqueTex, plaqueMat);

      const plaqueY = 2.5 + (plaqueH - 0.8) * 0.45;
      const plaqueBack = new THREE.Mesh(plaqueBackGeo, materials.darkWood);
      plaqueBack.position.set(0, plaqueY, -0.05);
      plaqueBack.castShadow = true;
      portalGroup.add(plaqueBack);

      const plaqueFront = new THREE.Mesh(plaqueGeo, plaqueMat);
      plaqueFront.position.set(0, plaqueY, 0.005);
      portalGroup.add(plaqueFront);

      const hitMesh = new THREE.Mesh(this._portalHitGeo, this._portalHitMat);
      hitMesh.position.set(0, 1.55, 0);
      portalGroup.add(hitMesh);

      const portalObj = {
        room,
        problem: prob,
        solved: false,
        coreMesh,
        glowRing,
        coreMat,
        glowRingMat,
        plaqueMat,
        plaqueTex,
        hitMesh,
        worldPos: localToWorldXZ(origin, yaw, pos.lx, 1.25, pos.lz),
        phase: i * 2.1,
      };

      hitMesh.userData.puzzlePortal = portalObj;
      room.portals.push(portalObj);
      this._hitMeshes.push(hitMesh);
    }

    this.rooms.push(room);
  }

  _disposeRoomResources(room) {
    if (room.muralLight) {
      if (room.muralLight.parent) {
        room.muralLight.parent.remove(room.muralLight);
      }
      if (typeof room.muralLight.dispose === 'function') {
        room.muralLight.dispose();
      }
      room.muralLight = null;
    }

    for (let r = 0; r < room.resources.length; r++) {
      const res = room.resources[r];
      if (res && typeof res.dispose === 'function') {
        res.dispose();
      }
    }
    room.resources.length = 0;
  }

  _onChunkDisposed(chunk) {
    for (let i = this.rooms.length - 1; i >= 0; i--) {
      const room = this.rooms[i];
      if (room.chunkGroup.parent !== chunk.group) continue;

      if (this._activePortal && this._activePortal.room === room) {
        this._closeInputModal({ relockPointer: false });
      }

      for (let p = 0; p < room.portals.length; p++) {
        const idx = this._hitMeshes.indexOf(room.portals[p].hitMesh);
        if (idx !== -1) this._hitMeshes.splice(idx, 1);
      }

      this._disposeRoomResources(room);
      this.rooms.splice(i, 1);
    }
  }

  /**
   * Called on left-click before weapon attack.
   * Raycasts against active unsolved portals; if hit, opens answer input modal
   * and returns true so CombatSystem suppresses weapon attack for that click.
   */
  tryInteractClick(event) {
    if (this.inputState && this.inputState.isPaused()) return false;
    if (this._hitMeshes.length === 0) return false;

    const isPointerLocked =
      typeof document !== 'undefined' && document.pointerLockElement === this.domElement;

    if (isPointerLocked) {
      _ndc.set(0, 0);
    } else if (event && this.domElement) {
      const rect = this.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      _ndc.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1
      );
    } else {
      _ndc.set(0, 0);
    }

    _raycaster.setFromCamera(_ndc, this.camera);
    _raycaster.far = 22;

    const hits = _raycaster.intersectObjects(this._hitMeshes, false);
    for (let i = 0; i < hits.length; i++) {
      const portal = hits[i].object.userData.puzzlePortal;
      if (portal && !portal.solved) {
        this._openInputModal(portal);
        return true;
      }
    }
    return false;
  }

  _handleKeyDown(e) {
    if (!this._activePortal) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      this._closeInputModal({ relockPointer: true });
    }
  }

  _openInputModal(portal) {
    if (this.inputState && this.inputState.isPaused()) return;
    this._activePortal = portal;
    if (this.inputState) {
      this.inputState.pause('puzzle');
    }

    if (this._modalEl && this._modalEl.parentNode) {
      this._modalEl.parentNode.removeChild(this._modalEl);
    }

    const prob = portal.problem;

    const backdrop = document.createElement('div');
    backdrop.className = 'game-modal-backdrop';
    backdrop.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      if (e.target === backdrop) {
        this._closeInputModal({ relockPointer: true });
      }
    });
    backdrop.addEventListener('mouseup', (e) => e.stopPropagation());
    backdrop.addEventListener('pointerdown', (e) => e.stopPropagation());
    backdrop.addEventListener('click', (e) => e.stopPropagation());

    const box = document.createElement('form');
    box.className = 'puzzle-modal-box';
    box.addEventListener('mousedown', (e) => e.stopPropagation());
    box.addEventListener('click', (e) => e.stopPropagation());
    box.addEventListener('submit', (e) => {
      e.preventDefault();
      this._submitAnswer();
    });

    const expr = document.createElement('div');
    expr.className = 'puzzle-expression';
    const lines = Array.isArray(prob.lines) && prob.lines.length > 0 ? prob.lines : [prob.prompt];
    expr.textContent = lines.length === 1 && prob.level <= 5 ? `${lines[0]} =` : lines.join('\n');
    box.appendChild(expr);

    const hintEl = document.createElement('div');
    hintEl.className = 'puzzle-hint';
    if (prob.hint) {
      hintEl.textContent = prob.hint;
      box.appendChild(hintEl);
    }

    const inputRow = document.createElement('div');
    inputRow.className = 'puzzle-input-row';

    // Clean text input supporting digits, negative sign ('-') and fraction slash ('/')
    const input = document.createElement('input');
    input.type = 'text';
    input.inputMode = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.className = 'puzzle-number-input';
    input.placeholder = prob.placeholder || (prob.answerType === 'fraction' ? 'Ej: 3/4' : 'Ej: -4');
    input.setAttribute('aria-label', prob.prompt);
    input.addEventListener('input', () => {
      const sanitized = input.value.replace(/[^0-9\-/\s]/g, '');
      if (sanitized !== input.value) {
        input.value = sanitized;
      }
      input.classList.remove('is-error');
      if (hintEl.classList.contains('is-warn')) {
        hintEl.classList.remove('is-warn');
        hintEl.textContent = prob.hint || '';
      }
    });

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'submit';
    confirmBtn.className = 'puzzle-confirm-btn';
    confirmBtn.textContent = 'Confirmar';

    inputRow.appendChild(input);
    inputRow.appendChild(confirmBtn);

    box.appendChild(inputRow);
    backdrop.appendChild(box);
    this.mountParent.appendChild(backdrop);

    this._modalEl = backdrop;
    this._inputEl = input;
    this._hintEl = hintEl;

    window.setTimeout(() => {
      if (this._inputEl) this._inputEl.focus();
    }, 10);
  }

  _submitAnswer() {
    if (!this._activePortal || !this._inputEl) return;

    const prob = this._activePortal.problem;
    const raw = this._inputEl.value;
    const result = this.mathCurriculum.validateAnswer(prob, raw);

    if (result.ok) {
      const solvedPortal = this._activePortal;
      this._markPortalSolved(solvedPortal);
      this._closeInputModal({ relockPointer: true });
    } else {
      const el = this._inputEl;
      el.classList.remove('is-error');
      void el.offsetWidth;
      el.classList.add('is-error');

      if (result.reason === 'not_simplified' && this._hintEl) {
        this._hintEl.textContent = 'Simplifica la fracción al máximo';
        this._hintEl.classList.add('is-warn');
      }

      el.select();
      el.focus();
    }
  }

  _markPortalSolved(portal) {
    if (portal.solved) return;
    portal.solved = true;

    const room = portal.room;

    // Level 1 tracks each canonical commutative pair hit per solved portal
    if (room.topicLevel === 1 && portal.problem && portal.problem.pairKey) {
      this.mathCurriculum.recordLevel1Hit(portal.problem.pairKey);
    }

    // Shift portal glow & emissive core to bright emerald-gold
    portal.coreMat.color.setRGB(0.95, 2.65, 1.45);
    portal.glowRingMat.color.setRGB(2.4, 2.05, 0.72);

    // Refresh parchment plaque to solved emerald/gold state and immediately free the old texture
    const oldTex = portal.plaqueTex;
    const solvedTex = createProblemPlaqueTexture(portal.problem, true, this.maxAnisotropy);
    portal.plaqueTex = solvedTex;
    portal.plaqueMat.map = solvedTex;
    portal.plaqueMat.emissiveMap = solvedTex;
    portal.plaqueMat.emissive.setHex(0x285a3e);
    portal.plaqueMat.emissiveIntensity = 0.56;
    portal.plaqueMat.needsUpdate = true;

    const oldIdx = room.resources.indexOf(oldTex);
    if (oldIdx !== -1) {
      room.resources[oldIdx] = solvedTex;
    } else {
      room.resources.push(solvedTex);
    }
    if (oldTex && typeof oldTex.dispose === 'function') {
      oldTex.dispose();
    }

    // Spawn celebratory Bloom spark burst at solved portal
    this._spawnMagicBurst(portal.worldPos, 0x34d399, 14, 0.6);

    // Check if all portals in this room (1, 2, or 3) are solved -> record room & unlock exit gate!
    if (!room.unlocked && room.portals.every((p) => p.solved)) {
      this.mathCurriculum.recordRoomCompleted(room.roomSpec);
      this._unlockRoomGate(room);
    }
  }

  _unlockRoomGate(room) {
    room.unlocked = true;
    room.gateCollider.disabled = true;
    room.unlockFlashTimer = 1.1;

    room.sealMat.color.setHex(0x6ee7b7);
    room.sealMat.emissive.setHex(0x34d399);
    room.sealMat.emissiveIntensity = 3.2;

    this._spawnMagicBurst(room.gateWorldPos, 0xfacc15, 28, 0.95);
    this._spawnMagicBurst(room.gateWorldPos, 0x34d399, 22, 0.85);
  }

  _spawnMagicBurst(origin, hexColor, count = 16, lifetime = 0.75) {
    const color = new THREE.Color(hexColor).multiplyScalar(2.6);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    const particles = [];
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this._sparkGeo, mat);
      mesh.position.copy(origin);
      this.scene.add(mesh);

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI;
      const speed = 2.6 + Math.random() * 4.4;
      particles.push({
        mesh,
        vx: Math.sin(phi) * Math.cos(theta) * speed,
        vy: Math.cos(phi) * speed * 0.8 + 1.8,
        vz: Math.sin(phi) * Math.sin(theta) * speed,
      });
    }

    this._bursts.push({ mat, particles, age: 0, lifetime });
  }

  closeActiveModal() {
    if (this._activePortal || this._modalEl) {
      this._closeInputModal({ relockPointer: false });
    }
  }

  _closeInputModal({ relockPointer = false } = {}) {
    if (this._modalEl && this._modalEl.parentNode) {
      this._modalEl.parentNode.removeChild(this._modalEl);
    }
    this._modalEl = null;
    this._inputEl = null;
    this._hintEl = null;
    this._activePortal = null;

    if (this.inputState) {
      this.inputState.resume('puzzle', { relockPointer });
    }
  }

  /**
   * Feeds room portal lights and gate unlock flash into GameEngine's pooled lighting system
   * (mural lighting is handled by each room's dedicated soft gallery PointLight).
   */
  getActiveLights(elapsedTime) {
    const lights = [];
    for (let i = 0; i < this.rooms.length; i++) {
      const room = this.rooms[i];

      for (let p = 0; p < room.portals.length; p++) {
        const portal = room.portals[p];
        lights.push({
          x: portal.worldPos.x,
          y: portal.worldPos.y,
          z: portal.worldPos.z,
          color: portal.solved ? 0x34d399 : room.isReview ? 0x38bdf8 : 0x8b5cf6,
          intensity: portal.solved ? 9.2 : 6.4 + Math.sin(elapsedTime * 3.0 + portal.phase) * 0.9,
          distance: 11.5,
          priorityScale: 0.6,
        });
      }

      if (room.unlockFlashTimer > 0) {
        lights.push({
          x: room.gateWorldPos.x,
          y: room.gateWorldPos.y,
          z: room.gateWorldPos.z,
          color: 0xfde047,
          intensity: 26.0 * room.unlockFlashTimer,
          distance: 24,
          priorityScale: 0.25,
        });
      }
    }
    return lights;
  }

  update(dt, elapsedTime) {
    if (this.inputState && this.inputState.isPaused()) return;
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    if (safeDt <= 0) return;

    for (let i = 0; i < this.rooms.length; i++) {
      const room = this.rooms[i];

      for (let p = 0; p < room.portals.length; p++) {
        const portal = room.portals[p];
        portal.coreMesh.rotation.z = elapsedTime * (portal.solved ? 1.85 : 1.15) + portal.phase;
        portal.glowRing.rotation.z = -elapsedTime * 0.75 + portal.phase;
      }

      room.gateSeal.rotation.y = elapsedTime * 1.4;
      room.gateSeal.rotation.x = Math.sin(elapsedTime * 2.1) * 0.2;

      if (room.unlocked && room.gateOpenProgress < 1) {
        room.gateOpenProgress = Math.min(1, room.gateOpenProgress + safeDt * 0.78);
        const eased = 1 - Math.pow(1 - room.gateOpenProgress, 3);
        room.gateGroup.position.y = eased * 5.35;
      }

      if (room.unlockFlashTimer > 0) {
        room.unlockFlashTimer = Math.max(0, room.unlockFlashTimer - safeDt * 0.9);
      }
    }

    for (let i = this._bursts.length - 1; i >= 0; i--) {
      const b = this._bursts[i];
      b.age += safeDt;
      const t = b.age / b.lifetime;
      if (t >= 1) {
        for (let k = 0; k < b.particles.length; k++) {
          this.scene.remove(b.particles[k].mesh);
        }
        b.mat.dispose();
        this._bursts.splice(i, 1);
        continue;
      }
      b.mat.opacity = (1 - t) * 0.98;
      const scale = Math.max(0.06, 1 - t * 0.78);
      for (let k = 0; k < b.particles.length; k++) {
        const pt = b.particles[k];
        pt.vy -= 5.8 * safeDt;
        pt.mesh.position.x += pt.vx * safeDt;
        pt.mesh.position.y += pt.vy * safeDt;
        pt.mesh.position.z += pt.vz * safeDt;
        pt.mesh.scale.setScalar(scale);
      }
    }
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    if (this._unsubscribeChunks) this._unsubscribeChunks();
    this._closeInputModal({ relockPointer: false });

    for (let i = 0; i < this._bursts.length; i++) {
      const b = this._bursts[i];
      for (let k = 0; k < b.particles.length; k++) {
        this.scene.remove(b.particles[k].mesh);
      }
      b.mat.dispose();
    }
    this._bursts.length = 0;

    for (let i = 0; i < this.rooms.length; i++) {
      this._disposeRoomResources(this.rooms[i]);
    }
    this.rooms.length = 0;
    this._hitMeshes.length = 0;

    this._portalCoreTex.dispose();
    this._portalRingGeo.dispose();
    this._portalInnerRingGeo.dispose();
    this._portalCoreGeo.dispose();
    this._portalHitGeo.dispose();
    this._portalHitMat.dispose();
    this._plinthGeo.dispose();
    this._muralPlaneGeo.dispose();
    this._sparkGeo.dispose();
  }
}
