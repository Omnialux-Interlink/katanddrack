import * as THREE from 'three';
import { createSkullModel } from '../assets/proceduralAssets.js';

/**
 * Distributes stylized gothic Skull collectibles along gothic ramparts & parkour platforms,
 * handles contact collection without double-counting, and cleans up disposed chunks cleanly.
 */
export class CollectibleManager {
  constructor({ scene, worldGenerator, playerState }) {
    this.scene = scene;
    this.world = worldGenerator;
    this.playerState = playerState;

    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'SkullCollectiblesRoot';
    this.scene.add(this.rootGroup);

    this.items = [];
    this._bursts = [];
    this._nextId = 1;

    this._burstGeo = new THREE.RingGeometry(0.14, 0.25, 24);

    // Subscribe to chunk streaming & cleanup
    this._unsubscribeChunks = this.world.registerChunkLifecycle({
      onCreate: (chunk) => this._onChunkCreated(chunk),
      onDispose: (chunk) => this._onChunkDisposed(chunk),
    });
  }

  _spawnItem({ x, y, z, chunkId = -1, value = 1, popVelY = 0 }) {
    const model = createSkullModel({ shared: true });
    const group = model.root;
    group.position.set(x, y, z);
    this.rootGroup.add(group);

    this.items.push({
      id: this._nextId++,
      chunkId,
      model,
      group,
      basePos: new THREE.Vector3(x, y, z),
      currentPos: new THREE.Vector3(x, y, z),
      popVelY,
      value,
      phase: Math.random() * Math.PI * 2,
      collected: false,
    });
  }

  /**
   * Spawns collectible gothic skull drops (e.g. from defeated enemies) with a lively upward hop.
   */
  spawnRewardDrop(position, count = 1, chunkId = -1) {
    for (let i = 0; i < count; i++) {
      const angle = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.8;
      const spread = count > 1 ? 0.55 : 0;
      this._spawnItem({
        x: position.x + Math.cos(angle) * spread,
        y: position.y + 0.95,
        z: position.z + Math.sin(angle) * spread,
        chunkId,
        value: 1,
        popVelY: 3.6 + Math.random() * 1.1,
      });
    }
  }

  _onChunkCreated(chunk) {
    const decks = chunk.spawnDecks;
    if (!decks || decks.length === 0) return;

    if (chunk.type === 'startingBastion') {
      const d = decks[0];
      const cx = d.cx ?? d.centerX;
      this._spawnItem({ x: cx, y: d.topY + 0.95, z: -10.5, chunkId: chunk.id });
      this._spawnItem({ x: cx, y: d.topY + 0.95, z: -14.5, chunkId: chunk.id });
      return;
    }

    // Distribute stylized gothic skulls along each oriented platform's local forward axis
    for (let i = 0; i < decks.length; i++) {
      const deck = decks[i];
      const cx = deck.cx ?? deck.centerX;
      const cz = deck.cz ?? deck.centerZ;
      const cosY = deck.cosY ?? Math.cos(deck.yaw || 0);
      const sinY = deck.sinY ?? Math.sin(deck.yaw || 0);
      const hz = deck.hz ?? deck.length * 0.5;
      const hx = deck.hx ?? deck.width * 0.5;

      const count = deck.length >= 14 ? 3 : deck.length >= 6 ? 2 : 1;
      const usableZ = Math.max(0.4, hz - 0.85);
      const xSpread = Math.max(0, hx - 1.3);

      for (let k = 0; k < count; k++) {
        const frac = (k + 1) / (count + 1);
        const lz = THREE.MathUtils.lerp(usableZ, -usableZ, frac);
        const lx = Math.sin(chunk.id * 3.7 + k * 2.1 + i) * 0.45 * xSpread;

        const wx = cx + lx * cosY + lz * sinY;
        const wz = cz - lx * sinY + lz * cosY;
        const wy = deck.topY + 0.95;
        this._spawnItem({ x: wx, y: wy, z: wz, chunkId: chunk.id });
      }
    }
  }

  _onChunkDisposed(chunk) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      if (item.chunkId === chunk.id) {
        this.rootGroup.remove(item.group);
        item.model.dispose();
        this.items.splice(i, 1);
      }
    }
  }

  _spawnCollectSparkle(pos) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.45, 2.55, 2.35),
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(this._burstGeo, mat);
    mesh.position.copy(pos);
    mesh.rotation.x = Math.PI * 0.5;
    this.rootGroup.add(mesh);

    this._bursts.push({ mesh, mat, age: 0, lifetime: 0.28 });
  }

  update(dt, elapsedTime, playerPos) {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    const px = playerPos.x;
    const py = playerPos.y + 0.92;
    const pz = playerPos.z;

    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      if (item.collected) continue;

      // Settle drop hop smoothly back onto hover height
      if (item.popVelY !== 0 || item.currentPos.y > item.basePos.y + 0.01) {
        item.popVelY -= 14.0 * safeDt;
        item.currentPos.y += item.popVelY * safeDt;
        if (item.currentPos.y <= item.basePos.y) {
          item.currentPos.y = item.basePos.y;
          item.popVelY = 0;
        }
      }

      // Gentle magnetic attraction when player passes very close
      const dx = px - item.currentPos.x;
      const dy = py - item.currentPos.y;
      const dz = pz - item.currentPos.z;
      const distSq = dx * dx + dy * dy + dz * dz;

      if (distSq < 2.2 * 2.2 && distSq > 1e-6) {
        const pull = 1 - Math.exp(-9 * safeDt);
        item.currentPos.x += dx * pull;
        item.currentPos.y += dy * pull;
        item.currentPos.z += dz * pull;
      }

      // Contact pickup with strict single-count guard
      if (distSq < 1.25 * 1.25) {
        item.collected = true;
        this.playerState.addSkulls(item.value);
        this._spawnCollectSparkle(item.currentPos);
        this.rootGroup.remove(item.group);
        item.model.dispose();
        this.items.splice(i, 1);
        continue;
      }

      const bob = Math.sin(elapsedTime * 2.6 + item.phase) * 0.14;
      item.group.position.set(item.currentPos.x, item.currentPos.y + bob, item.currentPos.z);
      item.group.rotation.y += safeDt * 1.95;
      item.group.rotation.z = Math.sin(elapsedTime * 2.1 + item.phase) * 0.1;
    }

    // Update collect sparkle bursts
    for (let i = this._bursts.length - 1; i >= 0; i--) {
      const b = this._bursts[i];
      b.age += safeDt;
      const t = b.age / b.lifetime;
      if (t >= 1) {
        this.rootGroup.remove(b.mesh);
        b.mat.dispose();
        this._bursts.splice(i, 1);
        continue;
      }
      const s = 1 + t * 3.2;
      b.mesh.scale.set(s, s, s);
      b.mat.opacity = (1 - t) * 0.85;
    }
  }

  dispose() {
    if (this._unsubscribeChunks) this._unsubscribeChunks();

    for (let i = 0; i < this.items.length; i++) {
      this.rootGroup.remove(this.items[i].group);
      this.items[i].model.dispose();
    }
    this.items.length = 0;

    for (let i = 0; i < this._bursts.length; i++) {
      this.rootGroup.remove(this._bursts[i].mesh);
      this._bursts[i].mat.dispose();
    }
    this._bursts.length = 0;

    this._burstGeo.dispose();

    this.scene.remove(this.rootGroup);
  }
}
