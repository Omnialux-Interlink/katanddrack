export const POTION_TYPES = ['jump', 'invincibility', 'fly', 'fire'];

export const POTION_DURATIONS = {
  jump: 15.0,
  invincibility: 12.0,
  fly: 12.0,
  fire: 12.0,
};

export const PRIMARY_WEAPONS = ['sword', 'bow', 'axe', 'wand'];

/**
 * Centralized player state managing health, gothic skull currency, weapons (sword, bow,
 * axe, wand, shield), sword upgrade, 5 mounts, and 4 special timed potions.
 *
 * Mandatory Respawn Rule:
 * - Restores currentHealth to 100%
 * - Preserves ownedWeapons (including shield), equippedWeapon, swordUpgraded,
 *   ownedMounts, and equippedMount intact
 * - Cancels active potion effects and resets all 4 potion counts to 0
 */
export class PlayerState {
  constructor({
    onHealthChange = null,
    onSkullChange = null,
    onWeaponChange = null,
    onMountChange = null,
    onInventoryChange = null,
  } = {}) {
    this.maxHealth = 100;
    this.currentHealth = 100;
    this.skullCount = 0;

    // Sword starts unlocked; Bow, Axe, Shield, Wand & Upgraded Sword are bought in Shop
    this.ownedWeapons = ['sword'];
    this.equippedWeapon = 'sword';
    this.swordUpgraded = false;

    // 4 special stackable potions
    this.potions = {
      jump: 0,
      invincibility: 0,
      fly: 0,
      fire: 0,
    };

    // Active remaining durations (seconds) for each potion
    this.activePotions = {
      jump: 0,
      invincibility: 0,
      fly: 0,
      fire: 0,
    };

    // Mount progression (persists across death & void respawns)
    this.ownedMounts = [];
    this.equippedMount = null;

    this._onHealthChange = onHealthChange;
    this._onSkullChange = onSkullChange;
    this._onWeaponChange = onWeaponChange;
    this._onMountChange = onMountChange;
    this._onInventoryChange = onInventoryChange;
  }

  _emitInventory() {
    if (this._onInventoryChange) {
      this._onInventoryChange(this);
    }
  }

  applyDamage(amount) {
    if (!Number.isFinite(amount) || amount <= 0) return this.currentHealth;
    this.currentHealth = Math.max(0, this.currentHealth - amount);
    if (this._onHealthChange) {
      this._onHealthChange(this.currentHealth, this.maxHealth);
    }
    return this.currentHealth;
  }

  heal(amount) {
    if (!Number.isFinite(amount) || amount <= 0) return this.currentHealth;
    this.currentHealth = Math.min(this.maxHealth, this.currentHealth + amount);
    if (this._onHealthChange) {
      this._onHealthChange(this.currentHealth, this.maxHealth);
    }
    return this.currentHealth;
  }

  addSkulls(amount = 1) {
    if (!Number.isFinite(amount) || amount <= 0) return this.skullCount;
    this.skullCount += Math.floor(amount);
    if (this._onSkullChange) {
      this._onSkullChange(this.skullCount);
    }
    this._emitInventory();
    return this.skullCount;
  }

  spendSkulls(amount) {
    if (!Number.isFinite(amount) || amount <= 0 || this.skullCount < amount) return false;
    this.skullCount -= Math.floor(amount);
    if (this._onSkullChange) {
      this._onSkullChange(this.skullCount);
    }
    this._emitInventory();
    return true;
  }

  hasWeapon(weaponId) {
    return this.ownedWeapons.includes(weaponId);
  }

  hasShield() {
    return this.ownedWeapons.includes('shield');
  }

  unlockWeapon(weaponId, autoEquip = true) {
    if (!this.hasWeapon(weaponId)) {
      this.ownedWeapons.push(weaponId);
    }
    if (autoEquip && PRIMARY_WEAPONS.includes(weaponId)) {
      this.equipWeapon(weaponId);
    } else {
      if (this._onWeaponChange) {
        this._onWeaponChange(this.equippedWeapon);
      }
      this._emitInventory();
    }
    return true;
  }

  equipWeapon(weaponId) {
    if (!PRIMARY_WEAPONS.includes(weaponId) || !this.hasWeapon(weaponId)) return false;
    if (this.equippedWeapon === weaponId) return true;
    this.equippedWeapon = weaponId;
    if (this._onWeaponChange) {
      this._onWeaponChange(weaponId);
    }
    this._emitInventory();
    return true;
  }

  upgradeSword() {
    if (this.swordUpgraded) return false;
    this.swordUpgraded = true;
    if (this._onWeaponChange) {
      this._onWeaponChange(this.equippedWeapon);
    }
    this._emitInventory();
    return true;
  }

  hasMount(mountId) {
    return this.ownedMounts.includes(mountId);
  }

