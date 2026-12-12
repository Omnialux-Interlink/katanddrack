import * as THREE from 'three';
import { createSkeletonModel, createSmallDragonModel } from '../assets/proceduralAssets.js';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerpAngle(current, target, alpha) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

const _flashColor = new THREE.Color(0xffb899);

/**
 * Dynamically spawns, simulates, animates, and disposes stylized Skeleton & Small Dragon
 * enemies along the gothic ramparts with edge-safe patrol, chase AI, hit reactions, and skull rewards.
 */
export class EnemyManager {
  constructor({
    scene,
    worldGenerator,
    playerController,
    playerState,
    collectibleManager,
    inputState = null,
    onFireContact = null,
  }) {
    this.scene = scene;
    this.world = worldGenerator;
    this.player = playerController;
    this.playerState = playerState;
    this.collectibles = collectibleManager;
    this.inputState = inputState;
    this._onFireContact = onFireContact;

    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'GothicEnemiesRoot';
    this.scene.add(this.rootGroup);

    this.enemies = [];
    this._deathBursts = [];
    this._nextId = 1;

    this._sparkGeo = new THREE.SphereGeometry(0.08, 10, 8);

    this._unsubscribeChunks = this.world.registerChunkLifecycle({
      onCreate: (chunk) => this._onChunkCreated(chunk),
      onDispose: (chunk) => this._onChunkDisposed(chunk),
    });
  }

  getActiveEnemies() {
    return this.enemies;
  }

  _collectEnemyMaterials(rootObj) {
    const mats = new Set();
    rootObj.traverse((child) => {
      if (child.isMesh && child.material && child.material.emissive) {
        mats.add(child.material);
      }
    });
    return Array.from(mats).map((mat) => ({
      mat,
      baseEmissive: mat.emissive.clone(),
      baseIntensity: mat.emissiveIntensity,
    }));
  }

  _spawnSkeleton(chunkId, deck) {
    const hx = deck.hx || deck.width * 0.5;
    const hz = deck.hz || deck.length * 0.5;
    const marginX = Math.min(0.85, deck.width * 0.28);
    const marginZ = Math.min(0.95, deck.length * 0.22);

    const maxLX = Math.max(0.25, hx - marginX);
    const maxLZ = Math.max(0.35, hz - marginZ);
    if (deck.width < 2.6 || deck.length < 3.0) return;

    const cx = deck.cx ?? deck.centerX;
    const cz = deck.cz ?? deck.centerZ;
    const yaw = deck.yaw || 0;
    const cosY = deck.cosY ?? Math.cos(yaw);
    const sinY = deck.sinY ?? Math.sin(yaw);

    const model = createSkeletonModel();
    const startX = cx;
    const startY = deck.topY;
    const startZ = cz;
    model.root.position.set(startX, startY, startZ);
    this.rootGroup.add(model.root);

    const enemy = {
      id: this._nextId++,
      type: 'skeleton',
      chunkId,
      model,
      materialsCache: this._collectEnemyMaterials(model.root),
      position: new THREE.Vector3(startX, startY, startZ),
      knockbackVel: new THREE.Vector3(0, 0, 0),
      yaw: yaw + Math.PI, // face toward incoming player along deck local +Z
      bounds: {
        cx,
        cz,
        yaw,
        cosY,
        sinY,
        maxLX,
        maxLZ,
        groundY: startY,
      },
      localX: 0,
      localZ: 0,
      patrolDirZ: Math.random() < 0.5 ? 1 : -1,
      patrolSpeed: 2.25,
      chaseSpeed: 4.35,
      detectionRange: 17.5,
      health: 75,
      maxHealth: 75,
      contactDamage: 16,
      hitRadius: 0.64,
      hitCenterY: 0.96,
      skullReward: 2,
      hitFlashTimer: 0,
      staggerTimer: 0,
      dead: false,
    };

    model.root.rotation.y = enemy.yaw;
    this.enemies.push(enemy);
  }

