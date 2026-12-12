import * as THREE from 'three';
import {
  pointInsideOrientedCollider,
  sampleRampHeightAt,
} from '../world/WorldGenerator.js';

const _moveInput = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _camDir = new THREE.Vector3();

function safeNormalizeXZ(vec) {
  const lenSq = vec.x * vec.x + vec.z * vec.z;
  if (!Number.isFinite(lenSq) || lenSq < 1e-8) {
    vec.set(0, 0, 0);
    return false;
  }
  const invLen = 1.0 / Math.sqrt(lenSq);
  vec.x *= invLen;
  vec.y = 0;
  vec.z *= invLen;
  return true;
}

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function lerpAngle(current, target, alpha) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

function wrapAngleDiff(target, current) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function expLerp(current, target, speed, dt) {
  return current + (target - current) * (1 - Math.exp(-speed * dt));
}

// Asymmetric non-linear feline stride wave: fast rear push-off, fluid forward recovery
function felineStrideCurve(phase) {
  return (Math.sin(phase) - 0.24 * Math.sin(2 * phase)) / 1.12;
}

// Non-linear knee flexion curve peaking cleanly during forward swing recovery
function kneeRecoveryCurve(phase) {
  const lift = Math.max(0, Math.cos(phase - 0.25));
  return Math.pow(lift, 1.45);
}

export class PlayerController {
  constructor({ camera, domElement, playerRig, worldGenerator, playerState, inputState = null }) {
    this.camera = camera;
    this.domElement = domElement;
    this.rig = playerRig;
    this.world = worldGenerator;
    this.playerState = playerState;
    this.inputState = inputState;

    // Player physical dimensions & parkour tuning
    this.radius = 0.36;
    this.height = 1.68;
    this.eyeHeight = 1.48;
    this.stepUpHeight = 0.38;

    this.walkSpeed = 7.4;
    this.sprintSpeed = 10.6;
    this.groundAccel = 46;
    this.groundFriction = 13.5;
    this.airAccel = 18;
    this.gravity = 26.0;
    this.jumpVelocity = 11.2;
    this.coyoteDuration = 0.13;
    this.jumpBufferDuration = 0.13;

    // Physics, Mount & Combat Damage state
    const startPos = this.world.worldState.activeCheckpoint.position;
    this.position = startPos.clone();
    this.velocity = new THREE.Vector3(0, 0, 0);
    this.isGrounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;

    // Dedicated last-safe-position tracking (NEVER assigned by reference; always via .copy())
    this.lastSafePosition = new THREE.Vector3().copy(startPos);
    this._safePositionHistory = [startPos.clone()];
    this._maxSafeHistory = 5;
    this._continuousGroundTime = 0;
    this._currentFloorCollider = null;

    this.invulnDuration = 1.2;
    this.invulnTimer = 0;
    this.knockbackTimer = 0;
    this._combatPoseProvider = null;
    this._defenseProvider = null;
    this._onRespawnCallback = null;
    this.activeMount = null;

    // Orientation & Dual Camera state
    this.yaw = 0; // 0 looks straight down -Z
    this.pitch = -0.14;
    this.minPitch = -Math.PI * 0.43;
    this.maxPitch = Math.PI * 0.42;
    this.mouseSensitivity = 0.0022;

    this.cameraMode = 'third'; // 'third' | 'first'
    this.cameraBlend = 1.0; // 1 = third person, 0 = first person
    this.thirdPersonDistance = 4.4;
    this.currentCamDistance = this.thirdPersonDistance;
    this.currentCamTargetY = 1.52;
    this.currentEyeHeight = this.eyeHeight;
    this.visualYaw = 0;
    this.animCycle = 0;

    this.camera.rotation.order = 'YXZ';

    // Input state
    this.keys = new Set();
    this.isPointerLocked = false;
    this.isDraggingFallback = false;
    this.lastDragX = 0;
    this.lastDragY = 0;

    // Place rig immediately at spawn & capture model rest heights
    this.basePelvisY = this.rig.pelvisGroup ? this.rig.pelvisGroup.position.y : 0.68;
    this.baseTorsoY = this.rig.torsoGroup ? this.rig.torsoGroup.position.y : 0.16;
    this.baseHeadY = this.rig.headGroup ? this.rig.headGroup.position.y : 0.58;

    // Procedural feline kinematics state (springs, banking, ear micro-twitches, combat blend)
    this._prevVisualYaw = 0;
    this._turnBank = 0;
    this._landSpringPos = 0;
    this._landSpringVel = 0;
    this._pelvisScaleY = 1.0;
    this._rightCombatWeight = 0;
    this._leftCombatWeight = 0;
    this._leftEarTimer = 1.9;
    this._rightEarTimer = 3.6;
    this._leftEarFlick = 0;
    this._rightEarFlick = 0;

    this.rig.root.position.copy(this.position);
    this._updateCameraImmediate();

    // Bind listeners
    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onBlur = this._handleWindowBlur.bind(this);
    this._onVisibilityChange = this._handleVisibilityChange.bind(this);
    this._onCanvasClick = this._handleCanvasClick.bind(this);
    this._onPointerLockChange = this._handlePointerLockChange.bind(this);
    this._onMouseMove = this._handleMouseMove.bind(this);
    this._onMouseDown = this._handleMouseDown.bind(this);
    this._onMouseUp = this._handleMouseUp.bind(this);

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    document.addEventListener('visibilitychange', this._onVisibilityChange);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    document.addEventListener('mousemove', this._onMouseMove);
    this.domElement.addEventListener('click', this._onCanvasClick);
    this.domElement.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);

