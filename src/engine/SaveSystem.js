import { POTION_TYPES, PRIMARY_WEAPONS } from '../player/PlayerState.js';
import { MOUNT_ORDER } from '../mounts/MountSystem.js';
import { createDefaultMathState, sanitizeMathState } from '../math/MathCurriculum.js';

export const SAVE_START_MARKER = 'GOTHIC_SAVE_V1::';
export const SAVE_END_MARKER = '::END_GOTHIC_SAVE';

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const VALID_WEAPONS = new Set([...PRIMARY_WEAPONS, 'shield']);
const VALID_MOUNTS = new Set(MOUNT_ORDER);

const _textEncoder = new TextEncoder();
const _textDecoder = new TextDecoder('utf-8', { fatal: true });

function encodeUtf8ToBase64(str) {
  const bytes = _textEncoder.encode(str);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function decodeBase64ToUtf8(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return _textDecoder.decode(bytes);
}

function hasPngSignature(bytes) {
  if (!bytes || bytes.length < PNG_SIGNATURE.length) return false;
  for (let i = 0; i < PNG_SIGNATURE.length; i++) {
    if (bytes[i] !== PNG_SIGNATURE[i]) return false;
  }
  return true;
}

function findLastSubarray(haystack, needle) {
  if (needle.length === 0 || haystack.length < needle.length) return -1;
  outer: for (let i = haystack.length - needle.length; i >= 0; i--) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}

function findSubarrayFrom(haystack, needle, fromIndex) {
  if (needle.length === 0 || fromIndex < 0 || haystack.length < fromIndex + needle.length) return -1;
  outer: for (let i = fromIndex; i <= haystack.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}

/**
 * Validates and normalizes a decoded save object so corrupt or partial files
 * can never break game state.
 */
export function validateSavePayload(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Estructura de datos inválida.' };
  }

  if (raw.version !== 1) {
    return { ok: false, error: 'Versión de sello no compatible.' };
  }

  const pos = raw.lastSafePosition;
  if (
    !pos ||
    typeof pos !== 'object' ||
    !Number.isFinite(pos.x) ||
    !Number.isFinite(pos.y) ||
    !Number.isFinite(pos.z)
  ) {
    return { ok: false, error: 'Coordenadas de posición inválidas.' };
  }

  if (!Number.isFinite(raw.distanceMeters) || raw.distanceMeters < 0) {
    return { ok: false, error: 'Distancia de progreso inválida.' };
  }

  const rawSkulls = Number.isFinite(raw.skullCount)
    ? raw.skullCount
    : Number.isFinite(raw.tunaCount)
      ? raw.tunaCount
      : NaN;
  if (!Number.isFinite(rawSkulls) || rawSkulls < 0) {
    return { ok: false, error: 'Contador de calaveras inválido.' };
  }

  if (
    !Number.isFinite(raw.maxHealth) ||
    raw.maxHealth <= 0 ||
    !Number.isFinite(raw.currentHealth) ||
    raw.currentHealth < 0
  ) {
    return { ok: false, error: 'Valores de salud inválidos.' };
  }

  if (!Array.isArray(raw.ownedWeapons) || !Array.isArray(raw.ownedMounts)) {
    return { ok: false, error: 'Listas de equipamiento inválidas.' };
  }

  if (!raw.potions || typeof raw.potions !== 'object' || Array.isArray(raw.potions)) {
    return { ok: false, error: 'Inventario de pociones inválido.' };
  }

  // Normalize weapons (always preserve base sword and sync shield ownership flag)
  const weaponSet = new Set(['sword']);
  for (let i = 0; i < raw.ownedWeapons.length; i++) {
    const id = raw.ownedWeapons[i];
    if (typeof id === 'string' && VALID_WEAPONS.has(id)) {
      weaponSet.add(id);
    }
  }
  if (raw.hasShield === true) {
    weaponSet.add('shield');
  }
  const ownedWeapons = Array.from(weaponSet);
  const hasShield = weaponSet.has('shield');

  const equippedWeapon =
    typeof raw.equippedWeapon === 'string' &&
    PRIMARY_WEAPONS.includes(raw.equippedWeapon) &&
    weaponSet.has(raw.equippedWeapon)
      ? raw.equippedWeapon
      : 'sword';

  // Normalize mounts
  const mountSet = new Set();
  for (let i = 0; i < raw.ownedMounts.length; i++) {
    const id = raw.ownedMounts[i];
    if (typeof id === 'string' && VALID_MOUNTS.has(id)) {
      mountSet.add(id);
    }
  }
  const ownedMounts = Array.from(mountSet);
  const equippedMount =
    typeof raw.equippedMount === 'string' && mountSet.has(raw.equippedMount)
      ? raw.equippedMount
      : ownedMounts.length > 0
        ? ownedMounts[ownedMounts.length - 1]
        : null;

  // Normalize 4 special potions
  const potions = {};
  for (let i = 0; i < POTION_TYPES.length; i++) {
    const key = POTION_TYPES[i];
    const count = raw.potions[key];
    if (!Number.isFinite(count) || count < 0) {
      return { ok: false, error: `Cantidad inválida para poción ${key}.` };
    }
    potions[key] = Math.floor(count);
  }

  const maxHealth = Math.max(1, Math.round(raw.maxHealth));
  const currentHealth = Math.min(maxHealth, Math.max(1, Math.round(raw.currentHealth)));
  const distanceMeters = Math.round(Math.max(0, raw.distanceMeters) * 10) / 10;
  const maxDistanceMeters = Number.isFinite(raw.maxDistanceMeters)
    ? Math.max(distanceMeters, Math.round(Math.max(0, raw.maxDistanceMeters) * 10) / 10)
    : distanceMeters;

  const playerYaw = Number.isFinite(raw.playerYaw) ? Number(raw.playerYaw) : null;
  // Backwards-compatible: legacy seals without mathState default cleanly to Level 1
  const mathState = sanitizeMathState(raw.mathState);

  return {
    ok: true,
    data: {
      version: 1,
      lastSafePosition: {
        x: pos.x,
        y: pos.y,
        z: pos.z,
      },
      playerYaw,
      distanceMeters,
      maxDistanceMeters,
      skullCount: Math.floor(rawSkulls),
      tunaCount: Math.floor(rawSkulls),
      currentHealth,
      maxHealth,
      ownedWeapons,
      equippedWeapon,
      hasShield,
      swordUpgraded: Boolean(raw.swordUpgraded),
      ownedMounts,
      equippedMount,
      potions,
      mathState,
    },
  };
}

/**
 * Appends UTF-8/Base64 serialized save JSON delimited by unique markers
 * after the PNG IEND chunk, keeping the image 100% valid in all viewers.
 */
export function embedSaveDataInPng(pngArrayBuffer, saveData) {
  const pngBytes = new Uint8Array(pngArrayBuffer);
  if (!hasPngSignature(pngBytes)) {
    throw new Error('El buffer generado no es una imagen PNG válida.');
  }

  const json = JSON.stringify(saveData);
  const b64 = encodeUtf8ToBase64(json);
  const payloadBytes = _textEncoder.encode(`${SAVE_START_MARKER}${b64}${SAVE_END_MARKER}`);

  const combined = new Uint8Array(pngBytes.length + payloadBytes.length);
  combined.set(pngBytes, 0);
  combined.set(payloadBytes, pngBytes.length);
  return combined;
}

/**
 * Reads an ArrayBuffer from a user-selected PNG file, extracts the embedded
 * payload between SAVE_START_MARKER and SAVE_END_MARKER, and validates its schema.
 */
export function extractSaveDataFromPng(arrayBuffer) {
  try {
    const bytes = new Uint8Array(arrayBuffer);
    if (!hasPngSignature(bytes)) {
      return { ok: false, error: 'Imagen no válida o sin datos de partida' };
    }

    const startBytes = _textEncoder.encode(SAVE_START_MARKER);
    const endBytes = _textEncoder.encode(SAVE_END_MARKER);

    const startIdx = findLastSubarray(bytes, startBytes);
    if (startIdx === -1) {
      return { ok: false, error: 'Imagen no válida o sin datos de partida' };
    }

    const payloadStart = startIdx + startBytes.length;
    const endIdx = findSubarrayFrom(bytes, endBytes, payloadStart);
    if (endIdx === -1 || endIdx <= payloadStart) {
      return { ok: false, error: 'Imagen no válida o sin datos de partida' };
    }

    const b64Bytes = bytes.subarray(payloadStart, endIdx);
    const b64Str = _textDecoder.decode(b64Bytes).trim();
    const jsonStr = decodeBase64ToUtf8(b64Str);
    const parsed = JSON.parse(jsonStr);
    return validateSavePayload(parsed);
  } catch {
    return { ok: false, error: 'Imagen no válida o sin datos de partida' };
  }
}

/**
 * Procedurally renders a 512x512 heirloom Gothic Obsidian & Antique Silver/Dark-Gold Seal
 * featuring an embossed central skull and engraved distance & skull count at the base.
 */
export function renderGothicSealCanvas(saveData) {
  const size = 512;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);

  // Subtle dark ambient aura behind circular seal
  const aura = ctx.createRadialGradient(cx, cy, 196, cx, cy, 252);
  aura.addColorStop(0, 'rgba(10, 12, 24, 0.85)');
  aura.addColorStop(0.75, 'rgba(8, 10, 20, 0.32)');
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, 252, 0, Math.PI * 2);
  ctx.fill();

  // Outer sculpted gothic metallic ring (aged silver & dark antique gold)
  const outerR = 236;
  const rimGrad = ctx.createLinearGradient(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
  rimGrad.addColorStop(0, '#c8bfa8');
  rimGrad.addColorStop(0.24, '#7a7368');
  rimGrad.addColorStop(0.48, '#b99d66');
  rimGrad.addColorStop(0.72, '#43414a');
  rimGrad.addColorStop(1, '#9b958b');

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fillStyle = rimGrad;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#1b1a22';
  ctx.stroke();

  // Ornamental notched gothic rim rivets & pointed filigree notches (24 around edge)
  const notches = 24;
  for (let i = 0; i < notches; i++) {
    const a = (i / notches) * Math.PI * 2;
    const rx = cx + Math.cos(a) * 223;
    const ry = cy + Math.sin(a) * 223;

    ctx.beginPath();
    ctx.arc(rx, ry, i % 3 === 0 ? 4.4 : 2.6, 0, Math.PI * 2);
    ctx.fillStyle = i % 3 === 0 ? '#dfd0a8' : '#2a2b36';
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#13141c';
    ctx.stroke();
  }

  // Dark carved channel separating outer rim from inner filigree collar
  ctx.beginPath();
  ctx.arc(cx, cy, 211, 0, Math.PI * 2);
  ctx.fillStyle = '#131521';
  ctx.fill();

  // Inner antique gold/silver beveled collar
  const collarGrad = ctx.createLinearGradient(cx, cy - 204, cx, cy + 204);
  collarGrad.addColorStop(0, '#a69674');
  collarGrad.addColorStop(0.5, '#595561');
  collarGrad.addColorStop(1, '#8c7d5c');
  ctx.beginPath();
  ctx.arc(cx, cy, 204, 0, Math.PI * 2);
  ctx.strokeStyle = collarGrad;
  ctx.lineWidth = 5.5;
  ctx.stroke();

  // Deep obsidian medal face
  const faceR = 199;
  const faceGrad = ctx.createRadialGradient(cx, cy - 42, 18, cx, cy, faceR);
  faceGrad.addColorStop(0, '#1a2036');
  faceGrad.addColorStop(0.48, '#0c0f1d');
  faceGrad.addColorStop(0.85, '#070912');
  faceGrad.addColorStop(1, '#04050a');
  ctx.beginPath();
  ctx.arc(cx, cy, faceR, 0, Math.PI * 2);
  ctx.fillStyle = faceGrad;
  ctx.fill();

  // Clip interior gothic filigree tracery to obsidian face
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, faceR - 2, 0, Math.PI * 2);
  ctx.clip();

  // Subtle concentric gothic rose-window tracery
  ctx.strokeStyle = 'rgba(176, 164, 136, 0.14)';
  ctx.lineWidth = 1.6;
  for (const r of [184, 166, 134]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 12 pointed gothic arches ringing the inner obsidian border
  ctx.strokeStyle = 'rgba(188, 170, 132, 0.24)';
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI * 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-24, -166);
    ctx.quadraticCurveTo(-12, -184, 0, -193);
    ctx.quadraticCurveTo(12, -184, 24, -166);
    ctx.stroke();
    ctx.restore();
  }

  // Subtle crossed gothic swords/spear silhouettes behind the central skull
  ctx.save();
  ctx.translate(cx, cy - 18);
  ctx.strokeStyle = 'rgba(148, 163, 196, 0.16)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * -96, -86);
    ctx.lineTo(dir * 96, 86);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle top ornamental gothic crown diamond accent
  ctx.save();
  ctx.translate(cx, 82);
  ctx.fillStyle = '#bfa670';
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(9, 0);
  ctx.lineTo(0, 14);
  ctx.lineTo(-9, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // === EMBOSSED CENTRAL GOTHIC SKULL ===
  ctx.save();
  ctx.translate(cx, cy - 26);

  // Drop shadow for physical relief
  ctx.shadowColor = 'rgba(0, 0, 0, 0.82)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;

  // Cranium & sculpted cheekbones silhouette
  const skullGrad = ctx.createRadialGradient(-22, -46, 14, 0, -8, 118);
  skullGrad.addColorStop(0, '#eee6d4');
  skullGrad.addColorStop(0.48, '#c9bfa8');
  skullGrad.addColorStop(0.82, '#867e70');
  skullGrad.addColorStop(1, '#55504a');

  ctx.beginPath();
  ctx.moveTo(0, -96);
  ctx.bezierCurveTo(64, -96, 94, -52, 92, -2);
  ctx.bezierCurveTo(90, 26, 76, 46, 62, 58);
  ctx.lineTo(54, 92);
  ctx.quadraticCurveTo(52, 108, 34, 110);
  ctx.lineTo(-34, 110);
  ctx.quadraticCurveTo(-52, 108, -54, 92);
  ctx.lineTo(-62, 58);
  ctx.bezierCurveTo(-76, 46, -90, 26, -92, -2);
  ctx.bezierCurveTo(-94, -52, -64, -96, 0, -96);
  ctx.closePath();
  ctx.fillStyle = skullGrad;
  ctx.fill();

  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = '#242129';
  ctx.stroke();

  // Forehead metallic specular highlight & brow ridge contour
  const browGrad = ctx.createLinearGradient(0, -88, 0, -24);
  browGrad.addColorStop(0, 'rgba(255, 252, 242, 0.34)');
  browGrad.addColorStop(1, 'rgba(255, 252, 242, 0)');
  ctx.fillStyle = browGrad;
  ctx.beginPath();
  ctx.ellipse(0, -56, 54, 28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle hairline fracture on upper temple for aged gothic character
  ctx.strokeStyle = 'rgba(34, 30, 38, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(26, -86);
  ctx.lineTo(18, -68);
  ctx.lineTo(24, -54);
  ctx.lineTo(15, -43);
  ctx.stroke();

  // Cheekbone relief bevel lines
  ctx.strokeStyle = 'rgba(42, 38, 46, 0.45)';
  ctx.lineWidth = 2.4;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 76, 20);
    ctx.quadraticCurveTo(side * 58, 42, side * 44, 52);
    ctx.stroke();
  }

  // Sunken obsidian eye sockets with subtle spectral cyan/silver ember glint
  for (const side of [-1, 1]) {
    const ex = side * 34;
    const ey = 2;
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(side * 0.14);

    ctx.beginPath();
    ctx.ellipse(0, 0, 23, 25, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#070912';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = 'rgba(214, 198, 162, 0.35)';
    ctx.stroke();

    // Subtle arcane ember point inside eye socket
    const eyeGlow = ctx.createRadialGradient(0, 0, 1, 0, 0, 13);
    eyeGlow.addColorStop(0, 'rgba(147, 235, 255, 0.92)');
    eyeGlow.addColorStop(0.45, 'rgba(99, 102, 241, 0.48)');
    eyeGlow.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = eyeGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Inverted gothic nasal cavity
  ctx.beginPath();
  ctx.moveTo(0, 22);
  ctx.lineTo(13, 48);
  ctx.quadraticCurveTo(4, 52, 0, 44);
  ctx.quadraticCurveTo(-4, 52, -13, 48);
  ctx.closePath();
  ctx.fillStyle = '#0a0c16';
  ctx.fill();

  // Carved upper jaw teeth grooves
  ctx.strokeStyle = '#191822';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-40, 74);
  ctx.quadraticCurveTo(0, 82, 40, 74);
  ctx.stroke();

  for (const tx of [-28, -14, 0, 14, 28]) {
    ctx.beginPath();
    ctx.moveTo(tx, 75);
    ctx.lineTo(tx, 108);
    ctx.stroke();
  }
  ctx.restore();

  // === LOWER ENGRAVED PLAQUE (METERS, SKULLS & MATH LEVEL) ===
  const plaqueY = 356;
  const plaqueW = 296;
  const plaqueH = 54;
  const plaqueX = cx - plaqueW * 0.5;

  const plaqueGrad = ctx.createLinearGradient(plaqueX, plaqueY, plaqueX, plaqueY + plaqueH);
  plaqueGrad.addColorStop(0, 'rgba(18, 22, 38, 0.94)');
  plaqueGrad.addColorStop(1, 'rgba(8, 10, 18, 0.96)');

  ctx.save();
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(plaqueX, plaqueY, plaqueW, plaqueH, 6);
  } else {
    ctx.rect(plaqueX, plaqueY, plaqueW, plaqueH);
  }
  ctx.fillStyle = plaqueGrad;
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = 'rgba(196, 174, 126, 0.62)';
  ctx.stroke();

  // Engraved metallic text: distance in meters + skull count
  const metersText = `${Math.round(saveData.distanceMeters)} m`;
  const skullsText = `${Math.floor(saveData.skullCount)}`;

  ctx.fillStyle = '#efe5cf';
  ctx.font = '700 22px Georgia, "Times New Roman", serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';
  ctx.fillText(metersText, cx - 20, plaqueY + plaqueH * 0.52);

  // Subtle vertical engraved separator
  ctx.strokeStyle = 'rgba(196, 174, 126, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, plaqueY + 12);
  ctx.lineTo(cx, plaqueY + plaqueH - 12);
  ctx.stroke();

  // Small engraved skull glyph next to skull counter
  const miniX = cx + 26;
  const miniY = plaqueY + plaqueH * 0.5;
  ctx.fillStyle = '#dfd4be';
  ctx.beginPath();
  ctx.arc(miniX, miniY - 2, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(miniX - 4.5, miniY + 2, 9, 5.5);
  ctx.fillStyle = '#090b14';
  ctx.beginPath();
  ctx.arc(miniX - 2.6, miniY - 1.5, 1.8, 0, Math.PI * 2);
  ctx.arc(miniX + 2.6, miniY - 1.5, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#efe5cf';
  ctx.font = '700 22px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.fillText(skullsText, miniX + 14, plaqueY + plaqueH * 0.52);
  ctx.restore();

  // Engraved current ESO mathematical level below plaque
  const mathLevel =
    saveData.mathState && Number.isFinite(saveData.mathState.currentLevel)
      ? Math.min(10, Math.max(1, Math.floor(saveData.mathState.currentLevel)))
      : 1;
  ctx.fillStyle = '#e8d29c';
  ctx.font = '700 16px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`NIVEL ${mathLevel}`, cx, 428);

  // Small subtle gothic motto below level indicator
  ctx.fillStyle = 'rgba(196, 178, 138, 0.52)';
  ctx.font = '600 10px Georgia, "Times New Roman", serif';
  ctx.fillText('SELLO DE PARTIDA', cx, 444);

  ctx.restore(); // end face clip
  ctx.restore();

  return canvas;
}

/**
 * Captures the complete serializable snapshot from live game systems.
 */
export function captureGameState({ playerState, playerController, world, mathCurriculum = null }) {
  const safe = playerController.lastSafePosition;
  const distMeters = Math.round(Math.max(0, world.worldState.distanceMeters) * 10) / 10;
  const maxDistMeters = Math.round(Math.max(distMeters, world.worldState.maxDistanceMeters) * 10) / 10;
  const mathState = mathCurriculum ? mathCurriculum.serialize() : createDefaultMathState();

  return {
    version: 1,
    savedAt: new Date().toISOString(),
    lastSafePosition: {
      x: Number(safe.x.toFixed(4)),
      y: Number(safe.y.toFixed(4)),
      z: Number(safe.z.toFixed(4)),
    },
    playerYaw: Number((playerController.yaw || 0).toFixed(4)),
    distanceMeters: distMeters,
    maxDistanceMeters: maxDistMeters,
    skullCount: playerState.skullCount,
    tunaCount: playerState.skullCount,
    currentHealth: Math.round(playerState.currentHealth),
    maxHealth: Math.round(playerState.maxHealth),
    ownedWeapons: [...playerState.ownedWeapons],
    equippedWeapon: playerState.equippedWeapon,
    hasShield: playerState.hasShield(),
    swordUpgraded: Boolean(playerState.swordUpgraded),
    ownedMounts: [...playerState.ownedMounts],
    equippedMount: playerState.equippedMount,
    potions: {
      jump: playerState.potions.jump || 0,
      invincibility: playerState.potions.invincibility || 0,
      fly: playerState.potions.fly || 0,
      fire: playerState.potions.fire || 0,
    },
    mathState,
  };
}

/**
 * Generates the gothic seal PNG with embedded session JSON and downloads it to the device.
 */
export async function saveGameToPngFile(context) {
  const saveData = captureGameState(context);
  const canvas = renderGothicSealCanvas(saveData);

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((res) => {
      if (res) resolve(res);
      else reject(new Error('No se pudo renderizar el sello PNG.'));
    }, 'image/png');
  });

  const pngBuffer = await blob.arrayBuffer();
  const finalBytes = embedSaveDataInPng(pngBuffer, saveData);
  const finalBlob = new Blob([finalBytes], { type: 'image/png' });

  const metersLabel = Math.max(0, Math.round(saveData.distanceMeters));
  const filename = `sello-partida-${metersLabel}m.png`;

  const url = URL.createObjectURL(finalBlob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 2500);

  return { ok: true, filename, data: saveData };
}

