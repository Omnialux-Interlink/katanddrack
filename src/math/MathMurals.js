import * as THREE from 'three';
import { LEVEL_METADATA } from './MathCurriculum.js';

const MURAL_WIDTH = 1280;
const MURAL_HEIGHT = 1024;

// Unified gothic slate / parchment palette with restrained functional color coding
const PALETTE = Object.freeze({
  bgCenter: '#181a24',
  bgEdge: '#101218',
  panelBg: 'rgba(22, 25, 36, 0.88)',
  panelBgAlt: 'rgba(15, 17, 25, 0.92)',
  gold: '#c5a059',
  goldBright: '#f0cd7e',
  goldDim: 'rgba(197, 160, 89, 0.34)',
  ivory: '#f0ead6',
  muted: '#a4aec4',
  cyan: '#5ec4d4',
  cyanSoft: 'rgba(94, 196, 212, 0.18)',
  crimson: '#de6b78',
  crimsonSoft: 'rgba(222, 107, 120, 0.18)',
  emerald: '#4ec992',
  emeraldSoft: 'rgba(78, 201, 146, 0.18)',
  amberSoft: 'rgba(240, 205, 126, 0.18)',
  gridLine: 'rgba(240, 234, 214, 0.14)',
});

const FONT_SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
const FONT_MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

// ============================================================================
// SHARED DRAWING PRIMITIVES
// ============================================================================

function drawRoundRect(ctx, x, y, w, h, r = 10) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    const rr = Math.min(r, w * 0.5, h * 0.5);
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }
}

function drawPanel(ctx, x, y, w, h, { title = '', accent = PALETTE.gold, fill = PALETTE.panelBg } = {}) {
  ctx.save();
  drawRoundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = PALETTE.goldDim;
  ctx.stroke();

  if (title) {
    ctx.fillStyle = accent;
    ctx.font = `700 24px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, x + w * 0.5, y + 32);

    ctx.strokeStyle = 'rgba(197, 160, 89, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 24, y + 54);
    ctx.lineTo(x + w - 24, y + 54);
    ctx.stroke();
  }
  ctx.restore();
}

function drawArrow(ctx, x1, y1, x2, y2, { color = PALETTE.goldBright, width = 4, headLen = 14 } = {}) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2 - Math.cos(angle) * (headLen * 0.55), y2 - Math.sin(angle) * (headLen * 0.55));
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - headLen * Math.cos(angle - Math.PI / 6),
    y2 - headLen * Math.sin(angle - Math.PI / 6)
  );
  ctx.lineTo(
    x2 - headLen * Math.cos(angle + Math.PI / 6),
    y2 - headLen * Math.sin(angle + Math.PI / 6)
  );
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCurvedArrow(
  ctx,
  x1,
  y1,
  cx,
  cy,
  x2,
  y2,
  { color = PALETTE.goldBright, width = 4, headLen = 14, bothEnds = false } = {}
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo(cx, cy, x2, y2);
  ctx.stroke();

  const endAngle = Math.atan2(y2 - cy, x2 - cx);
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(
    x2 - headLen * Math.cos(endAngle - Math.PI / 6),
    y2 - headLen * Math.sin(endAngle - Math.PI / 6)
  );
  ctx.lineTo(
    x2 - headLen * Math.cos(endAngle + Math.PI / 6),
    y2 - headLen * Math.sin(endAngle + Math.PI / 6)
  );
  ctx.closePath();
  ctx.fill();

  if (bothEnds) {
    const startAngle = Math.atan2(y1 - cy, x1 - cx);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(
      x1 - headLen * Math.cos(startAngle - Math.PI / 6),
      y1 - headLen * Math.sin(startAngle - Math.PI / 6)
    );
    ctx.lineTo(
      x1 - headLen * Math.cos(startAngle + Math.PI / 6),
      y1 - headLen * Math.sin(startAngle + Math.PI / 6)
    );
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawGothicSlateFrame(ctx, level, options = {}) {
  const w = MURAL_WIDTH;
  const h = MURAL_HEIGHT;
  const meta = LEVEL_METADATA[level] || LEVEL_METADATA[1];

  // Deep gothic slate gradient background
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.44, 90, w * 0.5, h * 0.5, w * 0.72);
  bg.addColorStop(0, PALETTE.bgCenter);
  bg.addColorStop(0.65, '#121318');
  bg.addColorStop(1, PALETTE.bgEdge);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal slate chalk grain lines
  ctx.strokeStyle = 'rgba(240, 234, 214, 0.024)';
  ctx.lineWidth = 1;
  for (let y = 32; y < h - 32; y += 24) {
    ctx.beginPath();
    ctx.moveTo(32, y);
    ctx.lineTo(w - 32, y);
    ctx.stroke();
  }

  // Outer antique-gold metallic border
  const borderGrad = ctx.createLinearGradient(0, 0, w, h);
  borderGrad.addColorStop(0, '#d8b66c');
  borderGrad.addColorStop(0.35, '#9d7c3f');
  borderGrad.addColorStop(0.65, '#c5a059');
  borderGrad.addColorStop(1, '#8c6d34');
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = 10;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  // Inner filigree hairline
  ctx.strokeStyle = PALETTE.goldDim;
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, w - 72, h - 72);

  // Gothic corner diamonds
  for (const [cx, cy] of [
    [36, 36],
    [w - 36, 36],
    [36, h - 36],
    [w - 36, h - 36],
  ]) {
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 13);
    ctx.lineTo(cx + 13, cy);
    ctx.lineTo(cx, cy + 13);
    ctx.lineTo(cx - 13, cy);
    ctx.closePath();
    ctx.fill();
  }

  // Top Header Bar
  const badgeText = options.isMasterReview
    ? `MAESTRO · NIVEL ${level}`
    : options.isReview
      ? `REPASO · NIVEL ${level}`
      : `NIVEL ${level}`;
  const badgeAccent = options.isReview ? PALETTE.cyan : PALETTE.goldBright;

  drawRoundRect(ctx, 64, 58, 260, 48, 8);
  ctx.fillStyle = options.isReview ? 'rgba(20, 46, 58, 0.9)' : 'rgba(42, 34, 20, 0.9)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = badgeAccent;
  ctx.stroke();

  ctx.fillStyle = badgeAccent;
  ctx.font = `700 22px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, 194, 83);

  // Main Topic Title
  ctx.fillStyle = PALETTE.ivory;
  ctx.font = `700 38px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(meta.title.toUpperCase(), 348, 83);

  // Golden header separator
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(64, 126);
  ctx.lineTo(w - 64, 126);
  ctx.stroke();
}

// ============================================================================
// LEVEL 1: TABLA PITAGÓRICA (2–9) CON DIAGONAL DE CUADRADOS PERFECTOS
// ============================================================================

function drawLevel1Mural(ctx) {
  const startX = 160;
  const startY = 152;
  const cols = 9; // header + 2..9
  const rows = 9;
  const cellW = 106;
  const cellH = 84;
  const tableW = cols * cellW;
  const tableH = rows * cellH;

  // Outer table backing
  ctx.fillStyle = '#0e1017';
  ctx.fillRect(startX - 4, startY - 4, tableW + 8, tableH + 8);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = startX + c * cellW;
      const y = startY + r * cellH;
      const isCorner = r === 0 && c === 0;
      const isHeader = r === 0 || c === 0;
      const a = r + 1; // r=1 -> 2, ..., r=8 -> 9
      const b = c + 1;
      const isDiag = !isHeader && a === b;

      if (isCorner) {
        ctx.fillStyle = '#221c12';
      } else if (isHeader) {
        ctx.fillStyle = '#1d2233';
      } else if (isDiag) {
        ctx.fillStyle = 'rgba(197, 160, 89, 0.30)';
      } else if ((r + c) % 2 === 0) {
        ctx.fillStyle = '#151823';
      } else {
        ctx.fillStyle = '#12141d';
      }
      ctx.fillRect(x, y, cellW, cellH);

      ctx.strokeStyle = isDiag ? PALETTE.gold : isHeader ? 'rgba(197, 160, 89, 0.55)' : PALETTE.gridLine;
      ctx.lineWidth = isDiag ? 2.8 : 1.5;
      ctx.strokeRect(x, y, cellW, cellH);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (isCorner) {
        ctx.fillStyle = PALETTE.goldBright;
        ctx.font = `700 44px ${FONT_MONO}`;
        ctx.fillText('×', x + cellW * 0.5, y + cellH * 0.52);
      } else if (isHeader) {
        ctx.fillStyle = PALETTE.goldBright;
        ctx.font = `700 36px ${FONT_MONO}`;
        ctx.fillText(String(r === 0 ? b : a), x + cellW * 0.5, y + cellH * 0.52);
      } else {
        const prod = a * b;
        ctx.fillStyle = isDiag ? '#fff1c1' : PALETTE.ivory;
        ctx.font = isDiag ? `700 34px ${FONT_MONO}` : `600 30px ${FONT_MONO}`;
        ctx.fillText(String(prod), x + cellW * 0.5, y + cellH * 0.52);
      }
    }
  }

  // Emphasize header separator lines & golden outer frame
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 4;
  ctx.strokeRect(startX, startY, tableW, tableH);
  ctx.beginPath();
  ctx.moveTo(startX, startY + cellH);
  ctx.lineTo(startX + tableW, startY + cellH);
  ctx.moveTo(startX + cellW, startY);
  ctx.lineTo(startX + cellW, startY + tableH);
  ctx.stroke();

  // Bottom symmetry legend bar
  const legY = startY + tableH + 34;
  ctx.fillStyle = PALETTE.goldBright;
  ctx.font = `700 22px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText(
    'SIMETRÍA CONMUTATIVA:  a × b = b × a   ·   DIAGONAL DORADA: CUADRADOS PERFECTOS (4, 9, 16, 25, 36, 49, 64, 81)',
    MURAL_WIDTH * 0.5,
    legY
  );
}

