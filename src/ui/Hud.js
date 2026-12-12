const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvgIcon(viewBox, paths, className) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('aria-hidden', 'true');
  if (className) svg.classList.add(className);

  for (let i = 0; i < paths.length; i++) {
    const def = paths[i];
    const el = document.createElementNS(SVG_NS, def.tag || 'path');
    for (const [k, v] of Object.entries(def)) {
      if (k === 'tag') continue;
      el.setAttribute(k, String(v));
    }
    svg.appendChild(el);
  }
  return svg;
}

const WEAPON_SLOTS = [
  {
    id: 'sword',
    key: '1',
    icon: () =>
      createSvgIcon(
        '0 0 24 24',
        [
          { d: 'M18.5 3.5L20.5 5.5L10 16L8 14L18.5 3.5Z', fill: '#cbd5e1' },
          { d: 'M6 12.5L11.5 18L10 19.5L4.5 14L6 12.5Z', fill: '#64748b' },
          { d: 'M4.5 17.5L7.5 14.5L9.5 16.5L6.5 19.5L4 20L4.5 17.5Z', fill: '#94a3b8' },
        ],
        'hud-slot-icon'
      ),
  },
  {
    id: 'bow',
    key: '2',
    icon: () =>
      createSvgIcon(
        '0 0 24 24',
        [
          {
            d: 'M7 4C14.5 5.5 17.5 9.5 17.5 12C17.5 14.5 14.5 18.5 7 20',
            fill: 'none',
            stroke: '#cbd5e1',
            'stroke-width': '2.1',
            'stroke-linecap': 'round',
          },
          {
            tag: 'line',
            x1: '7.5',
            y1: '4.5',
            x2: '7.5',
            y2: '19.5',
            stroke: '#7dd3fc',
            'stroke-width': '1.2',
          },
          {
            tag: 'line',
            x1: '5',
            y1: '12',
            x2: '19.5',
            y2: '12',
            stroke: '#e2e8f0',
            'stroke-width': '1.5',
          },
        ],
        'hud-slot-icon'
      ),
  },
  {
    id: 'axe',
    key: '3',
    icon: () =>
      createSvgIcon(
        '0 0 24 24',
        [
          {
            tag: 'line',
            x1: '6',
            y1: '19',
            x2: '17',
            y2: '5',
            stroke: '#94a3b8',
            'stroke-width': '2.2',
            'stroke-linecap': 'round',
          },
          {
            d: 'M11 6C14 4.5 18.2 5.5 20 8.8C17.8 11.4 15.2 12.2 12.8 11.2L11 6Z',
            fill: '#e2e8f0',
          },
          {
            d: 'M11.6 7.5L8.6 6.2L10.4 9.6Z',
            fill: '#64748b',
          },
        ],
        'hud-slot-icon'
      ),
  },
  {
    id: 'wand',
    key: '4',
    icon: () =>
      createSvgIcon(
        '0 0 24 24',
        [
          {
            tag: 'line',
            x1: '5',
            y1: '19',
            x2: '15.2',
            y2: '8.8',
            stroke: '#94a3b8',
            'stroke-width': '2.1',
            'stroke-linecap': 'round',
          },
          {
            d: 'M17.5 3.5L20 7L17.5 10.5L15 7L17.5 3.5Z',
            fill: '#c084fc',
          },
          {
            tag: 'circle',
            cx: '17.5',
            cy: '7',
            r: '1.3',
            fill: '#e0f2fe',
          },
        ],
        'hud-slot-icon'
      ),
  },
];