  _spawnSmallDragon(chunkId, anchorX, anchorY, anchorZ, patrolRadiusX, patrolRadiusZ) {
    const model = createSmallDragonModel();
    model.root.position.set(anchorX, anchorY, anchorZ);
    this.rootGroup.add(model.root);

    const enemy = {
      id: this._nextId++,
      type: 'smallDragon',
      chunkId,
      model,
      materialsCache: this._collectEnemyMaterials(model.root),
      position: new THREE.Vector3(anchorX, anchorY, anchorZ),
      anchor: new THREE.Vector3(anchorX, anchorY, anchorZ),
      knockbackVel: new THREE.Vector3(0, 0, 0),
      yaw: Math.PI,
      patrolRadiusX,
      patrolRadiusZ,
      patrolPhase: Math.random() * Math.PI * 2,
      chaseSpeed: 5.2,
      detectionRange: 21.5,
      health: 58,
      maxHealth: 58,
      contactDamage: 18,
      hitRadius: 0.78,
      hitCenterY: 0.85,
      skullReward: 2,
      hitFlashTimer: 0,
      staggerTimer: 0,
      dead: false,
    };

    model.root.rotation.y = enemy.yaw;
    this.enemies.push(enemy);
  }

  _onChunkCreated(chunk) {
    // Keep starting bastion & 300m special room sanctuaries safe and clear
    if (chunk.type === 'startingBastion' || chunk.type === 'specialRoomAnchor') return;
    const decks = chunk.spawnDecks;
    if (!decks || decks.length === 0) return;

    for (let i = 0; i < decks.length; i++) {
      const deck = decks[i];
      const cx = deck.cx ?? deck.centerX;
      const cz = deck.cz ?? deck.centerZ;

      if (
        (chunk.type === 'rampart' ||
          chunk.type === 'coveredCloister' ||
          chunk.type === 'curvedRampart' ||
          chunk.type === 'gothicStairs' ||
          chunk.type === 'ruinedViaduct') &&
        deck.width >= 3.2 &&
        deck.length >= 3.4
      ) {
        this._spawnSkeleton(chunk.id, deck);

        if (
          (chunk.type === 'ruinedViaduct' || chunk.type === 'curvedRampart') &&
          i === 0
        ) {
          this._spawnSmallDragon(
            chunk.id,
            cx,
            deck.topY + 2.35,
            cz,
            Math.max(2.6, deck.width * 0.65),
            Math.min(4.8, deck.length * 0.45 + 1.8)
          );
        }
      } else if (
        chunk.type === 'tieredPlatforms' &&
        i === Math.floor(decks.length * 0.5)
      ) {
        this._spawnSmallDragon(chunk.id, cx, deck.topY + 2.15, cz, 3.4, 4.2);

        const lastDeck = decks[decks.length - 1];
        if (lastDeck && lastDeck.width >= 3.6 && lastDeck.length >= 3.6) {
          this._spawnSkeleton(chunk.id, lastDeck);
        }
      }
    }
  }

