import * as THREE from 'three';

const _invincibilityEmissive = new THREE.Color(0x7c3aed);
const _fireCoreEmissive = new THREE.Color(0xff4d0a);
const _fireGlowEmissive = new THREE.Color(0xff8c1a);
const _tempColor = new THREE.Color();

/**
 * Manages the 4 special gothic potions (Q: Jump, E: Invincibility, R: Fly, F: Fire Form):
 * - Dedicated non-conflicting hotkeys (Q, E, R, F)
 * - Live procedural particle systems (wind, violet aura, dark arcane flight, rising flames)
 * - Dynamic body/armor Bloom material transformation with exact restoration on expire/respawn
 * - Dynamic warm fire point light feeding GameEngine's pooled lighting system
 */
export class PotionSystem {
  constructor({ scene, playerRig, playerController, playerState, inputState = null }) {
    this.scene = scene;
    this.rig = playerRig;
    this.player = playerController;
    this.playerState = playerState;
    this.inputState = inputState;

    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'PotionEffectsRoot';
    this.scene.add(this.rootGroup);

    // Cache original body/armor/cloak materials ONLY (exclude weapons mounted in sockets)
    this._catMaterials = this._collectCatBodyMaterials();
    this._visualMode = 'none'; // 'none' | 'invincibility' | 'fire'

    // Shared particle geometries (zero runtime geometry leaks)
    this._moteGeo = new THREE.SphereGeometry(0.062, 8, 6);
    this._flameGeo = new THREE.ConeGeometry(0.085, 0.24, 7);
    this._particles = [];

    this._jumpEmitTimer = 0;
    this._invulnEmitTimer = 0;
    this._flyEmitTimer = 0;
    this._fireEmitTimer = 0;

    this._onKeyDown = this._handleKeyDown.bind(this);
    window.addEventListener('keydown', this._onKeyDown);
  }

  _isInsideSocket(obj) {
    let cur = obj;
    while (cur) {
      if (cur === this.rig.weaponSocket || cur === this.rig.offhandSocket) {
        return true;
      }
      cur = cur.parent;
    }
    return false;
  }

  _collectCatBodyMaterials() {
    const matMap = new Map();
    this.rig.root.traverse((child) => {
      if (!child.isMesh || !child.material || !child.material.emissive) return;
      if (this._isInsideSocket(child)) return;
      const mat = child.material;
      if (!matMap.has(mat)) {
        matMap.set(mat, {
          mat,
          baseEmissive: mat.emissive.clone(),
          baseIntensity: mat.emissiveIntensity,
        });
      }
    });
    return Array.from(matMap.values());
  }

  _handleKeyDown(e) {
    if (e.repeat) return;
    if (this.inputState && this.inputState.isPaused()) return;

    let type = null;
    if (e.code === 'KeyQ') type = 'jump';
    else if (e.code === 'KeyE') type = 'invincibility';
    else if (e.code === 'KeyR') type = 'fly';
    else if (e.code === 'KeyF') type = 'fire';

    if (!type) return;
    if (this.playerState.consumePotion(type)) {
      this._spawnActivationBurst(type);
    }
  }

