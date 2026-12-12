import * as THREE from 'three';

/**
 * Single Source of Truth for the entire Nocturnal Shop catalog & prices (in Skulls / Calaveras).
 * Both the visual Shop UI and every purchase validation read strictly from SHOP_CATALOG.
 */
export const SHOP_CATALOG = {
  weapons: [
    {
      key: 'upgradedSword',
      weaponId: 'sword',
      kind: 'swordUpgrade',
      name: 'Espada Mejorada',
      meta: 'Mayor daño y alcance con tajo arcano · Tecla 1',
      equippedLabel: 'Equipada',
      price: 250,
    },
    {
      key: 'bow',
      weaponId: 'bow',
      kind: 'primary',
      name: 'Arco Gótico',
      meta: 'Disparo parabólico preciso a distancia · Tecla 2',
      equippedLabel: 'Equipado',
      price: 350,
    },
    {
      key: 'shield',
      weaponId: 'shield',
      kind: 'shield',
      name: 'Escudo Gótico',
      meta: 'Guardia con clic derecho (reduce 90% daño y retroceso)',
      equippedLabel: 'Equipado',
      price: 400,
    },
    {
      key: 'axe',
      weaponId: 'axe',
      kind: 'primary',
      name: 'Hacha de Batalla',
      meta: 'Golpe pesado de amplio arco, gran daño y empuje · Tecla 3',
      equippedLabel: 'Equipada',
      price: 550,
    },
    {
      key: 'wand',
      weaponId: 'wand',
      kind: 'primary',
      name: 'Varita Mágica',
      meta: 'Proyectiles arcanos rápidos con explosión luminosa · Tecla 4',
      equippedLabel: 'Equipada',
      price: 750,
    },
  ],
  potions: [
    {
      key: 'jumpPotion',
      type: 'jump',
      name: 'Poción de Saltar',
      meta: 'Duplica la potencia de salto durante 15 s · Tecla Q',
      price: 5,
    },
    {
      key: 'invincibilityPotion',
      type: 'invincibility',
      name: 'Poción de Invencibilidad',
      meta: 'Anula daño y empuje enemigo durante 12 s · Tecla E',
      price: 8,
    },
    {
      key: 'flyPotion',
      type: 'fly',
      name: 'Poción de Volar',
      meta: 'Vuelo libre sin gravedad (Espacio / Shift) 12 s · Tecla R',
      price: 10,
    },
    {
      key: 'firePotion',
      type: 'fire',
      name: 'Poción de Convertirse en Fuego',
      meta: 'Forma ígnea inmune que incinera enemigos al contacto 12 s · Tecla F',
      price: 12,
    },
  ],
  mounts: [
    {
      key: 'mount_horse',
      mountId: 'horse',
      name: 'Caballo',
      meta: 'Alta velocidad de carrera y salto ágil',
      price: 500,
    },
    {
      key: 'mount_lion',
      mountId: 'lion',
      name: 'León',
      meta: 'Carrera veloz y gran impulso de salto',
      price: 750,
    },
    {
      key: 'mount_snake',
      mountId: 'snake',
      name: 'Serpiente Gigante',
      meta: 'Desplazamiento veloz continuo con deslizamiento',
      price: 1000,
    },
    {
      key: 'mount_griffin',
      mountId: 'griffin',
      name: 'Grifo',
      meta: 'Salto potenciado y planeo aéreo con Espacio',
      price: 1250,
    },
    {
      key: 'mount_dragon',
      mountId: 'dragon',
      name: 'Dragón',
      meta: 'Salto monumental y planeo prolongado con Espacio',
      price: 1500,
    },
  ],
};

const SVG_NS = 'http://www.w3.org/2000/svg';