  _onChunkDisposed(chunk) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this.enemies[i].chunkId === chunk.id) {
        this._removeEnemyAt(i);
      }
    }
  }

  resetCombatCooldowns(minCooldown = 1.2) {
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      e.attackCooldown = Math.max(e.attackCooldown || 0, minCooldown);
      e.knockbackVel.set(0, 0, 0);
    }
  }

  /**
   * Inflicts weapon damage, triggers hit flash, immediate physical knockback & AI stagger,
   * and cleans up enemy on death.
   */
  damageEnemy(enemy, amount, sourcePos, knockbackSpeed = 6.5, staggerDuration = 0.28) {
    if (!enemy || enemy.dead || !Number.isFinite(amount) || amount <= 0) return;

    enemy.health -= amount;
    enemy.hitFlashTimer = 0.16;
    enemy.staggerTimer = Math.max(enemy.staggerTimer || 0, staggerDuration);
    this._applyFlashState(enemy, true);

    // Safe horizontal knockback away from attack origin (with fallback if overlapping)
    let dx = enemy.position.x - (sourcePos ? sourcePos.x : enemy.position.x);
    let dz = enemy.position.z - (sourcePos ? sourcePos.z : enemy.position.z);
    const lenSq = dx * dx + dz * dz;
    let dirX = 0;
    let dirZ = 0;
    if (Number.isFinite(lenSq) && lenSq > 1e-6) {
      const inv = 1.0 / Math.sqrt(lenSq);
      dirX = dx * inv;
      dirZ = dz * inv;
    } else if (this.player) {
      dirX = -Math.sin(this.player.yaw);
      dirZ = -Math.cos(this.player.yaw);
    }

    if (dirX !== 0 || dirZ !== 0) {
      const verticalRecoil = enemy.type === 'smallDragon' ? Math.min(4.8, knockbackSpeed * 0.22) : 0;
      enemy.knockbackVel.set(dirX * knockbackSpeed, verticalRecoil, dirZ * knockbackSpeed);

      // Immediate positional jolt away from player to break contact on the hit frame itself
      const immediatePush = Math.min(0.65, knockbackSpeed * 0.026);
      if (enemy.type === 'skeleton' && enemy.bounds) {
        const b = enemy.bounds;
        const pushLX = (dirX * b.cosY - dirZ * b.sinY) * immediatePush;
        const pushLZ = (dirX * b.sinY + dirZ * b.cosY) * immediatePush;
        enemy.localX = clamp((enemy.localX || 0) + pushLX, -b.maxLX, b.maxLX);
        enemy.localZ = clamp((enemy.localZ || 0) + pushLZ, -b.maxLZ, b.maxLZ);
        enemy.position.x = b.cx + enemy.localX * b.cosY + enemy.localZ * b.sinY;
        enemy.position.z = b.cz - enemy.localX * b.sinY + enemy.localZ * b.cosY;
      } else {
        enemy.position.x += dirX * immediatePush;
        enemy.position.y += immediatePush * 0.25;
        enemy.position.z += dirZ * immediatePush;
      }
      enemy.model.root.position.copy(enemy.position);
    }

    if (enemy.health <= 0) {
      enemy.dead = true;
      this._handleEnemyDeath(enemy);
    }
  }

  _applyFlashState(enemy, flashing) {
    for (let i = 0; i < enemy.materialsCache.length; i++) {
      const entry = enemy.materialsCache[i];
      if (flashing) {
        entry.mat.emissive.copy(_flashColor);
        entry.mat.emissiveIntensity = 1.9;
      } else {
        entry.mat.emissive.copy(entry.baseEmissive);
        entry.mat.emissiveIntensity = entry.baseIntensity;
      }
    }
  }

  _handleEnemyDeath(enemy) {
    // Visual spark burst
    this._spawnDeathBurst(enemy.position.x, enemy.position.y + enemy.hitCenterY, enemy.position.z, enemy.type);

    // Skull reward: skeletons drop gothic skulls on the rampart; flying dragons grant directly if over void
    if (enemy.type === 'skeleton' && this.collectibles) {
      this.collectibles.spawnRewardDrop(enemy.position, enemy.skullReward, enemy.chunkId);
    } else if (this.playerState) {
      this.playerState.addSkulls(enemy.skullReward);
    }

    const idx = this.enemies.indexOf(enemy);
    if (idx !== -1) {
      this._removeEnemyAt(idx);
    }
  }

  _spawnDeathBurst(x, y, z, enemyType) {
    const color = enemyType === 'smallDragon' ? new THREE.Color(2.2, 1.1, 2.5) : new THREE.Color(1.4, 2.4, 2.6);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    const particles = [];
    for (let i = 0; i < 8; i++) {
      const mesh = new THREE.Mesh(this._sparkGeo, mat);
      mesh.position.set(x, y, z);
      this.rootGroup.add(mesh);

      const angle = (i / 8) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 2.6 + Math.random() * 2.4;
      particles.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: 1.5 + Math.random() * 2.6,
        vz: Math.sin(angle) * spd,
      });
    }

    this._deathBursts.push({ mat, particles, age: 0, lifetime: 0.38 });
  }

  _removeEnemyAt(index) {
    const enemy = this.enemies[index];
    this.rootGroup.remove(enemy.model.root);
    enemy.model.dispose();
    this.enemies.splice(index, 1);
  }

  update(dt, elapsedTime) {
    if (this.inputState && this.inputState.isPaused()) return;
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    if (safeDt <= 0) return;

    const playerPos = this.player.position;
    const pCenterY = playerPos.y + 0.92;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (enemy.dead) continue;

      // Hit flash recovery
      if (enemy.hitFlashTimer > 0) {
        enemy.hitFlashTimer -= safeDt;
        if (enemy.hitFlashTimer <= 0) {
          enemy.hitFlashTimer = 0;
          this._applyFlashState(enemy, false);
        }
      }

      // Stagger recovery (interrupts enemy advance & contact damage briefly after taking a melee hit)
      if (enemy.staggerTimer > 0) {
        enemy.staggerTimer = Math.max(0, enemy.staggerTimer - safeDt);
      }

      // Decay knockback velocity smoothly so heavy hits visibly blast enemies away
      const kbDamp = Math.exp(-6.8 * safeDt);
      enemy.knockbackVel.multiplyScalar(kbDamp);

      if (enemy.type === 'skeleton') {
        this._updateSkeleton(enemy, safeDt, playerPos);
      } else {
        this._updateSmallDragon(enemy, safeDt, elapsedTime, playerPos);
      }

      enemy.model.root.position.copy(enemy.position);
      enemy.model.root.rotation.y = enemy.yaw;

      // Contact check: Fire Form incinerates touching enemies instantly while granting contact immunity;
      // staggered enemies cannot deal contact damage while being knocked back
      const dx = playerPos.x - enemy.position.x;
      const dy = pCenterY - (enemy.position.y + enemy.hitCenterY);
      const dz = playerPos.z - enemy.position.z;
      const isFire = Boolean(this.playerState && this.playerState.isFireForm());
      const contactDist = enemy.hitRadius + (isFire ? 0.65 : 0.42);

      if (dx * dx + dy * dy + dz * dz <= contactDist * contactDist) {
        if (isFire) {
          if (this._onFireContact) {
            this._onFireContact(enemy.position);
          }
          this.damageEnemy(enemy, 120, playerPos, 14.5, 0.5);
        } else if (enemy.staggerTimer <= 0) {
          this.player.applyEnemyHit(enemy.contactDamage, enemy.position);
        }
      }
    }

    // Update death particle bursts
    for (let i = this._deathBursts.length - 1; i >= 0; i--) {
      const burst = this._deathBursts[i];
      burst.age += safeDt;
      const t = burst.age / burst.lifetime;
      if (t >= 1) {
        for (let p = 0; p < burst.particles.length; p++) {
          this.rootGroup.remove(burst.particles[p].mesh);
        }
        burst.mat.dispose();
        this._deathBursts.splice(i, 1);
        continue;
      }

      burst.mat.opacity = 1 - t;
      const scale = Math.max(0.05, 1 - t * 0.75);
      for (let p = 0; p < burst.particles.length; p++) {
        const pt = burst.particles[p];
        pt.vy -= 9.5 * safeDt;
        pt.mesh.position.x += pt.vx * safeDt;
        pt.mesh.position.y += pt.vy * safeDt;
        pt.mesh.position.z += pt.vz * safeDt;
        pt.mesh.scale.setScalar(scale);
      }
    }
  }

  _updateSkeleton(enemy, dt, playerPos) {
    const b = enemy.bounds;
    const dx = playerPos.x - enemy.position.x;
    const dy = playerPos.y - enemy.position.y;
    const dz = playerPos.z - enemy.position.z;
    const horizDist = Math.hypot(dx, dz);

    const playerDetected = horizDist <= enemy.detectionRange && Math.abs(dy) < 4.8;
    let moveLX = 0;
    let moveLZ = 0;
    let isMoving = false;

    if (enemy.staggerTimer <= 0) {
      if (playerDetected && horizDist > 0.85) {
        // Chase player projected into the oriented platform's local frame so skeleton stays on rotated stone
        const inv = 1.0 / horizDist;
        const stepWX = dx * inv * enemy.chaseSpeed * dt;
        const stepWZ = dz * inv * enemy.chaseSpeed * dt;
        moveLX = stepWX * b.cosY - stepWZ * b.sinY;
        moveLZ = stepWX * b.sinY + stepWZ * b.cosY;

        const desiredYaw = Math.atan2(-dx, -dz);
        enemy.yaw = lerpAngle(enemy.yaw, desiredYaw, 1 - Math.exp(-9 * dt));
        isMoving = true;
      } else if (!playerDetected) {
        // Stable battlement patrol along rotated platform's local Z axis
        const stepLZ = enemy.patrolDirZ * enemy.patrolSpeed * dt;
        let nextLZ = enemy.localZ + stepLZ;
        if (nextLZ <= -b.maxLZ) {
          nextLZ = -b.maxLZ;
          enemy.patrolDirZ = 1;
        } else if (nextLZ >= b.maxLZ) {
          nextLZ = b.maxLZ;
          enemy.patrolDirZ = -1;
        }
        moveLZ = nextLZ - enemy.localZ;
        const desiredYaw = b.yaw + (enemy.patrolDirZ > 0 ? Math.PI : 0);
        enemy.yaw = lerpAngle(enemy.yaw, desiredYaw, 1 - Math.exp(-7 * dt));
        isMoving = true;
      }
    }

    // Rotate knockback velocity into platform local frame & clamp strictly inside oriented bounds
    const kbLX = (enemy.knockbackVel.x * b.cosY - enemy.knockbackVel.z * b.sinY) * dt;
    const kbLZ = (enemy.knockbackVel.x * b.sinY + enemy.knockbackVel.z * b.cosY) * dt;

    const prevLX = enemy.localX;
    const prevLZ = enemy.localZ;
    enemy.localX = clamp(enemy.localX + moveLX + kbLX, -b.maxLX, b.maxLX);
    enemy.localZ = clamp(enemy.localZ + moveLZ + kbLZ, -b.maxLZ, b.maxLZ);

    if (isMoving && Math.hypot(enemy.localX - prevLX, enemy.localZ - prevLZ) < 0.002) {
      isMoving = false;
    }

    enemy.position.x = b.cx + enemy.localX * b.cosY + enemy.localZ * b.sinY;
    enemy.position.z = b.cz - enemy.localX * b.sinY + enemy.localZ * b.cosY;
    enemy.position.y = b.groundY;

    enemy.model.updateAnimation(dt, isMoving);
  }

  _updateSmallDragon(enemy, dt, elapsedTime, playerPos) {
    const dx = playerPos.x - enemy.position.x;
    const dy = playerPos.y + 1.15 - enemy.position.y;
    const dz = playerPos.z - enemy.position.z;
    const dist = Math.hypot(dx, dy, dz);

    let desiredX = enemy.position.x;
    let desiredY = enemy.position.y;
    let desiredZ = enemy.position.z;

    if (enemy.staggerTimer <= 0) {
      if (dist <= enemy.detectionRange) {
        // Swoop smoothly toward player with subtle aerial weaving
        const weave = Math.sin(elapsedTime * 3.1 + enemy.patrolPhase) * 0.65;
        const inv = dist > 1e-4 ? 1.0 / dist : 0;
        desiredX = enemy.position.x + (dx * inv * enemy.chaseSpeed + weave) * dt;
        desiredY = enemy.position.y + dy * inv * enemy.chaseSpeed * 0.85 * dt;
        desiredZ = enemy.position.z + dz * inv * enemy.chaseSpeed * dt;

        // Prevent diving too far below anchor or clipping into stone floor
        desiredY = Math.max(enemy.anchor.y - 2.2, desiredY);
      } else {
        // Graceful figure-8 aerial patrol over battlements
        enemy.patrolPhase += dt * 1.15;
        const targetX = enemy.anchor.x + Math.sin(enemy.patrolPhase) * enemy.patrolRadiusX;
        const targetY = enemy.anchor.y + Math.sin(enemy.patrolPhase * 2.0) * 0.55;
        const targetZ = enemy.anchor.z + Math.sin(enemy.patrolPhase * 0.5) * enemy.patrolRadiusZ;

        const lerpAlpha = 1 - Math.exp(-2.8 * dt);
        desiredX = enemy.position.x + (targetX - enemy.position.x) * lerpAlpha;
        desiredY = enemy.position.y + (targetY - enemy.position.y) * lerpAlpha;
        desiredZ = enemy.position.z + (targetZ - enemy.position.z) * lerpAlpha;
      }

      const stepX = desiredX - enemy.position.x;
      const stepZ = desiredZ - enemy.position.z;
      if (Math.hypot(stepX, stepZ) > 0.002) {
        const faceYaw = Math.atan2(-stepX, -stepZ);
        enemy.yaw = lerpAngle(enemy.yaw, faceYaw, 1 - Math.exp(-7 * dt));
      }
    }

    const nextY = Math.max(enemy.anchor.y - 2.2, desiredY + enemy.knockbackVel.y * dt);
    enemy.position.set(
      desiredX + enemy.knockbackVel.x * dt,
      nextY,
      desiredZ + enemy.knockbackVel.z * dt
    );

    enemy.model.updateAnimation(dt);
  }

  dispose() {
    if (this._unsubscribeChunks) this._unsubscribeChunks();

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      this._removeEnemyAt(i);
    }

    for (let i = 0; i < this._deathBursts.length; i++) {
      const burst = this._deathBursts[i];
      for (let p = 0; p < burst.particles.length; p++) {
        this.rootGroup.remove(burst.particles[p].mesh);
      }
      burst.mat.dispose();
    }
    this._deathBursts.length = 0;
    this._sparkGeo.dispose();

    this.scene.remove(this.rootGroup);
  }
}