// ============================================================================
// LEVEL 2: PIRÁMIDE DE JERARQUÍA (IZQ) + CRITERIOS DE DIVISIBILIDAD (DER)
// ============================================================================

function drawLevel2Mural(ctx) {
  // LEFT: 4-tier priority pyramid
  drawPanel(ctx, 64, 152, 560, 804, {
    title: 'JERARQUÍA DE OPERACIONES',
    accent: PALETTE.goldBright,
  });

  const tiers = [
    {
      num: '1.',
      label: 'PARÉNTESIS',
      sub: '(  )   [  ]',
      fill: 'rgba(197, 160, 89, 0.28)',
      stroke: PALETTE.goldBright,
      topW: 120,
      botW: 240,
    },
    {
      num: '2.',
      label: 'POTENCIAS Y RAÍCES',
      sub: 'aⁿ   √a',
      fill: PALETTE.cyanSoft,
      stroke: PALETTE.cyan,
      topW: 248,
      botW: 344,
    },
    {
      num: '3.',
      label: 'MULT. Y DIVISIÓN',
      sub: '×   ÷   (izq. → der.)',
      fill: PALETTE.emeraldSoft,
      stroke: PALETTE.emerald,
      topW: 352,
      botW: 438,
    },
    {
      num: '4.',
      label: 'SUMAS Y RESTAS',
      sub: '+   −   (izq. → der.)',
      fill: PALETTE.crimsonSoft,
      stroke: PALETTE.crimson,
      topW: 446,
      botW: 512,
    },
  ];

  const pyrCx = 344;
  let curY = 248;
  const tierH = 148;
  const gap = 14;

  for (let i = 0; i < tiers.length; i++) {
    const t = tiers[i];
    const y0 = curY;
    const y1 = curY + tierH;

    ctx.beginPath();
    ctx.moveTo(pyrCx - t.topW * 0.5, y0);
    ctx.lineTo(pyrCx + t.topW * 0.5, y0);
    ctx.lineTo(pyrCx + t.botW * 0.5, y1);
    ctx.lineTo(pyrCx - t.botW * 0.5, y1);
    ctx.closePath();
    ctx.fillStyle = t.fill;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = t.stroke;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = t.stroke;
    ctx.font = `700 ${i === 0 ? 22 : 24}px ${FONT_SANS}`;
    ctx.fillText(`${t.num} ${t.label}`, pyrCx, y0 + tierH * 0.38);

    ctx.fillStyle = PALETTE.ivory;
    ctx.font = `700 22px ${FONT_MONO}`;
    ctx.fillText(t.sub, pyrCx, y0 + tierH * 0.72);

    curY += tierH + gap;
  }

  // Downward priority arrow along left side of pyramid
  drawArrow(ctx, 98, 256, 98, 888, { color: PALETTE.gold, width: 4, headLen: 14 });
  ctx.save();
  ctx.translate(82, 572);
  ctx.rotate(-Math.PI * 0.5);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 18px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('ORDEN DE PRIORIDAD', 0, 0);
  ctx.restore();

  // RIGHT: Divisibility Criteria visual tree/table
  drawPanel(ctx, 656, 152, 560, 804, {
    title: 'CRITERIOS DE DIVISIBILIDAD',
    accent: PALETTE.cyan,
  });

  const rules = [
    { div: '÷ 2', rule: 'Número par', ex: 'Acaba en 0, 2, 4, 6 u 8', color: PALETTE.cyan },
    { div: '÷ 3', rule: 'Suma de cifras = 3̇', ex: 'Ej: 126 → 1+2+6 = 9 (÷3)', color: PALETTE.emerald },
    { div: '÷ 5', rule: 'Acaba en 0 ó 5', ex: 'Ej: 35, 140, 275', color: PALETTE.goldBright },
    { div: '÷ 9', rule: 'Suma de cifras = 9̇', ex: 'Ej: 729 → 7+2+9 = 18 (÷9)', color: PALETTE.crimson },
    { div: '÷ 10', rule: 'Acaba en 0', ex: 'Ej: 40, 120, 500', color: PALETTE.ivory },
  ];

  // Vertical tree trunk connecting all 5 rules
  const trunkX = 696;
  ctx.strokeStyle = PALETTE.goldDim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(trunkX, 294);
  ctx.lineTo(trunkX, 854);
  ctx.stroke();

  let rowY = 236;
  const cardH = 116;
  const rowGap = 24;

  for (let i = 0; i < rules.length; i++) {
    const r = rules[i];
    const cy = rowY + cardH * 0.5;

    // Tree branch connector
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(trunkX, cy);
    ctx.lineTo(trunkX + 26, cy);
    ctx.stroke();

    // Node circle on trunk
    ctx.fillStyle = r.color;
    ctx.beginPath();
    ctx.arc(trunkX, cy, 6, 0, Math.PI * 2);
    ctx.fill();

    // Rule card
    drawRoundRect(ctx, 724, rowY, 464, cardH, 10);
    ctx.fillStyle = PALETTE.panelBgAlt;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = r.color;
    ctx.stroke();

    // Divisor badge
    drawRoundRect(ctx, 742, rowY + 24, 96, 68, 8);
    ctx.fillStyle = 'rgba(240, 234, 214, 0.08)';
    ctx.fill();
    ctx.fillStyle = r.color;
    ctx.font = `700 32px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(r.div, 790, cy);

    // Description & example
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.ivory;
    ctx.font = `700 25px ${FONT_SANS}`;
    ctx.fillText(r.rule, 860, rowY + 42);

    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 20px ${FONT_MONO}`;
    ctx.fillText(r.ex, 860, rowY + 80);

    rowY += cardH + rowGap;
  }
}

// ============================================================================
// LEVEL 3: MATRIZ 2×2 DE SIGNOS (IZQ) + TERMÓMETRO -10..+10 (DER)
// ============================================================================

