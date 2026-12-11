/**
 * Centralized Pause & Pointer Lock coordinator.
 * Unifies gameplay pause across interactive overlays (Shop UI, Multiplication Puzzle modal):
 * - Releases Pointer Lock cleanly on pause
 * - Notifies subscribers so pressed keys clear, player stops, and enemy AI freezes
 * - Restores clean control state on resume without stuck keys
 */
export class InputState {
  constructor(domElement = null) {
    this.domElement = domElement;
    this._pauseReasons = new Set();
    this._listeners = new Set();
  }

  setDomElement(domElement) {
    this.domElement = domElement;
  }

  isPaused() {
    return this._pauseReasons.size > 0;
  }

  hasReason(reason) {
    return this._pauseReasons.has(reason);
  }

  pause(reason = 'ui') {
    const wasPaused = this.isPaused();
    this._pauseReasons.add(reason);

    if (!wasPaused) {
      this.releasePointerLock();
      this._emitChange(true, reason);
    }
  }

  resume(reason = 'ui', { relockPointer = false } = {}) {
    if (!this._pauseReasons.has(reason)) return;
    this._pauseReasons.delete(reason);

    if (!this.isPaused()) {
      this._emitChange(false, reason);
      if (relockPointer) {
        this.requestPointerLock();
      }
    }
  }

  releasePointerLock() {
    if (typeof document !== 'undefined' && document.pointerLockElement && typeof document.exitPointerLock === 'function') {
      try {
        document.exitPointerLock();
      } catch {
        // Ignore if browser rejects exit outside user gesture
      }
    }
  }

  requestPointerLock() {
    if (this.isPaused()) return;
    const el = this.domElement;
    if (
      el &&
      typeof document !== 'undefined' &&
      document.pointerLockElement !== el &&
      typeof el.requestPointerLock === 'function'
    ) {
      try {
        const res = el.requestPointerLock();
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      } catch {
        // Fallback drag-look stays available if Pointer Lock is blocked
      }
    }
  }

  onPauseChange(listener) {
    if (typeof listener !== 'function') return () => {};
    this._listeners.add(listener);
    return () => this._listeners.delete(listener);
  }

  _emitChange(paused, reason) {
    for (const listener of this._listeners) {
      listener(paused, reason);
    }
  }

  dispose() {
    this._pauseReasons.clear();
    this._listeners.clear();
  }
}
