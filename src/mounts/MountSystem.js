import * as THREE from 'three';
import {
  createDragonModel,
  createGriffinModel,
  createHorseModel,
  createLionModel,
  createSnakeModel,
} from '../assets/proceduralAssets.js';

export const MOUNT_SPECS = {
  horse: {
    id: 'horse',
    name: 'Caballo',
    factory: createHorseModel,
    walkSpeed: 10.8,
    sprintSpeed: 15.2,
    jumpVelocity: 12.8,
    groundAccel: 52,
    airAccel: 22,
    canGlide: false,
    glideGravityScale: 1.0,
    glideMaxFall: -42,
    camDistance: 5.7,
    camTargetY: 2.35,
    eyeHeight: 2.45,
    riderOffsetY: -0.62,
    riderOffsetZ: 0.04,
    summonColor: 0x9ec5ff,
  },
  lion: {
    id: 'lion',
    name: 'León',
    factory: createLionModel,
    walkSpeed: 11.4,
    sprintSpeed: 16.0,
    jumpVelocity: 15.8,
    groundAccel: 58,
    airAccel: 24,
    canGlide: false,
    glideGravityScale: 1.0,
    glideMaxFall: -42,
    camDistance: 5.8,
    camTargetY: 2.2,
    eyeHeight: 2.25,
    riderOffsetY: -0.6,
    riderOffsetZ: 0.04,
    summonColor: 0xffc66e,
  },
  snake: {
    id: 'snake',
    name: 'Serpiente Gigante',
    factory: createSnakeModel,
    walkSpeed: 12.2,
    sprintSpeed: 16.8,
    jumpVelocity: 12.2,
    groundAccel: 62,
    airAccel: 24,
    canGlide: false,
    glideGravityScale: 1.0,
    glideMaxFall: -42,
    slitherContinuous: true,
    camDistance: 6.2,
    camTargetY: 1.9,
    eyeHeight: 1.85,
    riderOffsetY: -0.58,
    riderOffsetZ: 0.05,
    summonColor: 0x62e8b8,
  },
  griffin: {
    id: 'griffin',
    name: 'Grifo',
    factory: createGriffinModel,
    walkSpeed: 11.0,
    sprintSpeed: 15.8,
    jumpVelocity: 14.4,
    groundAccel: 54,
    airAccel: 28,
    canGlide: true,
    glideGravityScale: 0.22,
    glideMaxFall: -3.6,
    camDistance: 6.5,
    camTargetY: 2.55,
    eyeHeight: 2.45,
    riderOffsetY: -0.6,
    riderOffsetZ: 0.04,
    summonColor: 0xd6e8ff,
  },
  dragon: {
    id: 'dragon',
    name: 'Dragón',
    factory: createDragonModel,
    walkSpeed: 11.8,
    sprintSpeed: 16.8,
    jumpVelocity: 17.2,
    groundAccel: 54,
    airAccel: 30,
    canGlide: true,
    glideGravityScale: 0.13,
    glideMaxFall: -2.3,
    camDistance: 7.9,
    camTargetY: 3.15,
    eyeHeight: 2.95,
    riderOffsetY: -0.62,
    riderOffsetZ: 0.05,
    summonColor: 0xc084fc,
  },
};

export const MOUNT_ORDER = ['horse', 'lion', 'snake', 'griffin', 'dragon'];

/**
 * Manages summoning, riding, dismounting, and animating all 5 stylized procedural mounts.
 * - Key 'M' toggles mount/dismount for playerState.equippedMount anytime when unpaused
 * - Attaches cat rig cleanly into active mount's saddleSocket & adjusts 3rd-person camera framing
 * - Drives differentiated movement perks (speed, jump, snake slither, griffin/dragon glide)
 */
export class MountSystem {
  constructor({ scene, playerRig, playerController, playerState, inputState }) {
    this.scene = scene;
    this.rig = playerRig;
    this.player = playerController;
    this.playerState = playerState;
    this.inputState = inputState;

    this.isMounted = false;
    this.activeMountId = null;
    this.activeMountModel = null;
    this.activeSpec = null;

    this._bursts = [];
    this._sparkGeo = new THREE.SphereGeometry(0.085, 10, 8);

    this._onKeyDown = this._handleKeyDown.bind(this);
    window.addEventListener('keydown', this._onKeyDown);
  }

  _handleKeyDown(e) {
    if (e.repeat) return;
    if (this.inputState && this.inputState.isPaused()) return;
    if (e.code === 'KeyM') {
      this.toggleMount();
    }
  }

  toggleMount() {
    if (this.isMounted) {
      this.dismount();
      return false;
    }
    const equipped = this.playerState.equippedMount;
    if (!equipped || !MOUNT_SPECS[equipped]) return false;
    return this.mount(equipped);
  }