function drawLevel3Mural(ctx) {
  // LEFT: 2x2 Sign Rules Matrix
  drawPanel(ctx, 64, 152, 600, 804, {
    title: 'REGLA DE LOS SIGNOS  (× y ÷)',
    accent: PALETTE.goldBright,
  });

  const cells = [
    { row: 0, col: 0, expr: '( + ) × ( + )', res: '+', fill: PALETTE.emeraldSoft, color: PALETTE.emerald },
    { row: 0, col: 1, expr: '( + ) × ( − )', res: '−', fill: PALETTE.crimsonSoft, color: PALETTE.crimson },
    { row: 1, col: 0, expr: '( − ) × ( + )', res: '−', fill: PALETTE.crimsonSoft, color: PALETTE.crimson },
    { row: 1, col: 1, expr: '( − ) × ( − )', res: '+', fill: PALETTE.emeraldSoft, color: PALETTE.emerald },
  ];

  const mX = 104;
  const mY = 248;
  const cW = 248;
  const cH = 236;
  const cGap = 24;

  for (let i = 0; i < cells.length; i++) {
    const cell = cells[i];
    const x = mX + cell.col * (cW + cGap);
    const y = mY + cell.row * (cH + cGap);

    drawRoundRect(ctx, x, y, cW, cH, 12);
    ctx.fillStyle = cell.fill;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = cell.color;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.ivory;
    ctx.font = `700 28px ${FONT_MONO}`;
    ctx.fillText(cell.expr, x + cW * 0.5, y + 66);

    ctx.fillStyle = PALETTE.muted;
    ctx.font = `700 24px ${FONT_MONO}`;
    ctx.fillText('=', x + cW * 0.5, y + 112);

    ctx.fillStyle = cell.color;
    ctx.font = `700 76px ${FONT_MONO}`;
    ctx.fillText(cell.res, x + cW * 0.5, y + 178);
  }

  // Concise summary strip at bottom of left panel
  drawRoundRect(ctx, 104, 774, 520, 140, 10);
  ctx.fillStyle = PALETTE.panelBgAlt;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.goldDim;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.emerald;
  ctx.font = `700 24px ${FONT_SANS}`;
  ctx.fillText('Signos IGUALES  →  Resultado POSITIVO (+)', 364, 818);

  ctx.fillStyle = PALETTE.crimson;
  ctx.font = `700 24px ${FONT_SANS}`;
  ctx.fillText('Signos DISTINTOS  →  Resultado NEGATIVO (−)', 364, 864);

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `500 18px ${FONT_MONO}`;
  ctx.fillText('Válido tanto para multiplicar (×) como para dividir (÷)', 364, 898);

  // RIGHT: Vertical Thermometer (-10 to +10)
  drawPanel(ctx, 696, 152, 520, 804, {
    title: 'RECTA / TERMÓMETRO (−10 a +10)',
    accent: PALETTE.cyan,
  });

  const thermCx = 956;
  const topY = 248;
  const botY = 852;
  const zeroY = (topY + botY) * 0.5;
  const tubeW = 42;

  // Thermometer glass tube
  drawRoundRect(ctx, thermCx - tubeW * 0.5, topY - 14, tubeW, botY - topY + 28, 21);
  ctx.fillStyle = '#0c0e14';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.gold;
  ctx.stroke();

  // Warm positive half & cool negative half inside tube
  const posGrad = ctx.createLinearGradient(0, topY, 0, zeroY);
  posGrad.addColorStop(0, PALETTE.emerald);
  posGrad.addColorStop(1, PALETTE.gold);
  ctx.fillStyle = posGrad;
  ctx.fillRect(thermCx - 11, topY, 22, zeroY - topY);

  const negGrad = ctx.createLinearGradient(0, zeroY, 0, botY);
  negGrad.addColorStop(0, PALETTE.cyan);
  negGrad.addColorStop(1, PALETTE.crimson);
  ctx.fillStyle = negGrad;
  ctx.fillRect(thermCx - 11, zeroY, 22, botY - zeroY);

  // Bulb at base
  ctx.beginPath();
  ctx.arc(thermCx, botY + 34, 34, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.crimson;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.gold;
  ctx.stroke();

  // Graduated ticks from +10 down to -10
  const stepY = (botY - topY) / 20;
  for (let v = 10; v >= -10; v--) {
    const ty = zeroY - v * stepY;
    const isMajor = v % 5 === 0;
    const isZero = v === 0;
    const tickLen = isZero ? 36 : isMajor ? 26 : 14;

    ctx.strokeStyle = isZero ? PALETTE.goldBright : isMajor ? PALETTE.ivory : PALETTE.muted;
    ctx.lineWidth = isZero ? 3.5 : isMajor ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(thermCx + tubeW * 0.5 + 4, ty);
    ctx.lineTo(thermCx + tubeW * 0.5 + 4 + tickLen, ty);
    ctx.stroke();

    if (isMajor || v % 2 === 0) {
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isZero ? PALETTE.goldBright : v > 0 ? PALETTE.emerald : PALETTE.crimson;
      ctx.font = isMajor ? `700 22px ${FONT_MONO}` : `600 17px ${FONT_MONO}`;
      const label = v > 0 ? `+${v}` : String(v);
      ctx.fillText(label, thermCx + tubeW * 0.5 + 44, ty);
    }
  }

  // Upward arrow on right: "Sumar sube"
  drawArrow(ctx, 1118, 720, 1118, 340, { color: PALETTE.emerald, width: 6, headLen: 18 });
  ctx.save();
  ctx.translate(1162, 530);
  ctx.rotate(-Math.PI * 0.5);
  ctx.fillStyle = PALETTE.emerald;
  ctx.font = `700 24px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('SUMAR SUBE (+)', 0, 0);
  ctx.restore();

  // Downward arrow on left: "Restar baja"
  drawArrow(ctx, 818, 340, 818, 720, { color: PALETTE.crimson, width: 6, headLen: 18 });
  ctx.save();
  ctx.translate(772, 530);
  ctx.rotate(-Math.PI * 0.5);
  ctx.fillStyle = PALETTE.crimson;
  ctx.font = `700 24px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('RESTAR BAJA (−)', 0, 0);
  ctx.restore();
}

// ============================================================================
// LEVEL 4: CUADRADOS PERFECTOS 1²..15² (IZQ) + ESCALERA DE EXPONENTES (DER)
// ============================================================================

function drawLevel4Mural(ctx) {
  // LEFT: 1² to 15² Perfect Squares Grid
  drawPanel(ctx, 64, 152, 588, 804, {
    title: 'CUADRADOS PERFECTOS (1² a 15²)',
    accent: PALETTE.goldBright,
  });

  const gridX = 88;
  const gridY = 232;
  const cols = 3;
  const rows = 5;
  const cellW = 174;
  const cellH = 104;
  const gapX = 10;
  const gapY = 12;

  for (let n = 1; n <= 15; n++) {
    const idx = n - 1;
    const col = Math.floor(idx / rows);
    const row = idx % rows;
    const x = gridX + col * (cellW + gapX);
    const y = gridY + row * (cellH + gapY);
    const sq = n * n;
    const isHighlight = n === 12;

    drawRoundRect(ctx, x, y, cellW, cellH, 8);
    ctx.fillStyle = isHighlight ? PALETTE.amberSoft : PALETTE.panelBgAlt;
    ctx.fill();
    ctx.lineWidth = isHighlight ? 2.5 : 1.5;
    ctx.strokeStyle = isHighlight ? PALETTE.goldBright : PALETTE.gridLine;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.goldBright;
    ctx.font = `700 26px ${FONT_MONO}`;
    ctx.fillText(`${n}² = ${sq}`, x + cellW * 0.5, y + 36);

    ctx.fillStyle = PALETTE.cyan;
    ctx.font = `600 21px ${FONT_MONO}`;
    ctx.fillText(`√${sq} = ${n}`, x + cellW * 0.5, y + 74);
  }

  // Bidirectional inverse relation banner
  drawRoundRect(ctx, 88, 830, 540, 96, 10);
  ctx.fillStyle = 'rgba(197, 160, 89, 0.16)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.gold;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.ivory;
  ctx.font = `700 28px ${FONT_MONO}`;
  ctx.fillText('12² = 144   ↔   √144 = 12', 358, 864);

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 18px ${FONT_SANS}`;
  ctx.fillText('La raíz cuadrada es la operación inversa del cuadrado', 358, 902);

  // RIGHT: Visual Staircase of Exponent Laws
  drawPanel(ctx, 680, 152, 536, 804, {
    title: 'ESCALERA DE LEYES DE EXPONENTES',
    accent: PALETTE.cyan,
  });

  const steps = [
    {
      title: 'MULTIPLICAR (misma base)',
      formula: 'aᵐ · aⁿ = aᵐ⁺ⁿ',
      note: 'Se SUMAN los exponentes · 2³ · 2² = 2⁵',
      color: PALETTE.emerald,
      indent: 0,
    },
    {
      title: 'DIVIDIR (misma base)',
      formula: 'aᵐ ÷ aⁿ = aᵐ⁻ⁿ',
      note: 'Se RESTAN los exponentes · 3⁵ ÷ 3² = 3³',
      color: PALETTE.cyan,
      indent: 22,
    },
    {
      title: 'POTENCIA DE POTENCIA',
      formula: '(aᵐ)ⁿ = aᵐ·ⁿ',
      note: 'Se MULTIPLICAN · (2³)² = 2⁶',
      color: PALETTE.goldBright,
      indent: 44,
    },
    {
      title: 'EXPONENTES ESPECIALES',
      formula: 'a⁰ = 1   ·   (−a)² = +a²',
      note: 'Base negativa con exponente par → +',
      color: PALETTE.crimson,
      indent: 66,
    },
  ];

  let sy = 242;
  const sH = 148;
  const sGap = 24;

  for (let i = 0; i < steps.length; i++) {
    const st = steps[i];
    const sx = 708 + st.indent;
    const sw = 480 - st.indent;

    // Step riser line connecting stairs
    if (i > 0) {
      ctx.strokeStyle = PALETTE.goldDim;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sx - 12, sy - sGap);
      ctx.lineTo(sx - 12, sy + 24);
      ctx.lineTo(sx, sy + 24);
      ctx.stroke();
    }

    drawRoundRect(ctx, sx, sy, sw, sH, 10);
    ctx.fillStyle = PALETTE.panelBgAlt;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = st.color;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = st.color;
    ctx.font = `700 19px ${FONT_SANS}`;
    ctx.fillText(st.title, sx + 22, sy + 32);

    ctx.fillStyle = PALETTE.ivory;
    ctx.font = `700 32px ${FONT_MONO}`;
    ctx.fillText(st.formula, sx + 22, sy + 78);

    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 17px ${FONT_MONO}`;
    ctx.fillText(st.note, sx + 22, sy + 120);

    sy += sH + sGap;
  }
}

// ============================================================================
// LEVEL 5: MÉTODO DE LA MARIPOSA (IZQ) + MULT./DIV. DE FRACCIONES (DER)
// ============================================================================