const POTION_SLOTS = [
  {
    id: 'jump',
    key: 'Q',
    accent: '#38bdf8',
    icon: () =>
      createSvgIcon(
        '0 0 24 24',
        [
          { d: 'M12 4L18.5 11H14.5V19H9.5V11H5.5L12 4Z', fill: '#67e8f9' },
        ],
        'hud-slot-icon'
      ),
  },
  {
    id: 'invincibility',
    key: 'E',
    accent: '#a855f7',
    icon: () =>
      createSvgIcon(
        '0 0 24 24',
        [
          {
            d: 'M12 3.5L18.5 6.2V12C18.5 16.2 15.6 19.4 12 20.8C8.4 19.4 5.5 16.2 5.5 12V6.2L12 3.5Z',
            fill: '#c084fc',
          },
          { d: 'M12 7.5L13.5 11L17 12L13.5 13L12 16.5L10.5 13L7 12L10.5 11L12 7.5Z', fill: '#1e1033' },
        ],
        'hud-slot-icon'
      ),
  },
  {
    id: 'fly',
    key: 'R',
    accent: '#818cf8',
    icon: () =>
      createSvgIcon(
        '0 0 24 24',
        [
          {
            d: 'M4 15.5C6.5 8.5 12.5 5 20 5.5C17.5 9 16 11.2 13 13C15.2 12.8 17 13.3 18.2 14.2C14.2 16.5 9.5 17.5 4 15.5Z',
            fill: '#a5b4fc',
          },
        ],
        'hud-slot-icon'
      ),
  },
  {
    id: 'fire',
    key: 'F',
    accent: '#fb923c',
    icon: () =>
      createSvgIcon(
        '0 0 24 24',
        [
          {
            d: 'M12.5 3C15.5 6.5 18 9.6 18 13.5C18 17.1 15.3 20 12 20C8.7 20 6 17.1 6 13.5C6 11.2 7.2 8.8 8.8 7.2C8.9 9.2 9.8 10.4 10.8 10.7C10.3 8.1 10.8 5.2 12.5 3Z',
            fill: '#fb923c',
          },
          {
            d: 'M12 11.5C13.4 13.2 14.3 14.5 14.3 16C14.3 17.3 13.3 18.3 12 18.3C10.7 18.3 9.7 17.3 9.7 16C9.7 14.5 10.6 13.2 12 11.5Z',
            fill: '#fef08a',
          },
        ],
        'hud-slot-icon'
      ),
  },
];

/**
 * Strictly Clean Minimalist HUD:
 * - Zero floating banners, popups, tooltips, alerts, or combat text.
 * - Top-left: graphical health bar + compact gothic skull icon & numeric counter.
 * - Bottom-center: compact icon slots for unlocked weapons (1-4 + offhand shield)
 *   and the 4 special potions (Q, E, R, F) with numeric count & thin active duration bar.
 * - pointer-events: none across the entire overlay.
 */