  _spawnActivationBurst(type) {
    const colorHex =
      type === 'jump'
        ? 0x67e8f9
        : type === 'invincibility'
          ? 0xa855f7
          : type === 'fly'
            ? 0x6366f1
            : 0xff5a12;

    const hdr = new THREE.Color(colorHex).multiplyScalar(2.4);
    const origin = this.player.position;
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const spd = 2.2 + Math.random() * 1.4;
      this._spawnParticle({
        geo: type === 'fire' ? this._flameGeo : this._moteGeo,
        hdrColor: hdr,
        x: origin.x + Math.cos(angle) * 0.45,
        y: origin.y + 0.35 + (i % 3) * 0.35,
        z: origin.z + Math.sin(angle) * 0.45,
        vx: Math.cos(angle) * spd,
        vy: 1.8 + Math.random() * 1.6,
        vz: Math.sin(angle) * spd,
        scale: type === 'fire' ? 1.15 : 1.0,
        lifetime: 0.46,
      });
    }
  }

  spawnFireContactBurst(worldPos) {
    const hdr = new THREE.Color(3.2, 1.05, 0.22);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3;
      const spd = 3.2 + Math.random() * 3.0;
      this._spawnParticle({
        geo: this._flameGeo,
        hdrColor: hdr,
        x: worldPos.x,
        y: worldPos.y + 0.9,
        z: worldPos.z,
        vx: Math.cos(a) * spd,
        vy: 2.2 + Math.random() * 3.2,
        vz: Math.sin(a) * spd,
        scale: 1.35,
        lifetime: 0.42,
      });
    }
  }

  _spawnParticle({ geo, hdrColor, x, y, z, vx, vy, vz, scale = 1.0, lifetime = 0.45 }) {
    const mat = new THREE.MeshBasicMaterial({
      color: hdrColor,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(scale);
    this.rootGroup.add(mesh);

    this._particles.push({
      mesh,
      mat,
      vx,
      vy,
      vz,
      baseScale: scale,
      age: 0,
      lifetime,
    });
  }

  /**
   * Restores the cat's exact original dark-gothic materials & clears active potion VFX.
   */
  resetEffects() {
    this._restoreCatMaterials();
    this._visualMode = 'none';
    this._jumpEmitTimer = 0;
    this._invulnEmitTimer = 0;
    this._flyEmitTimer = 0;
    this._fireEmitTimer = 0;
    for (let i = this._particles.length - 1; i >= 0; i--) {
      const p = this._particles[i];
      this.rootGroup.remove(p.mesh);
      p.mat.dispose();
    }
    this._particles.length = 0;
  }

  _restoreCatMaterials() {
    for (let i = 0; i < this._catMaterials.length; i++) {
      const entry = this._catMaterials[i];
      entry.mat.emissive.copy(entry.baseEmissive);
      entry.mat.emissiveIntensity = entry.baseIntensity;
    }
  }

  _updateCatBodyGlow(elapsedTime) {
    const isFire = this.playerState.isFireForm();
    const isInvuln = this.playerState.isPotionActive('invincibility');

    if (isFire) {
      this._visualMode = 'fire';
      const pulse = 0.5 + 0.5 * Math.sin(elapsedTime * 15.0);
      _tempColor.copy(_fireCoreEmissive).lerp(_fireGlowEmissive, pulse);
      const intensity = 2.15 + pulse * 0.85;
      for (let i = 0; i < this._catMaterials.length; i++) {
        const entry = this._catMaterials[i];
        entry.mat.emissive.copy(_tempColor);
        entry.mat.emissiveIntensity = Math.max(entry.baseIntensity, intensity);
      }
    } else if (isInvuln) {
      this._visualMode = 'invincibility';
      const pulse = 0.5 + 0.5 * Math.sin(elapsedTime * 7.5);
      const intensity = 0.78 + pulse * 0.52;
      for (let i = 0; i < this._catMaterials.length; i++) {
        const entry = this._catMaterials[i];
        entry.mat.emissive.copy(_invincibilityEmissive);
        entry.mat.emissiveIntensity = Math.max(entry.baseIntensity, intensity);
      }
    } else if (this._visualMode !== 'none') {
      this._restoreCatMaterials();
      this._visualMode = 'none';
    }
  }

  /**
   * Feeds a warm blazing point light into GameEngine while Fire Form is active.
   */
  getActiveLights(elapsedTime) {
    if (!this.playerState.isFireForm()) return [];
    const flicker = Math.sin(elapsedTime * 24.0) * 0.5 + Math.cos(elapsedTime * 37.0) * 0.5;
    const pos = this.player.position;
    return [
      {
        x: pos.x,
        y: pos.y + 1.15,
        z: pos.z,
        color: 0xff6214,
        intensity: 17.5 + flicker * 4.2,
        distance: 20.0,
        priorityScale: 0.28,
      },
    ];
  }

  update(dt, elapsedTime) {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    if (safeDt <= 0) return;

    const paused = this.inputState ? this.inputState.isPaused() : false;
    if (!paused) {
      this.playerState.tickPotions(safeDt);
    }

    this._updateCatBodyGlow(elapsedTime);

    const pos = this.player.position;

    if (!paused) {
      // 1. Jump Potion: subtle swirling silver-cyan wind particles beneath paws
      if (this.playerState.isPotionActive('jump')) {
        this._jumpEmitTimer += safeDt;
        if (this._jumpEmitTimer >= 0.065) {
          this._jumpEmitTimer = 0;
          const a = Math.random() * Math.PI * 2;
          const r = 0.25 + Math.random() * 0.28;
          this._spawnParticle({
            geo: this._moteGeo,
            hdrColor: new THREE.Color(0.85, 2.2, 2.6),
            x: pos.x + Math.cos(a) * r,
            y: pos.y + 0.08 + Math.random() * 0.16,
            z: pos.z + Math.sin(a) * r,
            vx: -Math.sin(a) * 1.1,
            vy: 0.9 + Math.random() * 0.8,
            vz: Math.cos(a) * 1.1,
            scale: 0.65,
            lifetime: 0.36,
          });
        }
      }

      // 2. Invincibility Potion: orbiting dark-violet arcane motes around armor
      if (this.playerState.isPotionActive('invincibility')) {
        this._invulnEmitTimer += safeDt;
        if (this._invulnEmitTimer >= 0.075) {
          this._invulnEmitTimer = 0;
          const a = elapsedTime * 5.2 + Math.random() * 1.4;
          const r = 0.48 + Math.random() * 0.18;
          this._spawnParticle({
            geo: this._moteGeo,
            hdrColor: new THREE.Color(1.75, 0.65, 3.1),
            x: pos.x + Math.cos(a) * r,
            y: pos.y + 0.4 + Math.random() * 1.05,
            z: pos.z + Math.sin(a) * r,
            vx: -Math.sin(a) * 1.4,
            vy: 0.65,
            vz: Math.cos(a) * 1.4,
            scale: 0.72,
            lifetime: 0.4,
          });
        }
      }

      // 3. Fly Potion: dark arcane levitation wisps streaming beneath character
      if (this.playerState.isFlying()) {
        this._flyEmitTimer += safeDt;
        if (this._flyEmitTimer >= 0.048) {
          this._flyEmitTimer = 0;
          const a = Math.random() * Math.PI * 2;
          const r = 0.18 + Math.random() * 0.34;
          this._spawnParticle({
            geo: this._moteGeo,
            hdrColor: new THREE.Color(0.95, 0.72, 2.85),
            x: pos.x + Math.cos(a) * r,
            y: pos.y + 0.12,
            z: pos.z + Math.sin(a) * r,
            vx: Math.cos(a) * 0.9,
            vy: -1.6 - Math.random() * 0.9,
            vz: Math.sin(a) * 0.9,
            scale: 0.85,
            lifetime: 0.42,
          });
        }
      }

      // 4. Fire Form Potion: dense rising flames & glowing embers around cat
      if (this.playerState.isFireForm()) {
        this._fireEmitTimer += safeDt;
        if (this._fireEmitTimer >= 0.028) {
          this._fireEmitTimer = 0;
          const a = Math.random() * Math.PI * 2;
          const r = 0.14 + Math.random() * 0.36;
          const isHotCore = Math.random() > 0.4;
          this._spawnParticle({
            geo: this._flameGeo,
            hdrColor: isHotCore ? new THREE.Color(3.2, 1.35, 0.25) : new THREE.Color(2.7, 0.42, 0.12),
            x: pos.x + Math.cos(a) * r,
            y: pos.y + 0.22 + Math.random() * 1.05,
            z: pos.z + Math.sin(a) * r,
            vx: (Math.random() - 0.5) * 0.85,
            vy: 2.3 + Math.random() * 1.9,
            vz: (Math.random() - 0.5) * 0.85,
            scale: 0.8 + Math.random() * 0.55,
            lifetime: 0.38,
          });
        }
      }
    }

    if (paused) return;

    // Update & recycle all active potion particles
    for (let i = this._particles.length - 1; i >= 0; i--) {
      const p = this._particles[i];
      p.age += safeDt;
      const t = p.age / p.lifetime;
      if (t >= 1) {
        this.rootGroup.remove(p.mesh);
        p.mat.dispose();
        this._particles.splice(i, 1);
        continue;
      }
      p.mesh.position.x += p.vx * safeDt;
      p.mesh.position.y += p.vy * safeDt;
      p.mesh.position.z += p.vz * safeDt;
      p.mat.opacity = (1 - t) * 0.9;
      p.mesh.scale.setScalar(Math.max(0.06, p.baseScale * (1 - t * 0.72)));
    }
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    this.resetEffects();
    this._moteGeo.dispose();
    this._flameGeo.dispose();
    this.scene.remove(this.rootGroup);
  }
}