function drawLevel5Mural(ctx) {
  // LEFT: Butterfly Method for Fraction Addition & Subtraction
  drawPanel(ctx, 64, 152, 590, 804, {
    title: 'SUMA Y RESTA · MÉTODO DE LA MARIPOSA',
    accent: PALETTE.goldBright,
  });

  const fx1 = 246;
  const fx2 = 474;
  const fMidX = (fx1 + fx2) * 0.5;
  const numY = 438;
  const barY = 484;
  const denY = 532;

  // Diagonal Wing 1 (Cyan): encloses a (top-left) and d (bottom-right)
  ctx.save();
  ctx.translate(fMidX, barY);
  ctx.rotate(Math.atan2(denY - numY, fx2 - fx1));
  ctx.beginPath();
  ctx.ellipse(0, 0, 178, 56, 0, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.cyanSoft;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = PALETTE.cyan;
  ctx.stroke();
  ctx.restore();

  // Diagonal Wing 2 (Gold): encloses b (bottom-left) and c (top-right)
  ctx.save();
  ctx.translate(fMidX, barY);
  ctx.rotate(-Math.atan2(denY - numY, fx2 - fx1));
  ctx.beginPath();
  ctx.ellipse(0, 0, 178, 56, 0, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.amberSoft;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = PALETTE.goldBright;
  ctx.stroke();
  ctx.restore();

  // Antennae curves above the wings
  drawCurvedArrow(ctx, fx1 + 14, numY - 46, fx1 - 12, 316, fx1 + 4, 290, {
    color: PALETTE.cyan,
    width: 3.5,
    headLen: 12,
  });
  drawCurvedArrow(ctx, fx2 - 14, numY - 46, fx2 + 12, 316, fx2 - 4, 290, {
    color: PALETTE.goldBright,
    width: 3.5,
    headLen: 12,
  });

  // Antenna product bubbles (a·d and b·c)
  for (const [bx, label, col] of [
    [fx1 - 6, 'a · d', PALETTE.cyan],
    [fx2 + 6, 'b · c', PALETTE.goldBright],
  ]) {
    drawRoundRect(ctx, bx - 64, 232, 128, 54, 12);
    ctx.fillStyle = PALETTE.panelBgAlt;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = col;
    ctx.stroke();

    ctx.fillStyle = col;
    ctx.font = `700 28px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx, 260);
  }

  // Operator between antennae
  ctx.fillStyle = PALETTE.ivory;
  ctx.font = `700 34px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('±', fMidX, 260);

  // Fractions a/b ± c/d
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 54px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText('a', fx1, numY);
  ctx.fillText('b', fx1, denY);
  ctx.fillText('c', fx2, numY);
  ctx.fillText('d', fx2, denY);
  ctx.fillStyle = PALETTE.goldBright;
  ctx.fillText('±', fMidX, barY);

  // Fraction bars
  ctx.strokeStyle = PALETTE.ivory;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(fx1 - 36, barY);
  ctx.lineTo(fx1 + 36, barY);
  ctx.moveTo(fx2 - 36, barY);
  ctx.lineTo(fx2 + 36, barY);
  ctx.stroke();

  // Bottom emerald arc connecting denominators b and d
  ctx.strokeStyle = PALETTE.emerald;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(fx1, denY + 42);
  ctx.quadraticCurveTo(fMidX, 680, fx2, denY + 42);
  ctx.stroke();

  drawRoundRect(ctx, fMidX - 70, 624, 140, 52, 12);
  ctx.fillStyle = PALETTE.panelBgAlt;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = PALETTE.emerald;
  ctx.stroke();
  ctx.fillStyle = PALETTE.emerald;
  ctx.font = `700 28px ${FONT_MONO}`;
  ctx.fillText('b · d', fMidX, 651);

  // Resulting formula box
  drawRoundRect(ctx, 108, 720, 502, 198, 12);
  ctx.fillStyle = PALETTE.panelBgAlt;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.goldDim;
  ctx.stroke();

  ctx.fillStyle = PALETTE.ivory;
  ctx.font = `700 32px ${FONT_MONO}`;
  ctx.fillText('a·d  ±  b·c', fMidX, 768);
  ctx.strokeStyle = PALETTE.ivory;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(fMidX - 120, 796);
  ctx.lineTo(fMidX + 120, 796);
  ctx.stroke();
  ctx.fillStyle = PALETTE.emerald;
  ctx.fillText('b · d', fMidX, 828);

  ctx.fillStyle = PALETTE.goldBright;
  ctx.font = `700 20px ${FONT_SANS}`;
  ctx.fillText('¡SIMPLIFICAR SIEMPRE A FRACCIÓN IRREDUCIBLE!', fMidX, 886);

  // RIGHT TOP: Multiplication (Parallel straight arrows)
  drawPanel(ctx, 686, 152, 530, 384, {
    title: 'MULTIPLICACIÓN · EN LÍNEA',
    accent: PALETTE.cyan,
  });

  const rx1 = 794;
  const rx2 = 958;
  const rx3 = 1122;
  const mNumY = 294;
  const mBarY = 344;
  const mDenY = 394;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 44px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText('a', rx1, mNumY);
  ctx.fillText('b', rx1, mDenY);
  ctx.fillText('c', rx2, mNumY);
  ctx.fillText('d', rx2, mDenY);
  ctx.fillStyle = PALETTE.cyan;
  ctx.fillText('×', (rx1 + rx2) * 0.5, mBarY);
  ctx.fillStyle = PALETTE.goldBright;
  ctx.fillText('=', (rx2 + rx3) * 0.5, mBarY);

  ctx.fillStyle = PALETTE.cyan;
  ctx.font = `700 34px ${FONT_MONO}`;
  ctx.fillText('a·c', rx3, mNumY);
  ctx.fillStyle = PALETTE.emerald;
  ctx.fillText('b·d', rx3, mDenY);

  ctx.strokeStyle = PALETTE.ivory;
  ctx.lineWidth = 4;
  for (const [bx, bw] of [
    [rx1, 30],
    [rx2, 30],
    [rx3, 44],
  ]) {
    ctx.beginPath();
    ctx.moveTo(bx - bw, mBarY);
    ctx.lineTo(bx + bw, mBarY);
    ctx.stroke();
  }

  // Parallel straight arrows
  drawArrow(ctx, rx1 + 26, mNumY, rx2 - 26, mNumY, { color: PALETTE.cyan, width: 4.5, headLen: 13 });
  drawArrow(ctx, rx1 + 26, mDenY, rx2 - 26, mDenY, { color: PALETTE.emerald, width: 4.5, headLen: 13 });

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 20px ${FONT_SANS}`;
  ctx.fillText('Numerador × Numerador  y  Denominador × Denominador', 951, 480);

  // RIGHT BOTTOM: Division (Crossed zig-zag / caramel arrows)
  drawPanel(ctx, 686, 568, 530, 388, {
    title: 'DIVISIÓN · EN CRUZ (CARAMELO)',
    accent: PALETTE.crimson,
  });

  const dNumY = 710;
  const dBarY = 762;
  const dDenY = 814;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 44px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText('a', rx1, dNumY);
  ctx.fillText('b', rx1, dDenY);
  ctx.fillText('c', rx2, dNumY);
  ctx.fillText('d', rx2, dDenY);
  ctx.fillStyle = PALETTE.crimson;
  ctx.fillText('÷', (rx1 + rx2) * 0.5, dBarY);
  ctx.fillStyle = PALETTE.goldBright;
  ctx.fillText('=', (rx2 + rx3) * 0.5, dBarY);

  ctx.fillStyle = PALETTE.goldBright;
  ctx.font = `700 34px ${FONT_MONO}`;
  ctx.fillText('a·d', rx3, dNumY);
  ctx.fillStyle = PALETTE.crimson;
  ctx.fillText('b·c', rx3, dDenY);

  ctx.strokeStyle = PALETTE.ivory;
  ctx.lineWidth = 4;
  for (const [bx, bw] of [
    [rx1, 30],
    [rx2, 30],
    [rx3, 44],
  ]) {
    ctx.beginPath();
    ctx.moveTo(bx - bw, dBarY);
    ctx.lineTo(bx + bw, dBarY);
    ctx.stroke();
  }

  // Criss-cross caramel zig-zag arrows (a -> d -> top result; b -> c -> bottom result)
  drawArrow(ctx, rx1 + 24, dNumY + 12, rx2 - 24, dDenY - 12, {
    color: PALETTE.goldBright,
    width: 4,
    headLen: 12,
  });
  drawArrow(ctx, rx2 + 24, dDenY - 12, rx3 - 38, dNumY + 14, {
    color: PALETTE.goldBright,
    width: 3.5,
    headLen: 12,
  });
  drawArrow(ctx, rx1 + 24, dDenY - 12, rx2 - 24, dNumY + 12, {
    color: PALETTE.crimson,
    width: 4,
    headLen: 12,
  });
  drawArrow(ctx, rx2 + 24, dNumY + 12, rx3 - 38, dDenY - 14, {
    color: PALETTE.crimson,
    width: 3.5,
    headLen: 12,
  });

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 20px ${FONT_SANS}`;
  ctx.fillText('Multiplica en cruz:  a·d arriba  y  b·c abajo', 951, 902);
}

// ============================================================================
// LEVEL 6: CUADRÍCULA 10×10 PORCENTAJES (IZQ) + REGLA DE 3 DIRECTA/INVERSA (DER)
// ============================================================================

function drawLevel6Mural(ctx) {
  // LEFT: 10x10 Shaded Percentage Grid
  drawPanel(ctx, 64, 152, 576, 804, {
    title: 'PORCENTAJES · CUADRÍCULA 10×10',
    accent: PALETTE.goldBright,
  });

  const gx = 132;
  const gy = 236;
  const sq = 44;

  // Color regions: 50% (rows 0-4 cyan), 25% (rows 5-9 cols 0-4 gold),
  // 20% (rows 5-8 cols 5-9 emerald), 5% remainder (row 9 cols 5-9 crimson)
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 10; c++) {
      let fill = 'rgba(240, 234, 214, 0.08)';
      if (r < 5) {
        fill = 'rgba(94, 196, 212, 0.42)'; // 50 cells = 50%
      } else if (c < 5) {
        fill = 'rgba(240, 205, 126, 0.42)'; // 25 cells = 25%
      } else if (r < 9) {
        fill = 'rgba(78, 201, 146, 0.42)'; // 20 cells = 20%
      } else {
        fill = 'rgba(222, 107, 120, 0.40)'; // 5 cells = 5%
      }
      ctx.fillStyle = fill;
      ctx.fillRect(gx + c * sq, gy + r * sq, sq, sq);
      ctx.strokeStyle = 'rgba(18, 19, 24, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(gx + c * sq, gy + r * sq, sq, sq);
    }
  }

  // Outer golden border around 10x10 grid + region labels
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.strokeRect(gx, gy, sq * 10, sq * 10);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.ivory;
  ctx.font = `700 32px ${FONT_MONO}`;
  ctx.fillText('50% = 1/2', gx + sq * 5, gy + sq * 2.5);
  ctx.font = `700 26px ${FONT_MONO}`;
  ctx.fillText('25%', gx + sq * 2.5, gy + sq * 7.1);
  ctx.font = `700 22px ${FONT_MONO}`;
  ctx.fillText('1/4', gx + sq * 2.5, gy + sq * 8.1);
  ctx.font = `700 26px ${FONT_MONO}`;
  ctx.fillText('20%', gx + sq * 7.5, gy + sq * 6.6);
  ctx.font = `700 22px ${FONT_MONO}`;
  ctx.fillText('1/5', gx + sq * 7.5, gy + sq * 7.6);

  // Quick equivalence chips below grid
  const eqs = [
    { label: '50% = 1/2', sub: '÷ 2', color: PALETTE.cyan },
    { label: '25% = 1/4', sub: '÷ 4', color: PALETTE.goldBright },
    { label: '20% = 1/5', sub: '÷ 5', color: PALETTE.emerald },
    { label: '10% = 1/10', sub: '÷ 10', color: PALETTE.crimson },
  ];

  for (let i = 0; i < eqs.length; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const ex = 104 + col * 256;
    const ey = 716 + row * 106;
    const eq = eqs[i];

    drawRoundRect(ctx, ex, ey, 240, 88, 10);
    ctx.fillStyle = PALETTE.panelBgAlt;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = eq.color;
    ctx.stroke();

    ctx.fillStyle = eq.color;
    ctx.font = `700 26px ${FONT_MONO}`;
    ctx.fillText(eq.label, ex + 120, ey + 34);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 18px ${FONT_MONO}`;
    ctx.fillText(`Dividir ${eq.sub}`, ex + 120, ey + 66);
  }

  // RIGHT TOP: Direct Rule of Three (X arrows)
  drawPanel(ctx, 672, 152, 544, 384, {
    title: 'REGLA DE TRES DIRECTA  (Más → Más)',
    accent: PALETTE.cyan,
  });

  const c1x = 804;
  const c2x = 1084;
  const r1y = 282;
  const r2y = 382;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 40px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText('A', c1x, r1y);
  ctx.fillText('B', c2x, r1y);
  ctx.fillText('C', c1x, r2y);
  ctx.fillStyle = PALETTE.goldBright;
  ctx.fillText('x', c2x, r2y);

  // Crossing X arrows
  drawArrow(ctx, c1x + 34, r1y + 10, c2x - 34, r2y - 10, { color: PALETTE.cyan, width: 4, headLen: 13 });
  drawArrow(ctx, c1x + 34, r2y - 10, c2x - 34, r1y + 10, { color: PALETTE.goldBright, width: 4, headLen: 13 });

  drawRoundRect(ctx, 760, 434, 368, 76, 10);
  ctx.fillStyle = PALETTE.panelBgAlt;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.cyan;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ivory;
  ctx.font = `700 30px ${FONT_MONO}`;
  ctx.fillText('x = (B · C) ÷ A', 944, 474);

  // RIGHT BOTTOM: Inverse Rule of Three (Parallel arrows)
  drawPanel(ctx, 672, 568, 544, 388, {
    title: 'REGLA DE TRES INVERSA  (Más → Menos)',
    accent: PALETTE.emerald,
  });

  const ir1y = 696;
  const ir2y = 796;

  ctx.font = `700 40px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText('A', c1x, ir1y);
  ctx.fillText('B', c2x, ir1y);
  ctx.fillText('C', c1x, ir2y);
  ctx.fillStyle = PALETTE.goldBright;
  ctx.fillText('x', c2x, ir2y);

  // Parallel horizontal arrows
  drawArrow(ctx, c1x + 38, ir1y, c2x - 38, ir1y, { color: PALETTE.emerald, width: 4.5, headLen: 14 });
  drawArrow(ctx, c1x + 38, ir2y, c2x - 38, ir2y, { color: PALETTE.crimson, width: 4.5, headLen: 14 });

  drawRoundRect(ctx, 760, 848, 368, 76, 10);
  ctx.fillStyle = PALETTE.panelBgAlt;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.emerald;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ivory;
  ctx.font = `700 30px ${FONT_MONO}`;
  ctx.fillText('x = (A · B) ÷ C', 944, 888);
}

// ============================================================================
// LEVEL 7: BALANZA EN EQUILIBRIO Y TRANSPOSICIÓN DE TÉRMINOS
// ============================================================================

function drawLevel7Mural(ctx) {
  drawPanel(ctx, 64, 152, 1152, 804, {
    title: 'BALANZA DE EQUILIBRIO Y TRANSPOSICIÓN DE TÉRMINOS',
    accent: PALETTE.goldBright,
  });

  const cx = MURAL_WIDTH * 0.5;
  const beamY = 468;
  const panLeftX = cx - 320;
  const panRightX = cx + 320;
  const panY = 660;

  // Curved bidirectional transposition arcs above the central "=" axis
  drawCurvedArrow(ctx, cx - 260, 386, cx, 210, cx + 260, 386, {
    color: PALETTE.cyan,
    width: 5,
    headLen: 16,
    bothEnds: true,
  });

  drawRoundRect(ctx, cx - 150, 232, 300, 56, 10);
  ctx.fillStyle = '#0e1722';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = PALETTE.cyan;
  ctx.stroke();
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = `700 30px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('+   ↔   −', cx, 261);

  drawCurvedArrow(ctx, cx - 190, 412, cx, 302, cx + 190, 412, {
    color: PALETTE.emerald,
    width: 5,
    headLen: 16,
    bothEnds: true,
  });

  drawRoundRect(ctx, cx - 150, 326, 300, 56, 10);
  ctx.fillStyle = '#0f1e1a';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = PALETTE.emerald;
  ctx.stroke();
  ctx.fillStyle = PALETTE.emerald;
  ctx.font = `700 30px ${FONT_MONO}`;
  ctx.fillText('×   ↔   ÷', cx, 355);

  // Scale pedestal & central gothic pillar
  ctx.fillStyle = '#25211a';
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 120, 770);
  ctx.lineTo(cx + 120, 770);
  ctx.lineTo(cx + 84, 730);
  ctx.lineTo(cx - 84, 730);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#1e1c24';
  ctx.fillRect(cx - 18, beamY, 36, 262);
  ctx.strokeRect(cx - 18, beamY, 36, 262);

  // Horizontal balanced beam
  ctx.fillStyle = PALETTE.gold;
  drawRoundRect(ctx, panLeftX - 24, beamY - 10, panRightX - panLeftX + 48, 20, 8);
  ctx.fill();

  // Central "=" medallion on the fulcrum
  ctx.beginPath();
  ctx.arc(cx, beamY, 44, 0, Math.PI * 2);
  ctx.fillStyle = '#16131c';
  ctx.fill();
  ctx.lineWidth = 4.5;
  ctx.strokeStyle = PALETTE.goldBright;
  ctx.stroke();

  ctx.fillStyle = PALETTE.goldBright;
  ctx.font = `700 54px ${FONT_MONO}`;
  ctx.fillText('=', cx, beamY + 2);

  // Chains and balanced pans on left & right
  const pans = [
    { x: panLeftX, expr: '3(x − 2)', sub: '1.er MIEMBRO', color: PALETTE.cyan },
    { x: panRightX, expr: 'x + 8', sub: '2.º MIEMBRO', color: PALETTE.goldBright },
  ];

  for (let i = 0; i < pans.length; i++) {
    const p = pans[i];
    // Suspension chains
    ctx.strokeStyle = PALETTE.muted;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, beamY + 10);
    ctx.lineTo(p.x - 105, panY);
    ctx.moveTo(p.x, beamY + 10);
    ctx.lineTo(p.x + 105, panY);
    ctx.stroke();

    // Pan dish
    ctx.beginPath();
    ctx.moveTo(p.x - 122, panY);
    ctx.lineTo(p.x + 122, panY);
    ctx.quadraticCurveTo(p.x, panY + 46, p.x - 122, panY);
    ctx.closePath();
    ctx.fillStyle = '#2c2519';
    ctx.fill();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = PALETTE.gold;
    ctx.stroke();

    // Weight block resting on pan
    drawRoundRect(ctx, p.x - 104, panY - 82, 208, 76, 10);
    ctx.fillStyle = PALETTE.panelBgAlt;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = p.color;
    ctx.stroke();

    ctx.fillStyle = PALETTE.ivory;
    ctx.font = `700 34px ${FONT_MONO}`;
    ctx.fillText(p.expr, p.x, panY - 44);

    ctx.fillStyle = p.color;
    ctx.font = `700 18px ${FONT_MONO}`;
    ctx.fillText(p.sub, p.x, panY + 52);
  }

  // Bottom 3-step strategy bar
  const steps = [
    '1. Quita paréntesis',
    '2. Transpón términos (x a un lado, números al otro)',
    '3. Despeja x dividiendo',
  ];
  drawRoundRect(ctx, 104, 818, 1072, 100, 10);
  ctx.fillStyle = PALETTE.panelBgAlt;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.goldDim;
  ctx.stroke();

  ctx.fillStyle = PALETTE.goldBright;
  ctx.font = `700 22px ${FONT_SANS}`;
  ctx.fillText('LO QUE HACES EN UN PLATILLO, HAZLO EN EL OTRO PARA MANTENER EL EQUILIBRIO', cx, 850);

  ctx.fillStyle = PALETTE.ivory;
  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillText(steps.join('   →   '), cx, 892);
}

// ============================================================================
// LEVEL 8: FÓRMULA CUADRÁTICA (ARRIBA) + SEMÁFORO DISCRIMINANTE E INCOMPLETAS (ABAJO)
// ============================================================================

function drawLevel8Mural(ctx) {
  // TOP: Color-coded Quadratic Formula (a=cyan, b=gold, c=crimson)
  drawPanel(ctx, 64, 152, 1152, 356, {
    title: 'FÓRMULA GENERAL DE 2.º GRADO',
    accent: PALETTE.goldBright,
  });

  // Color-coded standard equation: a x² + b x + c = 0
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const eqSegments = [
    { t: 'a', c: PALETTE.cyan },
    { t: 'x²  +  ', c: PALETTE.ivory },
    { t: 'b', c: PALETTE.goldBright },
    { t: 'x  +  ', c: PALETTE.ivory },
    { t: 'c', c: PALETTE.crimson },
    { t: '  =  0', c: PALETTE.ivory },
  ];
  ctx.font = `700 42px ${FONT_MONO}`;
  let eqW = 0;
  for (const s of eqSegments) eqW += ctx.measureText(s.t).width;
  let curX = MURAL_WIDTH * 0.5 - eqW * 0.5;
  for (const s of eqSegments) {
    ctx.fillStyle = s.c;
    ctx.fillText(s.t, curX, 250);
    curX += ctx.measureText(s.t).width;
  }

  // Formula box: x = (-b ± √(b² - 4ac)) / 2a
  const fx = 340;
  const barY = 398;
  ctx.font = `700 50px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText('x  =', fx, barY);

  // Fraction bar
  const numStartX = fx + 150;
  const barW = 470;
  ctx.strokeStyle = PALETTE.ivory;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(numStartX, barY);
  ctx.lineTo(numStartX + barW, barY);
  ctx.stroke();

  // Numerator segments: -b ± √(b² - 4ac)
  const numY = barY - 46;
  ctx.font = `700 46px ${FONT_MONO}`;
  const numSegs = [
    { t: '−', c: PALETTE.ivory },
    { t: 'b', c: PALETTE.goldBright },
    { t: '  ±  ', c: PALETTE.ivory },
  ];
  let nx = numStartX + 14;
  for (const s of numSegs) {
    ctx.fillStyle = s.c;
    ctx.fillText(s.t, nx, numY);
    nx += ctx.measureText(s.t).width;
  }

  // Crisp radical sign + overbar around b² - 4ac
  const radX = nx;
  ctx.strokeStyle = PALETTE.ivory;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(radX, numY + 6);
  ctx.lineTo(radX + 10, numY + 22);
  ctx.lineTo(radX + 26, numY - 28);
  ctx.lineTo(radX + 276, numY - 28);
  ctx.stroke();

  let rx = radX + 34;
  const radSegs = [
    { t: 'b', c: PALETTE.goldBright },
    { t: '² − 4', c: PALETTE.ivory },
    { t: 'a', c: PALETTE.cyan },
    { t: 'c', c: PALETTE.crimson },
  ];
  for (const s of radSegs) {
    ctx.fillStyle = s.c;
    ctx.fillText(s.t, rx, numY + 2);
    rx += ctx.measureText(s.t).width;
  }

  // Denominator: 2a
  const denY = barY + 46;
  const denCenter = numStartX + barW * 0.5;
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText('2', denCenter - 28, denY);
  ctx.fillStyle = PALETTE.cyan;
  ctx.fillText('a', denCenter + 2, denY);

  // BOTTOM LEFT: Discriminant Traffic Light ("Semáforo del Discriminante")
  drawPanel(ctx, 64, 536, 616, 420, {
    title: 'SEMÁFORO DEL DISCRIMINANTE   Δ = b² − 4ac',
    accent: PALETTE.emerald,
  });

  // Traffic light housing on left
  drawRoundRect(ctx, 102, 620, 92, 296, 18);
  ctx.fillStyle = '#0a0b10';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.goldDim;
  ctx.stroke();

  const lights = [
    { y: 676, color: PALETTE.emerald, cond: 'Δ > 0', desc: '2 soluciones reales distintas' },
    { y: 768, color: PALETTE.goldBright, cond: 'Δ = 0', desc: '1 solución real doble' },
    { y: 860, color: PALETTE.crimson, cond: 'Δ < 0', desc: '0 soluciones reales' },
  ];

  for (let i = 0; i < lights.length; i++) {
    const lt = lights[i];
    // Glowing circle lens
    ctx.save();
    ctx.shadowColor = lt.color;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.arc(148, lt.y, 26, 0, Math.PI * 2);
    ctx.fillStyle = lt.color;
    ctx.fill();
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = lt.color;
    ctx.font = `700 30px ${FONT_MONO}`;
    ctx.fillText(lt.cond, 224, lt.y);

    ctx.fillStyle = PALETTE.ivory;
    ctx.font = `600 23px ${FONT_SANS}`;
    ctx.fillText(lt.desc, 344, lt.y);
  }

  // BOTTOM RIGHT: Shortcuts for Incomplete Quadratics (b = 0 and c = 0)
  drawPanel(ctx, 708, 536, 508, 420, {
    title: 'ATAJOS · ECUACIONES INCOMPLETAS',
    accent: PALETTE.cyan,
  });

  // Case b = 0
  drawRoundRect(ctx, 738, 620, 448, 136, 10);
  ctx.fillStyle = PALETTE.panelBgAlt;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.goldBright;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.goldBright;
  ctx.font = `700 22px ${FONT_MONO}`;
  ctx.fillText('Si b = 0  →  ax² + c = 0', 762, 658);
  ctx.fillStyle = PALETTE.ivory;
  ctx.font = `700 28px ${FONT_MONO}`;
  ctx.fillText('x = ± √(−c / a)', 762, 712);

  // Case c = 0
  drawRoundRect(ctx, 738, 780, 448, 146, 10);
  ctx.fillStyle = PALETTE.panelBgAlt;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.crimson;
  ctx.stroke();

  ctx.fillStyle = PALETTE.crimson;
  ctx.font = `700 22px ${FONT_MONO}`;
  ctx.fillText('Si c = 0  →  ax² + bx = 0', 762, 816);
  ctx.fillStyle = PALETTE.ivory;
  ctx.font = `700 25px ${FONT_MONO}`;
  ctx.fillText('Factor común:  x(ax + b) = 0', 762, 860);
  ctx.fillStyle = PALETTE.emerald;
  ctx.font = `700 23px ${FONT_MONO}`;
  ctx.fillText('x₁ = 0    y    x₂ = −b / a', 762, 900);
}

// ============================================================================
// LEVEL 9: PLANO CARTESIANO (IZQ) + REDUCCIÓN Y SUSTITUCIÓN (DER)
// ============================================================================

function drawLevel9Mural(ctx) {
  // LEFT: Cartesian Plane with two intersecting lines
  drawPanel(ctx, 64, 152, 576, 804, {
    title: 'INTERPRETACIÓN GRÁFICA · PUNTO DE CORTE',
    accent: PALETTE.emerald,
  });

  const ox = 290;
  const oy = 636;
  const unit = 56;
  const minX = -3;
  const maxX = 5;
  const minY = -4;
  const maxY = 6;

  // Grid lines
  ctx.strokeStyle = PALETTE.gridLine;
  ctx.lineWidth = 1.4;
  for (let gx = minX; gx <= maxX; gx++) {
    const px = ox + gx * unit;
    ctx.beginPath();
    ctx.moveTo(px, oy - maxY * unit);
    ctx.lineTo(px, oy - minY * unit);
    ctx.stroke();
  }
  for (let gy = minY; gy <= maxY; gy++) {
    const py = oy - gy * unit;
    ctx.beginPath();
    ctx.moveTo(ox + minX * unit, py);
    ctx.lineTo(ox + maxX * unit, py);
    ctx.stroke();
  }

  // X and Y axes
  drawArrow(ctx, ox + minX * unit - 10, oy, ox + maxX * unit + 18, oy, {
    color: PALETTE.ivory,
    width: 3,
    headLen: 12,
  });
  drawArrow(ctx, ox, oy - minY * unit + 10, ox, oy - maxY * unit - 18, {
    color: PALETTE.ivory,
    width: 3,
    headLen: 12,
  });

  ctx.fillStyle = PALETTE.ivory;
  ctx.font = `700 22px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('X', ox + maxX * unit + 28, oy + 4);
  ctx.fillText('Y', ox - 20, oy - maxY * unit - 12);

  // Line 1 (Cyan): x + y = 5  (passes through (0,5) and (5,0))
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(ox + -0.6 * unit, oy - 5.6 * unit);
  ctx.lineTo(ox + 5.0 * unit, oy - 0.0 * unit);
  ctx.stroke();

  // Line 2 (Gold): x - y = 1  (passes through (0,-1) and (5,4))
  ctx.strokeStyle = PALETTE.goldBright;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(ox + -2.2 * unit, oy - -3.2 * unit);
  ctx.lineTo(ox + 5.0 * unit, oy - 4.0 * unit);
  ctx.stroke();

  // Intersection solution point (3, 2)
  const sx = ox + 3 * unit;
  const sy = oy - 2 * unit;

  // Dashed projection lines to axes
  ctx.save();
  ctx.setLineDash([7, 6]);
  ctx.strokeStyle = PALETTE.emerald;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(sx, oy);
  ctx.moveTo(sx, sy);
  ctx.lineTo(ox, sy);
  ctx.stroke();
  ctx.restore();

  // Highlighted intersection dot
  ctx.save();
  ctx.shadowColor = PALETTE.emerald;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(sx, sy, 11, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.emerald;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.ivory;
  ctx.stroke();
  ctx.restore();

  // Solution callout & line labels
  ctx.fillStyle = PALETTE.emerald;
  ctx.font = `700 24px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.fillText('Solución (3, 2)', sx + 18, sy - 24);

  ctx.fillStyle = PALETTE.cyan;
  ctx.font = `700 22px ${FONT_MONO}`;
  ctx.fillText('x + y = 5', ox + 18, oy - 4.7 * unit);

  ctx.fillStyle = PALETTE.goldBright;
  ctx.fillText('x − y = 1', ox - 148, oy + 2.4 * unit);

  // Axis coordinates for (3,2)
  ctx.fillStyle = PALETTE.emerald;
  ctx.font = `700 20px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('3', sx, oy + 24);
  ctx.fillText('2', ox - 22, sy);

  // RIGHT TOP: Reduction Method (vertical strike-through)
  drawPanel(ctx, 672, 152, 544, 384, {
    title: 'MÉTODO DE REDUCCIÓN',
    accent: PALETTE.crimson,
  });

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `700 34px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText('  2x  +  y  =  7', 762, 268);
  ctx.fillText('+  x  −  y  =  2', 762, 326);

  // Crimson diagonal strike-through cancelling +y and -y
  ctx.strokeStyle = PALETTE.crimson;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(894, 248);
  ctx.lineTo(980, 344);
  ctx.moveTo(980, 248);
  ctx.lineTo(894, 344);
  ctx.stroke();

  // Horizontal sum bar
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(754, 360);
  ctx.lineTo(1124, 360);
  ctx.stroke();

  ctx.fillStyle = PALETTE.emerald;
  ctx.font = `700 34px ${FONT_MONO}`;
  ctx.fillText('  3x        =  9   ⇒   x = 3', 754, 412);

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 20px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('Suma las ecuaciones para tachar una incógnita opuesta', 944, 488);

  // RIGHT BOTTOM: Substitution Method (curved arrow from isolated variable)
  drawPanel(ctx, 672, 568, 544, 388, {
    title: 'MÉTODO DE SUSTITUCIÓN',
    accent: PALETTE.cyan,
  });

  // Step 1: Isolate y
  drawRoundRect(ctx, 728, 650, 224, 62, 8);
  ctx.fillStyle = PALETTE.amberSoft;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = PALETTE.goldBright;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.goldBright;
  ctx.font = `700 30px ${FONT_MONO}`;
  ctx.fillText('y = 5 − x', 840, 682);

  // Target equation with highlighted y slot
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ivory;
  ctx.font = `700 30px ${FONT_MONO}`;
  ctx.fillText('2x +', 734, 804);

  drawRoundRect(ctx, 824, 774, 152, 56, 8);
  ctx.fillStyle = PALETTE.cyanSoft;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = PALETTE.cyan;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.cyan;
  ctx.fillText('(5 − x)', 900, 804);

  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText('= 8', 990, 804);

  // Curved substitution arrow from (5 - x) down into the second equation
  drawCurvedArrow(ctx, 900, 714, 962, 742, 916, 772, {
    color: PALETTE.cyan,
    width: 4.5,
    headLen: 13,
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.emerald;
  ctx.font = `700 28px ${FONT_MONO}`;
  ctx.fillText('x + 5 = 8   ⇒   x = 3', 944, 886);
}

// ============================================================================
// LEVEL 10: TRÍPTICO 4.º ESO (PITÁGORAS | TRIGONOMETRÍA √n/2 | LOGARITMOS)
// ============================================================================

function drawLevel10Mural(ctx) {
  const colW = 368;
  const colGap = 24;
  const col1X = 64;
  const col2X = col1X + colW + colGap;
  const col3X = col2X + colW + colGap;

  // --- COLUMN 1: PITÁGORAS (3-4-5 right triangle with 3 geometric squares) ---
  drawPanel(ctx, col1X, 152, colW, 804, {
    title: 'PITÁGORAS',
    accent: PALETTE.goldBright,
  });

  // Right triangle vertices: C(right angle)=(186, 512), A(top)=(186, 404), B(right)=(330, 512)
  // Scale: 1 unit = 36px -> a = 3 (108px vertical), b = 4 (144px horizontal), c = 5 (180px hyp)
  const u = 32;
  const rX = col1X + 128; // right angle X
  const rY = 532;         // right angle Y
  const aLen = 3 * u;     // 96px
  const bLen = 4 * u;     // 128px

  // Square on leg a (left, 3x3 Cyan)
  ctx.fillStyle = PALETTE.cyanSoft;
  ctx.fillRect(rX - aLen, rY - aLen, aLen, aLen);
  ctx.strokeStyle = PALETTE.cyan;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(rX - aLen, rY - aLen, aLen, aLen);
  ctx.strokeStyle = 'rgba(94, 196, 212, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(rX - aLen + i * u, rY - aLen);
    ctx.lineTo(rX - aLen + i * u, rY);
    ctx.moveTo(rX - aLen, rY - aLen + i * u);
    ctx.lineTo(rX, rY - aLen + i * u);
    ctx.stroke();
  }

  // Square on leg b (bottom, 4x4 Gold)
  ctx.fillStyle = PALETTE.amberSoft;
  ctx.fillRect(rX, rY, bLen, bLen);
  ctx.strokeStyle = PALETTE.goldBright;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(rX, rY, bLen, bLen);
  ctx.strokeStyle = 'rgba(240, 205, 126, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(rX + i * u, rY);
    ctx.lineTo(rX + i * u, rY + bLen);
    ctx.moveTo(rX, rY + i * u);
    ctx.lineTo(rX + bLen, rY + i * u);
    ctx.stroke();
  }

  // Square on hypotenuse c (5x5 Emerald rotated outward along (rX, rY-aLen) -> (rX+bLen, rY))
  const hx1 = rX;
  const hy1 = rY - aLen;
  const hx2 = rX + bLen;
  const hy2 = rY;
  const hypAngle = Math.atan2(hy2 - hy1, hx2 - hx1);
  const cLen = 5 * u;

  ctx.save();
  ctx.translate(hx1, hy1);
  ctx.rotate(hypAngle);
  ctx.fillStyle = PALETTE.emeraldSoft;
  ctx.fillRect(0, -cLen, cLen, cLen);
  ctx.strokeStyle = PALETTE.emerald;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(0, -cLen, cLen, cLen);
  ctx.strokeStyle = 'rgba(78, 201, 146, 0.35)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(i * u, -cLen);
    ctx.lineTo(i * u, 0);
    ctx.moveTo(0, -i * u);
    ctx.lineTo(cLen, -i * u);
    ctx.stroke();
  }
  ctx.fillStyle = PALETTE.emerald;
  ctx.font = `700 22px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('c² = 25', cLen * 0.5, -cLen * 0.5);
  ctx.restore();

  // Right triangle outline & 90-degree corner marker
  ctx.beginPath();
  ctx.moveTo(rX, rY);
  ctx.lineTo(hx1, hy1);
  ctx.lineTo(hx2, hy2);
  ctx.closePath();
  ctx.fillStyle = 'rgba(18, 20, 28, 0.85)';
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = PALETTE.ivory;
  ctx.stroke();

  ctx.strokeStyle = PALETTE.goldBright;
  ctx.lineWidth = 2;
  ctx.strokeRect(rX, rY - 16, 16, 16);

  // Labels inside a² and b²
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = `700 21px ${FONT_MONO}`;
  ctx.fillText('a²=9', rX - aLen * 0.5, rY - aLen * 0.5);

  ctx.fillStyle = PALETTE.goldBright;
  ctx.fillText('b² = 16', rX + bLen * 0.5, rY + bLen * 0.5);

  // Formula & triples summary
  const c1Mid = col1X + colW * 0.5;
  drawRoundRect(ctx, col1X + 24, 710, colW - 48, 210, 10);
  ctx.fillStyle = PALETTE.panelBgAlt;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.goldDim;
  ctx.stroke();

  ctx.fillStyle = PALETTE.ivory;
  ctx.font = `700 32px ${FONT_MONO}`;
  ctx.fillText('a² + b² = c²', c1Mid, 756);

  ctx.fillStyle = PALETTE.emerald;
  ctx.font = `700 22px ${FONT_MONO}`;
  ctx.fillText('9 + 16 = 25', c1Mid, 800);

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 18px ${FONT_MONO}`;
  ctx.fillText('TERNAS CLAVE:', c1Mid, 846);
  ctx.fillStyle = PALETTE.goldBright;
  ctx.font = `700 19px ${FONT_MONO}`;
  ctx.fillText('3-4-5 · 5-12-13 · 8-15-17', c1Mid, 882);

  // --- COLUMN 2: TRIGONOMETRÍA (Tabla √n / 2 para 0°, 30°, 45°, 60°, 90°) ---
  drawPanel(ctx, col2X, 152, colW, 804, {
    title: 'TRIGONOMETRÍA · √n / 2',
    accent: PALETTE.cyan,
  });

  const c2Mid = col2X + colW * 0.5;
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 19px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('Ángulos notables (regla √n / 2)', c2Mid, 240);

  const tx = col2X + 18;
  const ty = 274;
  const tCols = [72, 130, 130]; // Angle | sin | cos
  const tRowH = 82;
  const trigRows = [
    { ang: '0°', sin: '√0/2 = 0', cos: '√4/2 = 1' },
    { ang: '30°', sin: '√1/2 = 1/2', cos: '√3/2' },
    { ang: '45°', sin: '√2/2', cos: '√2/2' },
    { ang: '60°', sin: '√3/2', cos: '√1/2 = 1/2' },
    { ang: '90°', sin: '√4/2 = 1', cos: '√0/2 = 0' },
  ];

  // Header row
  const headers = ['α', 'sin(α)', 'cos(α)'];
  let hx = tx;
  for (let c = 0; c < 3; c++) {
    ctx.fillStyle = '#1e2436';
    ctx.fillRect(hx, ty, tCols[c], 56);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.strokeRect(hx, ty, tCols[c], 56);

    ctx.fillStyle = c === 1 ? PALETTE.cyan : c === 2 ? PALETTE.goldBright : PALETTE.ivory;
    ctx.font = `700 22px ${FONT_MONO}`;
    ctx.fillText(headers[c], hx + tCols[c] * 0.5, ty + 29);
    hx += tCols[c];
  }

  for (let r = 0; r < trigRows.length; r++) {
    const row = trigRows[r];
    const ry = ty + 56 + r * tRowH;
    const vals = [row.ang, row.sin, row.cos];
    let rx = tx;
    for (let c = 0; c < 3; c++) {
      ctx.fillStyle = r % 2 === 0 ? '#141722' : '#10121b';
      ctx.fillRect(rx, ry, tCols[c], tRowH);
      ctx.strokeStyle = PALETTE.gridLine;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(rx, ry, tCols[c], tRowH);

      ctx.fillStyle = c === 0 ? PALETTE.goldBright : c === 1 ? PALETTE.cyan : PALETTE.ivory;
      ctx.font = c === 0 ? `700 22px ${FONT_MONO}` : `600 18px ${FONT_MONO}`;
      ctx.fillText(vals[c], rx + tCols[c] * 0.5, ry + tRowH * 0.52);
      rx += tCols[c];
    }
  }

  // Highlighted tan(45°) & quick key values card
  drawRoundRect(ctx, col2X + 22, 766, colW - 44, 154, 10);
  ctx.fillStyle = PALETTE.panelBgAlt;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.cyan;
  ctx.stroke();

  ctx.fillStyle = PALETTE.emerald;
  ctx.font = `700 24px ${FONT_MONO}`;
  ctx.fillText('tan(45°) = 1', c2Mid, 804);

  ctx.fillStyle = PALETTE.ivory;
  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillText('sin(30°) = cos(60°) = 1/2', c2Mid, 848);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `600 19px ${FONT_MONO}`;
  ctx.fillText('tan(α) = sin(α) / cos(α)', c2Mid, 888);

  // --- COLUMN 3: LOGARITMOS (Bucle circular log_b(a) = c <=> b^c = a) ---
  drawPanel(ctx, col3X, 152, colW, 804, {
    title: 'LOGARITMOS',
    accent: PALETTE.emerald,
  });

  const c3Mid = col3X + colW * 0.5;

  // Main definition equation with large color-coded base (b), argument (a), exponent (c)
  const logY = 368;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  ctx.fillStyle = PALETTE.ivory;
  ctx.font = `700 40px ${FONT_MONO}`;
  ctx.fillText('log', col3X + 86, logY);

  // Subscript base b (Cyan)
  const bX = col3X + 136;
  const bY = logY + 22;
  ctx.fillStyle = PALETTE.cyan;
  ctx.font = `700 34px ${FONT_MONO}`;
  ctx.fillText('b', bX, bY);

  // Argument (a) (Emerald)
  const aX = col3X + 186;
  ctx.fillStyle = PALETTE.ivory;
  ctx.font = `700 40px ${FONT_MONO}`;
  ctx.fillText('(', aX - 24, logY);
  ctx.fillStyle = PALETTE.emerald;
  ctx.fillText('a', aX, logY);
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(')', aX + 24, logY);

  ctx.fillText('=', col3X + 246, logY);

  // Result exponent c (Gold)
  const cX = col3X + 296;
  ctx.fillStyle = PALETTE.goldBright;
  ctx.font = `700 44px ${FONT_MONO}`;
  ctx.fillText('c', cX, logY);

  // Circular loop arrow 1: from base b sweeping underneath to exponent c ("elevado a c")
  drawCurvedArrow(ctx, bX + 8, bY + 26, col3X + 228, logY + 128, cX + 2, logY + 34, {
    color: PALETTE.cyan,
    width: 4.5,
    headLen: 14,
  });

  // Circular loop arrow 2: from exponent c arching overhead back to argument a ("es igual a")
  drawCurvedArrow(ctx, cX - 2, logY - 34, col3X + 244, logY - 118, aX + 2, logY - 34, {
    color: PALETTE.goldBright,
    width: 4.5,
    headLen: 14,
  });

  ctx.fillStyle = PALETTE.cyan;
  ctx.font = `700 18px ${FONT_SANS}`;
  ctx.fillText('1. Base elevada a c', c3Mid, logY + 108);
  ctx.fillStyle = PALETTE.goldBright;
  ctx.fillText('2. Da como resultado a', c3Mid, logY - 98);

  // Equivalence badge: b^c = a
  drawRoundRect(ctx, col3X + 44, 524, colW - 88, 92, 12);
  ctx.fillStyle = PALETTE.emeraldSoft;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = PALETTE.emerald;
  ctx.stroke();

  ctx.fillStyle = PALETTE.muted;
  ctx.font = `700 18px ${FONT_MONO}`;
  ctx.fillText('EQUIVALENCIA', c3Mid, 548);

  ctx.font = `700 38px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.cyan;
  ctx.fillText('b', c3Mid - 56, 586);
  ctx.fillStyle = PALETTE.goldBright;
  ctx.font = `700 28px ${FONT_MONO}`;
  ctx.fillText('c', c3Mid - 34, 570);
  ctx.fillStyle = PALETTE.ivory;
  ctx.font = `700 38px ${FONT_MONO}`;
  ctx.fillText('=', c3Mid + 4, 586);
  ctx.fillStyle = PALETTE.emerald;
  ctx.fillText('a', c3Mid + 50, 586);

  // Concrete examples box
  drawRoundRect(ctx, col3X + 24, 650, colW - 48, 270, 10);
  ctx.fillStyle = PALETTE.panelBgAlt;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.goldDim;
  ctx.stroke();

  ctx.fillStyle = PALETTE.goldBright;
  ctx.font = `700 20px ${FONT_SANS}`;
  ctx.fillText('EJEMPLOS EXACTOS', c3Mid, 686);

  const logExamples = [
    { eq: 'log₂(32) = 5', why: 'porque 2⁵ = 32' },
    { eq: 'log₃(81) = 4', why: 'porque 3⁴ = 81' },
    { eq: 'log₁₀(1000) = 3', why: 'porque 10³ = 1000' },
  ];

  let ly = 736;
  for (let i = 0; i < logExamples.length; i++) {
    ctx.fillStyle = PALETTE.ivory;
    ctx.font = `700 22px ${FONT_MONO}`;
    ctx.fillText(logExamples[i].eq, c3Mid, ly);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 17px ${FONT_MONO}`;
    ctx.fillText(logExamples[i].why, c3Mid, ly + 26);
    ly += 66;
  }
}