function createSkullSvg(className) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  if (className) svg.classList.add(className);

  const parts = [
    {
      d: 'M12 2.5C7.1 2.5 3.6 6.1 3.6 10.6C3.6 13.3 5 15.6 7.1 16.9V19.6C7.1 20.4 7.7 21 8.5 21H15.5C16.3 21 16.9 20.4 16.9 19.6V16.9C19 15.6 20.4 13.3 20.4 10.6C20.4 6.1 16.9 2.5 12 2.5Z',
      fill: '#d8ceb8',
    },
    { tag: 'ellipse', cx: '8.7', cy: '11.1', rx: '2.25', ry: '2.45', fill: '#0b0e18' },
    { tag: 'ellipse', cx: '15.3', cy: '11.1', rx: '2.25', ry: '2.45', fill: '#0b0e18' },
    { tag: 'circle', cx: '8.7', cy: '11.1', r: '0.85', fill: '#67e8f9' },
    { tag: 'circle', cx: '15.3', cy: '11.1', r: '0.85', fill: '#67e8f9' },
    { d: 'M12 13.5L10.7 16.2H13.3L12 13.5Z', fill: '#0b0e18' },
    { tag: 'line', x1: '9.8', y1: '18.2', x2: '9.8', y2: '21', stroke: '#0b0e18', 'stroke-width': '1.25' },
    { tag: 'line', x1: '12', y1: '18.2', x2: '12', y2: '21', stroke: '#0b0e18', 'stroke-width': '1.25' },
    { tag: 'line', x1: '14.2', y1: '18.2', x2: '14.2', y2: '21', stroke: '#0b0e18', 'stroke-width': '1.25' },
  ];

  for (let i = 0; i < parts.length; i++) {
    const def = parts[i];
    const el = document.createElementNS(SVG_NS, def.tag || 'path');
    for (const [k, v] of Object.entries(def)) {
      if (k === 'tag') continue;
      el.setAttribute(k, String(v));
    }
    svg.appendChild(el);
  }
  return svg;
}

function createVortexTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size * 0.5;
  const cy = size * 0.5;

  ctx.clearRect(0, 0, size, size);

  const bgGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, cx);
  bgGrad.addColorStop(0.0, 'rgba(210, 250, 255, 0.98)');
  bgGrad.addColorStop(0.28, 'rgba(96, 215, 255, 0.85)');
  bgGrad.addColorStop(0.62, 'rgba(136, 72, 245, 0.72)');
  bgGrad.addColorStop(0.88, 'rgba(84, 34, 180, 0.35)');
  bgGrad.addColorStop(1.0, 'rgba(40, 12, 95, 0.0)');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(cx, cy);
  for (let arm = 0; arm < 5; arm++) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.beginPath();
    for (let t = 0; t <= 40; t++) {
      const u = t / 40;
      const angle = u * Math.PI * 2.2;
      const r = u * (cx - 10);
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;
      if (t === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = arm % 2 === 0 ? 'rgba(150, 245, 255, 0.75)' : 'rgba(205, 130, 255, 0.7)';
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
 * Magic Portals & Nocturnal Gothic Shop System.
 * - Spawns glowing purple/cyan portals with deep Bloom & dynamic lights on safe ramparts
 * - Opening a portal pauses gameplay & releases Pointer Lock cleanly via InputState
 * - Organized into 3 clear purchasable sections:
 *     1) Armas: Espada Mejorada, Arco, Hacha, Escudo, Varita Mágica
 *     2) Pociones (acumulables): Saltar (Q), Invencibilidad (E), Volar (R), Fuego (F)
 *     3) Monturas: Caballo, Serpiente Gigante, León, Grifo, Dragón
 */
