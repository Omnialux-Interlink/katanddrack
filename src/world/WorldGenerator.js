import * as THREE from 'three';
import {
  createCheckpointBrazier,
  createGothicArch,
  createWallTorch,
  createWatchtower,
} from '../assets/proceduralAssets.js';

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

const MAX_COURSE_YAW = THREE.MathUtils.degToRad(72); // Keeps fortress winding without self-intersection
const MIN_COURSE_Y = -9.0;
const MAX_COURSE_Y = 22.0;

/**
 * 4 Gothic Fortress Biomes rotating automatically every 300 accumulated meters.
 * Controls smooth fog/moonlight atmosphere transitions and weighted module selection.
 */
export const BIOME_PRESETS = [
  {
    id: 'outerRamparts',
    index: 0,
    fogColor: 0x04050c,
    fogDensity: 0.0205,
    skyHorizonColor: 0x090818,
    moonColor: 0x7ca2e8,
    moonIntensity: 1.04,
    hemiSkyColor: 0x283862,
    hemiGroundColor: 0x080610,
    hemiIntensity: 0.34,
    weights: {
      rampart: 30,
      curvedRampart: 28,
      gothicStairs: 16,
      tieredPlatforms: 14,
      coveredCloister: 6,
      ruinedViaduct: 6,
    },
  },
  {
    id: 'cryptCloisters',
    index: 1,
    fogColor: 0x020308,
    fogDensity: 0.031,
    skyHorizonColor: 0x060512,
    moonColor: 0x5c6ea3,
    moonIntensity: 0.62,
    hemiSkyColor: 0x1a1e38,
    hemiGroundColor: 0x05040a,
    hemiIntensity: 0.24,
    weights: {
      coveredCloister: 42,
      gothicStairs: 20,
      curvedRampart: 18,
      rampart: 10,
      tieredPlatforms: 6,
      ruinedViaduct: 4,
    },
  },
  {
    id: 'ruinedViaduct',
    index: 2,
    fogColor: 0x06050e,
    fogDensity: 0.0185,
    skyHorizonColor: 0x110a1e,
    moonColor: 0x9aa6dc,
    moonIntensity: 1.12,
    hemiSkyColor: 0x302a50,
    hemiGroundColor: 0x0a0714,
    hemiIntensity: 0.36,
    weights: {
      ruinedViaduct: 34,
      tieredPlatforms: 28,
      curvedRampart: 18,
      gothicStairs: 10,
      rampart: 6,
      coveredCloister: 4,
    },
  },
  {
    id: 'highKeep',
    index: 3,
    fogColor: 0x030714,
    fogDensity: 0.016,
    skyHorizonColor: 0x0a132b,
    moonColor: 0xa2d2ff,
    moonIntensity: 1.38,
    hemiSkyColor: 0x325288,
    hemiGroundColor: 0x080c1a,
    hemiIntensity: 0.42,
    weights: {
      gothicStairs: 32,
      tieredPlatforms: 24,
      curvedRampart: 20,
      rampart: 14,
      coveredCloister: 6,
      ruinedViaduct: 4,
    },
  },
];

/**
 * Transforms a point (lx, ly, lz) from a module's local space (origin + Y rotation) to world space.
 * Local -Z is forward along yaw: worldForward = (-sin(yaw), 0, -cos(yaw)).
 */
export function localToWorldXZ(origin, yaw, lx, ly, lz, out = new THREE.Vector3()) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return out.set(
    origin.x + lx * c + lz * s,
    origin.y + ly,
    origin.z - lx * s + lz * c
  );
}

/**
 * Creates a unified oriented OBB (or continuous ramp) collider with precomputed trig & world AABB.
 */
export function createOrientedCollider({
  cx,
  cy,
  cz,
  hx,
  hy,
  hz,
  yaw = 0,
  walkable = true,
  disabled = false,
  isRamp = false,
  rampStartY = 0,
  rampEndY = 0,
}) {
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const extX = Math.abs(cosY) * hx + Math.abs(sinY) * hz;
  const extZ = Math.abs(sinY) * hx + Math.abs(cosY) * hz;

  const minY = isRamp ? Math.min(rampStartY, rampEndY) - hy * 2 : cy - hy;
  const maxY = isRamp ? Math.max(rampStartY, rampEndY) : cy + hy;

  return {
    cx,
    cy,
    cz,
    hx,
    hy,
    hz,
    yaw,
    cosY,
    sinY,
    minX: cx - extX,
    maxX: cx + extX,
    minY,
    maxY,
    minZ: cz - extZ,
    maxZ: cz + extZ,
    walkable,
    disabled,
    isRamp,
    rampStartY,
    rampEndY,
  };
}

/**
 * Evaluates the exact world Y height of an oriented ramp collider at a world (wx, wz) point.
 */
export function sampleRampHeightAt(col, wx, wz) {
  const dx = wx - col.cx;
  const dz = wz - col.cz;
  const lz = dx * col.sinY + dz * col.cosY;
  const t = clamp((col.hz - lz) / Math.max(1e-4, col.hz * 2), 0, 1);
  return col.rampStartY + (col.rampEndY - col.rampStartY) * t;
}

/**
 * Checks whether a world point (px, py, pz) lies inside an oriented collider (with optional padding).
 */
export function pointInsideOrientedCollider(px, py, pz, col, pad = 0) {
  if (col.disabled) return false;
  if (py < col.minY - pad || py > col.maxY + pad) return false;
  if (px < col.minX - pad || px > col.maxX + pad || pz < col.minZ - pad || pz > col.maxZ + pad) {
    return false;
  }

  const dx = px - col.cx;
  const dz = pz - col.cz;
  const lx = dx * col.cosY - dz * col.sinY;
  const lz = dx * col.sinY + dz * col.cosY;
  if (Math.abs(lx) > col.hx + pad || Math.abs(lz) > col.hz + pad) return false;

  if (col.isRamp) {
    const surfaceY = sampleRampHeightAt(col, px, pz);
    return py <= surfaceY + pad && py >= surfaceY - col.hy * 2 - pad;
  }
  return true;
}

export class WorldGenerator {
  constructor(scene, materials, seed = 202612) {
    this.scene = scene;
    this.materials = materials;
    this.seed = seed;
    this.rng = createRng(seed);

    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'GothicWorldRoot';
    this.scene.add(this.rootGroup);

    this.chunks = [];
    this.activeTorches = [];
    this.activeBraziers = [];
    this._specialRoomBuilders = [];
    this._chunkListeners = [];

    // Spatial cursor state (non-linear 3D path with yaw & accumulated path distance)
    this.segmentCounter = 0;
    this.cursorPos = new THREE.Vector3(0, 0, 2);
    this.cursorYaw = 0;
    this.generatedDistance = 0;
    this.lastCheckpointDist = 0;
    this.lastSegmentType = '';
    this._lastTurnDir = 1;
    this._isFastForwarding = false;

    this.worldState = {
      distanceMeters: 0,
      maxDistanceMeters: 0,
      activeBiomeIndex: 0,
      activeBiome: BIOME_PRESETS[0],
      activeCheckpoint: {
        position: new THREE.Vector3(0, 0.05, -2.5),
        yaw: 0,
        segmentId: 0,
        distanceMeters: 0,
      },
      specialRoomInterval: 300,
      nextSpecialRoomDistance: 300,
      specialRoomAnchors: [],
    };

    // Build initial starting bastion and initial curved horizon ahead
    this._buildStartingBastion();
    this.update(new THREE.Vector3(0, 0, -2.5), true);
  }

  getActiveBiome() {
    return this.worldState.activeBiome || BIOME_PRESETS[0];
  }

  registerSpecialRoomBuilder(builderFn) {
    if (typeof builderFn === 'function') {
      this._specialRoomBuilders.push(builderFn);
      for (let i = 0; i < this.worldState.specialRoomAnchors.length; i++) {
        builderFn(this.worldState.specialRoomAnchors[i]);
      }
    }
  }