    this._unsubPause = this.inputState
      ? this.inputState.onPauseChange((paused) => {
          this.clearInputs();
          if (paused) {
            this.velocity.x = 0;
            this.velocity.z = 0;
          }
        })
      : null;
  }

  clearInputs() {
    this.keys.clear();
    this.isDraggingFallback = false;
    this.jumpBufferTimer = 0;
  }

  setActiveMount(mountSpec) {
    this.activeMount = mountSpec || null;
  }

  setOnRespawnCallback(fn) {
    this._onRespawnCallback = fn;
  }

  _handleKeyDown(e) {
    if (this.inputState && this.inputState.isPaused()) return;
    const code = e.code;

    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    if ((code === 'KeyV' || code === 'KeyC') && !e.repeat) {
      this.toggleCameraMode();
      return;
    }

    if (code === 'Space' && !e.repeat) {
      this.jumpBufferTimer = this.jumpBufferDuration;
    }

    this.keys.add(code);
  }

  _handleKeyUp(e) {
    this.keys.delete(e.code);
  }

  _handleWindowBlur() {
    this.clearInputs();
  }

  _handleVisibilityChange() {
    if (document.hidden) {
      this.clearInputs();
    }
  }

  _handleCanvasClick() {
    if (this.inputState && this.inputState.isPaused()) return;
    if (document.pointerLockElement !== this.domElement && typeof this.domElement.requestPointerLock === 'function') {
      try {
        const res = this.domElement.requestPointerLock();
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      } catch {
        // Fallback drag-look remains active if Pointer Lock is disallowed in iframe
      }
    }
  }

  _handlePointerLockChange() {
    this.isPointerLocked = document.pointerLockElement === this.domElement;
    if (!this.isPointerLocked) {
      this.isDraggingFallback = false;
    }
  }

  _handleMouseDown(e) {
    if (this.inputState && this.inputState.isPaused()) return;
    if (e.button === 0 && !this.isPointerLocked) {
      this.isDraggingFallback = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
  }

  _handleMouseUp() {
    this.isDraggingFallback = false;
  }

  _handleMouseMove(e) {
    if (this.inputState && this.inputState.isPaused()) return;
    let dx = 0;
    let dy = 0;

    if (this.isPointerLocked) {
      dx = e.movementX || 0;
      dy = e.movementY || 0;
      // Guard against browser pointer-lock spike artifacts
      if (Math.abs(dx) > 450 || Math.abs(dy) > 450) return;
    } else if (this.isDraggingFallback) {
      dx = e.clientX - this.lastDragX;
      dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    } else {
      return;
    }

    this.yaw -= dx * this.mouseSensitivity;
    this.pitch = clamp(this.pitch - dy * this.mouseSensitivity, this.minPitch, this.maxPitch);
  }

  toggleCameraMode() {
    this.cameraMode = this.cameraMode === 'third' ? 'first' : 'third';
  }

  setCombatPoseProvider(providerFn) {
    this._combatPoseProvider = providerFn;
  }

  setDefenseProvider(providerFn) {
    this._defenseProvider = providerFn;
  }

  isInvulnerable() {
    return this.invulnTimer > 0 || Boolean(this.playerState && this.playerState.isInvincible());
  }

  /**
   * Applies enemy contact damage, respecting Invincibility/Fire Form immunity,
   * Gothic Shield defensive guard reduction, NaN-safe knockback, and 1.2s i-frames.
   */
  applyEnemyHit(damageAmount, sourcePosition) {
    if (this.invulnTimer > 0) return false;
    if (this.playerState && this.playerState.isInvincible()) return false;

    const defense = this._defenseProvider ? this._defenseProvider() : null;
    const isBlocking = Boolean(defense && defense.blocking);
    const dmgMult = isBlocking ? defense.damageMultiplier : 1.0;
    const kbMult = isBlocking ? defense.knockbackMultiplier : 1.0;

    const finalDamage = Math.round(damageAmount * dmgMult);

    if (isBlocking && typeof defense.onBlocked === 'function') {
      defense.onBlocked(sourcePosition);
    }

    if (this.playerState && finalDamage > 0) {
      this.playerState.applyDamage(finalDamage);
      if (this.playerState.currentHealth <= 0) {
        this.respawnAtLastSafePosition();
        return true;
      }
    }

    // Safe horizontal knockback vector pointing away from enemy
    let kbX = this.position.x - (sourcePosition ? sourcePosition.x : this.position.x);
    let kbZ = this.position.z - (sourcePosition ? sourcePosition.z : this.position.z);
    const lenSq = kbX * kbX + kbZ * kbZ;

    if (!Number.isFinite(lenSq) || lenSq < 1e-6) {
      kbX = Math.sin(this.yaw);
      kbZ = Math.cos(this.yaw);
    } else {
      const invLen = 1.0 / Math.sqrt(lenSq);
      kbX *= invLen;
      kbZ *= invLen;
    }

    this.velocity.x = kbX * 9.8 * kbMult;
    this.velocity.z = kbZ * 9.8 * kbMult;
    this.velocity.y = isBlocking ? 1.4 : 5.6;
    if (!isBlocking) {
      this.isGrounded = false;
      this._continuousGroundTime = 0;
      this._currentFloorCollider = null;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.knockbackTimer = 0.22;
    } else {
      this.knockbackTimer = 0.06;
    }
    this.invulnTimer = isBlocking ? 0.55 : this.invulnDuration;
    return true;
  }

  _recordLastSafePosition(dt) {
    if (!this.isGrounded || Math.abs(this.velocity.y) >= 0.1) {
      this._continuousGroundTime = 0;
      return;
    }

    const floor = this._currentFloorCollider;
    if (!floor || !floor.walkable || floor.disabled) {
      this._continuousGroundTime = 0;
      return;
    }

    this._continuousGroundTime += dt;
    if (this._continuousGroundTime < 0.15) return;

    // Transform player position into the oriented floor's local frame (supports rotated curves & ramps)
    const dx = this.position.x - floor.cx;
    const dz = this.position.z - floor.cz;
    const lx = dx * floor.cosY - dz * floor.sinY;
    const lz = dx * floor.sinY + dz * floor.cosY;

    const marginX = Math.min(0.65, floor.hx * 0.65);
    const marginZ = Math.min(0.65, floor.hz * 0.65);
    const maxSafeLX = Math.max(0, floor.hx - marginX);
    const maxSafeLZ = Math.max(0, floor.hz - marginZ);

    const clampedLX = clamp(lx, -maxSafeLX, maxSafeLX);
    const safeLX = clampedLX * 0.78;
    const safeLZ = clamp(lz, -maxSafeLZ, maxSafeLZ);

    const safeX = floor.cx + safeLX * floor.cosY + safeLZ * floor.sinY;
    const safeZ = floor.cz - safeLX * floor.sinY + safeLZ * floor.cosY;
    const safeY = floor.isRamp ? sampleRampHeightAt(floor, safeX, safeZ) : floor.maxY;

    if (!Number.isFinite(safeX) || !Number.isFinite(safeY) || !Number.isFinite(safeZ)) return;

    this.lastSafePosition.set(safeX, safeY, safeZ);

    // Maintain circular history of the last 5 distinct valid safe positions
    const lastEntry = this._safePositionHistory[this._safePositionHistory.length - 1];
    if (!lastEntry || lastEntry.distanceToSquared(this.lastSafePosition) > 2.25) {
      if (this._safePositionHistory.length >= this._maxSafeHistory) {
        this._safePositionHistory.shift();
      }
      this._safePositionHistory.push(this.lastSafePosition.clone());
    }
  }

  _resolveValidSafePosition() {
    if (
      Number.isFinite(this.lastSafePosition.x) &&
      Number.isFinite(this.lastSafePosition.y) &&
      Number.isFinite(this.lastSafePosition.z) &&
      this.world.hasWalkableSurfaceAt(this.lastSafePosition.x, this.lastSafePosition.z)
    ) {
      return this.lastSafePosition;
    }

    for (let i = this._safePositionHistory.length - 1; i >= 0; i--) {
      const candidate = this._safePositionHistory[i];
      if (
        Number.isFinite(candidate.x) &&
        Number.isFinite(candidate.y) &&
        Number.isFinite(candidate.z) &&
        this.world.hasWalkableSurfaceAt(candidate.x, candidate.z)
      ) {
        this.lastSafePosition.copy(candidate);
        return this.lastSafePosition;
      }
    }

    const cp = this.world.worldState?.activeCheckpoint?.position;
    if (
      cp &&
      Number.isFinite(cp.x) &&
      Number.isFinite(cp.y) &&
      Number.isFinite(cp.z) &&
      this.world.hasWalkableSurfaceAt(cp.x, cp.z)
    ) {
      this.lastSafePosition.copy(cp);
      return this.lastSafePosition;
    }

    return this.lastSafePosition;
  }

  /**
   * Single centralized Respawn function for both void falls and 0 HP:
   * - Teleports strictly to lastSafePosition (+1.2m vertical clearance)
   * - Resets velocity, knockback, jump/flight/spring states cleanly
   * - Dismounts cleanly at the new safe position & clears active potion effects
   * - Restores full HP and resets ONLY potions (preserves distance, skulls, weapons & mounts)
   */
  respawnAtLastSafePosition() {
    const safePos = this._resolveValidSafePosition();

    // Teleport cleanly via .copy() + vertical clearance above firm platform
    this.position.copy(safePos);
    this.position.y += 1.2;

    // Reset all motion, knockback, jump, ground-dwell & animation spring states
    this.velocity.set(0, 0, 0);
    this.isGrounded = false;
    this._continuousGroundTime = 0;
    this._currentFloorCollider = null;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.invulnTimer = 0;
    this.knockbackTimer = 0;
    this._turnBank = 0;
    this._prevVisualYaw = this.visualYaw;
    this._landSpringPos = 0;
    this._landSpringVel = 0;
    this._pelvisScaleY = 1.0;
    this._rightCombatWeight = 0;
    this._leftCombatWeight = 0;
    this.rig.root.visible = true;

    // Notify respawn hooks AFTER position is updated so mount dismount places cat at the safe coordinate
    if (this._onRespawnCallback) {
      this._onRespawnCallback();
    }

    this.rig.root.position.copy(this.position);

    if (this.playerState) {
      this.playerState.resetOnRespawn();
    }
  }

  /**
   * Restores player position cleanly from a loaded Gothic Seal PNG save:
   * - Updates lastSafePosition & history via .copy() (no shared references)
   * - Teleports player to safePos + 1.2m vertical clearance
   * - Resets velocity, inertia, springs, timers & pressed keys cleanly
   */
  restorePositionFromSave(safePos, yaw = null) {
    if (!safePos) return;

    this.lastSafePosition.copy(safePos);
    this._safePositionHistory = [safePos.clone()];

    this.position.copy(safePos);
    this.position.y += 1.2;

    if (Number.isFinite(yaw)) {
      this.yaw = yaw;
      this.visualYaw = yaw;
      this._prevVisualYaw = yaw;
      this.pitch = -0.14;
      this.rig.root.rotation.y = yaw;
    }

    this.velocity.set(0, 0, 0);
    this.isGrounded = false;
    this._continuousGroundTime = 0;
    this._currentFloorCollider = null;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.invulnTimer = 0;
    this.knockbackTimer = 0;
    this._turnBank = 0;
    this._landSpringPos = 0;
    this._landSpringVel = 0;
    this._pelvisScaleY = 1.0;
    this._rightCombatWeight = 0;
    this._leftCombatWeight = 0;
    this.keys.clear();
    this.rig.root.visible = true;
    this.rig.root.position.copy(this.position);
    this._updateCameraImmediate();
  }

  update(dt, elapsedTime) {
    if (this.inputState && this.inputState.isPaused()) return;
    // Clamp deltaTime strictly for physics stability
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    if (safeDt <= 0) return;

    // 1. Gather camera-aligned WASD / Arrow movement input
    let forwardInput = 0;
    let rightInput = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forwardInput += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forwardInput -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) rightInput += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) rightInput -= 1;

    const sinYaw = Math.sin(this.yaw);
    const cosYaw = Math.cos(this.yaw);

    // Camera forward is (-sinYaw, 0, -cosYaw), right is (cosYaw, 0, -sinYaw)
    _moveInput.set(
      -sinYaw * forwardInput + cosYaw * rightInput,
      0,
      -cosYaw * forwardInput - sinYaw * rightInput
    );
    const hasMoveInput = safeNormalizeXZ(_moveInput);

    const mount = this.activeMount;
    const isFlying = Boolean(this.playerState && this.playerState.isFlying());
    const speedMult = this.playerState && typeof this.playerState.getSpeedMultiplier === 'function'
      ? this.playerState.getSpeedMultiplier()
      : 1.0;
    const jumpMult = this.playerState && typeof this.playerState.getJumpMultiplier === 'function'
      ? this.playerState.getJumpMultiplier()
      : 1.0;

    const baseWalk = mount ? mount.walkSpeed : this.walkSpeed;
    const baseSprint = mount ? mount.sprintSpeed : this.sprintSpeed;
    const activeGroundAccel = mount ? mount.groundAccel : this.groundAccel;
    const activeAirAccel = mount ? mount.airAccel : this.airAccel;
    const activeJumpVelocity = (mount ? mount.jumpVelocity : this.jumpVelocity) * jumpMult;
    const activeFriction = mount && mount.slitherContinuous ? 6.2 : this.groundFriction;

    const isSprinting = !isFlying && (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));
    const maxSpeed = isFlying ? 13.5 * speedMult : (isSprinting ? baseSprint : baseWalk) * speedMult;

    // 1b. Tick invulnerability frames (subtle flicker) & brief knockback timer
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - safeDt);
      if (this.invulnTimer > 0) {
        this.rig.root.visible = Math.floor(this.invulnTimer * 18) % 2 === 0;
      } else {
        this.rig.root.visible = true;
      }
    } else if (!this.rig.root.visible) {
      this.rig.root.visible = true;
    }

    if (this.knockbackTimer > 0) {
      this.knockbackTimer = Math.max(0, this.knockbackTimer - safeDt);
    }

    // 2. Horizontal acceleration & friction (fluid omnidirectional control while flying)
    const controlFactor = this.knockbackTimer > 0 ? 0.32 : 1.0;
    if (hasMoveInput) {
      const accel = (isFlying ? 42 : this.isGrounded ? activeGroundAccel : activeAirAccel) * controlFactor;
      const targetVx = _moveInput.x * maxSpeed;
      const targetVz = _moveInput.z * maxSpeed;
      const blend = Math.min(1, (accel * safeDt) / maxSpeed);
      this.velocity.x += (targetVx - this.velocity.x) * blend;
      this.velocity.z += (targetVz - this.velocity.z) * blend;
    } else if (isFlying) {
      const flyDamp = Math.exp(-8.0 * safeDt);
      this.velocity.x *= flyDamp;
      this.velocity.z *= flyDamp;
      if (Math.hypot(this.velocity.x, this.velocity.z) < 0.04) {
        this.velocity.x = 0;
        this.velocity.z = 0;
      }
    } else if (this.isGrounded && this.knockbackTimer <= 0) {
      const damp = Math.exp(-activeFriction * safeDt);
      this.velocity.x *= damp;
      this.velocity.z *= damp;
      if (Math.hypot(this.velocity.x, this.velocity.z) < 0.04) {
        this.velocity.x = 0;
        this.velocity.z = 0;
      }
    } else {
      const airDamp = Math.exp(-1.5 * safeDt);
      this.velocity.x *= airDamp;
      this.velocity.z *= airDamp;
    }

    // 3 & 4. Free Flight (Fly Potion) vs Standard Jump, Coyote Time, Gravity & Mount Gliding
    if (isFlying) {
      let verticalTarget = 0;
      if (this.keys.has('Space')) verticalTarget += 10.5;
      if (
        this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight') ||
        this.keys.has('ControlLeft') ||
        this.keys.has('ControlRight')
      ) {
        verticalTarget -= 9.5;
      }
      const vAlpha = 1 - Math.exp(-10.5 * safeDt);
      this.velocity.y += (verticalTarget - this.velocity.y) * vAlpha;
      if (Math.abs(verticalTarget) < 0.01 && Math.abs(this.velocity.y) < 0.05) {
        this.velocity.y = 0;
      }
      if (verticalTarget > 0) {
        this.isGrounded = false;
      }
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
    } else {
      if (this.isGrounded) {
        this.coyoteTimer = this.coyoteDuration;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - safeDt);
      }

      if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - safeDt);
      }

      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
        this.velocity.y = activeJumpVelocity;
        this.isGrounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
      }

      const isGliding =
        Boolean(mount && mount.canGlide) &&
        !this.isGrounded &&
        this.velocity.y < 0 &&
        this.keys.has('Space');

      if (isGliding) {
        const glideGrav = this.gravity * mount.glideGravityScale;
        this.velocity.y = Math.max(this.velocity.y - glideGrav * safeDt, mount.glideMaxFall);
      } else {
        this.velocity.y = Math.max(this.velocity.y - this.gravity * safeDt, -42);
      }
    }

    // 5. Move & resolve collisions against nearby gothic geometry (capture landing impact for animation)
    const wasGroundedBeforeStep = this.isGrounded;
    const preCollisionVelY = this.velocity.y;
    const nearby = this.world.getNearbyColliders(this.position.x, this.position.z, 12);
    this._integrateAndCollide(safeDt, nearby);

    if (!wasGroundedBeforeStep && this.isGrounded && !this.activeMount && preCollisionVelY < -1.5) {
      const impactIntensity = clamp(Math.abs(preCollisionVelY) / 14.0, 0.28, 1.0);
      this._landSpringVel += impactIntensity * 7.8;
    }

    // 5b. Record firm lastSafePosition only after >= 0.15s continuous grounding with near-zero vertical velocity
    this._recordLastSafePosition(safeDt);

    // 6. Guard against NaN & handle void fall instant respawn to lastSafePosition
    if (
      !Number.isFinite(this.position.x) ||
      !Number.isFinite(this.position.y) ||
      !Number.isFinite(this.position.z) ||
      !Number.isFinite(this.velocity.x) ||
      !Number.isFinite(this.velocity.y) ||
      !Number.isFinite(this.velocity.z)
    ) {
      this.respawnAtLastSafePosition();
    } else {
      const voidThreshold = this.lastSafePosition.y - 14.5;
      if (this.position.y < voidThreshold) {
        this.respawnAtLastSafePosition();
      }
    }

    // 7. Update player rig transform, procedural animation & dual camera
    this._updateRigAndAnimation(safeDt, elapsedTime, hasMoveInput);
    this._updateCamera(safeDt, nearby);
  }

  _integrateAndCollide(dt, colliders) {
    const r = this.radius;
    const h = this.height;
    let prevY = this.position.y;
    const wasGrounded = this.isGrounded;

    // --- 1. Horizontal Motion & Oriented OBB Wall Resolution (2 smooth passes) ---
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;

    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < colliders.length; i++) {
        const box = colliders[i];
        if (box.disabled || box.isRamp) continue;
        if (this.position.y + h <= box.minY + 0.02 || this.position.y >= box.maxY - 0.02) continue;
        if (
          this.position.x + r <= box.minX ||
          this.position.x - r >= box.maxX ||
          this.position.z + r <= box.minZ ||
          this.position.z - r >= box.maxZ
        ) {
          continue;
        }

        // Transform player XZ into collider's oriented local frame
        const dx = this.position.x - box.cx;
        const dz = this.position.z - box.cz;
        const lx = dx * box.cosY - dz * box.sinY;
        const lz = dx * box.sinY + dz * box.cosY;

        const clx = clamp(lx, -box.hx, box.hx);
        const clz = clamp(lz, -box.hz, box.hz);
        const dlx = lx - clx;
        const dlz = lz - clz;
        const distSq = dlx * dlx + dlz * dlz;
        if (distSq >= r * r) continue;

        // Allow smooth step-up onto low walkable ledges/hurdles
        const stepDelta = box.maxY - this.position.y;
        if (box.walkable && wasGrounded && stepDelta > 0 && stepDelta <= this.stepUpHeight) {
          this.position.y = box.maxY;
          if (box.maxY > prevY) prevY = box.maxY;
          continue;
        }

        let pushLX = 0;
        let pushLZ = 0;
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const pen = r - dist;
          pushLX = (dlx / dist) * pen;
          pushLZ = (dlz / dist) * pen;
        } else {
          // Player center is inside the oriented box: push along shallowest local axis
          const penX = box.hx + r - Math.abs(lx);
          const penZ = box.hz + r - Math.abs(lz);
          if (penX < penZ) {
            pushLX = lx >= 0 ? penX : -penX;
          } else {
            pushLZ = lz >= 0 ? penZ : -penZ;
          }
        }

        // Rotate local push vector back to world XZ
        const pushWX = pushLX * box.cosY + pushLZ * box.sinY;
        const pushWZ = -pushLX * box.sinY + pushLZ * box.cosY;

        this.position.x += pushWX;
        this.position.z += pushWZ;

        // Remove only the inward velocity component so sliding along curved/angled walls is silky-smooth
        const pushLen = Math.hypot(pushWX, pushWZ);
        if (pushLen > 1e-6) {
          const nx = pushWX / pushLen;
          const nz = pushWZ / pushLen;
          const vn = this.velocity.x * nx + this.velocity.z * nz;
          if (vn < 0) {
            this.velocity.x -= nx * vn;
            this.velocity.z -= nz * vn;
          }
        }
      }
    }

    // --- 2. Vertical Motion (Oriented Floors, Continuous Stair Ramps & Ceilings) ---
    this.position.y += this.velocity.y * dt;
    let groundedNow = false;
    let highestFloorY = -Infinity;
    let highestFloorCollider = null;

    for (let i = 0; i < colliders.length; i++) {
      const box = colliders[i];
      if (box.disabled) continue;
      if (
        this.position.x + r <= box.minX ||
        this.position.x - r >= box.maxX ||
        this.position.z + r <= box.minZ ||
        this.position.z - r >= box.maxZ
      ) {
        continue;
      }

      // Check local XZ overlap
      const dx = this.position.x - box.cx;
      const dz = this.position.z - box.cz;
      const lx = dx * box.cosY - dz * box.sinY;
      const lz = dx * box.sinY + dz * box.cosY;

      const footPad = box.isRamp ? r * 0.95 : r - 0.01;
      if (Math.abs(lx) > box.hx + footPad || Math.abs(lz) > box.hz + footPad) continue;

      if (box.isRamp) {
        // Continuous sloped ramp surface for smooth stair ascent & descent without step vibration
        const surfaceY = sampleRampHeightAt(box, this.position.x, this.position.z);
        const snapDown = wasGrounded ? 0.55 : 0.14;
        if (this.velocity.y <= 0 && prevY >= surfaceY - 0.72 && this.position.y <= surfaceY + snapDown) {
          if (surfaceY > highestFloorY) {
            highestFloorY = surfaceY;
            highestFloorCollider = box;
            groundedNow = true;
          }
        }
        continue;
      }

      // Regular oriented walkable top surface
      if (this.velocity.y <= 0 && prevY >= box.maxY - 0.4 && this.position.y <= box.maxY + 0.06) {
        if (box.maxY > highestFloorY) {
          highestFloorY = box.maxY;
          highestFloorCollider = box;
          groundedNow = true;
        }
      } else if (
        this.velocity.y > 0 &&
        prevY + h <= box.minY + 0.16 &&
        this.position.y + h > box.minY
      ) {
        // Vaulted cloister / puzzle room ceiling collision
        this.position.y = box.minY - h;
        this.velocity.y = 0;
      }
    }

    if (groundedNow) {
      this.position.y = highestFloorY;
      this.velocity.y = 0;
      this.isGrounded = true;
      this._currentFloorCollider = highestFloorCollider;
    } else {
      // Ground-gluing micro-probe beneath feet across curved seams & descending stair crests
      if (this.velocity.y <= 0 && wasGrounded) {
        let probeFloor = -Infinity;
        let probeCollider = null;
        for (let i = 0; i < colliders.length; i++) {
          const box = colliders[i];
          if (box.disabled || !box.walkable) continue;
          if (
            this.position.x + r <= box.minX ||
            this.position.x - r >= box.maxX ||
            this.position.z + r <= box.minZ ||
            this.position.z - r >= box.maxZ
          ) {
            continue;
          }
          const dx = this.position.x - box.cx;
          const dz = this.position.z - box.cz;
          const lx = dx * box.cosY - dz * box.sinY;
          const lz = dx * box.sinY + dz * box.cosY;
          if (Math.abs(lx) > box.hx + r * 0.9 || Math.abs(lz) > box.hz + r * 0.9) continue;

          const surfaceY = box.isRamp
            ? sampleRampHeightAt(box, this.position.x, this.position.z)
            : box.maxY;
          const probeRange = box.isRamp ? 0.62 : 0.16;
          if (this.position.y >= surfaceY - 0.12 && this.position.y <= surfaceY + probeRange) {
            if (surfaceY > probeFloor) {
              probeFloor = surfaceY;
              probeCollider = box;
            }
          }
        }
        if (probeFloor > -Infinity) {
          this.position.y = probeFloor;
          this.velocity.y = 0;
          this.isGrounded = true;
          this._currentFloorCollider = probeCollider;
          return;
        }
      }
      this.isGrounded = false;
      this._currentFloorCollider = null;
    }
  }

  _updateRigAndAnimation(dt, elapsedTime, hasMoveInput) {
    const isMounted = Boolean(this.activeMount);
    const isFlying = Boolean(this.playerState && this.playerState.isFlying());
    const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);

    // Orient rig: aligned with movement in 3rd person, aligned with camera in 1st person
    if (this.cameraMode === 'first') {
      this.visualYaw = this.yaw;
    } else if (hasMoveInput && horizSpeed > 0.35) {
      const targetYaw = Math.atan2(-this.velocity.x, -this.velocity.z);
      const turnAlpha = 1 - Math.exp(-13 * dt);
      this.visualYaw = lerpAngle(this.visualYaw, targetYaw, turnAlpha);
    }

    // Check active combat pose override (sword/axe swing, bow aim, wand cast, shield block)
    const combatPose = this._combatPoseProvider ? this._combatPoseProvider() : null;
    if (combatPose && combatPose.alignFacing) {
      const faceAlpha = 1 - Math.exp(-22 * dt);
      this.visualYaw = lerpAngle(this.visualYaw, this.yaw, faceAlpha);
    }

    if (!isMounted) {
      this.rig.root.position.copy(this.position);
      this.rig.root.rotation.y = this.visualYaw;
    }

    // Compute smoothed turning angular velocity for lateral banking (Z-axis roll)
    const refSprint = this.activeMount ? this.activeMount.sprintSpeed : this.sprintSpeed;
    const speedRatio = clamp(horizSpeed / refSprint, 0, 1);

    const yawDelta = wrapAngleDiff(this.visualYaw, this._prevVisualYaw);
    this._prevVisualYaw = this.visualYaw;
    const yawRate = dt > 1e-5 ? clamp(yawDelta / dt, -8.0, 8.0) : 0;
    const targetBank = isMounted ? clamp(yawRate * 0.04 * speedRatio, -0.1, 0.1) : clamp(yawRate * 0.085 * speedRatio, -0.22, 0.22);
    this._turnBank = expLerp(this._turnBank, targetBank, 9.5, dt);

    // Update 2nd-order elastic landing compression spring (quick cushioned dip + brisk rebound)
    const springK = 195.0;
    const springDamp = 18.5;
    const springAccel = -springK * this._landSpringPos - springDamp * this._landSpringVel;
    this._landSpringVel += springAccel * dt;
    this._landSpringPos = clamp(this._landSpringPos + this._landSpringVel * dt, -0.32, 1.0);
    if (Math.abs(this._landSpringPos) < 0.001 && Math.abs(this._landSpringVel) < 0.01) {
      this._landSpringPos = 0;
      this._landSpringVel = 0;
    }

    const landSquash = Math.max(0, this._landSpringPos);
    const landRebound = Math.min(0, this._landSpringPos);

    // Procedural target posture variables
    let targetPelvisY = this.basePelvisY;
    let targetPelvisYaw = 0;
    let targetPelvisRoll = this._turnBank * 0.28;
    let targetStretchY = 1.0;

    let targetTorsoY = this.baseTorsoY;
    let targetTorsoPitch = 0;
    let targetTorsoYaw = 0;
    let targetTorsoRoll = this._turnBank * 0.72;
    let targetChestScaleXZ = 1.0;
    let targetChestScaleY = 1.0;

    let targetHeadY = this.baseHeadY;
    let targetHeadPitch = 0;
    let targetHeadYaw = 0;
    let targetHeadRoll = 0;

    let targetLeftLegX = 0;
    let targetRightLegX = 0;
    let targetLeftKneeX = -0.06;
    let targetRightKneeX = -0.06;

    let targetLeftArmX = 0;
    let targetRightArmX = 0;
    let targetLeftArmZ = 0;
    let targetRightArmZ = 0;
    let targetLeftElbowX = 0.16;
    let targetRightElbowX = 0.16;

    let targetTailPitch = 0;
    let targetTailYaw = Math.sin(elapsedTime * (2.4 + speedRatio * 3.2)) * (0.09 + speedRatio * 0.08);
    let earSweepBack = 0;

    const breatheWave = Math.sin(elapsedTime * 2.15);

    if (isMounted) {
      // Natural seated feline rider posture gripping reins while right arm stays ready for combat
      const gallopBob = speedRatio > 0.08 ? Math.sin(elapsedTime * (7.5 + speedRatio * 5.0)) * 0.018 * speedRatio : 0;
      targetPelvisY = this.basePelvisY + breatheWave * 0.008 + gallopBob;
      targetTorsoPitch = -0.09 - speedRatio * 0.12;
      targetChestScaleXZ = 1 + breatheWave * 0.018;
      targetChestScaleY = 1 + breatheWave * 0.012;
      targetHeadPitch = -targetTorsoPitch * 0.72;
      targetHeadRoll = -targetTorsoRoll * 0.6;
      targetLeftLegX = 0.76;
      targetRightLegX = 0.76;
      targetLeftKneeX = -0.78;
      targetRightKneeX = -0.78;
      targetLeftArmX = 0.62 + speedRatio * 0.14;
      targetRightArmX = 0.44 + speedRatio * 0.1;
      targetLeftElbowX = 0.36;
      targetRightElbowX = 0.32;
      earSweepBack = speedRatio * 0.24;
    } else if (!this.isGrounded && isFlying) {
      // Streamlined arcane free-flight posture reacting smoothly to vertical & horizontal speed
      const hoverWave = Math.sin(elapsedTime * 3.2) * 0.035;
      const climbRatio = clamp(this.velocity.y / 10.5, -1, 1);
      targetPelvisY = this.basePelvisY + hoverWave;
      targetStretchY = 1.0 + Math.abs(climbRatio) * 0.04;
      targetTorsoPitch = -0.18 - speedRatio * 0.24 + climbRatio * 0.12;
      targetHeadPitch = -targetTorsoPitch * 0.78;
      targetHeadRoll = -targetTorsoRoll * 0.7;

      targetLeftLegX = -0.24 - speedRatio * 0.22;
      targetRightLegX = -0.4 - speedRatio * 0.22;
      targetLeftKneeX = -0.36 - speedRatio * 0.22;
      targetRightKneeX = -0.54 - speedRatio * 0.22;

      targetLeftArmX = -0.15 + climbRatio * 0.22;
      targetRightArmX = -0.18 + climbRatio * 0.22;
      targetLeftArmZ = -0.28 - speedRatio * 0.1;
      targetRightArmZ = 0.28 + speedRatio * 0.1;
      targetLeftElbowX = 0.32;
      targetRightElbowX = 0.32;
      targetTailPitch = -0.18 + climbRatio * 0.22;
      earSweepBack = 0.28 + speedRatio * 0.18;
    } else if (!this.isGrounded) {
      // Agile airborne feline jump (stretch & tucked ascent) -> fall preparation (reaching paws & balance arms)
      const ascent = clamp(this.velocity.y / this.jumpVelocity, 0, 1);
      const descent = clamp(-this.velocity.y / 13.5, 0, 1);
      const airT = clamp(this.velocity.y / 5.5, -1, 1) * 0.5 + 0.5; // 1 = rising, 0 = falling

      targetStretchY = 1.0 + ascent * 0.085 + descent * 0.03;
      targetTorsoPitch = THREE.MathUtils.lerp(-0.15 - descent * 0.08, -0.07 + ascent * 0.06, airT);
      targetHeadPitch = -targetTorsoPitch * 0.72 - descent * 0.06;
      targetHeadRoll = -targetTorsoRoll * 0.65;

      // Ascent: agile tucked paws; Descent: extending legs down/forward to absorb landing
      targetLeftLegX = THREE.MathUtils.lerp(0.36 + descent * 0.12, 0.58 + ascent * 0.14, airT);
      targetRightLegX = THREE.MathUtils.lerp(0.08 + descent * 0.1, -0.44 - ascent * 0.12, airT);
      targetLeftKneeX = THREE.MathUtils.lerp(-0.34 - descent * 0.12, -0.96 - ascent * 0.16, airT);
      targetRightKneeX = THREE.MathUtils.lerp(-0.28 - descent * 0.1, -0.78 - ascent * 0.14, airT);

      // Ascent: raised driving shoulders; Descent: widened feline balance arms
      targetLeftArmX = THREE.MathUtils.lerp(0.18, 0.66 + ascent * 0.24, airT);
      targetRightArmX = THREE.MathUtils.lerp(0.12, 0.48 + ascent * 0.24, airT);
      targetLeftArmZ = THREE.MathUtils.lerp(-0.26 - descent * 0.12, -0.12, airT);
      targetRightArmZ = THREE.MathUtils.lerp(0.26 + descent * 0.12, 0.12, airT);
      targetLeftElbowX = THREE.MathUtils.lerp(0.42, 0.54, airT);
      targetRightElbowX = THREE.MathUtils.lerp(0.38, 0.5, airT);

      targetTailPitch = THREE.MathUtils.lerp(0.24 + descent * 0.16, -0.26 - ascent * 0.14, airT);
      earSweepBack = 0.2 + (1 - airT) * 0.18;
    } else if (horizSpeed > 0.22) {
      // Agile asymmetric feline run cycle with spine counter-rotation & double-frequency elastic bob
      this.animCycle += dt * (7.6 + speedRatio * 5.9);
      const cycle = this.animCycle;

      const legAmp = 0.52 + speedRatio * 0.48;
      const leftStride = felineStrideCurve(cycle);
      const rightStride = felineStrideCurve(cycle + Math.PI);

      targetLeftLegX = leftStride * legAmp;
      targetRightLegX = rightStride * legAmp;

      // Knee bends smoothly backward during forward leg recovery, extends for foot strike
      const kneeAmp = 0.58 + speedRatio * 0.44;
      targetLeftKneeX = -0.1 - kneeRecoveryCurve(cycle) * kneeAmp;
      targetRightKneeX = -0.1 - kneeRecoveryCurve(cycle + Math.PI) * kneeAmp;

      // Opposite-phase athletic arm drive with active elbow pump
      const armAmp = legAmp * 0.84;
      const leftArmDrive = rightStride;
      const rightArmDrive = leftStride;
      targetLeftArmX = leftArmDrive * armAmp;
      targetRightArmX = rightArmDrive * armAmp;
      targetLeftArmZ = -0.05 - speedRatio * 0.05;
      targetRightArmZ = 0.05 + speedRatio * 0.05;
      targetLeftElbowX = 0.24 + Math.max(0, leftArmDrive) * (0.48 + speedRatio * 0.24);
      targetRightElbowX = 0.24 + Math.max(0, rightArmDrive) * (0.48 + speedRatio * 0.24);

      // Asymmetric double-frequency elastic vertical bob (crisp push-off, buoyant apex)
      const elasticBob =
        (Math.pow(Math.abs(Math.sin(cycle + 0.32)), 0.72) - 0.56) * (0.046 + speedRatio * 0.048);
      targetPelvisY = this.basePelvisY + elasticBob;

      // Spine counter-rotation: pelvis drives with advancing leg while chest counter-rotates
      const spineYaw = Math.sin(cycle) * (0.085 + speedRatio * 0.095);
      targetPelvisYaw = spineYaw;
      targetTorsoYaw = -spineYaw * 1.48;

      // Forward predatory sprint lean + subtle stretch at apex of each bound
      targetTorsoPitch = -0.09 - speedRatio * 0.22;
      targetStretchY = 1.0 + Math.max(0, elasticBob) * 0.45;
      targetChestScaleXZ = 1 + breatheWave * 0.012;
      targetChestScaleY = 1 + breatheWave * 0.008;

      // Stabilize head against forward lean, counter-twist, banking & vertical bob
      targetHeadY = this.baseHeadY - elasticBob * 0.24;
      targetHeadPitch = -targetTorsoPitch * 0.72;
      targetHeadYaw = -targetTorsoYaw * 0.76 - this._turnBank * 0.32;
      targetHeadRoll = -this._turnBank * 0.65;

      // Tail extends & lowers slightly rearward for speed counterbalance
      targetTailPitch = -0.08 - speedRatio * 0.16;
      targetTailYaw = -spineYaw * 1.15 - this._turnBank * 0.55 + Math.sin(cycle) * 0.06;
      earSweepBack = speedRatio * 0.32;
    } else {
      // Alive idle: rhythmic chest breathing, gentle weight shift, subtle curious head sway
      const slowSway = Math.sin(elapsedTime * 1.12);
      targetPelvisY = this.basePelvisY + breatheWave * 0.01;
      targetPelvisRoll = slowSway * 0.014;
      targetTorsoY = this.baseTorsoY + breatheWave * 0.006;
      targetTorsoPitch = -0.02 + breatheWave * 0.014;
      targetChestScaleXZ = 1 + breatheWave * 0.024;
      targetChestScaleY = 1 + breatheWave * 0.015;

      targetHeadY = this.baseHeadY + breatheWave * 0.004;
      targetHeadPitch = -breatheWave * 0.016 + Math.sin(elapsedTime * 0.65) * 0.025;
      targetHeadYaw = Math.sin(elapsedTime * 0.72) * 0.075 + Math.sin(elapsedTime * 0.31) * 0.04;
      targetHeadRoll = Math.sin(elapsedTime * 0.54 + 1.1) * 0.036;

      targetLeftLegX = 0.02;
      targetRightLegX = -0.02;
      targetLeftKneeX = -0.06;
      targetRightKneeX = -0.06;

      targetLeftArmX = breatheWave * 0.035;
      targetRightArmX = -breatheWave * 0.035;
      targetLeftArmZ = -0.04;
      targetRightArmZ = 0.04;
      targetLeftElbowX = 0.18 + breatheWave * 0.02;
      targetRightElbowX = 0.18 - breatheWave * 0.02;

      targetTailPitch = Math.sin(elapsedTime * 1.4) * 0.05;
    }

    // Apply elastic landing compression smoothly on top of grounded posture
    if (!isMounted && (landSquash > 0.001 || landRebound < -0.001)) {
      targetPelvisY -= this._landSpringPos * 0.145;
      targetStretchY -= landSquash * 0.115 + landRebound * 0.065;
      targetTorsoPitch -= landSquash * 0.17;
      targetHeadPitch += landSquash * 0.13;
      targetLeftLegX += landSquash * 0.44;
      targetRightLegX += landSquash * 0.44;
      targetLeftKneeX -= landSquash * 0.86;
      targetRightKneeX -= landSquash * 0.86;
      targetLeftArmZ -= landSquash * 0.14;
      targetRightArmZ += landSquash * 0.14;
      targetLeftElbowX += landSquash * 0.24;
      targetRightElbowX += landSquash * 0.24;
    }

    // Smoothly blend pelvis (vertical bob, landing squash/stretch, hip counter-rotation)
    if (this.rig.pelvisGroup) {
      const pelvisSpeed = landSquash > 0.02 ? 22 : 14;
      this.rig.pelvisGroup.position.y = expLerp(this.rig.pelvisGroup.position.y, targetPelvisY, pelvisSpeed, dt);
      this.rig.pelvisGroup.rotation.y = expLerp(this.rig.pelvisGroup.rotation.y, targetPelvisYaw, 14, dt);
      this.rig.pelvisGroup.rotation.z = expLerp(this.rig.pelvisGroup.rotation.z, targetPelvisRoll, 12, dt);

      this._pelvisScaleY = expLerp(this._pelvisScaleY, clamp(targetStretchY, 0.84, 1.14), 18, dt);
      const scaleXZ = 1.0 / Math.sqrt(Math.max(0.76, this._pelvisScaleY));
      this.rig.pelvisGroup.scale.set(scaleXZ, this._pelvisScaleY, scaleXZ);
    }

    // Smoothly blend legs & articulated knees
    const legSpeed = landSquash > 0.02 ? 22 : 15;
    this.rig.leftLegPivot.rotation.x = expLerp(this.rig.leftLegPivot.rotation.x, targetLeftLegX, legSpeed, dt);
    this.rig.rightLegPivot.rotation.x = expLerp(this.rig.rightLegPivot.rotation.x, targetRightLegX, legSpeed, dt);
    if (this.rig.leftKneePivot) {
      this.rig.leftKneePivot.rotation.x = expLerp(this.rig.leftKneePivot.rotation.x, targetLeftKneeX, legSpeed, dt);
    }
    if (this.rig.rightKneePivot) {
      this.rig.rightKneePivot.rotation.x = expLerp(this.rig.rightKneePivot.rotation.x, targetRightKneeX, legSpeed, dt);
    }

    // Smooth combat priority blending for left arm (bow hold / shield guard) & right arm (sword/axe/wand/bow draw)
    const hasLeftCombat = Boolean(
      combatPose && combatPose.active && combatPose.leftRotX !== null && combatPose.leftRotX !== undefined
    );
    const hasRightCombat = Boolean(combatPose && combatPose.active && combatPose.hasRightOverride);

    if (hasLeftCombat) {
      this._leftCombatWeight = combatPose.direct ? 1.0 : expLerp(this._leftCombatWeight, 1.0, 24, dt);
      const leftAlpha = combatPose.direct ? 1.0 : 1 - Math.exp(-22 * dt);
      const goalLX = THREE.MathUtils.lerp(targetLeftArmX, combatPose.leftRotX, this._leftCombatWeight);
      const goalLY = THREE.MathUtils.lerp(0, combatPose.leftRotY || 0, this._leftCombatWeight);
      const goalLZ = THREE.MathUtils.lerp(targetLeftArmZ, combatPose.leftRotZ || 0, this._leftCombatWeight);
      this.rig.leftArmPivot.rotation.x += (goalLX - this.rig.leftArmPivot.rotation.x) * leftAlpha;
      this.rig.leftArmPivot.rotation.y += (goalLY - this.rig.leftArmPivot.rotation.y) * leftAlpha;
      this.rig.leftArmPivot.rotation.z += (goalLZ - this.rig.leftArmPivot.rotation.z) * leftAlpha;
      if (this.rig.leftElbowPivot) {
        this.rig.leftElbowPivot.rotation.x = expLerp(this.rig.leftElbowPivot.rotation.x, 0.18, 22, dt);
      }
    } else {
      this._leftCombatWeight = expLerp(this._leftCombatWeight, 0.0, 14, dt);
      this.rig.leftArmPivot.rotation.x = expLerp(this.rig.leftArmPivot.rotation.x, targetLeftArmX, 14, dt);
      this.rig.leftArmPivot.rotation.y = expLerp(this.rig.leftArmPivot.rotation.y, 0, 14, dt);
      this.rig.leftArmPivot.rotation.z = expLerp(this.rig.leftArmPivot.rotation.z, targetLeftArmZ, 14, dt);
      if (this.rig.leftElbowPivot) {
        this.rig.leftElbowPivot.rotation.x = expLerp(this.rig.leftElbowPivot.rotation.x, targetLeftElbowX, 15, dt);
      }
    }

    if (hasRightCombat) {
      this._rightCombatWeight = combatPose.direct ? 1.0 : expLerp(this._rightCombatWeight, 1.0, 26, dt);
      const armAlpha = combatPose.direct ? 1.0 : 1 - Math.exp(-22 * dt);
      const goalRX = THREE.MathUtils.lerp(targetRightArmX, combatPose.rotX, this._rightCombatWeight);
      const goalRY = THREE.MathUtils.lerp(0, combatPose.rotY || 0, this._rightCombatWeight);
      const goalRZ = THREE.MathUtils.lerp(targetRightArmZ, combatPose.rotZ || 0, this._rightCombatWeight);
      this.rig.rightArmPivot.rotation.x += (goalRX - this.rig.rightArmPivot.rotation.x) * armAlpha;
      this.rig.rightArmPivot.rotation.y += (goalRY - this.rig.rightArmPivot.rotation.y) * armAlpha;
      this.rig.rightArmPivot.rotation.z += (goalRZ - this.rig.rightArmPivot.rotation.z) * armAlpha;
      if (this.rig.rightElbowPivot) {
        this.rig.rightElbowPivot.rotation.x = expLerp(this.rig.rightElbowPivot.rotation.x, 0.14, 24, dt);
      }
    } else {
      this._rightCombatWeight = expLerp(this._rightCombatWeight, 0.0, 14, dt);
      this.rig.rightArmPivot.rotation.x = expLerp(this.rig.rightArmPivot.rotation.x, targetRightArmX, 14, dt);
      this.rig.rightArmPivot.rotation.y = expLerp(this.rig.rightArmPivot.rotation.y, 0, 14, dt);
      this.rig.rightArmPivot.rotation.z = expLerp(this.rig.rightArmPivot.rotation.z, targetRightArmZ, 14, dt);
      if (this.rig.rightElbowPivot) {
        this.rig.rightElbowPivot.rotation.x = expLerp(this.rig.rightElbowPivot.rotation.x, targetRightElbowX, 15, dt);
      }
    }

    // Smoothly blend torso (forward lean, lateral banking, spine counter-rotation or combat twist, breathing scale)
    if (this.rig.torsoGroup) {
      this.rig.torsoGroup.position.y = expLerp(this.rig.torsoGroup.position.y, targetTorsoY, 13, dt);
      this.rig.torsoGroup.rotation.x = expLerp(this.rig.torsoGroup.rotation.x, targetTorsoPitch, 13, dt);
      this.rig.torsoGroup.rotation.z = expLerp(this.rig.torsoGroup.rotation.z, targetTorsoRoll, 12, dt);

      const combatTwist = combatPose && combatPose.active && combatPose.torsoTwistY ? combatPose.torsoTwistY : 0;
      const finalTorsoYaw =
        combatTwist !== 0 ? combatTwist : targetTorsoYaw * (1 - Math.max(this._rightCombatWeight, this._leftCombatWeight) * 0.55);
      this.rig.torsoGroup.rotation.y = expLerp(this.rig.torsoGroup.rotation.y, finalTorsoYaw, 16, dt);

      this.rig.torsoGroup.scale.x = expLerp(this.rig.torsoGroup.scale.x, targetChestScaleXZ, 9, dt);
      this.rig.torsoGroup.scale.y = expLerp(this.rig.torsoGroup.scale.y, targetChestScaleY, 9, dt);
      this.rig.torsoGroup.scale.z = expLerp(this.rig.torsoGroup.scale.z, targetChestScaleXZ, 9, dt);
    }

    // Smoothly blend head stabilization & alive curiosity sway
    if (this.rig.headGroup) {
      this.rig.headGroup.position.y = expLerp(this.rig.headGroup.position.y, targetHeadY, 15, dt);
      this.rig.headGroup.rotation.x = expLerp(this.rig.headGroup.rotation.x, targetHeadPitch, 14, dt);
      this.rig.headGroup.rotation.y = expLerp(this.rig.headGroup.rotation.y, targetHeadYaw, 12, dt);
      this.rig.headGroup.rotation.z = expLerp(this.rig.headGroup.rotation.z, targetHeadRoll, 13, dt);
    }

    // Subtle organic ear micro-twitches in idle + aerodynamic ear sweep when sprinting/jumping
    if (this.rig.leftEarPivot && this.rig.rightEarPivot) {
      this._leftEarTimer -= dt;
      if (this._leftEarTimer <= 0) {
        this._leftEarFlick = 1.0;
        this._leftEarTimer = 2.4 + ((Math.sin(elapsedTime * 7.3) * 0.5 + 0.5) * 3.8);
      }
      this._rightEarTimer -= dt;
      if (this._rightEarTimer <= 0) {
        this._rightEarFlick = 1.0;
        this._rightEarTimer = 2.8 + ((Math.cos(elapsedTime * 5.9) * 0.5 + 0.5) * 4.2);
      }

      this._leftEarFlick = expLerp(this._leftEarFlick, 0, 15, dt);
      this._rightEarFlick = expLerp(this._rightEarFlick, 0, 15, dt);

      const leftEarPitch = earSweepBack + this._leftEarFlick * 0.24;
      const rightEarPitch = earSweepBack + this._rightEarFlick * 0.24;
      const leftEarRoll = 0.02 + this._leftEarFlick * 0.28 + earSweepBack * 0.26;
      const rightEarRoll = -0.02 - this._rightEarFlick * 0.28 - earSweepBack * 0.26;

      this.rig.leftEarPivot.rotation.x = expLerp(this.rig.leftEarPivot.rotation.x, leftEarPitch, 18, dt);
      this.rig.leftEarPivot.rotation.z = expLerp(this.rig.leftEarPivot.rotation.z, leftEarRoll, 18, dt);
      this.rig.rightEarPivot.rotation.x = expLerp(this.rig.rightEarPivot.rotation.x, rightEarPitch, 18, dt);
      this.rig.rightEarPivot.rotation.z = expLerp(this.rig.rightEarPivot.rotation.z, rightEarRoll, 18, dt);
    }

    // Continuous reactive multi-segment tail undulation + cloak billow
    if (typeof this.rig.updateTail === 'function') {
      this.rig.updateTail(dt, elapsedTime, speedRatio, this.isGrounded, this.velocity.y, this._turnBank);
    }
    if (this.rig.tailGroup) {
      this.rig.tailGroup.rotation.x = expLerp(this.rig.tailGroup.rotation.x, targetTailPitch, 11, dt);
      this.rig.tailGroup.rotation.y = expLerp(this.rig.tailGroup.rotation.y, targetTailYaw, 11, dt);
    }
  }

  _updateCameraImmediate() {
    this.cameraBlend = this.cameraMode === 'third' ? 1 : 0;
    this.rig.setFirstPersonVisibility(this.cameraBlend < 0.25);
    this._applyCameraPose(1.0, []);
  }

  _updateCamera(dt, nearbyColliders) {
    const targetBlend = this.cameraMode === 'third' ? 1 : 0;
    const blendAlpha = 1 - Math.exp(-11 * dt);
    this.cameraBlend += (targetBlend - this.cameraBlend) * blendAlpha;

    // Hide headGroup & torsoGroup cleanly when in 1st person so vision is unobstructed
    this.rig.setFirstPersonVisibility(this.cameraBlend < 0.28);

    this._applyCameraPose(dt, nearbyColliders);
  }

  _applyCameraPose(dt, nearbyColliders) {
    const camFrameAlpha = 1 - Math.exp(-9 * dt);
    const desiredThirdDist = this.activeMount ? this.activeMount.camDistance : this.thirdPersonDistance;
    const desiredTargetY = this.activeMount ? this.activeMount.camTargetY : 1.52;
    const desiredEyeH = this.activeMount ? this.activeMount.eyeHeight : this.eyeHeight;

    this.currentCamTargetY += (desiredTargetY - this.currentCamTargetY) * camFrameAlpha;
    this.currentEyeHeight += (desiredEyeH - this.currentEyeHeight) * camFrameAlpha;

    const eyeY = this.position.y + this.currentEyeHeight;
    const lookFocusY = this.position.y + this.currentCamTargetY;

    // Compute camera look direction from yaw & pitch (YXZ Euler, gimbal-lock free)
    const cosPitch = Math.cos(this.pitch);
    const sinPitch = Math.sin(this.pitch);
    const sinYaw = Math.sin(this.yaw);
    const cosYaw = Math.cos(this.yaw);

    // Forward vector of camera
    const fwdX = -sinYaw * cosPitch;
    const fwdY = sinPitch;
    const fwdZ = -cosYaw * cosPitch;

    // Slight right-shoulder framing offset in 3rd person so player silhouette frames the path ahead
    const shoulderOffset = (this.activeMount ? 0.34 : 0.24) * this.cameraBlend;
    const rightX = cosYaw * shoulderOffset;
    const rightZ = -sinYaw * shoulderOffset;

    _camTarget.set(
      this.position.x + rightX,
      THREE.MathUtils.lerp(eyeY, lookFocusY + 0.12, this.cameraBlend),
      this.position.z + rightZ
    );

    // Collision-aware spring arm for 3rd person camera
    let allowedDist = desiredThirdDist * this.cameraBlend;
    if (allowedDist > 0.15 && nearbyColliders.length > 0) {
      _camDir.set(-fwdX, -fwdY, -fwdZ);
      const samples = 6;
      for (let s = 1; s <= samples; s++) {
        const d = (s / samples) * allowedDist;
        const px = _camTarget.x + _camDir.x * d;
        const py = _camTarget.y + _camDir.y * d;
        const pz = _camTarget.z + _camDir.z * d;

        let blocked = false;
        for (let i = 0; i < nearbyColliders.length; i++) {
          const b = nearbyColliders[i];
          if (pointInsideOrientedCollider(px, py, pz, b, 0.18)) {
            blocked = true;
            break;
          }
        }
        if (blocked) {
          allowedDist = Math.max(0.65, d - 0.35);
          break;
        }
      }
    }

    const distAlpha = 1 - Math.exp(-16 * dt);
    this.currentCamDistance += (allowedDist - this.currentCamDistance) * distAlpha;

    _desiredCamPos.set(
      _camTarget.x - fwdX * this.currentCamDistance,
      _camTarget.y - fwdY * this.currentCamDistance + 0.16 * this.cameraBlend,
      _camTarget.z - fwdZ * this.currentCamDistance
    );

    this.camera.position.copy(_desiredCamPos);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  dispose() {
    if (this._unsubPause) this._unsubPause();
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    document.removeEventListener('visibilitychange', this._onVisibilityChange);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    document.removeEventListener('mousemove', this._onMouseMove);
    this.domElement.removeEventListener('click', this._onCanvasClick);
    this.domElement.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
  }
}