/**
 * Reads a user-selected PNG File, validates its embedded save payload, and returns the result.
 */
export async function readSaveFromPngFile(file) {
  if (!file) {
    return { ok: false, error: 'Imagen no válida o sin datos de partida' };
  }
  try {
    const buffer = await file.arrayBuffer();
    return extractSaveDataFromPng(buffer);
  } catch {
    return { ok: false, error: 'Imagen no válida o sin datos de partida' };
  }
}

/**
 * Applies a validated save payload to all live game systems cleanly:
 * - Cancels temporary effects and dismounts any active mount
 * - Restores playerState & immediately updates HUD + weapon meshes
 * - Synchronizes WorldGenerator chunks & 300m rooms around loaded Z before placing player
 * - Teleports player cleanly to lastSafePosition (+1.2 Y) with zero velocity
 */
export function applyLoadedGameState(
  saveData,
  {
    playerState,
    playerController,
    world,
    combatSystem,
    mountSystem,
    potionSystem,
    hud,
    mathCurriculum,
    shopSystem = null,
    puzzleRooms = null,
    enemyManager = null,
  }
) {
  // 0. Close any open gameplay modals & clear stale in-flight projectiles before restoring
  if (shopSystem) {
    shopSystem.closeShop({ relockPointer: false });
    shopSystem.suppressReopen(1.8);
  }
  if (puzzleRooms && typeof puzzleRooms.closeActiveModal === 'function') {
    puzzleRooms.closeActiveModal();
  }
  if (combatSystem && typeof combatSystem.clearProjectiles === 'function') {
    combatSystem.clearProjectiles();
  }

  // 1. Clear active temporary potion effects & dismount cleanly before repositioning
  if (potionSystem) {
    potionSystem.resetEffects();
  }
  if (mountSystem) {
    mountSystem.dismount({ silent: true });
  }

  // 2. Restore ESO mathematical progression BEFORE world sync so newly spawned 300m rooms use restored level
  if (mathCurriculum) {
    mathCurriculum.restoreFromSave(saveData.mathState);
  }

  // 3. Restore player inventory, health, skulls, weapons, shield, mounts & potions
  playerState.restoreFromSave(saveData);

  // 4. Synchronize WorldGenerator around the loaded coordinate so geometry & 300m rooms exist
  const targetPos = {
    x: saveData.lastSafePosition.x,
    y: saveData.lastSafePosition.y,
    z: saveData.lastSafePosition.z,
  };
  const resolvedSafePos = world.syncToPosition(
    targetPos,
    saveData.distanceMeters,
    saveData.maxDistanceMeters
  );

  // 5. Teleport player to lastSafePosition (+1.2 Y), align yaw to curved path, zero velocity & update camera/rig
  const resolvedYaw = Number.isFinite(saveData.playerYaw)
    ? saveData.playerYaw
    : Number.isFinite(world.worldState?.activeCheckpoint?.yaw)
      ? world.worldState.activeCheckpoint.yaw
      : 0;
  playerController.restorePositionFromSave(resolvedSafePos, resolvedYaw);

  // 6. Sync equipped weapon/offhand meshes, enemy grace cooldowns & HUD immediately
  if (combatSystem) {
    combatSystem.syncWeaponState();
  }
  if (enemyManager && typeof enemyManager.resetCombatCooldowns === 'function') {
    enemyManager.resetCombatCooldowns(1.2);
  }
  if (hud) {
    hud.setHealth(playerState.currentHealth, playerState.maxHealth);
    hud.setSkulls(playerState.skullCount);
    hud.syncLoadout(playerState, false);
  }
}
