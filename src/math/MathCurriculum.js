/**
 * Progressive 10-Level ESO Mathematics Curriculum Engine.
 * - Tracks serializable progress state (currentLevel, 36 canonical multCounts, levelRoomsCompleted)
 * - Implements 70/30 interleaved review scheduling once currentLevel >= 2
 * - Dynamically selects portal count per room (3, 2, or 1) based on topicLevel
 * - Uses inverse problem generation across all 10 levels to guarantee exact, clean solutions
 */

export const MULT_PAIR_TARGET = 15;

export const LEVEL_TARGETS = Object.freeze({
  1: MULT_PAIR_TARGET, // Each of the 36 unique 2..9 pairs must reach 15 hits
  2: 18,
  3: 18,
  4: 15,
  5: 18,
  6: 15,
  7: 15,
  8: 12,
  9: 12,
  10: 12,
});

export const LEVEL_PORTAL_COUNTS = Object.freeze({
  1: 3,
  2: 2,
  3: 2,
  4: 2,
  5: 1,
  6: 2,
  7: 1,
  8: 1,
  9: 1,
  10: 1,
});

export const LEVEL_METADATA = Object.freeze({
  1: {
    level: 1,
    title: 'Multiplicaciones (2–9)',
    shortTitle: 'Multiplicaciones',
    subtitle: 'Tablas del 2 al 9 · 36 pares canónicos',
    portalCount: 3,
  },
  2: {
    level: 2,
    title: 'Divisiones Exactas y Jerarquía',
    shortTitle: 'Jerarquía y Divisiones',
    subtitle: 'Paréntesis, multiplicación y división exacta',
    portalCount: 2,
  },
  3: {
    level: 3,
    title: 'Números Enteros y Regla de Signos',
    shortTitle: 'Enteros y Signos',
    subtitle: 'Operaciones con positivos y negativos',
    portalCount: 2,
  },
  4: {
    level: 4,
    title: 'Potencias y Raíces Exactas',
    shortTitle: 'Potencias y Raíces',
    subtitle: 'Cuadrados perfectos y potencias enteras',
    portalCount: 2,
  },
  5: {
    level: 5,
    title: 'Fracciones y Simplificación',
    shortTitle: 'Fracciones Irreducibles',
    subtitle: 'Suma, resta, producto y cociente irreducible',
    portalCount: 1,
  },
  6: {
    level: 6,
    title: 'Proporcionalidad y Porcentajes',
    shortTitle: 'Porcentajes y Regla de 3',
    subtitle: 'Porcentajes exactos y proporción directa/inversa',
    portalCount: 2,
  },
  7: {
    level: 7,
    title: 'Ecuaciones de 1.er Grado',
    shortTitle: 'Ecuaciones Lineales',
    subtitle: 'Despeje de incógnita con paréntesis',
    portalCount: 1,
  },
  8: {
    level: 8,
    title: 'Ecuaciones de 2.º Grado',
    shortTitle: 'Ecuaciones Cuadráticas',
    subtitle: 'Raíces enteras completas e incompletas',
    portalCount: 1,
  },
  9: {
    level: 9,
    title: 'Sistemas de Ecuaciones 2×2',
    shortTitle: 'Sistemas Lineales 2×2',
    subtitle: 'Resolución simultánea de dos incógnitas',
    portalCount: 1,
  },
  10: {
    level: 10,
    title: 'Pitágoras, Trigonometría y Logaritmos',
    shortTitle: 'Techo 4.º ESO',
    subtitle: 'Ternas pitagóricas, ángulos notables y logaritmos',
    portalCount: 1,
  },
});

export const CANONICAL_MULT_KEYS = Object.freeze(
  (() => {
    const keys = [];
    for (let a = 2; a <= 9; a++) {
      for (let b = a; b <= 9; b++) {
        keys.push(`${a}x${b}`);
      }
    }
    return keys;
  })()
);

