import * as THREE from 'three';
import {
  createArrowModel,
  createAxeModel,
  createBowModel,
  createShieldModel,
  createSwordModel,
  createWandModel,
} from '../assets/proceduralAssets.js';

const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _aimPoint = new THREE.Vector3();
const _spawnPos = new THREE.Vector3();
const _velDir = new THREE.Vector3();
const _negZ = new THREE.Vector3(0, 0, -1);
const _playerForward = new THREE.Vector3();
const _toEnemy = new THREE.Vector3();
const _prevPos = new THREE.Vector3();
const _segDir = new THREE.Vector3();
const _closestPt = new THREE.Vector3();

function easeOutCubic(t) {
  const inv = 1 - t;
  return 1 - inv * inv * inv;
}

function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/**
 * Generates a luminous procedural crescent slash texture for UnrealBloomPass weapon trails.
 */
function createSlashTrailTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const img = ctx.createImageData(size, size);
  const data = img.data;

  for (let y = 0; y < size; y++) {
    const v = y / (size - 1);
    // Crisp luminous outer cutting edge with soft translucent inner sweep for wide 4.5-5.5u arcs
    const radialBright = Math.pow(v, 1.9) * Math.sin(Math.min(1, v) * Math.PI * 0.92 + 0.08);

    for (let x = 0; x < size; x++) {
      const u = x / (size - 1);
      const arcFade = Math.pow(u, 1.25) * (1 - Math.pow(Math.max(0, (u - 0.88) / 0.12), 2));
      const alpha = Math.min(1, Math.max(0, radialBright * arcFade * 1.42));

      const idx = (y * size + x) * 4;
      const tone = Math.round(180 + 75 * v);
      data[idx] = tone;
      data[idx + 1] = Math.round(210 + 45 * v);
      data[idx + 2] = 255;
      data[idx + 3] = Math.round(alpha * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a smooth wide (~240°) curved crescent ribbon mesh matching the 4.5-5.5u melee reach.
 */
function createSlashArcGeometry(innerR = 1.45, outerR = 4.5, arcRad = Math.PI * 1.34, segs = 44) {
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const angle = -arcRad * 0.5 + u * arcRad;
    const taper = Math.sin(u * Math.PI);
    const localOuter = innerR + (outerR - innerR) * (0.34 + 0.66 * Math.pow(taper, 0.42));

    const sinA = Math.sin(angle);
    const cosA = -Math.cos(angle);

    positions.push(sinA * innerR, 0, cosA * innerR);
    uvs.push(u, 0);

    positions.push(sinA * localOuter, 0, cosA * localOuter);
    uvs.push(u, 1);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b);
    indices.push(b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// 3-Hit wide sword combo definitions (>145° shoulder arc on each swing)
const SWORD_COMBOS = [
  {
    strikeDur: 0.15,
    recoverDur: 0.22,
    startX: 2.52,
    endX: -0.38,
    startY: -0.22,
    endY: 0.34,
    startZ: -0.36,
    endZ: 0.28,
    twistStart: -0.32,
    twistEnd: 0.38,
    trailRoll: -1.12,
    trailFlip: 1,
    trailYOffset: 1.08,
  },
  {
    strikeDur: 0.16,
    recoverDur: 0.22,
    startX: 1.48,
    endX: 1.38,
    startY: -1.36,
    endY: 1.34,
    startZ: -1.2,
    endZ: -1.12,
    twistStart: -0.52,
    twistEnd: 0.56,
    trailRoll: 0.08,
    trailFlip: -1,
    trailYOffset: 1.02,
  },
  {
    strikeDur: 0.15,
    recoverDur: 0.24,
    startX: -0.52,
    endX: 2.24,
    startY: 0.42,
    endY: -0.26,
    startZ: 0.34,
    endZ: -0.32,
    twistStart: 0.42,
    twistEnd: -0.38,
    trailRoll: 1.04,
    trailFlip: -1,
    trailYOffset: 1.06,
  },
];

// Heavy, slower, extra-wide Gothic Battle Axe cleaves (high damage & strong knockback)
const AXE_COMBOS = [
  {
    // Wide devastating horizontal crimson cleave
    strikeDur: 0.23,
    recoverDur: 0.34,
    startX: 1.62,
    endX: 1.42,
    startY: -1.58,
    endY: 1.54,
    startZ: -1.28,
    endZ: -1.18,
    twistStart: -0.66,
    twistEnd: 0.68,
    trailRoll: -0.14,
    trailFlip: -1,
    trailYOffset: 1.05,
  },
  {
    // Crushing overhead diagonal execution cleave
    strikeDur: 0.25,
    recoverDur: 0.36,
    startX: 2.75,
    endX: -0.55,
    startY: -0.34,
    endY: 0.44,
    startZ: -0.42,
    endZ: 0.34,
    twistStart: -0.45,
    twistEnd: 0.48,
    trailRoll: -0.96,
    trailFlip: 1,
    trailYOffset: 1.12,
  },
];

export class CombatSystem {
  constructor({
    scene,
    camera,
    domElement,
    playerRig,
    playerController,
    playerState,
    worldGenerator,
    enemyManager,
    inputState = null,
    beforeAttackClick = null,
  }) {
    this.scene = scene;
    this.camera = camera;
    this.domElement = domElement;
    this.rig = playerRig;
    this.player = playerController;
    this.playerState = playerState;
    this.world = worldGenerator;
    this.enemyManager = enemyManager;
    this.inputState = inputState;
    this._beforeAttackClick = beforeAttackClick;
    this._swordUpgradeApplied = false;

    // Mount all procedural gothic weapon models onto primary (weaponSocket) & offhand (offhandSocket)
    this.swordModel = createSwordModel();
    this.bowModel = createBowModel();
    this.axeModel = createAxeModel();
    this.wandModel = createWandModel();
    this.shieldModel = createShieldModel();

    this._offhandParent = this.rig.offhandSocket || this.rig.weaponSocket;

    this.swordModel.root.position.set(0, -0.01, -0.02);
    this.swordModel.root.rotation.set(0.32, 0, 0);

    this.axeModel.root.position.set(0, -0.012, -0.01);
    this.axeModel.root.rotation.set(0.28, 0, 0);

    this.wandModel.root.position.set(0, -0.01, -0.02);
    this.wandModel.root.rotation.set(0.22, 0, 0);

    this.bowModel.root.position.set(-0.032, 0.0, -0.042);
    this.bowModel.root.rotation.set(-0.14, 0.06, 0.05);

    this.shieldModel.root.position.set(-0.018, 0.012, -0.024);
    this.shieldModel.root.rotation.set(0.08, 0.28, 0.06);

    this.rig.weaponSocket.add(this.swordModel.root);
    this.rig.weaponSocket.add(this.axeModel.root);
    this.rig.weaponSocket.add(this.wandModel.root);
    this._offhandParent.add(this.bowModel.root);
    this._offhandParent.add(this.shieldModel.root);

    // Shared VFX geometries & textures (zero runtime geometry leaks)
    this._trailTexture = createSlashTrailTexture();
    this._trailGeo = createSlashArcGeometry();
    this._boltCoreGeo = new THREE.SphereGeometry(0.11, 14, 10);
    this._boltHaloGeo = new THREE.SphereGeometry(0.22, 14, 10);
    this._sparkGeo = new THREE.SphereGeometry(0.065, 8, 6);
    this._ringGeo = new THREE.TorusGeometry(0.26, 0.045, 8, 22);

    this._activeTrails = [];
    this._vfxBursts = [];
    this._trailSparks = [];

    // Melee swing state (shared cleanly between Sword and Heavy Axe)
    this.swingState = {
      active: false,
      weaponType: 'sword',
      comboIndex: 0,
      phase: 'idle',
      timer: 0,
      comboResetTimer: 0,
      hitEnemies: new Set(),
      queuedNext: false,
    };

    // Bow state & flying physical arrows
    this.bowCooldown = 0;
    this.bowAimPoseTimer = 0;
    this.bowDrawVisual = 0;
    this.arrows = [];

    // Magic Wand state & straight-line arcane projectiles
    this.wandCooldown = 0;
    this.wandCastPoseTimer = 0;
    this.arcaneBolts = [];

    // Gothic Shield defensive stance (hold Right Mouse Button)
    this.isRightMouseHeld = false;

    // Reusable arm pose returned to PlayerController every frame
    this._armPose = {
      active: false,
      direct: false,
      alignFacing: false,
      hasRightOverride: false,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      leftRotX: null,
      leftRotY: 0,
      leftRotZ: 0,
      torsoTwistY: 0,
    };

    this.player.setCombatPoseProvider(() => this._armPose);
    this.player.setDefenseProvider(() => ({
      blocking: this.isShieldBlocking(),
      damageMultiplier: this.isShieldBlocking() ? 0.1 : 1.0, // 90% damage reduction while blocking
      knockbackMultiplier: this.isShieldBlocking() ? 0.15 : 1.0, // 85% knockback reduction
      onBlocked: (hitPos) => this.spawnShieldBlockSparks(hitPos),
    }));

    this._syncEquippedWeaponVisibility();

    // Events
    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onMouseDown = this._handleMouseDown.bind(this);
    this._onMouseUp = this._handleMouseUp.bind(this);
    this._onContextMenu = (e) => e.preventDefault();
    this._onWindowBlur = () => {
      this.isRightMouseHeld = false;
    };

    window.addEventListener('keydown', this._onKeyDown);
    this.domElement.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mouseup', this._onMouseUp);
    this.domElement.addEventListener('contextmenu', this._onContextMenu);
    window.addEventListener('blur', this._onWindowBlur);

    this._unsubPause = this.inputState
      ? this.inputState.onPauseChange((paused) => {
          if (paused) this.isRightMouseHeld = false;
        })
      : null;
  }

  isShieldBlocking() {
    return (
      this.isRightMouseHeld &&
      this.playerState.hasShield() &&
      this.playerState.equippedWeapon !== 'bow' &&
      !(this.inputState && this.inputState.isPaused())
    );
  }

  _syncEquippedWeaponVisibility() {
    const equipped = this.playerState.equippedWeapon;
    this.swordModel.root.visible = equipped === 'sword';
    this.bowModel.root.visible = equipped === 'bow';
    this.axeModel.root.visible = equipped === 'axe';
    this.wandModel.root.visible = equipped === 'wand';

    // Shield renders automatically on offhandSocket when owned & wielding any 1H weapon (hidden with Bow)
    this.shieldModel.root.visible = this.playerState.hasShield() && equipped !== 'bow';

    if (this.playerState.swordUpgraded && !this._swordUpgradeApplied) {
      this._swordUpgradeApplied = true;
      this.swordModel.root.scale.set(1.08, 1.08, 1.16);
      this.swordModel.root.traverse((child) => {
        if (child.isMesh && child.material && child.material.emissive) {
          if (child.material.metalness > 0.85) {
            child.material.emissive.setHex(0x6366f1);
            child.material.emissiveIntensity = 0.65;
          }
        }
      });
    } else if (!this.playerState.swordUpgraded && this._swordUpgradeApplied) {
      this._swordUpgradeApplied = false;
      this.swordModel.root.scale.set(1, 1, 1);
      this.swordModel.root.traverse((child) => {
        if (child.isMesh && child.material && child.material.emissive) {
          if (child.material.metalness > 0.85) {
            child.material.emissive.setHex(0x000000);
            child.material.emissiveIntensity = 0;
          }
        }
      });
    }
  }

  syncWeaponState() {
    this._cancelAttackOnSwitch();
    this._syncEquippedWeaponVisibility();
  }

  setBeforeAttackClick(fn) {
    this._beforeAttackClick = fn;
  }

  _handleKeyDown(e) {
    if (e.repeat) return;
    if (this.inputState && this.inputState.isPaused()) return;

    let targetWeapon = null;
    if (e.code === 'Digit1') targetWeapon = 'sword';
    else if (e.code === 'Digit2') targetWeapon = 'bow';
    else if (e.code === 'Digit3') targetWeapon = 'axe';
    else if (e.code === 'Digit4') targetWeapon = 'wand';

    if (targetWeapon && this.playerState.equipWeapon(targetWeapon)) {
      this._cancelAttackOnSwitch();
      this._syncEquippedWeaponVisibility();
    }
  }

  _cancelAttackOnSwitch() {
    this.swingState.active = false;
    this.swingState.phase = 'idle';
    this.swingState.queuedNext = false;
    this.bowAimPoseTimer = 0;
    this.wandCastPoseTimer = 0;
    if (this.playerState.equippedWeapon === 'bow') {
      this.isRightMouseHeld = false;
    }
    this._resetArmPose();
  }

  _resetArmPose() {
    this._armPose.active = false;
    this._armPose.direct = false;
    this._armPose.alignFacing = false;
    this._armPose.hasRightOverride = false;
    this._armPose.leftRotX = null;
    this._armPose.leftRotY = 0;
    this._armPose.leftRotZ = 0;
    this._armPose.torsoTwistY = 0;
  }

  _handleMouseDown(e) {
    if (this.inputState && this.inputState.isPaused()) return;

    // Right mouse button: raise Gothic Shield in defensive guard
    if (e.button === 2) {
      if (this.playerState.hasShield() && this.playerState.equippedWeapon !== 'bow') {
        this.isRightMouseHeld = true;
      }
      return;
    }

    if (e.button !== 0) return;
    if (this._beforeAttackClick && this._beforeAttackClick(e)) return;

    const equipped = this.playerState.equippedWeapon;
    if (equipped === 'sword') {
      this._triggerMeleeAttack('sword');
    } else if (equipped === 'axe') {
      this._triggerMeleeAttack('axe');
    } else if (equipped === 'bow') {
      this._triggerBowShot();
    } else if (equipped === 'wand') {
      this._triggerWandCast();
    }
  }

  _handleMouseUp(e) {
    if (e.button === 2) {
      this.isRightMouseHeld = false;
    }
  }

  _getComboDefs(weaponType) {
    return weaponType === 'axe' ? AXE_COMBOS : SWORD_COMBOS;
  }

  _triggerMeleeAttack(weaponType) {
    const s = this.swingState;
    const defs = this._getComboDefs(weaponType);

    if (s.active) {
      if (s.weaponType === weaponType) {
        const curDef = defs[s.comboIndex % defs.length];
        if (s.phase === 'recover' || s.timer > curDef.strikeDur * 0.55) {
          s.queuedNext = true;
        }
      }
      return;
    }

    if (s.comboResetTimer <= 0 || s.weaponType !== weaponType) {
      s.comboIndex = 0;
    }
    s.weaponType = weaponType;
    this._beginSwing(weaponType, s.comboIndex % defs.length);
  }

  _beginSwing(weaponType, comboIdx) {
    const s = this.swingState;
    const defs = this._getComboDefs(weaponType);
    const def = defs[comboIdx];

    s.active = true;
    s.weaponType = weaponType;
    s.comboIndex = comboIdx;
    s.phase = 'strike';
    s.timer = 0;
    s.comboResetTimer = weaponType === 'axe' ? 1.05 : 0.88;
    s.queuedNext = false;
    s.hitEnemies.clear();

    this._spawnSlashTrail(def, weaponType);
    // Immediate frame-0 hit check so close-quarters & lunging enemies are intercepted instantaneously
    this._checkMeleeHits(weaponType);
  }

  _spawnSlashTrail(comboDef, weaponType) {
    const isAxe = weaponType === 'axe';
    const upgraded = !isAxe && Boolean(this.playerState.swordUpgraded);

    let trailColor;
    if (isAxe) {
      // Intense dark-crimson / blood-ember Bloom trail for Gothic Battle Axe
      trailColor = new THREE.Color(2.95, 0.24, 0.42);
    } else if (upgraded) {
      trailColor = new THREE.Color(2.6, 2.1, 0.95);
    } else {
      trailColor = new THREE.Color(1.85, 2.35, 3.0);
    }

    const mat = new THREE.MeshBasicMaterial({
      map: this._trailTexture,
      color: trailColor,
      transparent: true,
      opacity: isAxe ? 0.94 : 0.88,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });

    const mesh = new THREE.Mesh(this._trailGeo, mat);
    // Geometry outerR = 4.5 -> matches real horizontal reach: Sword 4.5u, Upgraded 5.0u, Axe 5.5u
    const baseScale = isAxe ? 1.04 : upgraded ? 0.95 : 0.86;
    const expandScale = isAxe ? 0.20 : upgraded ? 0.18 : 0.16;
    mesh.position.set(
      this.player.position.x,
      this.player.position.y + comboDef.trailYOffset,
      this.player.position.z
    );
    mesh.rotation.order = 'YXZ';
    mesh.rotation.set(0, this.player.yaw, comboDef.trailRoll * 0.78);
    mesh.scale.set(comboDef.trailFlip * baseScale, 1, baseScale);
    this.scene.add(mesh);

    this._activeTrails.push({
      mesh,
      mat,
      age: 0,
      lifetime: isAxe ? 0.34 : 0.26,
      flip: comboDef.trailFlip,
      baseYaw: this.player.yaw,
      roll: comboDef.trailRoll * 0.78,
      baseScale,
      expandScale,
      maxOpacity: isAxe ? 0.94 : 0.88,
    });
  }

  _triggerBowShot() {
    if (this.bowCooldown > 0) return;
    this.bowCooldown = 0.36;
    this.bowAimPoseTimer = 0.38;
    this.bowDrawVisual = 1.0;
    this.bowModel.setDrawAmount(1.0);

    this.camera.getWorldDirection(_camForward);
    _camRight.crossVectors(_camForward, this.camera.up);
    if (_camRight.lengthSq() < 1e-6) {
      _camRight.set(Math.cos(this.player.yaw), 0, -Math.sin(this.player.yaw));
    } else {
      _camRight.normalize();
    }
    _aimPoint.copy(this.camera.position).addScaledVector(_camForward, 52);

    _spawnPos.copy(this.player.position);
    _spawnPos.y += 1.34;
    _spawnPos.addScaledVector(_camRight, -0.16).addScaledVector(_camForward, 0.58);

    _velDir.subVectors(_aimPoint, _spawnPos);
    const lenSq = _velDir.lengthSq();
    if (!Number.isFinite(lenSq) || lenSq < 1e-6) {
      _velDir.copy(_camForward);
    } else {
      _velDir.divideScalar(Math.sqrt(lenSq));
    }

    const arrowModel = createArrowModel();
    arrowModel.root.position.copy(_spawnPos);
    arrowModel.root.quaternion.setFromUnitVectors(_negZ, _velDir);
    this.scene.add(arrowModel.root);

    const speed = 48.0;
    this.arrows.push({
      model: arrowModel,
      position: _spawnPos.clone(),
      velocity: _velDir.clone().multiplyScalar(speed),
      age: 0,
      maxAge: 2.9,
      distanceTraveled: 0,
      maxDistance: 115,
      damage: 34,
    });
  }

  _triggerWandCast() {
    if (this.wandCooldown > 0) return;
    this.wandCooldown = 0.26;
    this.wandCastPoseTimer = 0.24;

    this.camera.getWorldDirection(_camForward);
    _camRight.crossVectors(_camForward, this.camera.up);
    if (_camRight.lengthSq() < 1e-6) {
      _camRight.set(Math.cos(this.player.yaw), 0, -Math.sin(this.player.yaw));
    } else {
      _camRight.normalize();
    }
    _aimPoint.copy(this.camera.position).addScaledVector(_camForward, 65);

    // Spawn luminous arcane bolt from right-hand wand crystal tip toward camera reticle
    _spawnPos.copy(this.player.position);
    _spawnPos.y += 1.32;
    _spawnPos.addScaledVector(_camRight, 0.28).addScaledVector(_camForward, 0.78);

    _velDir.subVectors(_aimPoint, _spawnPos);
    const lenSq = _velDir.lengthSq();
    if (!Number.isFinite(lenSq) || lenSq < 1e-6) {
      _velDir.copy(_camForward);
    } else {
      _velDir.divideScalar(Math.sqrt(lenSq));
    }

    const group = new THREE.Group();
    group.position.copy(_spawnPos);

    const coreMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(2.4, 2.8, 3.8), // HDR bright cyan-white core for Bloom
      toneMapped: false,
    });
    const haloMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.85, 0.65, 3.2), // Deep luminous violet aura
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    const coreMesh = new THREE.Mesh(this._boltCoreGeo, coreMat);
    const haloMesh = new THREE.Mesh(this._boltHaloGeo, haloMat);
    group.add(coreMesh, haloMesh);
    this.scene.add(group);

    // Subtle muzzle flash burst at wand tip
    this._spawnImpactBurst(_spawnPos, 0.45, new THREE.Color(1.9, 0.9, 3.2), 5);

    const speed = 58.0;
    this.arcaneBolts.push({
      group,
      coreMat,
      haloMat,
      haloMesh,
      position: _spawnPos.clone(),
      velocity: _velDir.clone().multiplyScalar(speed),
      age: 0,
      maxAge: 2.3,
      distanceTraveled: 0,
      maxDistance: 120,
      trailTimer: 0,
      damage: 44,
    });
  }

  spawnShieldBlockSparks(originPos) {
    const pos = originPos ? originPos.clone() : this.player.position.clone().add(new THREE.Vector3(0, 1.15, 0));
    pos.y = this.player.position.y + 1.12;
    this._spawnImpactBurst(pos, 0.75, new THREE.Color(1.8, 2.3, 3.2), 9);
  }

  _spawnImpactBurst(origin, scaleMult = 1.0, hdrColor = new THREE.Color(2.1, 1.05, 3.4), sparkCount = 10) {
    const mat = new THREE.MeshBasicMaterial({
      color: hdrColor,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    const ringMat = new THREE.MeshBasicMaterial({
      color: hdrColor.clone().multiplyScalar(0.95),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });

    const ringMesh = new THREE.Mesh(this._ringGeo, ringMat);
    ringMesh.position.copy(origin);
    ringMesh.lookAt(this.camera.position);
    ringMesh.scale.setScalar(0.35 * scaleMult);
    this.scene.add(ringMesh);

    const sparks = [];
    for (let i = 0; i < sparkCount; i++) {
      const mesh = new THREE.Mesh(this._sparkGeo, mat);
      mesh.position.copy(origin);
      this.scene.add(mesh);

      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.35) * Math.PI;
      const spd = (3.4 + Math.random() * 4.2) * scaleMult;
      sparks.push({
        mesh,
        vx: Math.cos(theta) * Math.cos(phi) * spd,
        vy: Math.sin(phi) * spd + 1.1,
        vz: Math.sin(theta) * Math.cos(phi) * spd,
      });
    }

    this._vfxBursts.push({
      mat,
      ringMat,
      ringMesh,
      sparks,
      age: 0,
      lifetime: 0.32,
      scaleMult,
    });
  }

  _spawnBoltTrailSpark(pos) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.55, 0.72, 2.95),
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(this._sparkGeo, mat);
    mesh.position.set(
      pos.x + (Math.random() - 0.5) * 0.14,
      pos.y + (Math.random() - 0.5) * 0.14,
      pos.z + (Math.random() - 0.5) * 0.14
    );
    mesh.scale.setScalar(0.75);
    this.scene.add(mesh);

    this._trailSparks.push({
      mesh,
      mat,
      age: 0,
      lifetime: 0.22,
    });
  }

  update(dt) {
    if (this.inputState && this.inputState.isPaused()) return;
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    if (safeDt <= 0) return;

    this._syncEquippedWeaponVisibility();

    if (this.wandModel.root.visible) {
      this.wandModel.updateAnimation(safeDt);
    }

    // Reset pose frame before composing primary attack + offhand shield guard
    this._resetArmPose();

    this._updateMeleeCombat(safeDt);
    this._updateSlashTrails(safeDt);
    this._updateBowAndArrows(safeDt);
    this._updateWandAndBolts(safeDt);
    this._applyShieldGuardPose();
    this._updateVfx(safeDt);
  }

  _applyShieldGuardPose() {
    if (!this.isShieldBlocking()) return;
    this._armPose.active = true;
    this._armPose.alignFacing = true;
    // Raise left arm squarely in front of chest so gothic shield guards forward
    this._armPose.leftRotX = 1.44;
    this._armPose.leftRotY = 0.52;
    this._armPose.leftRotZ = -0.18;
  }

  _updateMeleeCombat(dt) {
    const s = this.swingState;
    if (s.comboResetTimer > 0 && !s.active) {
      s.comboResetTimer = Math.max(0, s.comboResetTimer - dt);
    }

    if (!s.active) return;

    const defs = this._getComboDefs(s.weaponType);
    const def = defs[s.comboIndex % defs.length];
    s.timer += dt;

    if (s.phase === 'strike') {
      const rawT = Math.min(1, s.timer / def.strikeDur);
      const t = easeOutCubic(rawT);

      this._armPose.active = true;
      this._armPose.direct = true;
      this._armPose.alignFacing = true;
      this._armPose.hasRightOverride = true;
      this._armPose.rotX = THREE.MathUtils.lerp(def.startX, def.endX, t);
      this._armPose.rotY = THREE.MathUtils.lerp(def.startY, def.endY, t);
      this._armPose.rotZ = THREE.MathUtils.lerp(def.startZ, def.endZ, t);
      this._armPose.torsoTwistY = THREE.MathUtils.lerp(def.twistStart, def.twistEnd, t);

      // Active hit detection throughout the entire forward sweep (deduplicated per swing via hitEnemies Set)
      if (rawT <= 0.96) {
        this._checkMeleeHits(s.weaponType);
      }

      if (rawT >= 1) {
        s.phase = 'recover';
        s.timer = 0;
      }
    } else if (s.phase === 'recover') {
      const rawT = Math.min(1, s.timer / def.recoverDur);
      const t = easeInOutQuad(rawT);

      if (s.queuedNext && rawT >= 0.26) {
        const nextIdx = (s.comboIndex + 1) % defs.length;
        this._beginSwing(s.weaponType, nextIdx);
        return;
      }

      this._armPose.active = true;
      this._armPose.direct = false;
      this._armPose.alignFacing = rawT < 0.4;
      this._armPose.hasRightOverride = true;
      this._armPose.rotX = THREE.MathUtils.lerp(def.endX, 0, t);
      this._armPose.rotY = THREE.MathUtils.lerp(def.endY, 0, t);
      this._armPose.rotZ = THREE.MathUtils.lerp(def.endZ, 0, t);
      this._armPose.torsoTwistY = THREE.MathUtils.lerp(def.twistEnd, 0, t);

      if (rawT >= 1) {
        s.active = false;
        s.phase = 'idle';
        s.comboIndex = (s.comboIndex + 1) % defs.length;
      }
    }
  }

  _checkMeleeHits(weaponType) {
    if (!this.enemyManager) return;

    const enemies = this.enemyManager.getActiveEnemies();
    const px = this.player.position.x;
    const py = this.player.position.y;
    const pz = this.player.position.z;

    // Horizontal forward vector derived from player/camera yaw (stable even when looking straight up)
    _playerForward.set(-Math.sin(this.player.yaw), 0, -Math.cos(this.player.yaw));

    const isAxe = weaponType === 'axe';
    const upgraded = !isAxe && Boolean(this.playerState.swordUpgraded);

    // 1. Wide cylindrical hitbox: separate XZ reach from generous ±3.2u vertical tolerance
    const meleeRange = isAxe ? 5.5 : upgraded ? 5.0 : 4.5;
    const verticalTolerance = 3.2;
    const closeQuartersRadius = 2.4; // 360° automatic hit safety zone
    const arcMinDot = isAxe ? -0.52 : -0.45; // ~233° (Sword) to ~243° (Axe) wide sweep

    // 2. Heavy physical impact: strong knockback + AI stagger to break incoming enemy attacks
    const damage = isAxe ? 78 : upgraded ? 64 : 38;
    const knockback = isAxe ? 23.5 : upgraded ? 15.5 : 13.5;
    const staggerDuration = isAxe ? 0.68 : upgraded ? 0.48 : 0.42;

    for (let i = 0; i < enemies.length; i++) {
      const enemy = enemies[i];
      if (enemy.dead || this.swingState.hitEnemies.has(enemy.id)) continue;

      const ex = enemy.position.x;
      const ey = enemy.position.y;
      const ez = enemy.position.z;

      // Vertical tolerance check (independent of XZ distance; reliably catches flying/swooping dragons)
      if (Math.abs(ey - py) > verticalTolerance) continue;

      // Horizontal XZ cylindrical distance check
      const dx = ex - px;
      const dz = ez - pz;
      const horizDist = Math.hypot(dx, dz);
      if (horizDist > meleeRange + enemy.hitRadius) continue;

      // 360° point-blank safety zone (< 2.4u) OR wide front/side arc (dot >= -0.45)
      let inHitZone = horizDist < closeQuartersRadius;
      if (!inHitZone && horizDist > 1e-4) {
        _toEnemy.set(dx / horizDist, 0, dz / horizDist);
        inHitZone = _toEnemy.dot(_playerForward) >= arcMinDot;
      }

      if (inHitZone) {
        this.swingState.hitEnemies.add(enemy.id);
        this.enemyManager.damageEnemy(
          enemy,
          damage,
          this.player.position,
          knockback,
          staggerDuration
        );

        const impactPos = new THREE.Vector3(ex, ey + enemy.hitCenterY, ez);
        if (isAxe) {
          this._spawnImpactBurst(impactPos, 0.95, new THREE.Color(2.9, 0.35, 0.45), 9);
        } else {
          this._spawnImpactBurst(
            impactPos,
            0.62,
            upgraded ? new THREE.Color(2.5, 2.0, 0.9) : new THREE.Color(1.75, 2.25, 2.95),
            6
          );
        }
      }
    }
  }

  _updateSlashTrails(dt) {
    for (let i = this._activeTrails.length - 1; i >= 0; i--) {
      const tr = this._activeTrails[i];
      tr.age += dt;
      const t = tr.age / tr.lifetime;

      if (t >= 1) {
        this.scene.remove(tr.mesh);
        tr.mat.dispose();
        this._activeTrails.splice(i, 1);
        continue;
      }

      const scale = tr.baseScale + easeOutCubic(t) * tr.expandScale;
      tr.mesh.scale.set(tr.flip * scale, 1, scale);
      tr.mesh.rotation.y = tr.baseYaw - tr.flip * (t * 0.56 - 0.24);
      tr.mat.opacity = (1 - t * t) * tr.maxOpacity;
    }
  }

  _updateBowAndArrows(dt) {
    if (this.bowCooldown > 0) {
      this.bowCooldown = Math.max(0, this.bowCooldown - dt);
    }

    if (this.bowDrawVisual > 0) {
      this.bowDrawVisual = Math.max(0, this.bowDrawVisual - dt * 7.5);
      this.bowModel.setDrawAmount(this.bowDrawVisual);
    }

    if (this.playerState.equippedWeapon === 'bow' && this.bowAimPoseTimer > 0) {
      this.bowAimPoseTimer = Math.max(0, this.bowAimPoseTimer - dt);
      this._armPose.active = true;
      this._armPose.direct = false;
      this._armPose.alignFacing = true;
      this._armPose.hasRightOverride = true;
      this._armPose.leftRotX = 1.46 + this.player.pitch * 0.7;
      this._armPose.leftRotY = -0.14;
      this._armPose.leftRotZ = 0.06;
      this._armPose.rotX = 1.24 + this.player.pitch * 0.6;
      this._armPose.rotY = -0.48;
      this._armPose.rotZ = -0.18;
      this._armPose.torsoTwistY = -0.22;
    }

    const arrowGravity = 11.5;
    const enemies = this.enemyManager ? this.enemyManager.getActiveEnemies() : [];

    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const arrow = this.arrows[i];
      arrow.age += dt;

      if (arrow.age >= arrow.maxAge || arrow.distanceTraveled >= arrow.maxDistance) {
        this._removeArrowAt(i);
        continue;
      }

      _prevPos.copy(arrow.position);
      arrow.velocity.y -= arrowGravity * dt;

      const stepX = arrow.velocity.x * dt;
      const stepY = arrow.velocity.y * dt;
      const stepZ = arrow.velocity.z * dt;
      arrow.position.x += stepX;
      arrow.position.y += stepY;
      arrow.position.z += stepZ;
      arrow.distanceTraveled += Math.hypot(stepX, stepY, stepZ);

      const speedSq = arrow.velocity.lengthSq();
      if (Number.isFinite(speedSq) && speedSq > 1e-6) {
        _velDir.copy(arrow.velocity).divideScalar(Math.sqrt(speedSq));
        arrow.model.root.quaternion.setFromUnitVectors(_negZ, _velDir);
      }
      arrow.model.root.position.copy(arrow.position);

      const hitEnemy = this._findSweptEnemyHit(_prevPos, arrow.position, enemies, 0.35);
      if (hitEnemy) {
        this.enemyManager.damageEnemy(hitEnemy, arrow.damage, _prevPos, 5.5);
        this._removeArrowAt(i);
        continue;
      }

      if (this._segmentHitsWorldStone(_prevPos, arrow.position)) {
        this._removeArrowAt(i);
      }
    }
  }

  _updateWandAndBolts(dt) {
    if (this.wandCooldown > 0) {
      this.wandCooldown = Math.max(0, this.wandCooldown - dt);
    }

    if (this.playerState.equippedWeapon === 'wand' && this.wandCastPoseTimer > 0) {
      this.wandCastPoseTimer = Math.max(0, this.wandCastPoseTimer - dt);
      const t = this.wandCastPoseTimer / 0.24;
      this._armPose.active = true;
      this._armPose.direct = false;
      this._armPose.alignFacing = true;
      this._armPose.hasRightOverride = true;
      this._armPose.rotX = 1.42 + this.player.pitch * 0.65 + Math.sin(t * Math.PI) * 0.28;
      this._armPose.rotY = -0.08;
      this._armPose.rotZ = 0.05;
      this._armPose.torsoTwistY = 0.14;
    }

    const enemies = this.enemyManager ? this.enemyManager.getActiveEnemies() : [];

    for (let i = this.arcaneBolts.length - 1; i >= 0; i--) {
      const bolt = this.arcaneBolts[i];
      bolt.age += dt;
      bolt.trailTimer += dt;

      if (bolt.age >= bolt.maxAge || bolt.distanceTraveled >= bolt.maxDistance) {
        this._removeBoltAt(i);
        continue;
      }

      _prevPos.copy(bolt.position);
      const stepX = bolt.velocity.x * dt;
      const stepY = bolt.velocity.y * dt;
      const stepZ = bolt.velocity.z * dt;
      bolt.position.x += stepX;
      bolt.position.y += stepY;
      bolt.position.z += stepZ;
      bolt.distanceTraveled += Math.hypot(stepX, stepY, stepZ);

      bolt.group.position.copy(bolt.position);
      const pulse = 1 + Math.sin(bolt.age * 38) * 0.16;
      bolt.haloMesh.scale.setScalar(pulse);

      if (bolt.trailTimer >= 0.022) {
        bolt.trailTimer = 0;
        this._spawnBoltTrailSpark(bolt.position);
      }

      const hitEnemy = this._findSweptEnemyHit(_prevPos, bolt.position, enemies, 0.48);
      if (hitEnemy) {
        this.enemyManager.damageEnemy(hitEnemy, bolt.damage, _prevPos, 7.6);
        this._spawnImpactBurst(bolt.position, 1.15, new THREE.Color(2.2, 1.1, 3.6), 12);
        this._removeBoltAt(i);
        continue;
      }

      if (this._segmentHitsWorldStone(_prevPos, bolt.position)) {
        this._spawnImpactBurst(bolt.position, 0.78, new THREE.Color(1.8, 0.9, 3.1), 8);
        this._removeBoltAt(i);
      }
    }
  }

  _findSweptEnemyHit(prevPos, currPos, enemies, extraRadius) {
    _segDir.subVectors(currPos, prevPos);
    const segLenSq = _segDir.lengthSq();

    for (let eIdx = 0; eIdx < enemies.length; eIdx++) {
      const enemy = enemies[eIdx];
      if (enemy.dead) continue;

      const ex = enemy.position.x;
      const ey = enemy.position.y + enemy.hitCenterY;
      const ez = enemy.position.z;

      let tProj = 0;
      if (segLenSq > 1e-8) {
        tProj =
          ((ex - prevPos.x) * _segDir.x +
            (ey - prevPos.y) * _segDir.y +
            (ez - prevPos.z) * _segDir.z) /
          segLenSq;
        tProj = Math.min(1, Math.max(0, tProj));
      }

      _closestPt.set(
        prevPos.x + _segDir.x * tProj,
        prevPos.y + _segDir.y * tProj,
        prevPos.z + _segDir.z * tProj
      );

      const distSq =
        (_closestPt.x - ex) * (_closestPt.x - ex) +
        (_closestPt.y - ey) * (_closestPt.y - ey) +
        (_closestPt.z - ez) * (_closestPt.z - ez);

      const hitR = enemy.hitRadius + extraRadius;
      if (distSq <= hitR * hitR) {
        return enemy;
      }
    }
    return null;
  }

  _segmentHitsWorldStone(prevPos, currPos) {
    const dist = prevPos.distanceTo(currPos);
    const steps = dist > 1.2 ? 3 : dist > 0.45 ? 2 : 1;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      _closestPt.lerpVectors(prevPos, currPos, t);
      if (this._pointHitsWorldStone(_closestPt)) {
        return true;
      }
    }
    return false;
  }

  _pointHitsWorldStone(pos) {
    if (typeof this.world.pointHitsSolid === 'function') {
      return this.world.pointHitsSolid(pos, 0);
    }
    const colliders = this.world.getNearbyColliders(pos.x, pos.z, 3);
    for (let cIdx = 0; cIdx < colliders.length; cIdx++) {
      const b = colliders[cIdx];
      if (b.disabled) continue;
      if (
        pos.x >= b.minX &&
        pos.x <= b.maxX &&
        pos.y >= b.minY &&
        pos.y <= b.maxY &&
        pos.z >= b.minZ &&
        pos.z <= b.maxZ
      ) {
        return true;
      }
    }
    return false;
  }

  clearProjectiles() {
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      this._removeArrowAt(i);
    }
    for (let i = this.arcaneBolts.length - 1; i >= 0; i--) {
      this._removeBoltAt(i);
    }
    for (let i = this._activeTrails.length - 1; i >= 0; i--) {
      const tr = this._activeTrails[i];
      this.scene.remove(tr.mesh);
      tr.mat.dispose();
    }
    this._activeTrails.length = 0;
  }

  _updateVfx(dt) {
    for (let i = this._vfxBursts.length - 1; i >= 0; i--) {
      const burst = this._vfxBursts[i];
      burst.age += dt;
      const t = burst.age / burst.lifetime;
      if (t >= 1) {
        this.scene.remove(burst.ringMesh);
        for (let k = 0; k < burst.sparks.length; k++) {
          this.scene.remove(burst.sparks[k].mesh);
        }
        burst.mat.dispose();
        burst.ringMat.dispose();
        this._vfxBursts.splice(i, 1);
        continue;
      }

      const ease = easeOutCubic(t);
      burst.ringMesh.scale.setScalar((0.35 + ease * 2.55) * burst.scaleMult);
      burst.ringMesh.lookAt(this.camera.position);
      burst.ringMat.opacity = (1 - t) * 0.85;
      burst.mat.opacity = (1 - t) * 0.96;

      const spScale = Math.max(0.06, (1 - t * 0.82) * burst.scaleMult);
      for (let k = 0; k < burst.sparks.length; k++) {
        const sp = burst.sparks[k];
        sp.vy -= 5.8 * dt;
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y += sp.vy * dt;
        sp.mesh.position.z += sp.vz * dt;
        sp.mesh.scale.setScalar(spScale);
      }
    }

    for (let i = this._trailSparks.length - 1; i >= 0; i--) {
      const sp = this._trailSparks[i];
      sp.age += dt;
      const t = sp.age / sp.lifetime;
      if (t >= 1) {
        this.scene.remove(sp.mesh);
        sp.mat.dispose();
        this._trailSparks.splice(i, 1);
        continue;
      }
      sp.mat.opacity = (1 - t) * 0.78;
      sp.mesh.scale.setScalar(Math.max(0.08, (1 - t) * 0.75));
    }
  }

  _removeArrowAt(index) {
    const arrow = this.arrows[index];
    this.scene.remove(arrow.model.root);
    arrow.model.dispose();
    this.arrows.splice(index, 1);
  }

  _removeBoltAt(index) {
    const bolt = this.arcaneBolts[index];
    this.scene.remove(bolt.group);
    bolt.coreMat.dispose();
    bolt.haloMat.dispose();
    this.arcaneBolts.splice(index, 1);
  }

  dispose() {
    if (this._unsubPause) this._unsubPause();
    window.removeEventListener('keydown', this._onKeyDown);
    this.domElement.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mouseup', this._onMouseUp);
    this.domElement.removeEventListener('contextmenu', this._onContextMenu);
    window.removeEventListener('blur', this._onWindowBlur);

    for (let i = this.arrows.length - 1; i >= 0; i--) {
      this._removeArrowAt(i);
    }
    for (let i = this.arcaneBolts.length - 1; i >= 0; i--) {
      this._removeBoltAt(i);
    }

    for (let i = this._activeTrails.length - 1; i >= 0; i--) {
      const tr = this._activeTrails[i];
      this.scene.remove(tr.mesh);
      tr.mat.dispose();
    }
    this._activeTrails.length = 0;

    for (let i = this._vfxBursts.length - 1; i >= 0; i--) {
      const b = this._vfxBursts[i];
      this.scene.remove(b.ringMesh);
      for (let k = 0; k < b.sparks.length; k++) {
        this.scene.remove(b.sparks[k].mesh);
      }
      b.mat.dispose();
      b.ringMat.dispose();
    }
    this._vfxBursts.length = 0;

    for (let i = this._trailSparks.length - 1; i >= 0; i--) {
      const sp = this._trailSparks[i];
      this.scene.remove(sp.mesh);
      sp.mat.dispose();
    }
    this._trailSparks.length = 0;

    this._trailGeo.dispose();
    this._trailTexture.dispose();
    this._boltCoreGeo.dispose();
    this._boltHaloGeo.dispose();
    this._sparkGeo.dispose();
    this._ringGeo.dispose();

    this.rig.weaponSocket.remove(this.swordModel.root);
    this.rig.weaponSocket.remove(this.axeModel.root);
    this.rig.weaponSocket.remove(this.wandModel.root);
    if (this._offhandParent) {
      this._offhandParent.remove(this.bowModel.root);
      this._offhandParent.remove(this.shieldModel.root);
    }

    this.swordModel.dispose();
    this.bowModel.dispose();
    this.axeModel.dispose();
    this.wandModel.dispose();
    this.shieldModel.dispose();
  }
}