export class ShopSystem {
  constructor({
    scene,
    worldGenerator,
    playerController,
    playerState,
    inputState,
    combatSystem,
    mountSystem,
    materials,
    mountParent = document.body,
  }) {
    this.scene = scene;
    this.world = worldGenerator;
    this.player = playerController;
    this.playerState = playerState;
    this.inputState = inputState;
    this.combat = combatSystem;
    this.mounts = mountSystem;
    this.materials = materials;
    this.mountParent = mountParent;

    this.rootGroup = new THREE.Group();
    this.rootGroup.name = 'MagicShopPortalsRoot';
    this.scene.add(this.rootGroup);

    this.portals = [];
    this._lastShopZ = 0;
    this.isOpen = false;
    this._reopenCooldown = 0;
    this._exitLockPortal = null;

    // Shared portal geometries & materials
    this._vortexTexture = createVortexTexture();
    this._frameGeo = new THREE.TorusGeometry(1.18, 0.13, 14, 32);
    this._innerRuneGeo = new THREE.TorusGeometry(1.02, 0.045, 10, 32);
    this._vortexGeo = new THREE.CircleGeometry(1.04, 32);
    this._pedestalGeo = new THREE.CylinderGeometry(1.15, 1.38, 0.24, 24);

    this._vortexMat = new THREE.MeshBasicMaterial({
      map: this._vortexTexture,
      color: new THREE.Color(1.78, 1.15, 2.95),
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });

    this._runeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.9, 2.35, 3.2),
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });

    this._overlayEl = null;
    this._skullEl = null;
    this._itemRefs = {};

    this._unsubscribeChunks = this.world.registerChunkLifecycle({
      onCreate: (chunk) => this._onChunkCreated(chunk),
      onDispose: (chunk) => this._onChunkDisposed(chunk),
    });

    this._onKeyDown = this._handleKeyDown.bind(this);
    window.addEventListener('keydown', this._onKeyDown);
  }

  _onChunkCreated(chunk) {
    if (!chunk.spawnDecks || chunk.spawnDecks.length === 0) return;

    const chunkDist = Number.isFinite(chunk.distanceStart) ? chunk.distanceStart : 0;
    if (chunk.type === 'startingBastion') {
      const deck = chunk.spawnDecks[0];
      const cx = deck.cx ?? deck.centerX;
      this._spawnPortal(chunk.id, cx - 1.95, deck.topY, -12.5, Math.PI * 0.24);
      this._lastShopZ = chunkDist;
      return;
    }

    // Reset spacing tracker cleanly if world was rebuilt earlier on PNG save load
    if (chunkDist < this._lastShopZ) {
      this._lastShopZ = Math.max(0, chunkDist - 65);
    }

    if (
      chunk.type === 'rampart' ||
      chunk.type === 'coveredCloister' ||
      chunk.type === 'curvedRampart'
    ) {
      const deck = chunk.spawnDecks[0];
      if (deck.width < 4.6 || deck.length < 3.4) return;

      const distSinceLast = chunkDist - this._lastShopZ;
      if (distSinceLast >= 62) {
        const cx = deck.cx ?? deck.centerX;
        const cz = deck.cz ?? deck.centerZ;
        const yaw = deck.yaw || 0;
        const cosY = deck.cosY ?? Math.cos(yaw);
        const sinY = deck.sinY ?? Math.sin(yaw);

        const side = chunk.id % 2 === 0 ? -1 : 1;
        const offsetLX = side * (deck.width * 0.5 - 1.45);
        const px = cx + offsetLX * cosY;
        const pz = cz - offsetLX * sinY;
        const rotY = yaw + (side < 0 ? Math.PI * 0.28 : -Math.PI * 0.28);

        this._spawnPortal(chunk.id, px, deck.topY, pz, rotY);
        this._lastShopZ = chunkDist;
      }
    }
  }

  _spawnPortal(chunkId, x, y, z, rotY) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = rotY;

    const pedestal = new THREE.Mesh(this._pedestalGeo, this.materials.gothicTrim);
    pedestal.position.y = 0.12;
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    group.add(pedestal);

    const frame = new THREE.Mesh(this._frameGeo, this.materials.wroughtIron);
    frame.position.y = 1.48;
    frame.castShadow = true;
    frame.receiveShadow = true;
    group.add(frame);

    const runeRing = new THREE.Mesh(this._innerRuneGeo, this._runeMat);
    runeRing.position.y = 1.48;
    group.add(runeRing);

    const vortex = new THREE.Mesh(this._vortexGeo, this._vortexMat);
    vortex.position.y = 1.48;
    group.add(vortex);

    this.rootGroup.add(group);

    this.portals.push({
      chunkId,
      group,
      vortex,
      runeRing,
      position: new THREE.Vector3(x, y, z),
      lightPos: new THREE.Vector3(x, y + 1.55, z),
      phase: Math.random() * Math.PI * 2,
    });
  }

  _onChunkDisposed(chunk) {
    for (let i = this.portals.length - 1; i >= 0; i--) {
      if (this.portals[i].chunkId === chunk.id) {
        const p = this.portals[i];
        if (this._exitLockPortal === p) this._exitLockPortal = null;
        this.rootGroup.remove(p.group);
        this.portals.splice(i, 1);
      }
    }
  }

  getActiveLights(elapsedTime) {
    const out = [];
    for (let i = 0; i < this.portals.length; i++) {
      const p = this.portals[i];
      const pulse = Math.sin(elapsedTime * 3.2 + p.phase);
      out.push({
        x: p.lightPos.x,
        y: p.lightPos.y,
        z: p.lightPos.z,
        color: pulse > 0 ? 0xa855f7 : 0x22d3ee,
        intensity: 13.2 + pulse * 2.6,
        distance: 18.0,
        priorityScale: 0.55,
      });
    }
    return out;
  }

  _handleKeyDown(e) {
    if (e.repeat) return;
    if (this.isOpen && e.code === 'Escape') {
      e.preventDefault();
      this.closeShop();
    }
  }

  openShop(sourcePortal = null) {
    if (this.isOpen) return;
    if (this.inputState && this.inputState.isPaused()) return;
    this.isOpen = true;
    this._exitLockPortal = sourcePortal;
    if (this.inputState) {
      this.inputState.pause('shop');
    }
    this._mountShopModal();
    this._refreshShopModal();
  }

  closeShop({ relockPointer = false } = {}) {
    if (!this.isOpen) return;
    this.isOpen = false;
    this._reopenCooldown = 2.0;
    this._unmountShopModal();
    if (this.inputState) {
      this.inputState.resume('shop', { relockPointer });
    }
  }

  suppressReopen(duration = 1.8) {
    this._reopenCooldown = Math.max(this._reopenCooldown, duration);
    this._exitLockPortal = null;
  }

  _mountShopModal() {
    if (this._overlayEl) return;

    const overlay = document.createElement('div');
    overlay.className = 'game-modal-backdrop';
    overlay.addEventListener('mousedown', (e) => {
      e.stopPropagation();
      if (e.target === overlay) {
        this.closeShop({ relockPointer: true });
      }
    });
    overlay.addEventListener('mouseup', (e) => e.stopPropagation());
    overlay.addEventListener('pointerdown', (e) => e.stopPropagation());
    overlay.addEventListener('click', (e) => e.stopPropagation());

    const card = document.createElement('div');
    card.className = 'shop-modal-card';
    card.addEventListener('mousedown', (e) => e.stopPropagation());
    card.addEventListener('click', (e) => e.stopPropagation());

    // Header
    const header = document.createElement('div');
    header.className = 'shop-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'shop-title-wrap';
    const title = document.createElement('h2');
    title.className = 'shop-title';
    title.textContent = 'Santuario Mercantil';
    titleWrap.appendChild(title);

    const headerRight = document.createElement('div');
    headerRight.className = 'shop-header-right';

    const skullBadge = document.createElement('div');
    skullBadge.className = 'shop-skull-badge';
    skullBadge.appendChild(createSkullSvg('shop-skull-icon'));
    const skullNum = document.createElement('span');
    skullNum.className = 'shop-skull-num';
    skullNum.textContent = String(this.playerState.skullCount);
    const skullLbl = document.createElement('span');
    skullLbl.className = 'shop-skull-lbl';
    skullLbl.textContent = 'Calaveras';
    skullBadge.appendChild(skullNum);
    skullBadge.appendChild(skullLbl);
    this._skullEl = skullNum;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'shop-close-btn';
    closeBtn.textContent = 'Cerrar';
    closeBtn.addEventListener('click', () => this.closeShop({ relockPointer: true }));

    headerRight.appendChild(skullBadge);
    headerRight.appendChild(closeBtn);
    header.appendChild(titleWrap);
    header.appendChild(headerRight);
    card.appendChild(header);

    const body = document.createElement('div');
    body.className = 'shop-body';

    this._itemRefs = {};

    // Section 1: Weapons (driven exclusively by SHOP_CATALOG.weapons)
    const weaponsSec = this._createSection('Armas · Teclas 1–4 y Clic Derecho (Escudo)');

    for (const item of SHOP_CATALOG.weapons) {
      weaponsSec.grid.appendChild(
        this._createItemCard({
          key: item.key,
          name: item.name,
          meta: item.meta,
          price: item.price,
          onAction: () => {
            if (item.kind === 'swordUpgrade') {
              if (this.playerState.swordUpgraded) {
                this.playerState.equipWeapon('sword');
                if (this.combat) this.combat.syncWeaponState();
                this._refreshShopModal();
                return;
              }
              if (this.playerState.skullCount >= item.price && this.playerState.spendSkulls(item.price)) {
                this.playerState.upgradeSword();
                this.playerState.equipWeapon('sword');
                if (this.combat) this.combat.syncWeaponState();
                this._refreshShopModal();
              }
              return;
            }

            if (item.kind === 'shield') {
              if (this.playerState.hasShield()) return;
              if (this.playerState.skullCount >= item.price && this.playerState.spendSkulls(item.price)) {
                this.playerState.unlockWeapon('shield', false);
                if (this.combat) this.combat.syncWeaponState();
                this._refreshShopModal();
              }
              return;
            }

            this._handleWeaponPurchaseOrEquip(item.weaponId, item.price);
          },
        })
      );
    }
    body.appendChild(weaponsSec.el);

    // Section 2: 4 Special Stackable Potions (driven exclusively by SHOP_CATALOG.potions)
    const potionsSec = this._createSection('Pociones · Teclas Q, E, R y F');

    for (const pot of SHOP_CATALOG.potions) {
      potionsSec.grid.appendChild(
        this._createItemCard({
          key: pot.key,
          name: pot.name,
          meta: pot.meta,
          price: pot.price,
          onAction: () => {
            if (this.playerState.skullCount >= pot.price && this.playerState.spendSkulls(pot.price)) {
              this.playerState.addPotion(pot.type, 1);
              this._refreshShopModal();
            }
          },
        })
      );
    }
    body.appendChild(potionsSec.el);

    // Section 3: All 5 Mounts (driven exclusively by SHOP_CATALOG.mounts)
    const mountsSec = this._createSection('Monturas · Tecla M para montar');

    for (const mountItem of SHOP_CATALOG.mounts) {
      mountsSec.grid.appendChild(
        this._createItemCard({
          key: mountItem.key,
          name: mountItem.name,
          meta: mountItem.meta,
          price: mountItem.price,
          onAction: () => {
            if (this.playerState.hasMount(mountItem.mountId)) {
              this.playerState.equipMount(mountItem.mountId);
              if (this.mounts) this.mounts.syncEquippedMount(mountItem.mountId);
              this._refreshShopModal();
              return;
            }
            if (this.playerState.skullCount >= mountItem.price && this.playerState.spendSkulls(mountItem.price)) {
              this.playerState.unlockMount(mountItem.mountId, true);
              if (this.mounts) this.mounts.syncEquippedMount(mountItem.mountId);
              this._refreshShopModal();
            }
          },
        })
      );
    }
    body.appendChild(mountsSec.el);

    card.appendChild(body);
    overlay.appendChild(card);
    this.mountParent.appendChild(overlay);
    this._overlayEl = overlay;
  }

  _handleWeaponPurchaseOrEquip(weaponId, price) {
    if (this.playerState.hasWeapon(weaponId)) {
      this.playerState.equipWeapon(weaponId);
      if (this.combat) this.combat.syncWeaponState();
      this._refreshShopModal();
      return;
    }
    if (this.playerState.skullCount >= price && this.playerState.spendSkulls(price)) {
      this.playerState.unlockWeapon(weaponId, true);
      if (this.combat) this.combat.syncWeaponState();
      this._refreshShopModal();
    }
  }

  _createSection(label) {
    const el = document.createElement('section');
    el.className = 'shop-section';

    const h3 = document.createElement('h3');
    h3.className = 'shop-section-title';
    h3.textContent = label;
    el.appendChild(h3);

    const grid = document.createElement('div');
    grid.className = 'shop-grid';
    el.appendChild(grid);

    return { el, grid };
  }

  _createItemCard({ key, name, meta, price, onAction }) {
    const row = document.createElement('div');
    row.className = 'shop-item';

    const info = document.createElement('div');
    info.className = 'shop-item-info';

    const topLine = document.createElement('div');
    topLine.className = 'shop-item-top';

    const nameEl = document.createElement('span');
    nameEl.className = 'shop-item-name';
    nameEl.textContent = name;

    const countEl = document.createElement('span');
    countEl.className = 'shop-item-count';

    topLine.appendChild(nameEl);
    topLine.appendChild(countEl);

    const metaEl = document.createElement('span');
    metaEl.className = 'shop-item-meta';
    metaEl.textContent = meta;

    info.appendChild(topLine);
    info.appendChild(metaEl);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'shop-action-btn';
    btn.addEventListener('click', onAction);

    row.appendChild(info);
    row.appendChild(btn);

    this._itemRefs[key] = { row, countEl, btn, price };
    return row;
  }

  _setButtonPrice(btn, price) {
    btn.replaceChildren();
    btn.appendChild(createSkullSvg('shop-price-icon'));
    const txt = document.createElement('span');
    txt.textContent = `${price} Calaveras`;
    btn.appendChild(txt);
  }

  _refreshShopModal() {
    if (!this._overlayEl) return;

    const skulls = this.playerState.skullCount;
    if (this._skullEl) {
      this._skullEl.textContent = String(skulls);
    }

    // 1. Weapons (read exclusively from SHOP_CATALOG.weapons)
    for (const item of SHOP_CATALOG.weapons) {
      const ref = this._itemRefs[item.key];
      if (!ref) continue;

      if (item.kind === 'swordUpgrade') {
        if (this.playerState.swordUpgraded) {
          const active = this.playerState.equippedWeapon === 'sword';
          ref.countEl.textContent = 'Mejorada';
          ref.btn.textContent = active ? item.equippedLabel : 'Equipar';
          ref.btn.disabled = active;
          ref.btn.classList.toggle('is-equipped', active);
        } else {
          ref.countEl.textContent = '';
          this._setButtonPrice(ref.btn, item.price);
          ref.btn.disabled = skulls < item.price;
          ref.btn.classList.toggle('is-equipped', false);
        }
        continue;
      }

      if (item.kind === 'shield') {
        if (this.playerState.hasShield()) {
          ref.countEl.textContent = 'En propiedad';
          ref.btn.textContent = item.equippedLabel;
          ref.btn.disabled = true;
          ref.btn.classList.toggle('is-equipped', true);
        } else {
          ref.countEl.textContent = '';
          this._setButtonPrice(ref.btn, item.price);
          ref.btn.disabled = skulls < item.price;
          ref.btn.classList.toggle('is-equipped', false);
        }
        continue;
      }

      if (this.playerState.hasWeapon(item.weaponId)) {
        const active = this.playerState.equippedWeapon === item.weaponId;
        ref.countEl.textContent = 'En propiedad';
        ref.btn.textContent = active ? item.equippedLabel : 'Equipar';
        ref.btn.disabled = active;
        ref.btn.classList.toggle('is-equipped', active);
      } else {
        ref.countEl.textContent = '';
        this._setButtonPrice(ref.btn, item.price);
        ref.btn.disabled = skulls < item.price;
        ref.btn.classList.toggle('is-equipped', false);
      }
    }

    // 2. 4 Stackable Special Potions (read exclusively from SHOP_CATALOG.potions)
    for (const pot of SHOP_CATALOG.potions) {
      const ref = this._itemRefs[pot.key];
      if (!ref) continue;
      ref.countEl.textContent = `x${this.playerState.potions[pot.type]}`;
      this._setButtonPrice(ref.btn, pot.price);
      ref.btn.disabled = skulls < pot.price;
      ref.btn.classList.toggle('is-equipped', false);
    }

    // 3. All 5 Mounts (read exclusively from SHOP_CATALOG.mounts)
    for (const mountItem of SHOP_CATALOG.mounts) {
      const ref = this._itemRefs[mountItem.key];
      if (!ref) continue;
      const owned = this.playerState.hasMount(mountItem.mountId);
      const equipped = this.playerState.equippedMount === mountItem.mountId;
      if (owned) {
        ref.countEl.textContent = equipped ? 'Activa' : 'En propiedad';
        ref.btn.textContent = equipped ? 'Equipada' : 'Equipar';
        ref.btn.disabled = equipped;
        ref.btn.classList.toggle('is-equipped', equipped);
      } else {
        ref.countEl.textContent = '';
        this._setButtonPrice(ref.btn, mountItem.price);
        ref.btn.disabled = skulls < mountItem.price;
        ref.btn.classList.toggle('is-equipped', false);
      }
    }
  }

  _unmountShopModal() {
    if (this._overlayEl && this._overlayEl.parentNode) {
      this._overlayEl.parentNode.removeChild(this._overlayEl);
    }
    this._overlayEl = null;
    this._skullEl = null;
    this._itemRefs = {};
  }

  update(dt, elapsedTime) {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);
    if (safeDt <= 0) return;

    const paused = this.inputState ? this.inputState.isPaused() : false;

    for (let i = 0; i < this.portals.length; i++) {
      const p = this.portals[i];
      p.vortex.rotation.z = elapsedTime * 1.4 + p.phase;
      p.runeRing.rotation.z = -elapsedTime * 0.85 + p.phase;
      const pulse = 1 + Math.sin(elapsedTime * 2.8 + p.phase) * 0.045;
      p.runeRing.scale.set(pulse, pulse, 1);
    }

    if (paused) return;

    if (this._reopenCooldown > 0) {
      this._reopenCooldown = Math.max(0, this._reopenCooldown - safeDt);
    }

    const px = this.player.position.x;
    const py = this.player.position.y;
    const pz = this.player.position.z;

    if (this._exitLockPortal) {
      const lp = this._exitLockPortal.position;
      const distSq = (px - lp.x) * (px - lp.x) + (pz - lp.z) * (pz - lp.z);
      if (distSq > 2.9 * 2.9) {
        this._exitLockPortal = null;
      }
    }

    if (this._reopenCooldown <= 0) {
      for (let i = 0; i < this.portals.length; i++) {
        const portal = this.portals[i];
        if (portal === this._exitLockPortal) continue;

        const dx = px - portal.position.x;
        const dy = py - portal.position.y;
        const dz = pz - portal.position.z;
        if (Math.abs(dy) < 2.2 && dx * dx + dz * dz < 1.85 * 1.85) {
          this.openShop(portal);
          break;
        }
      }
    }
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    if (this._unsubscribeChunks) this._unsubscribeChunks();
    this.closeShop({ relockPointer: false });
    this._unmountShopModal();

    for (let i = 0; i < this.portals.length; i++) {
      this.rootGroup.remove(this.portals[i].group);
    }
    this.portals.length = 0;

    this._frameGeo.dispose();
    this._innerRuneGeo.dispose();
    this._vortexGeo.dispose();
    this._pedestalGeo.dispose();
    this._vortexMat.dispose();
    this._runeMat.dispose();
    this._vortexTexture.dispose();

    this.scene.remove(this.rootGroup);
  }
}