// ============================================================================
// PUBLIC EXPORTED MURAL TEXTURE FACTORY
// ============================================================================

/**
 * Generates a crisp high-resolution (1280x1024) Canvas 2D educational mural
 * as a THREE.CanvasTexture for any ESO curriculum level (1 to 10).
 *
 * @param {number} topicLevel - Level from 1 to 10
 * @param {object} [options] - Optional anisotropy and review badge metadata
 * @returns {THREE.CanvasTexture}
 */
export function createMathMuralTexture(topicLevel, options = {}) {
  const level = Math.min(10, Math.max(1, Math.floor(Number(topicLevel) || 1)));
  const anisotropy = Number.isFinite(options.anisotropy) ? options.anisotropy : 8;

  const canvas = document.createElement('canvas');
  canvas.width = MURAL_WIDTH;
  canvas.height = MURAL_HEIGHT;
  const ctx = canvas.getContext('2d');

  drawGothicSlateFrame(ctx, level, options);

  switch (level) {
    case 1:
      drawLevel1Mural(ctx);
      break;
    case 2:
      drawLevel2Mural(ctx);
      break;
    case 3:
      drawLevel3Mural(ctx);
      break;
    case 4:
      drawLevel4Mural(ctx);
      break;
    case 5:
      drawLevel5Mural(ctx);
      break;
    case 6:
      drawLevel6Mural(ctx);
      break;
    case 7:
      drawLevel7Mural(ctx);
      break;
    case 8:
      drawLevel8Mural(ctx);
      break;
    case 9:
      drawLevel9Mural(ctx);
      break;
    case 10:
    default:
      drawLevel10Mural(ctx);
      break;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.max(1, Math.min(anisotropy, 16));
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