export class Hud {
  constructor(mountParent = document.body) {
    this.mountParent = mountParent;
    this.maxHealth = 100;
    this.currentHealth = 100;
    this.skullCount = 0;

    this._inputState = null;
    this._onSaveDownload = null;
    this._onLoadFile = null;
    this._modalBackdrop = null;
    this._modalMode = null;
    this._modalErrorEl = null;
    this._isBusy = false;

    this.root = document.createElement('div');
    this.root.className = 'hud-root';

    // Top bar: left (health + skulls) and right (compact gothic Guardar / Cargar buttons)
    const topBar = document.createElement('div');
    topBar.className = 'hud-top-bar';

    // Top-left cluster: health bar + gothic skull counter
    const topLeft = document.createElement('div');
    topLeft.className = 'hud-top-left';

    const healthFrame = document.createElement('div');
    healthFrame.className = 'hud-health-frame';

    const healthTrack = document.createElement('div');
    healthTrack.className = 'hud-health-track';

    this.healthFill = document.createElement('div');
    this.healthFill.className = 'hud-health-fill';

    healthTrack.appendChild(this.healthFill);
    healthFrame.appendChild(healthTrack);
    topLeft.appendChild(healthFrame);

    const skullBox = document.createElement('div');
    skullBox.className = 'hud-skull-counter';

    const skullSvg = createSvgIcon(
      '0 0 24 24',
      [
        {
          d: 'M12 2.5C7.1 2.5 3.6 6.1 3.6 10.6C3.6 13.3 5 15.6 7.1 16.9V19.6C7.1 20.4 7.7 21 8.5 21H15.5C16.3 21 16.9 20.4 16.9 19.6V16.9C19 15.6 20.4 13.3 20.4 10.6C20.4 6.1 16.9 2.5 12 2.5Z',
          fill: '#d8ceb8',
        },
        { tag: 'ellipse', cx: '8.7', cy: '11.1', rx: '2.25', ry: '2.45', fill: '#0b0e18' },
        { tag: 'ellipse', cx: '15.3', cy: '11.1', rx: '2.25', ry: '2.45', fill: '#0b0e18' },
        { tag: 'circle', cx: '8.7', cy: '11.1', r: '0.85', fill: '#67e8f9' },
        { tag: 'circle', cx: '15.3', cy: '11.1', r: '0.85', fill: '#67e8f9' },
        { d: 'M12 13.5L10.7 16.2H13.3L12 13.5Z', fill: '#0b0e18' },
        {
          tag: 'line',
          x1: '9.8',
          y1: '18.2',
          x2: '9.8',
          y2: '21',
          stroke: '#0b0e18',
          'stroke-width': '1.25',
        },
        {
          tag: 'line',
          x1: '12',
          y1: '18.2',
          x2: '12',
          y2: '21',
          stroke: '#0b0e18',
          'stroke-width': '1.25',
        },
        {
          tag: 'line',
          x1: '14.2',
          y1: '18.2',
          x2: '14.2',
          y2: '21',
          stroke: '#0b0e18',
          'stroke-width': '1.25',
        },
      ],
      'hud-skull-icon'
    );

    this.skullValueEl = document.createElement('span');
    this.skullValueEl.className = 'hud-skull-value';
    this.skullValueEl.textContent = '0';

    skullBox.appendChild(skullSvg);
    skullBox.appendChild(this.skullValueEl);
    topLeft.appendChild(skullBox);
    topBar.appendChild(topLeft);

    // Top-right compact gothic Save / Load controls (isolated from gameplay clicks & Pointer Lock)
    const topActions = document.createElement('div');
    topActions.className = 'hud-top-actions';
    this._stopCanvasPropagation(topActions);

    this._saveBtn = document.createElement('button');
    this._saveBtn.type = 'button';
    this._saveBtn.className = 'hud-action-btn';
    this._saveBtn.textContent = 'Guardar';
    this._stopCanvasPropagation(this._saveBtn);
    this._saveBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.openSaveModal();
    });

    this._loadBtn = document.createElement('button');
    this._loadBtn.type = 'button';
    this._loadBtn.className = 'hud-action-btn';
    this._loadBtn.textContent = 'Cargar';
    this._stopCanvasPropagation(this._loadBtn);
    this._loadBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.openLoadModal();
    });

    this._fileInput = document.createElement('input');
    this._fileInput.type = 'file';
    this._fileInput.accept = 'image/png';
    this._fileInput.className = 'hud-file-input';
    this._fileInput.tabIndex = -1;
    this._fileInput.setAttribute('aria-hidden', 'true');
    this._fileInput.addEventListener('change', (e) => {
      e.stopPropagation();
      this._handleFileSelected();
    });

    topActions.appendChild(this._saveBtn);
    topActions.appendChild(this._loadBtn);
    topActions.appendChild(this._fileInput);
    topBar.appendChild(topActions);

    this.root.appendChild(topBar);

    // Bottom-center minimalist compact icon dock (weapons 1-4 + shield | potions Q,E,R,F)
    const bottomDock = document.createElement('div');
    bottomDock.className = 'hud-bottom-dock';

    const weaponsBar = document.createElement('div');
    weaponsBar.className = 'hud-slot-group';

    this._weaponEls = {};
    for (const def of WEAPON_SLOTS) {
      const slot = document.createElement('div');
      slot.className = 'hud-slot hud-weapon-slot';
      slot.appendChild(def.icon());

      const keyEl = document.createElement('span');
      keyEl.className = 'hud-slot-key';
      keyEl.textContent = def.key;
      slot.appendChild(keyEl);

      weaponsBar.appendChild(slot);
      this._weaponEls[def.id] = slot;
    }

    // Compact offhand shield indicator (shown only when Shield is owned)
    const shieldSlot = document.createElement('div');
    shieldSlot.className = 'hud-slot hud-shield-slot';
    shieldSlot.appendChild(
      createSvgIcon(
        '0 0 24 24',
        [
          {
            d: 'M12 3.5L18.5 6.2V12C18.5 16.2 15.6 19.4 12 20.8C8.4 19.4 5.5 16.2 5.5 12V6.2L12 3.5Z',
            fill: '#64748b',
            stroke: '#cbd5e1',
            'stroke-width': '1.4',
          },
          { d: 'M12 6.5V17.5M8.2 11.2H15.8', stroke: '#e2e8f0', 'stroke-width': '1.3' },
        ],
        'hud-slot-icon'
      )
    );
    shieldSlot.style.display = 'none';
    weaponsBar.appendChild(shieldSlot);
    this._shieldSlotEl = shieldSlot;

    const divider = document.createElement('div');
    divider.className = 'hud-dock-divider';

    const potionsBar = document.createElement('div');
    potionsBar.className = 'hud-slot-group';

    this._potionEls = {};
    for (const def of POTION_SLOTS) {
      const slot = document.createElement('div');
      slot.className = 'hud-slot hud-potion-slot';
      slot.style.setProperty('--slot-accent', def.accent);
      slot.appendChild(def.icon());

      const keyEl = document.createElement('span');
      keyEl.className = 'hud-slot-key';
      keyEl.textContent = def.key;
      slot.appendChild(keyEl);

      const countEl = document.createElement('span');
      countEl.className = 'hud-slot-count';
      countEl.textContent = '0';
      slot.appendChild(countEl);

      const barTrack = document.createElement('div');
      barTrack.className = 'hud-potion-bar-track';
      const barFill = document.createElement('div');
      barFill.className = 'hud-potion-bar-fill';
      barTrack.appendChild(barFill);
      slot.appendChild(barTrack);

      potionsBar.appendChild(slot);
      this._potionEls[def.id] = {
        slot,
        countEl,
        barFill,
        lastCount: -1,
        lastRatio: -1,
      };
    }

    bottomDock.appendChild(weaponsBar);
    bottomDock.appendChild(divider);
    bottomDock.appendChild(potionsBar);
    this.root.appendChild(bottomDock);

    this.mountParent.appendChild(this.root);
    this.setHealth(this.currentHealth, this.maxHealth);
    this.setSkulls(0);

    this._onWindowKeyDown = (e) => {
      if (this._modalMode && e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.closeModal();
      }
    };
    window.addEventListener('keydown', this._onWindowKeyDown, true);
  }

  setHealth(current, max = this.maxHealth) {
    this.maxHealth = Math.max(1, Number.isFinite(max) ? max : 100);
    this.currentHealth = Math.min(this.maxHealth, Math.max(0, Number.isFinite(current) ? current : 0));
    const ratio = this.currentHealth / this.maxHealth;
    this.healthFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
  }

  setSkulls(count) {
    const safeCount = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0));
    this.skullCount = safeCount;
    this.skullValueEl.textContent = String(safeCount);
  }

  /**
   * Synchronizes compact weapon slots (1-4 + offhand shield) and the 4 potion slots (Q,E,R,F).
   */
  syncLoadout(playerState, isBlocking = false) {
    if (!playerState) return;

    const equipped = playerState.equippedWeapon;
    for (const def of WEAPON_SLOTS) {
      const el = this._weaponEls[def.id];
      const owned = playerState.hasWeapon(def.id);
      el.style.display = owned ? 'flex' : 'none';
      el.classList.toggle('is-active', owned && equipped === def.id);
      if (def.id === 'sword') {
        el.classList.toggle('is-upgraded', Boolean(playerState.swordUpgraded));
      }
    }

    const hasShield = playerState.hasShield();
    this._shieldSlotEl.style.display = hasShield ? 'flex' : 'none';
    if (hasShield) {
      const shieldAvailable = equipped !== 'bow';
      this._shieldSlotEl.classList.toggle('is-dimmed', !shieldAvailable);
      this._shieldSlotEl.classList.toggle('is-active', Boolean(isBlocking));
    }

    for (const def of POTION_SLOTS) {
      const ref = this._potionEls[def.id];
      const count = playerState.potions[def.id] || 0;
      const ratio = playerState.getPotionDurationRatio(def.id);

      if (ref.lastCount !== count) {
        ref.lastCount = count;
        ref.countEl.textContent = String(count);
        ref.slot.classList.toggle('is-empty', count === 0 && ratio <= 0);
      }

      const quantized = Math.round(ratio * 200) / 200;
      if (ref.lastRatio !== quantized) {
        ref.lastRatio = quantized;
        const active = ratio > 0;
        ref.slot.classList.toggle('is-potion-active', active);
        ref.slot.classList.toggle('is-empty', count === 0 && !active);
        ref.barFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }
    }
  }

  _stopCanvasPropagation(el) {
    const stop = (e) => e.stopPropagation();
    el.addEventListener('mousedown', stop);
    el.addEventListener('mouseup', stop);
    el.addEventListener('pointerdown', stop);
    el.addEventListener('pointerup', stop);
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
  }

  bindSaveControls({ inputState = null, onSaveDownload = null, onLoadFile = null } = {}) {
    this._inputState = inputState;
    this._onSaveDownload = onSaveDownload;
    this._onLoadFile = onLoadFile;
  }

  openSaveModal() {
    this._openModal('save');
  }

  openLoadModal() {
    this._openModal('load');
  }

  _openModal(mode) {
    if (this._inputState && this._inputState.isPaused() && !this._modalBackdrop) {
      return;
    }
    if (this._modalBackdrop) {
      this._unmountModal();
    }
    if (this._inputState) {
      this._inputState.pause('save-modal');
    }

    this._modalMode = mode;
    this._isBusy = false;

    const backdrop = document.createElement('div');
    backdrop.className = 'game-modal-backdrop';
    this._stopCanvasPropagation(backdrop);
    backdrop.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.target === backdrop) {
        this.closeModal();
      }
    });

    const card = document.createElement('div');
    card.className = 'save-modal-card';
    this._stopCanvasPropagation(card);
    card.addEventListener('click', (e) => e.stopPropagation());

    const header = document.createElement('div');
    header.className = 'save-modal-header';

    const title = document.createElement('h2');
    title.className = 'save-modal-title';
    title.textContent = mode === 'save' ? 'Guardar Partida' : 'Cargar Partida';
    header.appendChild(title);

    const body = document.createElement('div');
    body.className = 'save-modal-body';

    const desc = document.createElement('p');
    desc.className = 'save-modal-desc';
    desc.textContent =
      mode === 'save'
        ? 'Tu progreso (posición, calaveras, armas, monturas, pociones y nivel matemático) se guardará dentro de una imagen de un sello gótico (.png) que se descargará en tu dispositivo. Conserva esa imagen para poder reanudar la partida en cualquier momento.'
        : 'Selecciona la imagen del sello gótico (.png) que descargaste anteriormente al guardar. El juego leerá los datos integrados en esa imagen y restaurará tu posición, tu equipamiento y tu progreso matemático.';
    body.appendChild(desc);

    const errorEl = document.createElement('div');
    errorEl.className = 'save-modal-error';
    errorEl.style.display = 'none';
    body.appendChild(errorEl);
    this._modalErrorEl = errorEl;

    const actions = document.createElement('div');
    actions.className = 'save-modal-actions';

    const primaryBtn = document.createElement('button');
    primaryBtn.type = 'button';
    primaryBtn.className = 'save-modal-primary-btn';
    primaryBtn.textContent =
      mode === 'save' ? 'Descargar Sello (.png)' : 'Seleccionar Sello (.png)';
    primaryBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (this._isBusy) return;

      if (mode === 'save') {
        if (!this._onSaveDownload) {
          this.closeModal();
          return;
        }
        this._isBusy = true;
        primaryBtn.disabled = true;
        try {
          await this._onSaveDownload();
          this.closeModal();
        } catch {
          this._showModalError('No se pudo generar el sello de partida.');
          primaryBtn.disabled = false;
        } finally {
          this._isBusy = false;
        }
      } else {
        this._hideModalError();
        this._fileInput.value = '';
        this._fileInput.click();
      }
    });

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'save-modal-cancel-btn';
    cancelBtn.textContent = 'Cancelar';
    cancelBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.closeModal();
    });

    actions.appendChild(primaryBtn);
    actions.appendChild(cancelBtn);
    body.appendChild(actions);

    card.appendChild(header);
    card.appendChild(body);
    backdrop.appendChild(card);

    this._modalBackdrop = backdrop;
    this.mountParent.appendChild(backdrop);
  }

  async _handleFileSelected() {
    const file = this._fileInput.files && this._fileInput.files[0];
    this._fileInput.value = '';
    if (!file || this._modalMode !== 'load' || !this._onLoadFile) return;

    this._isBusy = true;
    try {
      const result = await this._onLoadFile(file);
      if (result && result.ok) {
        this.closeModal();
      } else {
        this._showModalError('Imagen no válida o sin datos de partida');
      }
    } catch {
      this._showModalError('Imagen no válida o sin datos de partida');
    } finally {
      this._isBusy = false;
    }
  }

  _showModalError(message) {
    if (!this._modalErrorEl) return;
    this._modalErrorEl.textContent = message;
    this._modalErrorEl.style.display = 'block';
  }

  _hideModalError() {
    if (!this._modalErrorEl) return;
    this._modalErrorEl.textContent = '';
    this._modalErrorEl.style.display = 'none';
  }

  _unmountModal() {
    if (this._modalBackdrop && this._modalBackdrop.parentNode) {
      this._modalBackdrop.parentNode.removeChild(this._modalBackdrop);
    }
    this._modalBackdrop = null;
    this._modalMode = null;
    this._modalErrorEl = null;
    this._isBusy = false;
  }

  closeModal() {
    const wasOpen = Boolean(this._modalBackdrop);
    this._unmountModal();
    if (wasOpen && this._inputState) {
      this._inputState.resume('save-modal', { relockPointer: false });
    }
  }

  dispose() {
    window.removeEventListener('keydown', this._onWindowKeyDown, true);
    this.closeModal();
    if (this.root.parentNode) {
      this.root.parentNode.removeChild(this.root);
    }
  }
}