  mount(mountId) {
    const spec = MOUNT_SPECS[mountId];
    if (!spec) return false;

    if (this.isMounted && this.activeMountId === mountId) {
      return true;
    }

    // Tear down any previously summoned mount cleanly first
    if (this.activeMountModel) {
      this._detachAndDisposeMount();
    }

    const model = spec.factory();
    model.root.position.copy(this.player.position);
    model.root.rotation.set(0, this.player.visualYaw, 0);
    this.scene.add(model.root);

    // Attach protagonist cat directly into mount's saddleSocket
    model.saddleSocket.add(this.rig.root);
    this.rig.root.position.set(0, spec.riderOffsetY, spec.riderOffsetZ);
    this.rig.root.rotation.set(0, 0, 0);
    this.rig.root.scale.set(1, 1, 1);

    this.activeMountModel = model;
    this.activeMountId = mountId;
    this.activeSpec = spec;
    this.isMounted = true;

    this.player.setActiveMount(spec);
    this._spawnSummonBurst(this.player.position, spec.summonColor);
    return true;
  }

  dismount({ silent = false } = {}) {
    if (!this.isMounted) return;

    const color = this.activeSpec ? this.activeSpec.summonColor : 0x9ec5ff;
    this._detachAndDisposeMount();

    this.isMounted = false;
    this.activeMountId = null;
    this.activeSpec = null;

    this.player.setActiveMount(null);

    if (!silent) {
      this._spawnSummonBurst(this.player.position, color);
    }
  }

  /**
   * Called when player changes equippedMount from the Shop while already riding.
   */
  syncEquippedMount(mountId) {
    if (!this.isMounted) return;
    if (!mountId || !MOUNT_SPECS[mountId]) {
      this.dismount({ silent: true });
      return;
    }
    if (mountId !== this.activeMountId) {
      this.mount(mountId);
    }
  }

  _detachAndDisposeMount() {
    if (!this.activeMountModel) return;

    // Return cat rig smoothly back to world scene root
    this.scene.add(this.rig.root);
    this.rig.root.position.copy(this.player.position);
    this.rig.root.rotation.set(0, this.player.visualYaw, 0);

    this.scene.remove(this.activeMountModel.root);
    this.activeMountModel.dispose();
    this.activeMountModel = null;
  }

  _spawnSummonBurst(origin, hexColor) {
    const c = new THREE.Color(hexColor).multiplyScalar(2.1);
    const mat = new THREE.MeshBasicMaterial({
      color: c,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    const particles = [];
    const count = 12;
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this._sparkGeo, mat);
      const angle = (i / count) * Math.PI * 2;
      mesh.position.set(
        origin.x + Math.cos(angle) * 0.65,
        origin.y + 0.55 + Math.random() * 0.5,
        origin.z + Math.sin(angle) * 0.65
      );
      this.scene.add(mesh);
      particles.push({
        mesh,
        vx: Math.cos(angle) * (2.4 + Math.random() * 1.4),
        vy: 1.4 + Math.random() * 1.8,
        vz: Math.sin(angle) * (2.4 + Math.random() * 1.4),
      });
    }

    this._bursts.push({ mat, particles, age: 0, lifetime: 0.42 });
  }

  update(dt) {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    if (safeDt <= 0) return;

    const paused = this.inputState ? this.inputState.isPaused() : false;

    if (this.isMounted && this.activeMountModel) {
      this.activeMountModel.root.position.copy(this.player.position);
      this.activeMountModel.root.rotation.y = this.player.visualYaw;

      if (!paused) {
        const horizSpeed = Math.hypot(this.player.velocity.x, this.player.velocity.z);
        this.activeMountModel.updateAnimation(safeDt, horizSpeed, !this.player.isGrounded);
      }
    }

    // Update summon/dismount sparkle bursts
    for (let i = this._bursts.length - 1; i >= 0; i--) {
      const b = this._bursts[i];
      b.age += safeDt;
      const t = b.age / b.lifetime;
      if (t >= 1) {
        for (let p = 0; p < b.particles.length; p++) {
          this.scene.remove(b.particles[p].mesh);
        }
        b.mat.dispose();
        this._bursts.splice(i, 1);
        continue;
      }

      b.mat.opacity = (1 - t) * 0.92;
      const scale = Math.max(0.06, 1 - t * 0.8);
      for (let p = 0; p < b.particles.length; p++) {
        const pt = b.particles[p];
        pt.mesh.position.x += pt.vx * safeDt;
        pt.mesh.position.y += pt.vy * safeDt;
        pt.mesh.position.z += pt.vz * safeDt;
        pt.mesh.scale.setScalar(scale);
      }
    }
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    if (this.isMounted) {
      this.dismount({ silent: true });
    }
    for (let i = 0; i < this._bursts.length; i++) {
      const b = this._bursts[i];
      for (let p = 0; p < b.particles.length; p++) {
        this.scene.remove(b.particles[p].mesh);
      }
      b.mat.dispose();
    }
    this._bursts.length = 0;
    this._sparkGeo.dispose();
  }
}