  registerChunkLifecycle({ onCreate = null, onDispose = null } = {}) {
    const entry = { onCreate, onDispose };
    this._chunkListeners.push(entry);
    if (onCreate) {
      for (let i = 0; i < this.chunks.length; i++) {
        onCreate(this.chunks[i]);
      }
    }
    return () => {
      const idx = this._chunkListeners.indexOf(entry);
      if (idx !== -1) this._chunkListeners.splice(idx, 1);
    };
  }

  _commitChunk(chunk) {
    // Compute chunk-level broadphase bounding box from colliders & endpoints
    let minX = Math.min(chunk.entryPos.x, chunk.exitPos.x) - 10;
    let maxX = Math.max(chunk.entryPos.x, chunk.exitPos.x) + 10;
    let minY = Math.min(chunk.entryPos.y, chunk.exitPos.y) - 8;
    let maxY = Math.max(chunk.entryPos.y, chunk.exitPos.y) + 12;
    let minZ = Math.min(chunk.entryPos.z, chunk.exitPos.z) - 10;
    let maxZ = Math.max(chunk.entryPos.z, chunk.exitPos.z) + 10;

    for (let i = 0; i < chunk.colliders.length; i++) {
      const c = chunk.colliders[i];
      if (c.minX < minX) minX = c.minX;
      if (c.maxX > maxX) maxX = c.maxX;
      if (c.minY < minY) minY = c.minY;
      if (c.maxY > maxY) maxY = c.maxY;
      if (c.minZ < minZ) minZ = c.minZ;
      if (c.maxZ > maxZ) maxZ = c.maxZ;
    }

    chunk.bounds = { minX, maxX, minY, maxY, minZ, maxZ };
    // Keep startZ/endZ legacy properties populated for compatibility
    chunk.startZ = maxZ;
    chunk.endZ = minZ;

    this.chunks.push(chunk);
    if (!this._isFastForwarding) {
      for (let i = 0; i < this._chunkListeners.length; i++) {
        const fn = this._chunkListeners[i].onCreate;
        if (fn) fn(chunk);
      }
    }
  }

  getActiveTorches() {
    return this.activeTorches;
  }

  getActiveBraziers() {
    return this.activeBraziers;
  }