  unlockMount(mountId, autoEquip = true) {
    if (!this.hasMount(mountId)) {
      this.ownedMounts.push(mountId);
    }
    if (autoEquip) {
      this.equipMount(mountId);
    } else {
      this._emitInventory();
    }
    return true;
  }

  equipMount(mountId) {
    if (!this.hasMount(mountId)) return false;
    if (this.equippedMount === mountId) return true;
    this.equippedMount = mountId;
    if (this._onMountChange) {
      this._onMountChange(mountId);
    }
    this._emitInventory();
    return true;
  }

  addPotion(type, amount = 1) {
    if (!POTION_TYPES.includes(type) || !Number.isFinite(amount) || amount <= 0) {
      return false;
    }
    this.potions[type] += Math.floor(amount);
    this._emitInventory();
    return true;
  }

  consumePotion(type) {
    if (!POTION_TYPES.includes(type) || this.potions[type] <= 0) {
      return false;
    }
    this.potions[type] -= 1;
    this.activePotions[type] = POTION_DURATIONS[type];
    this._emitInventory();
    return true;
  }

  tickPotions(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    for (let i = 0; i < POTION_TYPES.length; i++) {
      const key = POTION_TYPES[i];
      if (this.activePotions[key] > 0) {
        this.activePotions[key] = Math.max(0, this.activePotions[key] - dt);
      }
    }
  }

  isPotionActive(type) {
    return (this.activePotions[type] || 0) > 0;
  }

  getPotionDurationRatio(type) {
    const dur = POTION_DURATIONS[type] || 1;
    return Math.min(1, Math.max(0, (this.activePotions[type] || 0) / dur));
  }

  getJumpMultiplier() {
    return this.activePotions.jump > 0 ? 1.9 : 1.0;
  }

  isInvincible() {
    return this.activePotions.invincibility > 0 || this.activePotions.fire > 0;
  }

  isFlying() {
    return this.activePotions.fly > 0;
  }

  isFireForm() {
    return this.activePotions.fire > 0;
  }

  getSpeedMultiplier() {
    return 1.0;
  }

  getDamageMultiplier() {
    return 1.0;
  }

  /**
   * Mandatory Respawn Rule:
   * - Restores currentHealth to 100%
   * - Preserves ownedWeapons (including shield), equippedWeapon, swordUpgraded,
   *   ownedMounts, and equippedMount intact
   * - Resets ONLY all 4 potions and active potion durations back to 0
   */
  resetOnRespawn() {
    this.currentHealth = this.maxHealth;
    for (let i = 0; i < POTION_TYPES.length; i++) {
      const key = POTION_TYPES[i];
      this.potions[key] = 0;
      this.activePotions[key] = 0;
    }
    if (this._onHealthChange) {
      this._onHealthChange(this.currentHealth, this.maxHealth);
    }
    this._emitInventory();
  }

  /**
   * Restores the complete validated snapshot loaded from a Gothic Seal PNG file.
   */
  restoreFromSave(saveData) {
    if (!saveData) return;

    this.maxHealth = Math.max(1, Math.round(saveData.maxHealth || 100));
    this.currentHealth = Math.min(
      this.maxHealth,
      Math.max(1, Math.round(saveData.currentHealth || this.maxHealth))
    );
    this.skullCount = Math.max(0, Math.floor(saveData.skullCount || 0));

    const weaponSet = new Set(['sword', ...(saveData.ownedWeapons || [])]);
    if (saveData.hasShield) weaponSet.add('shield');
    this.ownedWeapons = Array.from(weaponSet);
    this.equippedWeapon =
      PRIMARY_WEAPONS.includes(saveData.equippedWeapon) && weaponSet.has(saveData.equippedWeapon)
        ? saveData.equippedWeapon
        : 'sword';
    this.swordUpgraded = Boolean(saveData.swordUpgraded);

    this.ownedMounts = Array.isArray(saveData.ownedMounts) ? [...saveData.ownedMounts] : [];
    this.equippedMount =
      saveData.equippedMount && this.ownedMounts.includes(saveData.equippedMount)
        ? saveData.equippedMount
        : this.ownedMounts.length > 0
          ? this.ownedMounts[this.ownedMounts.length - 1]
          : null;

    for (let i = 0; i < POTION_TYPES.length; i++) {
      const key = POTION_TYPES[i];
      this.potions[key] = Math.max(0, Math.floor((saveData.potions && saveData.potions[key]) || 0));
      this.activePotions[key] = 0;
    }

    if (this._onHealthChange) {
      this._onHealthChange(this.currentHealth, this.maxHealth);
    }
    if (this._onSkullChange) {
      this._onSkullChange(this.skullCount);
    }
    if (this._onWeaponChange) {
      this._onWeaponChange(this.equippedWeapon);
    }
    if (this._onMountChange) {
      this._onMountChange(this.equippedMount);
    }
    this._emitInventory();
  }
}