const SUPERSCRIPTS = { 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶' };
const SUBSCRIPTS = { 2: '₂', 3: '₃', 4: '₄', 5: '₅', 10: '₁₀' };

function randInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function gcd(a, b) {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export function reduceFraction(num, den) {
  if (den === 0) throw new Error('Zero denominator');
  const sign = den < 0 ? -1 : 1;
  const n = num * sign;
  const d = Math.abs(den);
  const g = gcd(n, d);
  return { num: n / g, den: d / g };
}

export function canonicalMultKey(a, b) {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  return `${lo}x${hi}`;
}

export function createDefaultMathState() {
  const multCounts = {};
  for (let i = 0; i < CANONICAL_MULT_KEYS.length; i++) {
    multCounts[CANONICAL_MULT_KEYS[i]] = 0;
  }
  const levelRoomsCompleted = {};
  for (let lv = 2; lv <= 10; lv++) {
    levelRoomsCompleted[lv] = 0;
  }
  return {
    currentLevel: 1,
    multCounts,
    levelRoomsCompleted,
  };
}

/**
 * Validates and normalizes a raw/persisted mathState object.
 * Guarantees backwards compatibility if raw is missing or partial (defaults cleanly to Level 1).
 */
export function sanitizeMathState(raw) {
  const base = createDefaultMathState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return base;
  }

  if (Number.isFinite(raw.currentLevel)) {
    base.currentLevel = Math.min(10, Math.max(1, Math.floor(raw.currentLevel)));
  }

  if (raw.multCounts && typeof raw.multCounts === 'object' && !Array.isArray(raw.multCounts)) {
    for (let i = 0; i < CANONICAL_MULT_KEYS.length; i++) {
      const key = CANONICAL_MULT_KEYS[i];
      const val = raw.multCounts[key];
      if (Number.isFinite(val) && val >= 0) {
        base.multCounts[key] = Math.floor(val);
      }
    }
  }

  if (
    raw.levelRoomsCompleted &&
    typeof raw.levelRoomsCompleted === 'object' &&
    !Array.isArray(raw.levelRoomsCompleted)
  ) {
    for (let lv = 2; lv <= 10; lv++) {
      const val = raw.levelRoomsCompleted[lv] ?? raw.levelRoomsCompleted[String(lv)];
      if (Number.isFinite(val) && val >= 0) {
        base.levelRoomsCompleted[lv] = Math.floor(val);
      }
    }
  }

  return base;
}

// ============================================================================
// FORMATTING HELPERS (clean Spanish mathematical notation)
// ============================================================================

function fmtSigned(n) {
  return n < 0 ? `(${n})` : String(n);
}

function fmtLinearTerm(coeff, variable, isFirst) {
  if (coeff === 0) return '';
  const absC = Math.abs(coeff);
  const coeffStr = absC === 1 ? '' : String(absC);
  if (isFirst) {
    return coeff < 0 ? `-${coeffStr}${variable}` : `${coeffStr}${variable}`;
  }
  return coeff < 0 ? ` - ${coeffStr}${variable}` : ` + ${coeffStr}${variable}`;
}

function fmtConstTerm(c, isFirst) {
  if (c === 0) return isFirst ? '0' : '';
  if (isFirst) return String(c);
  return c < 0 ? ` - ${Math.abs(c)}` : ` + ${c}`;
}

function fmtLinearExpr(a, b, variable = 'x') {
  if (a === 0) return String(b);
  const first = fmtLinearTerm(a, variable, true);
  return `${first}${fmtConstTerm(b, false)}`;
}

function fmt2VarLHS(a, b) {
  let out = '';
  if (a !== 0) {
    out += fmtLinearTerm(a, 'x', true);
  }
  if (b !== 0) {
    out += fmtLinearTerm(b, 'y', out.length === 0);
  }
  return out || '0';
}

function fmtQuadraticLHS(a, b, c) {
  let out = a === 1 ? 'x²' : a === -1 ? '-x²' : `${a}x²`;
  if (b !== 0) {
    out += fmtLinearTerm(b, 'x', false);
  }
  if (c !== 0) {
    out += fmtConstTerm(c, false);
  }
  return out;
}

// ============================================================================
// 10 INVERSE PROBLEM GENERATORS (exact solutions guaranteed)
// ============================================================================

function generateLevel1Problem(multCounts, excludeKeys) {
  // Prioritize pairs still below target (15), biasing toward the least practiced ones
  const incomplete = [];
  for (let i = 0; i < CANONICAL_MULT_KEYS.length; i++) {
    const key = CANONICAL_MULT_KEYS[i];
    if (excludeKeys && excludeKeys.has(key)) continue;
    const count = multCounts ? multCounts[key] || 0 : 0;
    if (count < MULT_PAIR_TARGET) {
      incomplete.push({ key, count });
    }
  }

  let chosenKey = null;
  if (incomplete.length > 0) {
    // Pick among the lowest-count bucket half for steady coverage while remaining varied
    incomplete.sort((x, y) => x.count - y.count);
    const poolSize = Math.max(1, Math.min(incomplete.length, Math.ceil(incomplete.length * 0.6)));
    chosenKey = incomplete[Math.floor(Math.random() * poolSize)].key;
  } else {
    const fallback = CANONICAL_MULT_KEYS.filter((k) => !excludeKeys || !excludeKeys.has(k));
    chosenKey = pick(fallback.length > 0 ? fallback : CANONICAL_MULT_KEYS);
  }

  const [loStr, hiStr] = chosenKey.split('x');
  const lo = Number.parseInt(loStr, 10);
  const hi = Number.parseInt(hiStr, 10);
  const swap = lo !== hi && Math.random() < 0.5;
  const left = swap ? hi : lo;
  const right = swap ? lo : hi;
  const answer = lo * hi;

  return {
    level: 1,
    pairKey: chosenKey,
    prompt: `${left} × ${right}`,
    lines: [`${left} × ${right}`],
    hint: '',
    answerType: 'integer',
    answer,
    displayAnswer: String(answer),
    placeholder: 'Ej: 56',
  };
}

function generateLevel2Problem() {
  const variant = randInt(0, 3);
  let prompt = '';
  let answer = 0;

  if (variant === 0) {
    // a + (q*d) ÷ d × m
    const d = randInt(2, 9);
    const q = randInt(2, 9);
    const m = randInt(2, 6);
    const a = randInt(3, 18);
    const dividend = q * d;
    if (Math.random() < 0.5) {
      prompt = `${a} + ${dividend} ÷ ${d} × ${m}`;
      answer = a + q * m;
    } else {
      const base = q * m + randInt(4, 20);
      prompt = `${base} - ${dividend} ÷ ${d} × ${m}`;
      answer = base - q * m;
    }
  } else if (variant === 1) {
    // (x ± y) ÷ d + c  where (x ± y) = q * d
    const d = randInt(2, 8);
    const q = randInt(2, 9);
    const total = q * d;
    const c = randInt(2, 14);
    if (Math.random() < 0.5) {
      const y = randInt(2, Math.max(3, Math.floor(total * 0.45)));
      const x = total + y;
      prompt = `(${x} - ${y}) ÷ ${d} + ${c}`;
      answer = q + c;
    } else {
      const y = randInt(2, Math.max(2, total - 2));
      const x = total - y;
      prompt = `(${x} + ${y}) ÷ ${d} + ${c}`;
      answer = q + c;
    }
  } else if (variant === 2) {
    // c × (u - v) + (q*d) ÷ d
    const d = randInt(2, 8);
    const q = randInt(2, 8);
    const dividend = q * d;
    const diff = randInt(2, 6);
    const v = randInt(2, 9);
    const u = v + diff;
    const c = randInt(2, 6);
    prompt = `${c} × (${u} - ${v}) + ${dividend} ÷ ${d}`;
    answer = c * diff + q;
  } else {
    // (q*d) ÷ d + a × b
    const d = randInt(2, 9);
    const q = randInt(3, 10);
    const dividend = q * d;
    const a = randInt(2, 7);
    const b = randInt(2, 7);
    prompt = `${dividend} ÷ ${d} + ${a} × ${b}`;
    answer = q + a * b;
  }

  return {
    level: 2,
    prompt,
    lines: [prompt],
    hint: 'Calcula el resultado',
    answerType: 'integer',
    answer,
    displayAnswer: String(answer),
    placeholder: 'Ej: 18',
  };
}

function generateLevel3Problem() {
  const variant = randInt(0, 3);
  let prompt = '';
  let answer = 0;

  if (variant === 0) {
    // a × b ± c with at least one negative factor
    const a = -randInt(2, 9);
    const b = Math.random() < 0.6 ? -randInt(2, 8) : randInt(2, 8);
    const c = randInt(3, 18);
    const sub = Math.random() < 0.5;
    prompt = `${a} × ${fmtSigned(b)} ${sub ? '-' : '+'} ${c}`;
    answer = sub ? a * b - c : a * b + c;
  } else if (variant === 1) {
    // a + b - (c) with signed integers
    const a = -randInt(5, 20);
    const b = randInt(3, 16);
    const c = -randInt(2, 14);
    if (Math.random() < 0.5) {
      prompt = `${a} + ${b} - (${c})`;
      answer = a + b - c;
    } else {
      prompt = `${a} - (${c}) - ${b}`;
      answer = a - c - b;
    }
  } else if (variant === 2) {
    // (a - b) × (-c)
    const a = randInt(2, 9);
    const b = a + randInt(3, 10);
    const c = -randInt(2, 6);
    prompt = `(${a} - ${b}) × (${c})`;
    answer = (a - b) * c;
  } else {
    // exact signed division + c
    const d = randInt(2, 8) * (Math.random() < 0.5 ? -1 : 1);
    const q = randInt(2, 9) * (Math.random() < 0.65 ? -1 : 1);
    const dividend = q * d;
    const c = randInt(2, 12);
    const sub = Math.random() < 0.5;
    prompt = `${dividend} ÷ ${fmtSigned(d)} ${sub ? '-' : '+'} ${c}`;
    answer = sub ? q - c : q + c;
  }

  return {
    level: 3,
    prompt,
    lines: [prompt],
    hint: 'Atención a los signos',
    answerType: 'integer',
    answer,
    displayAnswer: String(answer),
    placeholder: 'Ej: -4',
  };
}

function generateLevel4Problem() {
  const smallPowers = [
    { base: 2, exp: 2, val: 4 },
    { base: 2, exp: 3, val: 8 },
    { base: 2, exp: 4, val: 16 },
    { base: 2, exp: 5, val: 32 },
    { base: 3, exp: 2, val: 9 },
    { base: 3, exp: 3, val: 27 },
    { base: 3, exp: 4, val: 81 },
    { base: 4, exp: 2, val: 16 },
    { base: 4, exp: 3, val: 64 },
    { base: 5, exp: 2, val: 25 },
    { base: 5, exp: 3, val: 125 },
    { base: 6, exp: 2, val: 36 },
    { base: 7, exp: 2, val: 49 },
    { base: 8, exp: 2, val: 64 },
    { base: 9, exp: 2, val: 81 },
    { base: 10, exp: 2, val: 100 },
  ];

  const variant = randInt(0, 3);
  let prompt = '';
  let answer = 0;

  if (variant === 0) {
    // √(n²) + base^exp
    const n = randInt(2, 15);
    const p = pick(smallPowers);
    prompt = `√${n * n} + ${p.base}${SUPERSCRIPTS[p.exp]}`;
    answer = n + p.val;
  } else if (variant === 1) {
    // base^exp - √(n²)
    const p = pick(smallPowers.filter((x) => x.val >= 16));
    const n = randInt(2, 15);
    prompt = `${p.base}${SUPERSCRIPTS[p.exp]} - √${n * n}`;
    answer = p.val - n;
  } else if (variant === 2) {
    // √(a²) + √(b²) - c²
    const a = randInt(4, 15);
    const b = randInt(3, 14);
    const c = randInt(2, 6);
    prompt = `√${a * a} + √${b * b} - ${c}²`;
    answer = a + b - c * c;
  } else {
    // (-base)² + √(n²) or base² × 2 - √(n²)
    const n = randInt(2, 15);
    const base = randInt(2, 7);
    if (Math.random() < 0.5) {
      prompt = `(-${base})² + √${n * n}`;
      answer = base * base + n;
    } else {
      const k = randInt(2, 4);
      prompt = `√${n * n} × ${k} - ${base}²`;
      answer = n * k - base * base;
    }
  }

  return {
    level: 4,
    prompt,
    lines: [prompt],
    hint: 'Calcula el valor exacto',
    answerType: 'integer',
    answer,
    displayAnswer: String(answer),
    placeholder: 'Ej: 21',
  };
}

function generateLevel5Problem() {
  const denPool = [2, 3, 4, 5, 6, 8, 9, 10, 12];
  const ops = ['+', '-', '×', '÷'];

  for (let attempt = 0; attempt < 120; attempt++) {
    const op = pick(ops);
    const d1 = pick(denPool);
    const d2 = pick(denPool);
    const n1 = randInt(1, d1 - 1);
    const n2 = randInt(1, d2 - 1);

    // Keep fractions themselves mostly simplified so the problem looks crisp
    const f1 = reduceFraction(n1, d1);
    const f2 = reduceFraction(n2, d2);
    if (f1.den === 1 || f2.den === 1) continue;

    let resNum = 0;
    let resDen = 1;
    if (op === '+') {
      resNum = f1.num * f2.den + f2.num * f1.den;
      resDen = f1.den * f2.den;
    } else if (op === '-') {
      resNum = f1.num * f2.den - f2.num * f1.den;
      resDen = f1.den * f2.den;
    } else if (op === '×') {
      resNum = f1.num * f2.num;
      resDen = f1.den * f2.den;
    } else {
      resNum = f1.num * f2.den;
      resDen = f1.den * f2.num;
    }

    if (resNum === 0) continue;
    const reduced = reduceFraction(resNum, resDen);
    if (Math.abs(reduced.num) > 25 || reduced.den > 12) continue;

    // Require non-trivial problem (avoid identical fractions subtracting to 0, already excluded)
    const prompt = `${f1.num}/${f1.den} ${op} ${f2.num}/${f2.den}`;
    const displayAnswer =
      reduced.den === 1 ? String(reduced.num) : `${reduced.num}/${reduced.den}`;

    return {
      level: 5,
      prompt,
      lines: [prompt],
      hint: 'Fracción irreducible (o entero)',
      answerType: 'fraction',
      answer: { num: reduced.num, den: reduced.den },
      displayAnswer,
      placeholder: 'Ej: 3/4',
    };
  }

  // Deterministic safe fallback
  return {
    level: 5,
    prompt: '3/4 + 1/6',
    lines: ['3/4 + 1/6'],
    hint: 'Fracción irreducible (o entero)',
    answerType: 'fraction',
    answer: { num: 11, den: 12 },
    displayAnswer: '11/12',
    placeholder: 'Ej: 3/4',
  };
}

function generateLevel6Problem() {
  const variant = randInt(0, 2);

  if (variant === 0) {
    // Exact percentage: pct% de base
    const pct = pick([10, 15, 20, 25, 30, 40, 50, 60, 75, 80]);
    const step = 100 / gcd(pct, 100); // e.g. 25% -> step=4, 15% -> step=20
    const mult = randInt(2, Math.max(4, Math.floor(320 / step)));
    const base = step * mult;
    const answer = (pct * base) / 100;
    const prompt = `${pct}% de ${base}`;
    return {
      level: 6,
      prompt,
      lines: [prompt],
      hint: 'Calcula el porcentaje exacto',
      answerType: 'integer',
      answer,
      displayAnswer: String(answer),
      placeholder: 'Ej: 40',
    };
  }

  if (variant === 1) {
    // Direct rule of three
    const scenarios = [
      { unit: 'cajas', measure: 'pesan', suffix: 'kg', ask: 'pesan' },
      { unit: 'libros', measure: 'cuestan', suffix: '€', ask: 'cuestan' },
      { unit: 'frascos', measure: 'contienen', suffix: 'cl', ask: 'contienen' },
    ];
    const sc = pick(scenarios);
    const rate = randInt(3, 12);
    const a = randInt(2, 6);
    let b = randInt(3, 11);
    while (b === a) b = randInt(3, 11);
    const totalA = rate * a;
    const answer = rate * b;
    const line1 = `Si ${a} ${sc.unit} ${sc.measure} ${totalA} ${sc.suffix},`;
    const line2 = `¿cuánto ${sc.ask} ${b}?`;
    return {
      level: 6,
      prompt: `${line1} ${line2}`,
      lines: [line1, line2],
      hint: 'Proporcionalidad directa',
      answerType: 'integer',
      answer,
      displayAnswer: String(answer),
      placeholder: 'Ej: 42',
    };
  }

  // Inverse rule of three (exact divisor of total work)
  const combos = [
    [2, 9, 3],
    [2, 12, 4],
    [2, 15, 5],
    [3, 8, 6],
    [3, 10, 5],
    [3, 12, 4],
    [4, 6, 3],
    [4, 9, 6],
    [4, 10, 8],
    [4, 15, 6],
    [5, 8, 4],
    [5, 12, 6],
    [6, 8, 4],
    [6, 10, 5],
    [6, 12, 9],
    [8, 6, 4],
    [8, 9, 6],
    [9, 4, 6],
  ];
  const [a, hours, b] = pick(combos);
  const answer = (a * hours) / b;
  const line1 = `Si ${a} obreros tardan ${hours} h,`;
  const line2 = `¿cuánto tardan ${b}?`;
  return {
    level: 6,
    prompt: `${line1} ${line2}`,
    lines: [line1, line2],
    hint: 'Proporcionalidad inversa',
    answerType: 'integer',
    answer,
    displayAnswer: String(answer),
    placeholder: 'Ej: 4',
  };
}

function generateLevel7Problem() {
  // Choose integer x in [-10, 10]
  const x = randInt(-10, 10);
  const variant = randInt(0, 2);
  let eq = '';

  if (variant === 0) {
    // a(x + b) = c*x + d
    const a = pick([2, 3, 4, 5]);
    let c = pick([-3, -2, -1, 1, 2, 3, 4]);
    while (c === a) c = pick([-2, -1, 1, 2, 3]);
    let b = randInt(-6, 6);
    if (b === 0) b = 2;
    const d = a * (x + b) - c * x;
    const inner = fmtLinearExpr(1, b, 'x');
    const rhs = fmtLinearExpr(c, d, 'x');
    eq = `${a}(${inner}) = ${rhs}`;
  } else if (variant === 1) {
    // a*x + b = c*x + d
    const a = pick([2, 3, 4, 5, 6, 7]);
    let c = pick([-3, -2, -1, 1, 2, 3, 4]);
    while (c === a) c = pick([-2, -1, 1, 2, 3]);
    let b = randInt(-12, 12);
    if (b === 0) b = -5;
    const d = (a - c) * x + b;
    eq = `${fmtLinearExpr(a, b, 'x')} = ${fmtLinearExpr(c, d, 'x')}`;
  } else {
    // a(x + b) + k = rhs
    const a = pick([2, 3, 4, 5]);
    let b = randInt(-6, 6);
    if (b === 0) b = -3;
    let k = randInt(-9, 9);
    if (k === 0) k = 4;
    const rhs = a * (x + b) + k;
    const inner = fmtLinearExpr(1, b, 'x');
    eq = `${a}(${inner})${fmtConstTerm(k, false)} = ${rhs}`;
  }

  return {
    level: 7,
    prompt: `${eq}. Halla x`,
    lines: [eq],
    hint: 'Halla x',
    answerType: 'integer',
    answer: x,
    displayAnswer: String(x),
    placeholder: 'Ej: -3',
  };
}

function generateLevel8Problem() {
  const variant = randInt(0, 2);

  if (variant === 0) {
    // Complete monic quadratic (x - r1)(x - r2) = 0 -> x² + bx + c = 0
    const r1 = randInt(-8, 7);
    let r2 = randInt(-8, 8);
    while (r2 === r1 || (r1 === 0 && r2 === 0)) {
      r2 = randInt(-8, 8);
    }
    const b = -(r1 + r2);
    const c = r1 * r2;
    const eq = `${fmtQuadraticLHS(1, b, c)} = 0`;
    const answer = Math.max(r1, r2);
    return {
      level: 8,
      prompt: `${eq}. Halla la solución mayor`,
      lines: [eq],
      hint: 'Halla la solución mayor',
      answerType: 'integer',
      answer,
      displayAnswer: String(answer),
      placeholder: 'Ej: 5',
    };
  }

  if (variant === 1) {
    // Incomplete a*x² - c = 0 -> roots +r and -r
    const r = randInt(2, 10);
    const a = pick([1, 1, 2, 3, 4]);
    const c = a * r * r;
    const eq = `${fmtQuadraticLHS(a, 0, -c)} = 0`;
    return {
      level: 8,
      prompt: `${eq}. Halla la solución positiva`,
      lines: [eq],
      hint: 'Halla la solución positiva',
      answerType: 'integer',
      answer: r,
      displayAnswer: String(r),
      placeholder: 'Ej: 4',
    };
  }

  // Incomplete x² - r*x = 0 -> roots 0 and r > 0
  const r = randInt(2, 12);
  const a = pick([1, 1, 2, 3]);
  const eq = `${fmtQuadraticLHS(a, -a * r, 0)} = 0`;
  return {
    level: 8,
    prompt: `${eq}. Halla la solución positiva`,
    lines: [eq],
    hint: 'Halla la solución positiva',
    answerType: 'integer',
    answer: r,
    displayAnswer: String(r),
    placeholder: 'Ej: 6',
  };
}

function generateLevel9Problem() {
  const x = randInt(-6, 6);
  const y = randInt(-6, 6);
  const coeffPool = [-3, -2, -1, 1, 2, 3, 4];

  let a1 = 1;
  let b1 = 1;
  let a2 = 1;
  let b2 = -1;

  for (let attempt = 0; attempt < 80; attempt++) {
    const ca1 = pick([1, 2, 3, -1, -2]);
    const cb1 = pick(coeffPool);
    const ca2 = pick([1, 2, 3, -1, -2]);
    const cb2 = pick(coeffPool);
    const det = ca1 * cb2 - ca2 * cb1;
    if (det !== 0 && Math.abs(det) <= 10) {
      a1 = ca1;
      b1 = cb1;
      a2 = ca2;
      b2 = cb2;
      break;
    }
  }

  const c1 = a1 * x + b1 * y;
  const c2 = a2 * x + b2 * y;
  const eq1 = `${fmt2VarLHS(a1, b1)} = ${c1}`;
  const eq2 = `${fmt2VarLHS(a2, b2)} = ${c2}`;
  const askX = Math.random() < 0.5;
  const answer = askX ? x : y;
  const targetVar = askX ? 'x' : 'y';

  return {
    level: 9,
    prompt: `${eq1}\n${eq2}`,
    lines: [eq1, eq2],
    hint: `Halla ${targetVar}`,
    answerType: 'integer',
    answer,
    displayAnswer: String(answer),
    placeholder: 'Ej: -2',
  };
}

function generateLevel10Problem() {
  const subtopic = randInt(0, 2);

  if (subtopic === 0) {
    // Scaled Pythagorean triples
    const triples = [
      { a: 3, b: 4, c: 5, maxK: 4 },
      { a: 5, b: 12, c: 13, maxK: 2 },
      { a: 8, b: 15, c: 17, maxK: 2 },
    ];
    const t = pick(triples);
    const k = randInt(1, t.maxK);
    const leg1 = t.a * k;
    const leg2 = t.b * k;
    const hyp = t.c * k;

    if (Math.random() < 0.5) {
      const line = `Catetos ${leg1} y ${leg2}`;
      return {
        level: 10,
        prompt: `Triángulo rectángulo: catetos ${leg1} y ${leg2}. Halla la hipotenusa`,
        lines: ['Triángulo rectángulo', line],
        hint: 'Halla la hipotenusa',
        answerType: 'integer',
        answer: hyp,
        displayAnswer: String(hyp),
        placeholder: 'Ej: 10',
      };
    }

    const knownLeg = Math.random() < 0.5 ? leg1 : leg2;
    const missingLeg = knownLeg === leg1 ? leg2 : leg1;
    const line = `Hipotenusa ${hyp}, cateto ${knownLeg}`;
    return {
      level: 10,
      prompt: `Triángulo rectángulo: hipotenusa ${hyp} y cateto ${knownLeg}. Halla el otro cateto`,
      lines: ['Triángulo rectángulo', line],
      hint: 'Halla el otro cateto',
      answerType: 'integer',
      answer: missingLeg,
      displayAnswer: String(missingLeg),
      placeholder: 'Ej: 12',
    };
  }

  if (subtopic === 1) {
    // Basic trigonometry with notable angles yielding exact integers
    const trigVariant = randInt(0, 3);
    let expr = '';
    let answer = 0;

    if (trigVariant === 0) {
      // 2k · sin(30°) + m
      const k = randInt(1, 8);
      const m = randInt(0, 9);
      const coef = 2 * k;
      expr = m === 0 ? `${coef} · sin(30°)` : `${coef} · sin(30°) + ${m}`;
      answer = k + m;
    } else if (trigVariant === 1) {
      // cos(60°) · 2k ± m
      const k = randInt(2, 9);
      const m = randInt(0, 6);
      const coef = 2 * k;
      expr = m === 0 ? `cos(60°) · ${coef}` : `${coef} · cos(60°) - ${m}`;
      answer = k - m;
    } else if (trigVariant === 2) {
      // k · tan(45°) + m
      const k = randInt(1, 7);
      const m = randInt(2, 12);
      expr = k === 1 ? `tan(45°) + ${m}` : `${k} · tan(45°) + ${m}`;
      answer = k + m;
    } else {
      // a · sin(90°) + b · cos(0°)
      const a = randInt(2, 9);
      const b = randInt(2, 9);
      expr = `${a} · sin(90°) + ${b} · cos(0°)`;
      answer = a + b;
    }

    return {
      level: 10,
      prompt: expr,
      lines: [expr],
      hint: 'Trigonometría (ángulos notables)',
      answerType: 'integer',
      answer,
      displayAnswer: String(answer),
      placeholder: 'Ej: 6',
    };
  }

  // Exact logarithms
  const logSpecs = [
    { base: 2, minE: 1, maxE: 8 },
    { base: 3, minE: 1, maxE: 5 },
    { base: 4, minE: 1, maxE: 4 },
    { base: 5, minE: 1, maxE: 4 },
    { base: 10, minE: 1, maxE: 5 },
  ];

  if (Math.random() < 0.72) {
    const spec = pick(logSpecs);
    const e = randInt(spec.minE, spec.maxE);
    const val = Math.pow(spec.base, e);
    const expr = `log${SUBSCRIPTS[spec.base]}(${val})`;
    return {
      level: 10,
      prompt: expr,
      lines: [expr],
      hint: 'Calcula el logaritmo exacto',
      answerType: 'integer',
      answer: e,
      displayAnswer: String(e),
      placeholder: 'Ej: 5',
    };
  }

  const s1 = pick(logSpecs);
  const s2 = pick(logSpecs);
  const e1 = randInt(s1.minE, Math.min(s1.maxE, 5));
  const e2 = randInt(s2.minE, Math.min(s2.maxE, 4));
  const expr = `log${SUBSCRIPTS[s1.base]}(${Math.pow(s1.base, e1)}) + log${SUBSCRIPTS[s2.base]}(${Math.pow(s2.base, e2)})`;
  return {
    level: 10,
    prompt: expr,
    lines: [expr],
    hint: 'Calcula el valor exacto',
    answerType: 'integer',
    answer: e1 + e2,
    displayAnswer: String(e1 + e2),
    placeholder: 'Ej: 7',
  };
}

// ============================================================================
// MAIN CURRICULUM CONTROLLER CLASS
// ============================================================================

export class MathCurriculum {
  constructor(initialState = null) {
    this.mathState = sanitizeMathState(initialState);
  }

  get currentLevel() {
    return this.mathState.currentLevel;
  }

  getLevelMetadata(level = this.mathState.currentLevel) {
    return LEVEL_METADATA[level] || LEVEL_METADATA[1];
  }

  isMasterReviewMode() {
    return (
      this.mathState.currentLevel === 10 &&
      (this.mathState.levelRoomsCompleted[10] || 0) >= LEVEL_TARGETS[10]
    );
  }

  /**
   * Returns summary progress metrics for the active level (for provisional mural / diagnostics).
   */
  getLevelProgressSummary(level = this.mathState.currentLevel) {
    if (level === 1) {
      let masteredPairs = 0;
      let totalHits = 0;
      for (let i = 0; i < CANONICAL_MULT_KEYS.length; i++) {
        const c = this.mathState.multCounts[CANONICAL_MULT_KEYS[i]] || 0;
        if (c >= MULT_PAIR_TARGET) masteredPairs++;
        totalHits += Math.min(c, MULT_PAIR_TARGET);
      }
      return {
        completed: masteredPairs,
        target: CANONICAL_MULT_KEYS.length,
        totalHits,
        maxHits: CANONICAL_MULT_KEYS.length * MULT_PAIR_TARGET,
        label: `${masteredPairs}/${CANONICAL_MULT_KEYS.length} pares`,
      };
    }

    const completed = this.mathState.levelRoomsCompleted[level] || 0;
    const target = LEVEL_TARGETS[level] || 12;
    return {
      completed,
      target,
      label: `${Math.min(completed, target)}/${target} salas`,
    };
  }

  /**
   * Generates a complete specification for a 300m Puzzle Room:
   * - Level 1: always topicLevel = 1, isReview = false
   * - Level >= 2: 70% active level (isReview = false), 30% random review in 1..(currentLevel - 1)
   * - Once Level 10 completes 12 rooms: master random review across all 10 levels
   */
  generateRoomSpec() {
    const activeLevel = this.mathState.currentLevel;
    let topicLevel = activeLevel;
    let isReview = false;
    let isMasterReview = false;

    if (this.isMasterReviewMode()) {
      topicLevel = randInt(1, 10);
      isReview = true;
      isMasterReview = true;
    } else if (activeLevel === 1) {
      topicLevel = 1;
      isReview = false;
    } else {
      if (Math.random() < 0.7) {
        topicLevel = activeLevel;
        isReview = false;
      } else {
        topicLevel = randInt(1, activeLevel - 1);
        isReview = true;
      }
    }

    const portalCount = LEVEL_PORTAL_COUNTS[topicLevel] || 1;
    const problems = this._generateProblemsForLevel(topicLevel, portalCount);
    const meta = this.getLevelMetadata(topicLevel);

    return {
      topicLevel,
      activeLevel,
      isReview,
      isMasterReview,
      portalCount,
      title: meta.title,
      shortTitle: meta.shortTitle,
      subtitle: meta.subtitle,
      progressLabel: this.getLevelProgressSummary(activeLevel).label,
      problems,
    };
  }

  _generateProblemsForLevel(topicLevel, count) {
    const problems = [];
    const usedPrompts = new Set();
    const usedMultKeys = new Set();

    let guard = 0;
    while (problems.length < count && guard < 100) {
      guard++;
      const prob = this.generateProblem(topicLevel, usedMultKeys);
      if (usedPrompts.has(prob.prompt)) continue;
      usedPrompts.add(prob.prompt);
      if (prob.pairKey) usedMultKeys.add(prob.pairKey);
      problems.push(prob);
    }

    // Fallback in case pool exhausted
    while (problems.length < count) {
      problems.push(this.generateProblem(topicLevel, null));
    }

    return problems;
  }

  generateProblem(topicLevel, excludeMultKeys = null) {
    switch (topicLevel) {
      case 1:
        return generateLevel1Problem(this.mathState.multCounts, excludeMultKeys);
      case 2:
        return generateLevel2Problem();
      case 3:
        return generateLevel3Problem();
      case 4:
        return generateLevel4Problem();
      case 5:
        return generateLevel5Problem();
      case 6:
        return generateLevel6Problem();
      case 7:
        return generateLevel7Problem();
      case 8:
        return generateLevel8Problem();
      case 9:
        return generateLevel9Problem();
      case 10:
      default:
        return generateLevel10Problem();
    }
  }

  /**
   * Validates raw text input against a problem's exact expected answer.
   * Strips whitespace, accepts signed integers and strictly simplified fractions (for Level 5).
   */
  validateAnswer(problem, rawInput) {
    if (!problem || typeof rawInput !== 'string') {
      return { ok: false, reason: 'invalid' };
    }

    const clean = rawInput.replace(/\s+/g, '');
    if (clean.length === 0) {
      return { ok: false, reason: 'empty' };
    }

    if (problem.answerType === 'fraction') {
      const { num, den } = problem.answer;

      // Exact integer accepted when reduced denominator is 1
      if (/^[+-]?\d+$/.test(clean)) {
        const parsed = Number.parseInt(clean, 10);
        if (den === 1 && Number.isSafeInteger(parsed) && parsed === num) {
          return { ok: true };
        }
        return { ok: false, reason: 'wrong' };
      }

      // Fraction syntax: "a/b" with optional leading sign
      const match = clean.match(/^([+-]?\d+)\/([+-]?\d+)$/);
      if (!match) {
        return { ok: false, reason: 'format' };
      }

      const p = Number.parseInt(match[1], 10);
      const q = Number.parseInt(match[2], 10);
      if (!Number.isSafeInteger(p) || !Number.isSafeInteger(q) || q === 0) {
        return { ok: false, reason: 'format' };
      }

      // Check mathematical equivalence first
      const equivalent = p * den === num * q;
      if (!equivalent) {
        return { ok: false, reason: 'wrong' };
      }

      // Enforce strictly simplified / canonical form:
      // - positive denominator
      // - gcd(|p|, q) === 1
      // - if exact integer (den === 1), must be written as integer rather than "k/1"
      if (q <= 0 || gcd(Math.abs(p), q) !== 1 || den === 1) {
        return { ok: false, reason: 'not_simplified' };
      }

      return { ok: true };
    }

    // Integer answer (Levels 1-4 and 6-10)
    if (!/^[+-]?\d+$/.test(clean)) {
      return { ok: false, reason: 'format' };
    }

    const parsed = Number.parseInt(clean, 10);
    if (Number.isSafeInteger(parsed) && parsed === problem.answer) {
      return { ok: true };
    }
    return { ok: false, reason: 'wrong' };
  }

  /**
   * Records a solved Level 1 multiplication portal hit on its canonical commutative pairKey.
   * Automatically promotes currentLevel 1 -> 2 when all 36 pairs reach MULT_PAIR_TARGET (15).
   */
  recordLevel1Hit(pairKey) {
    if (!pairKey || !(pairKey in this.mathState.multCounts)) return false;
    this.mathState.multCounts[pairKey] = (this.mathState.multCounts[pairKey] || 0) + 1;
    return this._checkLevel1Promotion();
  }

  _checkLevel1Promotion() {
    if (this.mathState.currentLevel !== 1) return false;
    for (let i = 0; i < CANONICAL_MULT_KEYS.length; i++) {
      if ((this.mathState.multCounts[CANONICAL_MULT_KEYS[i]] || 0) < MULT_PAIR_TARGET) {
        return false;
      }
    }
    this.mathState.currentLevel = 2;
    return true;
  }

  /**
   * Records completion of all portals in a room.
   * - Level 1 hits are already tracked per portal (and checked here as a safety net).
   * - Active-level rooms (isReview === false and topicLevel >= 2) increment levelRoomsCompleted
   *   and promote currentLevel when the level's room goal is reached.
   */
  recordRoomCompleted(roomSpec) {
    if (!roomSpec) return { leveledUp: false, currentLevel: this.mathState.currentLevel };

    let leveledUp = false;
    const prevLevel = this.mathState.currentLevel;

    if (roomSpec.topicLevel === 1) {
      leveledUp = this._checkLevel1Promotion();
    } else if (
      !roomSpec.isReview &&
      roomSpec.topicLevel >= 2 &&
      roomSpec.topicLevel === this.mathState.currentLevel
    ) {
      const lv = this.mathState.currentLevel;
      const nextCount = (this.mathState.levelRoomsCompleted[lv] || 0) + 1;
      this.mathState.levelRoomsCompleted[lv] = nextCount;

      const target = LEVEL_TARGETS[lv];
      if (lv < 10 && nextCount >= target) {
        this.mathState.currentLevel = lv + 1;
        leveledUp = true;
      }
    }

    return {
      leveledUp: leveledUp || this.mathState.currentLevel !== prevLevel,
      currentLevel: this.mathState.currentLevel,
      masterReview: this.isMasterReviewMode(),
    };
  }

  serialize() {
    return {
      currentLevel: this.mathState.currentLevel,
      multCounts: { ...this.mathState.multCounts },
      levelRoomsCompleted: { ...this.mathState.levelRoomsCompleted },
    };
  }

  restoreFromSave(rawMathState) {
    this.mathState = sanitizeMathState(rawMathState);
  }
}