  /**
   * Returns all oriented colliders near world (x, z) for fast player physics & camera ray checks.
   */
  getNearbyColliders(x, z, radius = 15) {
    const results = [];
    const minX = x - radius;
    const maxX = x + radius;
    const minZ = z - radius;
    const maxZ = z + radius;

    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      const b = chunk.bounds;
      if (b.maxX < minX || b.minX > maxX || b.maxZ < minZ || b.minZ > maxZ) continue;
      const list = chunk.colliders;
      for (let j = 0; j < list.length; j++) {
        const c = list[j];
        if (c.maxX < minX || c.minX > maxX || c.maxZ < minZ || c.minZ > maxZ) continue;
        results.push(c);
      }
    }
    return results;
  }

  /**
   * Returns true if a world point collides with any solid world stone/gate/ramp geometry.
   */
  pointHitsSolid(pos, pad = 0) {
    const colliders = this.getNearbyColliders(pos.x, pos.z, 4);
    for (let i = 0; i < colliders.length; i++) {
      if (pointInsideOrientedCollider(pos.x, pos.y, pos.z, colliders[i], pad)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Checks whether a solid walkable oriented collider or ramp currently exists beneath (x, z).
   */
  hasWalkableSurfaceAt(x, z, radius = 0.55) {
    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      const b = chunk.bounds;
      if (b.maxX < x - radius || b.minX > x + radius || b.maxZ < z - radius || b.minZ > z + radius) {
        continue;
      }
      const list = chunk.colliders;
      for (let j = 0; j < list.length; j++) {
        const c = list[j];
        if (!c.walkable || c.disabled) continue;
        if (c.maxX < x - radius || c.minX > x + radius || c.maxZ < z - radius || c.minZ > z + radius) {
          continue;
        }
        const dx = x - c.cx;
        const dz = z - c.cz;
        const lx = dx * c.cosY - dz * c.sinY;
        const lz = dx * c.sinY + dz * c.cosY;
        if (Math.abs(lx) <= c.hx + radius && Math.abs(lz) <= c.hz + radius) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Estimates the true accumulated path distance (in meters) of a world position along generated chunks.
   */
  estimatePathProgressAt(pos) {
    if (!pos || this.chunks.length === 0) return { distance: 0, chunkIndex: 0 };

    let bestIdx = 0;
    let bestDistSq = Infinity;
    let bestT = 0;

    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      const ax = chunk.entryPos.x;
      const az = chunk.entryPos.z;
      const bx = chunk.exitPos.x;
      const bz = chunk.exitPos.z;

      const vx = bx - ax;
      const vz = bz - az;
      const segLenSq = vx * vx + vz * vz;

      let t = 0;
      if (segLenSq > 1e-4) {
        t = clamp(((pos.x - ax) * vx + (pos.z - az) * vz) / segLenSq, 0, 1);
      }

      const px = ax + vx * t;
      const pz = az + vz * t;
      const dx = pos.x - px;
      const dz = pos.z - pz;
      const dy = pos.y - (chunk.entryPos.y + (chunk.exitPos.y - chunk.entryPos.y) * t);
      const dSq = dx * dx + dz * dz + dy * dy * 0.25;

      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = i;
        bestT = t;
      }
    }

    const bestChunk = this.chunks[bestIdx];
    const dist =
      bestChunk.distanceStart + (bestChunk.distanceEnd - bestChunk.distanceStart) * bestT;
    return { distance: Math.max(0, dist), chunkIndex: bestIdx };
  }

  /**
   * Updates true curved-path distance tracking, biome rotation, checkpoint activation,
   * ahead-of-player streaming, and safe behind-player/lastSafePosition cleanup.
   */
  update(playerPos, isGrounded = false, protectedPos = null) {
    // 1. Compute real distance along the curved/vertical fortress path (not just -Z)
    const progress = this.estimatePathProgressAt(playerPos);
    this.worldState.distanceMeters = Math.round(progress.distance * 10) / 10;
    if (this.worldState.distanceMeters > this.worldState.maxDistanceMeters) {
      this.worldState.maxDistanceMeters = this.worldState.distanceMeters;
    }

    // 2. Update active biome preset smoothly every 300m
    const biomeIdx =
      Math.floor(this.worldState.distanceMeters / this.worldState.specialRoomInterval) %
      BIOME_PRESETS.length;
    this.worldState.activeBiomeIndex = biomeIdx;
    this.worldState.activeBiome = BIOME_PRESETS[biomeIdx];

    // 3. Check automatic checkpoints in oriented local space when grounded
    if (isGrounded) {
      for (let i = 0; i < this.chunks.length; i++) {
        const cp = this.chunks[i].checkpoint;
        if (!cp || cp.activated) continue;

        const dx = playerPos.x - cp.spawnPos.x;
        const dz = playerPos.z - cp.spawnPos.z;
        const nearXZ = dx * dx + dz * dz <= cp.triggerRadiusSq;
        const nearY = Math.abs(playerPos.y - cp.spawnPos.y) < 1.9;

        if (nearXZ && nearY) {
          cp.activated = true;
          if (cp.brazier) cp.brazier.setActivated(true);
          this.worldState.activeCheckpoint = {
            position: cp.spawnPos.clone(),
            yaw: cp.yaw,
            segmentId: cp.segmentId,
            distanceMeters: Math.round(cp.distanceMeters),
          };
        }
      }
    }

    // 4. Stream new architectural modules ahead along the spatial cursor
    const targetGeneratedDist = Math.max(progress.distance, this.worldState.distanceMeters) + 165;
    let safety = 0;
    while (this.generatedDistance < targetGeneratedDist && safety < 24) {
      this._generateNextSegment();
      safety++;
    }

    // 5. Safely cull old chunks far behind BOTH player AND lastSafePosition
    const protProgress =
      protectedPos && Number.isFinite(protectedPos.x) && Number.isFinite(protectedPos.z)
        ? this.estimatePathProgressAt(protectedPos)
        : progress;
    const minKeepDist = Math.min(progress.distance, protProgress.distance) - 82;
    const protectedChunk = this.chunks[protProgress.chunkIndex] || null;

    while (this.chunks.length > 4 && this.chunks[0].distanceEnd < minKeepDist) {
      const oldest = this.chunks[0];
      // Never unload the chunk supporting lastSafePosition or its immediate predecessor
      if (protectedChunk && oldest.id >= protectedChunk.id - 1) break;
      this.chunks.shift();
      this._disposeChunk(oldest);
    }
  }

  /**
   * Deterministically synchronizes the curved non-linear fortress around a loaded PNG save coordinate
   * so every rampart, curve, staircase, cloister, and 300m puzzle room physically exists before placing the player.
   */
  syncToPosition(targetPos, savedDistanceMeters = null, savedMaxDistanceMeters = null) {
    const targetX = Number.isFinite(targetPos.x) ? targetPos.x : 0;
    const targetY = Number.isFinite(targetPos.y) ? targetPos.y : 0.05;
    const targetZ = Number.isFinite(targetPos.z) ? targetPos.z : -2.5;
    const targetVec = new THREE.Vector3(targetX, targetY, targetZ);

    const targetDist =
      Number.isFinite(savedDistanceMeters) && savedDistanceMeters >= 0
        ? savedDistanceMeters
        : Math.max(0, Math.hypot(targetX, targetZ + 2.5));

    // Always rebuild cleanly from deterministic seed so 300m Puzzle Rooms match restored mathState
    while (this.chunks.length > 0) {
      this._disposeChunk(this.chunks.pop());
    }
    this.rng = createRng(this.seed);
    this.segmentCounter = 0;
    this.cursorPos.set(0, 0, 2);
    this.cursorYaw = 0;
    this.generatedDistance = 0;
    this.lastCheckpointDist = 0;
    this.lastSegmentType = '';
    this._lastTurnDir = 1;
    this.worldState.nextSpecialRoomDistance = this.worldState.specialRoomInterval;
    this.worldState.specialRoomAnchors = [];

    const generateUntilDist = targetDist + 165;
    const keepBehindDist = targetDist - 85;
    let safety = 0;
    const maxSteps = Math.max(260, Math.ceil(generateUntilDist / 8) + 80);

    try {
      this._isFastForwarding = 42 < keepBehindDist;
      this._buildStartingBastion();

      while (this.generatedDistance < generateUntilDist && safety < maxSteps) {
        // Skip spawning heavy murals/enemies/collectibles for distant chunks that will be culled immediately
        this._isFastForwarding = this.generatedDistance + 42 < keepBehindDist;
        this._generateNextSegment();
        safety++;

        while (this.chunks.length > 4 && this.chunks[0].distanceEnd < keepBehindDist) {
          const oldest = this.chunks[0];
          this.chunks.shift();
          this._disposeChunk(oldest);
        }
      }
    } finally {
      this._isFastForwarding = false;
    }

    while (this.chunks.length > 4 && this.chunks[0].distanceEnd < keepBehindDist) {
      const oldest = this.chunks[0];
      this.chunks.shift();
      this._disposeChunk(oldest);
    }

    // Guarantee a solid walkable stone surface beneath the restored coordinate
    let resolved = targetVec.clone();
    if (!this.hasWalkableSurfaceAt(resolved.x, resolved.z, 0.55)) {
      const snapped = this._findNearestWalkableSpot(resolved, targetDist);
      if (snapped) {
        resolved.copy(snapped);
      }
    }

    const actualProgress = this.estimatePathProgressAt(resolved);
    this.worldState.distanceMeters = Math.round(
      (Number.isFinite(savedDistanceMeters) ? savedDistanceMeters : actualProgress.distance) * 10
    ) / 10;
    this.worldState.maxDistanceMeters = Number.isFinite(savedMaxDistanceMeters)
      ? Math.max(this.worldState.distanceMeters, savedMaxDistanceMeters)
      : Math.max(this.worldState.distanceMeters, actualProgress.distance);

    const biomeIdx =
      Math.floor(this.worldState.distanceMeters / this.worldState.specialRoomInterval) %
      BIOME_PRESETS.length;
    this.worldState.activeBiomeIndex = biomeIdx;
    this.worldState.activeBiome = BIOME_PRESETS[biomeIdx];

    const hostChunk = this.chunks[actualProgress.chunkIndex];
    const resolvedYaw = hostChunk ? hostChunk.entryYaw : 0;

    this.worldState.activeCheckpoint = {
      position: resolved.clone(),
      yaw: resolvedYaw,
      segmentId: this.segmentCounter,
      distanceMeters: Math.round(this.worldState.distanceMeters),
    };

    return resolved;
  }

  _findNearestWalkableSpot(targetPos, targetDist = null) {
    let best = null;
    let bestScore = Infinity;

    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      if (
        targetDist !== null &&
        (chunk.distanceEnd < targetDist - 60 || chunk.distanceStart > targetDist + 60)
      ) {
        continue;
      }

      for (let j = 0; j < chunk.colliders.length; j++) {
        const c = chunk.colliders[j];
        if (!c.walkable || c.disabled) continue;

        const dx = targetPos.x - c.cx;
        const dz = targetPos.z - c.cz;
        const lx = dx * c.cosY - dz * c.sinY;
        const lz = dx * c.sinY + dz * c.cosY;

        const padX = Math.min(0.55, c.hx * 0.5);
        const padZ = Math.min(0.55, c.hz * 0.5);
        const clx = clamp(lx, -c.hx + padX, c.hx - padX);
        const clz = clamp(lz, -c.hz + padZ, c.hz - padZ);

        const wx = c.cx + clx * c.cosY + clz * c.sinY;
        const wz = c.cz - clx * c.sinY + clz * c.cosY;
        const wy = c.isRamp ? sampleRampHeightAt(c, wx, wz) : c.maxY;

        const dSq =
          (wx - targetPos.x) * (wx - targetPos.x) +
          (wz - targetPos.z) * (wz - targetPos.z) +
          (wy - targetPos.y) * (wy - targetPos.y) * 0.35;

        if (dSq < bestScore) {
          bestScore = dSq;
          best = new THREE.Vector3(wx, wy, wz);
        }
      }
    }

    return best;
  }

  // ============================================================================
  // CHUNK SHELL & ORIENTED LOCAL GEOMETRY / COLLIDER BUILDERS
  // ============================================================================

  _createChunkShell(type) {
    const id = this.segmentCounter++;
    const biomeIdx =
      Math.floor(this.generatedDistance / this.worldState.specialRoomInterval) %
      BIOME_PRESETS.length;

    const group = new THREE.Group();
    group.name = `Chunk_${id}_${type}`;
    group.position.copy(this.cursorPos);
    group.rotation.y = this.cursorYaw;
    this.rootGroup.add(group);

    return {
      id,
      type,
      biomeIndex: biomeIdx,
      group,
      entryPos: this.cursorPos.clone(),
      entryYaw: this.cursorYaw,
      exitPos: this.cursorPos.clone(),
      exitYaw: this.cursorYaw,
      distanceStart: this.generatedDistance,
      distanceEnd: this.generatedDistance,
      colliders: [],
      spawnDecks: [],
      geometries: [],
      torches: [],
      braziers: [],
      checkpoint: null,
      bounds: null,
      startZ: this.cursorPos.z,
      endZ: this.cursorPos.z,
    };
  }

  /**
   * Advances the global spatial cursor relative to the chunk's local exit transform.
   */
  _finalizeChunkCursor(chunk, localExitX, localExitY, localExitZ, deltaYaw, pathLength) {
    const worldExit = localToWorldXZ(
      chunk.entryPos,
      chunk.entryYaw,
      localExitX,
      localExitY,
      localExitZ
    );
    const nextYaw = clamp(chunk.entryYaw + deltaYaw, -MAX_COURSE_YAW, MAX_COURSE_YAW);

    chunk.exitPos.copy(worldExit);
    chunk.exitYaw = nextYaw;
    chunk.distanceEnd = chunk.distanceStart + Math.max(1, pathLength);

    this.cursorPos.copy(worldExit);
    this.cursorYaw = nextYaw;
    this.generatedDistance = chunk.distanceEnd;
  }

  /**
   * Adds a box mesh inside chunk.group (positioned in chunk-local space with optional localYaw)
   * and registers an exact world-space oriented OBB collider + optional oriented spawnDeck.
   */
  _addLocalBox(
    chunk,
    {
      lx,
      ly,
      lz,
      w,
      h,
      d,
      localYaw = 0,
      material,
      collider = true,
      walkable = true,
      castShadow = true,
      receiveShadow = true,
      recordDeck = true,
    }
  ) {
    const geo = new THREE.BoxGeometry(w, h, d);
    chunk.geometries.push(geo);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(lx, ly, lz);
    if (localYaw !== 0) mesh.rotation.y = localYaw;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    chunk.group.add(mesh);

    if (collider) {
      const worldCenter = localToWorldXZ(chunk.entryPos, chunk.entryYaw, lx, ly, lz);
      const totalYaw = chunk.entryYaw + localYaw;
      const col = createOrientedCollider({
        cx: worldCenter.x,
        cy: worldCenter.y,
        cz: worldCenter.z,
        hx: w * 0.5,
        hy: h * 0.5,
        hz: d * 0.5,
        yaw: totalYaw,
        walkable,
      });
      chunk.colliders.push(col);

      if (walkable && recordDeck && w >= 2.6 && d >= 2.8) {
        chunk.spawnDecks.push({
          cx: worldCenter.x,
          cy: worldCenter.y,
          cz: worldCenter.z,
          centerX: worldCenter.x,
          centerZ: worldCenter.z,
          topY: col.maxY,
          width: w,
          length: d,
          hx: w * 0.5,
          hz: d * 0.5,
          yaw: totalYaw,
          cosY: col.cosY,
          sinY: col.sinY,
          minX: col.minX,
          maxX: col.maxX,
          minZ: col.minZ,
          maxZ: col.maxZ,
          distanceMeters: chunk.distanceStart + Math.abs(lz),
        });
      }
      return { mesh, collider: col };
    }
    return { mesh, collider: null };
  }

  /**
   * Registers an invisible continuous sloped ramp collider in chunk-local coordinates
   * so running/riding up & down sculpted gothic stone stairs is 100% smooth and snag-free.
   */
  _addLocalRampCollider(chunk, { lx, lz, w, d, localStartY, localEndY, localYaw = 0 }) {
    const worldStartY = chunk.entryPos.y + localStartY;
    const worldEndY = chunk.entryPos.y + localEndY;
    const midLocalY = (localStartY + localEndY) * 0.5;
    const worldCenter = localToWorldXZ(chunk.entryPos, chunk.entryYaw, lx, midLocalY, lz);
    const totalYaw = chunk.entryYaw + localYaw;

    const col = createOrientedCollider({
      cx: worldCenter.x,
      cy: worldCenter.y,
      cz: worldCenter.z,
      hx: w * 0.5,
      hy: 0.75,
      hz: d * 0.5,
      yaw: totalYaw,
      walkable: true,
      isRamp: true,
      rampStartY: worldStartY,
      rampEndY: worldEndY,
    });
    chunk.colliders.push(col);
    return col;
  }

  _addLocalTorch(
    chunk,
    { lx, ly, lz, rotY = 0, intensityScale = 1.0, distanceScale = 1.0, color = 0xff7b24 }
  ) {
    const torch = createWallTorch(this.materials, this.rng() * Math.PI * 2);
    torch.group.position.set(lx, ly, lz);
    torch.group.rotation.y = rotY;
    torch.intensityScale = intensityScale;
    torch.distanceScale = distanceScale;
    torch.color = color;
    chunk.group.add(torch.group);
    chunk.torches.push(torch);
    this.activeTorches.push(torch);
    return torch;
  }

  _addLocalMerlons(
    chunk,
    {
      lx = 0,
      ly = 0,
      lzStart = 0,
      lzEnd = -12,
      width = 6,
      addTorches = true,
      leftOpen = false,
      rightOpen = false,
      localYaw = 0,
    }
  ) {
    const length = Math.abs(lzEnd - lzStart);
    const midZ = (lzStart + lzEnd) * 0.5;
    const wallThick = 0.52;
    const parapetH = 0.88;
    const halfW = width * 0.5 - wallThick * 0.5;
    const c = Math.cos(localYaw);
    const s = Math.sin(localYaw);

    const toChunkLocal = (ox, oy, oz) => ({
      lx: lx + ox * c + oz * s,
      ly: ly + oy,
      lz: midZ - ox * s + oz * c,
    });

    for (const side of [-1, 1]) {
      if ((side === -1 && leftOpen) || (side === 1 && rightOpen)) continue;
      const pPos = toChunkLocal(side * halfW, parapetH * 0.5, 0);
      this._addLocalBox(chunk, {
        lx: pPos.lx,
        ly: pPos.ly,
        lz: pPos.lz,
        w: wallThick,
        h: parapetH,
        d: length,
        localYaw,
        material: this.materials.gothicStone,
        collider: true,
        walkable: false,
        recordDeck: false,
      });

      const count = Math.max(2, Math.floor(length / 2.5));
      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const oz = length * 0.5 - t * length;
        const mPos = toChunkLocal(side * halfW, parapetH + 0.34, oz);
        this._addLocalBox(chunk, {
          lx: mPos.lx,
          ly: mPos.ly,
          lz: mPos.lz,
          w: wallThick + 0.08,
          h: 0.68,
          d: 1.02,
          localYaw,
          material: this.materials.gothicTrim,
          collider: false,
        });

        if (addTorches && i % 3 === 1) {
          const tPos = toChunkLocal(side * (halfW - 0.32), parapetH + 0.2, oz);
          this._addLocalTorch(chunk, {
            lx: tPos.lx,
            ly: tPos.ly,
            lz: tPos.lz,
            rotY: localYaw + (side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5),
          });
        }
      }
    }
  }

  _attachLocalCheckpoint(chunk, lx, ly, lz, width, activated = false) {
    const side = this.rng() < 0.5 ? -1 : 1;
    const brazierX = lx + side * Math.max(1.4, width * 0.5 - 1.05);
    const brazier = createCheckpointBrazier(this.materials);
    brazier.group.position.set(brazierX, ly, lz);
    brazier.setActivated(activated);
    chunk.group.add(brazier.group);
    chunk.braziers.push(brazier);
    this.activeBraziers.push(brazier);

    const worldSpawn = localToWorldXZ(chunk.entryPos, chunk.entryYaw, lx, ly + 0.05, lz);
    const distMeters = chunk.distanceStart + Math.abs(lz);

    chunk.checkpoint = {
      segmentId: chunk.id,
      spawnPos: worldSpawn,
      yaw: chunk.entryYaw,
      triggerRadiusSq: Math.pow(Math.max(3.6, width * 0.6), 2),
      distanceMeters: distMeters,
      activated,
      brazier,
    };
    this.lastCheckpointDist = distMeters;
  }

  _addBackgroundGothicScenery(chunk, localMidZ) {
    const count = 1 + (this.rng() > 0.45 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const side = i === 0 ? (this.rng() < 0.5 ? -1 : 1) : -1;
      const offsetX = side * (16 + this.rng() * 20);
      const offsetZ = localMidZ + (this.rng() - 0.5) * 14;
      const height = 22 + this.rng() * 22;
      const radius = 2.4 + this.rng() * 1.9;
      const tower = createWatchtower(
        this.materials,
        { radius, height, withSpire: this.rng() > 0.28 },
        chunk.geometries
      );
      tower.position.set(offsetX, -14 - this.rng() * 8, offsetZ);
      chunk.group.add(tower);
    }
  }

  // ============================================================================
  // SEGMENT SCHEDULER (BIOME WEIGHTS + 300M SPECIAL ROOMS)
  // ============================================================================

  _pickBiomeWeightedType(biome) {
    const entries = Object.entries(biome.weights);
    let total = 0;
    const filtered = [];
    for (let i = 0; i < entries.length; i++) {
      const [type, weight] = entries[i];
      // Prevent back-to-back identical segments for rich architectural pacing
      const adjWeight = type === this.lastSegmentType ? weight * 0.25 : weight;
      filtered.push([type, adjWeight]);
      total += adjWeight;
    }

    let roll = this.rng() * total;
    for (let i = 0; i < filtered.length; i++) {
      roll -= filtered[i][1];
      if (roll <= 0) return filtered[i][0];
    }
    return 'rampart';
  }

  _generateNextSegment() {
    // 1. Trigger a 300m Puzzle Room Sanctuary aligned exactly to cursorPos & cursorYaw
    if (this.generatedDistance >= this.worldState.nextSpecialRoomDistance - 12) {
      this._buildSpecialRoomAnchor();
      return;
    }

    const biomeIdx =
      Math.floor(this.generatedDistance / this.worldState.specialRoomInterval) %
      BIOME_PRESETS.length;
    const biome = BIOME_PRESETS[biomeIdx];

    const type = this._pickBiomeWeightedType(biome);
    if (type === 'curvedRampart') {
      this._buildCurvedRampart();
    } else if (type === 'gothicStairs') {
      this._buildGothicStairs(biome);
    } else if (type === 'tieredPlatforms') {
      this._buildTieredPlatforms();
    } else if (type === 'coveredCloister') {
      this._buildCoveredCloister();
    } else if (type === 'ruinedViaduct') {
      this._buildRuinedViaduct();
    } else {
      this._buildStraightRampart();
    }
  }

  // ============================================================================
  // ARCHITECTURAL MODULES
  // ============================================================================

  /**
   * Module 0: Starting Bastion at origin facing -Z.
   */
  _buildStartingBastion() {
    const chunk = this._createChunkShell('startingBastion');
    const length = 22;
    const width = 6.8;
    const midZ = -length * 0.5;

    this._addLocalBox(chunk, {
      lx: 0,
      ly: -0.6,
      lz: midZ,
      w: width,
      h: 1.2,
      d: length,
      material: this.materials.gothicFloor,
    });
    this._addLocalBox(chunk, {
      lx: 0,
      ly: -11.5,
      lz: midZ,
      w: width - 0.5,
      h: 21,
      d: length - 0.4,
      material: this.materials.gothicStone,
      collider: false,
    });

    // Rear parapet closing off the spawn behind player
    this._addLocalBox(chunk, {
      lx: 0,
      ly: 0.65,
      lz: -0.25,
      w: width,
      h: 1.3,
      d: 0.65,
      material: this.materials.gothicStone,
      collider: true,
      walkable: false,
      recordDeck: false,
    });

    this._addLocalMerlons(chunk, {
      lzStart: 0,
      lzEnd: -length,
      width,
      addTorches: true,
    });

    const exitArch = createGothicArch(this.materials, width - 0.6, 5.6, chunk.geometries);
    exitArch.position.set(0, 0, -length + 2.2);
    chunk.group.add(exitArch);

    this._attachLocalCheckpoint(chunk, 0, 0, -4.5, width, true);
    this._addBackgroundGothicScenery(chunk, midZ);

    this._finalizeChunkCursor(chunk, 0, 0, -length, 0, length);
    this.lastSegmentType = 'startingBastion';
    this._commitChunk(chunk);
  }

  /**
   * Module 1: Straight Gothic Rampart with controlled parkour hurdles / short leaps.
   */
  _buildStraightRampart() {
    const chunk = this._createChunkShell('rampart');
    const gap = 1.6 + this.rng() * 1.4;
    const length = 16 + Math.floor(this.rng() * 6);
    const width = 5.8 + this.rng() * 1.0;
    const zStart = -gap;
    const zEnd = zStart - length;
    const midZ = (zStart + zEnd) * 0.5;

    this._addLocalBox(chunk, {
      lx: 0,
      ly: -0.6,
      lz: midZ,
      w: width,
      h: 1.2,
      d: length,
      material: this.materials.gothicFloor,
    });
    this._addLocalBox(chunk, {
      lx: 0,
      ly: -11.5,
      lz: midZ,
      w: width - 0.5,
      h: 21,
      d: length - 0.4,
      material: this.materials.gothicStone,
      collider: false,
    });

    this._addLocalMerlons(chunk, { lzStart: zStart, lzEnd: zEnd, width, addTorches: true });

    // Optional low jumpable stone barricade across middle of rampart for parkour rhythm
    if (this.rng() > 0.35) {
      this._addLocalBox(chunk, {
        lx: 0,
        ly: 0.48,
        lz: midZ,
        w: width - 1.5,
        h: 0.96,
        d: 0.85,
        material: this.materials.gothicTrim,
        collider: true,
        walkable: true,
        recordDeck: false,
      });
    }

    const arch = createGothicArch(this.materials, width - 0.5, 5.4, chunk.geometries);
    arch.position.set(0, 0, zStart - 2.6);
    chunk.group.add(arch);

    if (chunk.distanceStart - this.lastCheckpointDist >= 46) {
      this._attachLocalCheckpoint(chunk, 0, 0, zStart - 3.6, width, false);
    }

    this._addBackgroundGothicScenery(chunk, midZ);
    this._finalizeChunkCursor(chunk, 0, 0, zEnd, 0, gap + length);
    this.lastSegmentType = 'rampart';
    this._commitChunk(chunk);
  }

  /**
   * Module 2: Curved Gothic Wall (30°, 45°, or 60° Left/Right) constructed from smoothly
   * chained angled stone segments that turn the fortress course and camera naturally.
   */
  _buildCurvedRampart() {
    const chunk = this._createChunkShell('curvedRampart');
    const angleChoicesDeg = [30, 45, 60];
    const absAngleDeg = angleChoicesDeg[Math.floor(this.rng() * angleChoicesDeg.length)];
    const absAngle = THREE.MathUtils.degToRad(absAngleDeg);

    // Choose turn direction safely within [-MAX_COURSE_YAW, +MAX_COURSE_YAW]
    let turnDir = -this._lastTurnDir;
    if (this.cursorYaw + turnDir * absAngle > MAX_COURSE_YAW) {
      turnDir = -1;
    } else if (this.cursorYaw + turnDir * absAngle < -MAX_COURSE_YAW) {
      turnDir = 1;
    }
    this._lastTurnDir = turnDir;

    const totalTurn = clamp(
      this.cursorYaw + turnDir * absAngle,
      -MAX_COURSE_YAW,
      MAX_COURSE_YAW
    ) - this.cursorYaw;

    const width = 6.0;
    const segCount = absAngleDeg >= 60 ? 7 : absAngleDeg >= 45 ? 6 : 5;
    const stepLen = 3.8;
    const stepYaw = totalTurn / segCount;

    let lx = 0;
    let lz = 0;
    let localYaw = 0;
    let totalPath = 0;

    for (let i = 0; i < segCount; i++) {
      const segYaw = localYaw + stepYaw * 0.5;
      const fwdX = -Math.sin(segYaw);
      const fwdZ = -Math.cos(segYaw);

      const midX = lx + fwdX * (stepLen * 0.5);
      const midZ = lz + fwdZ * (stepLen * 0.5);

      // Slight length overlap (+0.55) ensures seamless stone flooring across outer curve edges
      this._addLocalBox(chunk, {
        lx: midX,
        ly: -0.6,
        lz: midZ,
        w: width,
        h: 1.2,
        d: stepLen + 0.65,
        localYaw: segYaw,
        material: this.materials.gothicFloor,
        recordDeck: i === Math.floor(segCount * 0.5),
      });

      // Under-wall masonry pier
      this._addLocalBox(chunk, {
        lx: midX,
        ly: -11.4,
        lz: midZ,
        w: width - 0.6,
        h: 20.6,
        d: stepLen + 0.2,
        localYaw: segYaw,
        material: this.materials.gothicStone,
        collider: false,
      });

      // Outer & inner angled battlements along the curve
      const rightX = Math.cos(segYaw);
      const rightZ = -Math.sin(segYaw);
      const halfW = width * 0.5 - 0.28;

      for (const side of [-1, 1]) {
        const px = midX + rightX * (side * halfW);
        const pz = midZ + rightZ * (side * halfW);
        this._addLocalBox(chunk, {
          lx: px,
          ly: 0.45,
          lz: pz,
          w: 0.52,
          h: 0.9,
          d: stepLen + 0.35,
          localYaw: segYaw,
          material: this.materials.gothicStone,
          collider: true,
          walkable: false,
          recordDeck: false,
        });

        // Crenelation merlon on each curved facet
        this._addLocalBox(chunk, {
          lx: px,
          ly: 1.24,
          lz: pz,
          w: 0.6,
          h: 0.68,
          d: 1.15,
          localYaw: segYaw,
          material: this.materials.gothicTrim,
          collider: false,
        });

        // Warm outer-curve torches guiding the player's eye around the bend
        if (i % 2 === 1 && side === -Math.sign(totalTurn || 1)) {
          const tx = midX + rightX * (side * (halfW - 0.34));
          const tz = midZ + rightZ * (side * (halfW - 0.34));
          this._addLocalTorch(chunk, {
            lx: tx,
            ly: 1.12,
            lz: tz,
            rotY: segYaw + (side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5),
            intensityScale: 1.15,
          });
        }
      }

      if (i === Math.floor(segCount * 0.5)) {
        const arch = createGothicArch(this.materials, width - 0.6, 5.4, chunk.geometries);
        arch.position.set(midX, 0, midZ);
        arch.rotation.y = segYaw;
        chunk.group.add(arch);
      }

      lx += fwdX * stepLen;
      lz += fwdZ * stepLen;
      localYaw += stepYaw;
      totalPath += stepLen;
    }

    this._addBackgroundGothicScenery(chunk, lz * 0.5);
    this._finalizeChunkCursor(chunk, lx, 0, lz, totalTurn, totalPath);
    this.lastSegmentType = 'curvedRampart';
    this._commitChunk(chunk);
  }

  /**
   * Module 3: Ascending or Descending Gothic Stone Staircase.
   * Visual carved steps + stone balustrades paired with an invisible continuous ramp collider
   * for zero-bump, vibration-free sprinting & mounted riding.
   */
  _buildGothicStairs(biome) {
    const chunk = this._createChunkShell('gothicStairs');
    const width = 5.6;
    const entryLen = 3.2;
    const stairLen = 12.6;
    const exitLen = 3.8;

    // Choose up or down while respecting vertical altitude bounds & High Keep bias
    let goUp = biome.id === 'highKeep' ? this.rng() < 0.78 : this.rng() < 0.55;
    if (this.cursorPos.y >= MAX_COURSE_Y - 4.5) goUp = false;
    if (this.cursorPos.y <= MIN_COURSE_Y + 4.5) goUp = true;

    const deltaY = goUp ? 3.4 + this.rng() * 1.1 : -(3.2 + this.rng() * 1.0);

    // 1. Entry landing terrace
    this._addLocalBox(chunk, {
      lx: 0,
      ly: -0.6,
      lz: -entryLen * 0.5,
      w: width,
      h: 1.2,
      d: entryLen,
      material: this.materials.gothicFloor,
      recordDeck: false,
    });
    this._addLocalBox(chunk, {
      lx: 0,
      ly: -11.5,
      lz: -entryLen * 0.5,
      w: width - 0.5,
      h: 21,
      d: entryLen,
      material: this.materials.gothicStone,
      collider: false,
    });

    // 2. Sculpted visual stone steps (collider: false)
    const stepCount = 14;
    const stepDepth = stairLen / stepCount;
    const stepRise = deltaY / stepCount;
    const stairStartZ = -entryLen;
    const stairEndZ = stairStartZ - stairLen;

    for (let i = 0; i < stepCount; i++) {
      const t = (i + 0.5) / stepCount;
      const sy = deltaY * t;
      const sz = stairStartZ - (i + 0.5) * stepDepth;

      // Step tread slab
      this._addLocalBox(chunk, {
        lx: 0,
        ly: sy - Math.abs(stepRise) * 0.5 - 0.25,
        lz: sz,
        w: width - 0.9,
        h: Math.abs(stepRise) + 0.55,
        d: stepDepth + 0.14,
        material: i % 2 === 0 ? this.materials.gothicFloor : this.materials.gothicTrim,
        collider: false,
      });

      // Supporting masonry beneath stairs
      this._addLocalBox(chunk, {
        lx: 0,
        ly: sy - 11.2,
        lz: sz,
        w: width - 0.6,
        h: 21.5,
        d: stepDepth + 0.08,
        material: this.materials.gothicStone,
        collider: false,
      });

      // Stepped stone side balustrades (visual + physical side guardrails)
      const wallH = 1.05;
      for (const side of [-1, 1]) {
        this._addLocalBox(chunk, {
          lx: side * (width * 0.5 - 0.28),
          ly: sy + wallH * 0.5 - 0.1,
          lz: sz,
          w: 0.56,
          h: wallH + 0.4,
          d: stepDepth + 0.12,
          material: this.materials.gothicStone,
          collider: true,
          walkable: false,
          recordDeck: false,
        });
      }

      if (i === 4 || i === 10) {
        for (const side of [-1, 1]) {
          this._addLocalTorch(chunk, {
            lx: side * (width * 0.5 - 0.6),
            ly: sy + 1.15,
            lz: sz,
            rotY: side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5,
          });
        }
      }
    }

    // 3. Single continuous invisible sloped ramp collider covering the entire flight
    this._addLocalRampCollider(chunk, {
      lx: 0,
      lz: (stairStartZ + stairEndZ) * 0.5,
      w: width - 1.0,
      d: stairLen + 0.35,
      localStartY: 0,
      localEndY: deltaY,
    });

    // 4. Exit landing terrace
    const exitMidZ = stairEndZ - exitLen * 0.5;
    this._addLocalBox(chunk, {
      lx: 0,
      ly: deltaY - 0.6,
      lz: exitMidZ,
      w: width,
      h: 1.2,
      d: exitLen,
      material: this.materials.gothicFloor,
      recordDeck: true,
    });
    this._addLocalBox(chunk, {
      lx: 0,
      ly: deltaY - 11.5,
      lz: exitMidZ,
      w: width - 0.5,
      h: 21,
      d: exitLen,
      material: this.materials.gothicStone,
      collider: false,
    });
    this._addLocalMerlons(chunk, {
      ly: deltaY,
      lzStart: stairEndZ,
      lzEnd: stairEndZ - exitLen,
      width,
      addTorches: false,
    });

    // Gothic framing arches at foot and crest of the staircase
    const footArch = createGothicArch(this.materials, width - 0.5, 5.4, chunk.geometries);
    footArch.position.set(0, 0, -1.6);
    chunk.group.add(footArch);

    const crestArch = createGothicArch(this.materials, width - 0.5, 5.4, chunk.geometries);
    crestArch.position.set(0, deltaY, stairEndZ - 1.2);
    chunk.group.add(crestArch);

    if (chunk.distanceStart - this.lastCheckpointDist >= 46) {
      this._attachLocalCheckpoint(chunk, 0, deltaY, exitMidZ, width, false);
    }

    this._addBackgroundGothicScenery(chunk, stairEndZ * 0.5);
    const totalLength = entryLen + stairLen + exitLen;
    this._finalizeChunkCursor(
      chunk,
      0,
      deltaY,
      -totalLength,
      0,
      Math.hypot(totalLength, deltaY)
    );
    this.lastSegmentType = 'gothicStairs';
    this._commitChunk(chunk);
  }

  /**
   * Module 4: Tiered Vertical Parkour Platforms, Short Towers & Hanging Bridges.
   */
  _buildTieredPlatforms() {
    const chunk = this._createChunkShell('tieredPlatforms');
    const steps = 4;
    let lz = 0;
    let ly = 0;
    let lx = 0;
    let totalPath = 0;

    let trendUp = this.rng() < 0.52;
    if (this.cursorPos.y >= MAX_COURSE_Y - 5) trendUp = false;
    if (this.cursorPos.y <= MIN_COURSE_Y + 5) trendUp = true;

    for (let i = 0; i < steps; i++) {
      const gap = 2.6 + this.rng() * 1.4;
      const platLen = 4.2 + this.rng() * 1.6;
      const platW = 4.2 + this.rng() * 1.2;
      const stepDeltaY = trendUp
        ? 0.95 + this.rng() * 0.75
        : -(1.05 + this.rng() * 0.9);
      const nextY = clamp(this.cursorPos.y + ly + stepDeltaY, MIN_COURSE_Y, MAX_COURSE_Y) - this.cursorPos.y;
      const sideShift = i === steps - 1 ? 0 : (i % 2 === 0 ? 1 : -1) * (0.9 + this.rng() * 1.1);

      lz -= gap;
      const midZ = lz - platLen * 0.5;
      ly = nextY;
      lx = sideShift;

      // Balcony / Tower top platform
      this._addLocalBox(chunk, {
        lx,
        ly: ly - 0.55,
        lz: midZ,
        w: platW,
        h: 1.1,
        d: platLen,
        material: i % 2 === 0 ? this.materials.gothicFloor : this.materials.darkWood,
        recordDeck: true,
      });

      // Decorative trim cornice under platform
      this._addLocalBox(chunk, {
        lx,
        ly: ly - 1.25,
        lz: midZ,
        w: platW + 0.3,
        h: 0.35,
        d: platLen + 0.3,
        material: this.materials.gothicTrim,
        collider: false,
      });

      // Deep supporting gothic tower shaft plunging into the mist
      this._addLocalBox(chunk, {
        lx,
        ly: ly - 12.2,
        lz: midZ,
        w: platW - 0.9,
        h: 21.8,
        d: platLen - 0.9,
        material: this.materials.gothicStone,
        collider: false,
      });

      // Corner guide torch on each elevated balcony
      const tSide = i % 2 === 0 ? -1 : 1;
      this._addLocalTorch(chunk, {
        lx: lx + tSide * (platW * 0.5 - 0.35),
        ly: ly + 0.65,
        lz: midZ,
        rotY: tSide === -1 ? Math.PI * 0.5 : -Math.PI * 0.5,
      });

      lz -= platLen;
      totalPath += gap + platLen;
    }

    this._addBackgroundGothicScenery(chunk, lz * 0.5);
    this._finalizeChunkCursor(chunk, 0, ly, lz, 0, totalPath);
    this.lastSegmentType = 'tieredPlatforms';
    this._commitChunk(chunk);
  }

  /**
   * Module 5: Enclosed Covered Gothic Corridor / Cloister with vaulted ceiling,
   * side colonnade walls, pointed arches, and intense warm interior torches for high contrast.
   */
  _buildCoveredCloister() {
    const chunk = this._createChunkShell('coveredCloister');
    const gap = 1.4;
    const length = 24;
    const width = 6.4;
    const wallH = 5.4;
    const wallThick = 0.65;
    const zStart = -gap;
    const zEnd = zStart - length;
    const midZ = (zStart + zEnd) * 0.5;
    const halfW = width * 0.5;

    // Flagstone corridor floor
    this._addLocalBox(chunk, {
      lx: 0,
      ly: -0.6,
      lz: midZ,
      w: width,
      h: 1.2,
      d: length,
      material: this.materials.gothicFloor,
    });
    this._addLocalBox(chunk, {
      lx: 0,
      ly: -11.6,
      lz: midZ,
      w: width - 0.4,
      h: 21,
      d: length - 0.3,
      material: this.materials.gothicStone,
      collider: false,
    });

    // Enclosed lateral stone walls (with upper window clerestory band)
    for (const side of [-1, 1]) {
      this._addLocalBox(chunk, {
        lx: side * (halfW - wallThick * 0.5),
        ly: wallH * 0.5,
        lz: midZ,
        w: wallThick,
        h: wallH,
        d: length,
        material: this.materials.gothicStone,
        collider: true,
        walkable: false,
        recordDeck: false,
      });

      // Decorative exterior cornice along roofline
      this._addLocalBox(chunk, {
        lx: side * (halfW + 0.15),
        ly: wallH + 0.25,
        lz: midZ,
        w: 0.45,
        h: 0.45,
        d: length + 0.4,
        material: this.materials.gothicTrim,
        collider: false,
      });
    }

    // Solid vaulted ceiling slab (blocks jumping through roof + casts deep interior shade)
    this._addLocalBox(chunk, {
      lx: 0,
      ly: wallH + 0.35,
      lz: midZ,
      w: width + 0.4,
      h: 0.72,
      d: length,
      material: this.materials.gothicStone,
      collider: true,
      walkable: false,
      castShadow: true,
      recordDeck: false,
    });

    // Upper pitched dark-wood roof ridge above ceiling for dramatic gothic silhouette
    this._addLocalBox(chunk, {
      lx: 0,
      ly: wallH + 1.05,
      lz: midZ,
      w: width * 0.62,
      h: 0.85,
      d: length - 0.2,
      material: this.materials.darkWood,
      collider: false,
    });

    // Pointed gothic interior arches, stone columns & intense warm interior torches
    const bays = 4;
    for (let i = 0; i <= bays; i++) {
      const az = zStart - 1.2 - (i / bays) * (length - 2.4);
      const arch = createGothicArch(this.materials, width - wallThick * 1.4, wallH - 0.1, chunk.geometries);
      arch.position.set(0, 0, az);
      chunk.group.add(arch);

      // Transverse dark wood vault beam under ceiling
      this._addLocalBox(chunk, {
        lx: 0,
        ly: wallH - 0.2,
        lz: az,
        w: width - wallThick * 1.5,
        h: 0.32,
        d: 0.36,
        material: this.materials.darkWood,
        collider: false,
      });

      if (i < bays) {
        const bayMidZ = az - (length - 2.4) / (bays * 2);
        for (const side of [-1, 1]) {
          // Intense warm interior wall torch contrasting against dark vaulted corridor
          this._addLocalTorch(chunk, {
            lx: side * (halfW - wallThick - 0.14),
            ly: 2.35,
            lz: bayMidZ,
            rotY: side === -1 ? Math.PI * 0.5 : -Math.PI * 0.5,
            intensityScale: 1.62,
            distanceScale: 1.24,
            color: 0xff8c2e,
          });
        }
      }
    }

    if (chunk.distanceStart - this.lastCheckpointDist >= 42) {
      this._attachLocalCheckpoint(chunk, 0, 0, midZ, width - wallThick * 2, false);
    }

    this._addBackgroundGothicScenery(chunk, midZ);
    this._finalizeChunkCursor(chunk, 0, 0, zEnd, 0, gap + length);
    this.lastSegmentType = 'coveredCloister';
    this._commitChunk(chunk);
  }

  /**
   * Module 6: Narrow Ruined Gothic Viaduct / Bridge with crumbling parapets and a dramatic gap.
   */
  _buildRuinedViaduct() {
    const chunk = this._createChunkShell('ruinedViaduct');
    const gap = 2.0 + this.rng() * 1.2;
    const spanA = 9.5;
    const midBreak = 3.1 + this.rng() * 0.9;
    const spanB = 10.0;
    const width = 4.2;

    const zStartA = -gap;
    const zEndA = zStartA - spanA;
    const midZA = (zStartA + zEndA) * 0.5;

    const zStartB = zEndA - midBreak;
    const zEndB = zStartB - spanB;
    const midZB = (zStartB + zEndB) * 0.5;

    const dropY = this.cursorPos.y > MIN_COURSE_Y + 4 ? -(0.8 + this.rng() * 0.8) : 0.7;

    // Span A
    this._addLocalBox(chunk, {
      lx: 0,
      ly: -0.5,
      lz: midZA,
      w: width,
      h: 1.0,
      d: spanA,
      material: this.materials.gothicFloor,
    });
    this._addLocalBox(chunk, {
      lx: 0,
      ly: -12,
      lz: midZA,
      w: 2.2,
      h: 22.4,
      d: 2.4,
      material: this.materials.gothicStone,
      collider: false,
    });
    this._addLocalMerlons(chunk, {
      lzStart: zStartA,
      lzEnd: zEndA + 2.2,
      width,
      addTorches: true,
      rightOpen: true,
    });

    // Span B (stepped in Y)
    this._addLocalBox(chunk, {
      lx: 0,
      ly: dropY - 0.5,
      lz: midZB,
      w: width,
      h: 1.0,
      d: spanB,
      material: this.materials.gothicFloor,
    });
    this._addLocalBox(chunk, {
      lx: 0,
      ly: dropY - 12,
      lz: midZB,
      w: 2.2,
      h: 22.4,
      d: 2.4,
      material: this.materials.gothicStone,
      collider: false,
    });
    this._addLocalMerlons(chunk, {
      ly: dropY,
      lzStart: zStartB - 1.8,
      lzEnd: zEndB,
      width,
      addTorches: true,
      leftOpen: true,
    });

    const arch = createGothicArch(this.materials, width - 0.3, 4.9, chunk.geometries);
    arch.position.set(0, dropY, zEndB + 2.0);
    chunk.group.add(arch);

    this._addBackgroundGothicScenery(chunk, (midZA + midZB) * 0.5);
    const totalLen = gap + spanA + midBreak + spanB;
    this._finalizeChunkCursor(chunk, 0, dropY, zEndB, 0, totalLen);
    this.lastSegmentType = 'ruinedViaduct';
    this._commitChunk(chunk);
  }

  /**
   * 300-Meter Special Puzzle Room Sanctuary aligned 100% to cursorPos & cursorYaw.
   */
  _buildSpecialRoomAnchor() {
    const chunk = this._createChunkShell('specialRoomAnchor');
    const milestoneMeters = this.worldState.nextSpecialRoomDistance;
    const anchorIndex = Math.round(milestoneMeters / this.worldState.specialRoomInterval);

    const gap = 1.8;
    const length = 22;
    const width = 10.4;
    const zStart = -gap;
    const zEnd = zStart - length;
    const midZ = (zStart + zEnd) * 0.5;

    // Fortified sanctuary terrace floor
    this._addLocalBox(chunk, {
      lx: 0,
      ly: -0.65,
      lz: midZ,
      w: width,
      h: 1.3,
      d: length,
      material: this.materials.gothicFloor,
      recordDeck: false,
    });
    this._addLocalBox(chunk, {
      lx: 0,
      ly: -12.5,
      lz: midZ,
      w: width - 0.4,
      h: 22.5,
      d: length - 0.3,
      material: this.materials.gothicStone,
      collider: false,
    });

    this._addLocalMerlons(chunk, { lzStart: zStart, lzEnd: zEnd, width, addTorches: true });

    const entryArch = createGothicArch(this.materials, width - 0.5, 6.4, chunk.geometries);
    entryArch.position.set(0, 0, zStart - 1.5);
    chunk.group.add(entryArch);

    const exitArch = createGothicArch(this.materials, width - 0.5, 6.4, chunk.geometries);
    exitArch.position.set(0, 0, zEnd + 1.5);
    chunk.group.add(exitArch);

    this._attachLocalCheckpoint(chunk, 0, 0, zStart - 4.5, width, false);

    // Room container sits inside chunk.group at local (0, 0, midZ) -> automatically rotated by chunk.entryYaw!
    const roomContainer = new THREE.Group();
    roomContainer.name = `SpecialRoomAnchor_${milestoneMeters}m`;
    roomContainer.position.set(0, 0, midZ);
    chunk.group.add(roomContainer);

    const worldOrigin = localToWorldXZ(chunk.entryPos, chunk.entryYaw, 0, 0, midZ);
    const cosY = Math.cos(chunk.entryYaw);
    const sinY = Math.sin(chunk.entryYaw);

    const anchorDescriptor = {
      index: anchorIndex,
      distanceMeters: milestoneMeters,
      origin: worldOrigin,
      yaw: chunk.entryYaw,
      cosY,
      sinY,
      width,
      length,
      group: roomContainer,
      colliders: chunk.colliders,
      materials: this.materials,
      geometries: chunk.geometries,
    };

    this.worldState.specialRoomAnchors.push(anchorDescriptor);
    this.worldState.nextSpecialRoomDistance += this.worldState.specialRoomInterval;

    if (!this._isFastForwarding) {
      for (const builder of this._specialRoomBuilders) {
        builder(anchorDescriptor);
      }
    }

    this._addBackgroundGothicScenery(chunk, midZ);
    this._finalizeChunkCursor(chunk, 0, 0, zEnd, 0, gap + length);
    this.lastSegmentType = 'specialRoomAnchor';
    this._commitChunk(chunk);
  }

  _disposeChunk(chunk) {
    for (let i = 0; i < this._chunkListeners.length; i++) {
      const fn = this._chunkListeners[i].onDispose;
      if (fn) fn(chunk);
    }

    if (chunk.type === 'specialRoomAnchor' && this.worldState.specialRoomAnchors.length > 0) {
      this.worldState.specialRoomAnchors = this.worldState.specialRoomAnchors.filter(
        (anchor) => anchor.group.parent !== chunk.group
      );
    }

    if (chunk.torches.length > 0) {
      const torchSet = new Set(chunk.torches);
      this.activeTorches = this.activeTorches.filter((t) => !torchSet.has(t));
    }
    if (chunk.braziers.length > 0) {
      const brazierSet = new Set(chunk.braziers);
      this.activeBraziers = this.activeBraziers.filter((b) => !brazierSet.has(b));
    }

    this.rootGroup.remove(chunk.group);
    for (const geo of chunk.geometries) {
      geo.dispose();
    }
  }

  dispose() {
    while (this.chunks.length > 0) {
      this._disposeChunk(this.chunks.pop());
    }
    this.scene.remove(this.rootGroup);
  }
}
