export const EMOJIS = ['🥛','🍎','💊','🧴','🧃','🥩','🍕','🧀','🍊','🥤','🫙','🧹','🧼','💄','🏠','📦','🌡','🍶','🥚','🍞','🫐','🥦','🧈','🧂','🥫'];
export const CAT_EMOJI = { Food:'🍔', Medicine:'💊', Dairy:'🥛', Cosmetics:'💄', Beverage:'🧃', Household:'🏠', Other:'📦' };
export const CATEGORIES = ['Food','Medicine','Dairy','Cosmetics','Beverage','Household','Other'];

export function daysLeft(d) {
  const t = new Date(); t.setHours(0,0,0,0);
  const e = new Date(d); e.setHours(0,0,0,0);
  return Math.floor((e - t) / 86400000);
}

export function getStatus(dl) {
  return dl < 0 ? 'expired' : dl <= 15 ? 'warn' : 'safe';
}

export function fmtDate(d) {
  return d ? new Date(d).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' }) : '—';
}

export function normDate(s) {
  if (!s) return '';
  const p = s.split(/[\/\-\.]/);
  if (p.length < 3) return '';
  let [d, m, y] = p;
  if (y.length === 2) y = '20' + y;
  if (parseInt(m) > 12) [d, m] = [m, d];
  return `${y}-${m.padStart(2,'0')}-${d.padStart(2,'0')}`;
}

// ── Advanced OCR Date Parser ─────────────────────────────────────────────────
// Handles: DD/MM/YYYY, MM/YYYY, YYYY, best before N months/years, use by, etc.
export function parseOCRText(rawText) {
  const lines = rawText.split('\n').map(l => l.trim()).filter(Boolean);
  const fullText = rawText.toLowerCase();

  let expDate = null;
  let mfgDate = null;
  let nameGuess = null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // ── helper: build YYYY-MM-DD ──
  const toISO = (y, m, d = 1) => {
    const yr = parseInt(y);
    const mo = Math.min(12, Math.max(1, parseInt(m)));
    const dy = Math.min(31, Math.max(1, parseInt(d)));
    return `${yr}-${String(mo).padStart(2,'0')}-${String(dy).padStart(2,'0')}`;
  };

  // ── Patterns to try (in priority order) ──────────────────────────────────

  for (const line of lines) {
    const lo = line.toLowerCase();

    // 1. DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
    let m = line.match(/\b(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})\b/);
    if (m) {
      const iso = toISO(m[3], m[2], m[1]);
      if (lo.match(/\b(exp|expiry|expiry date|best before|use by|use before|bb|bbd)\b/)) { expDate = expDate || iso; }
      if (lo.match(/\b(mfg|mfd|manufactured|manufacture|dom|prod)\b/)) { mfgDate = mfgDate || iso; }
      if (!expDate && !mfgDate) expDate = iso; // fallback: assign any date found
      continue;
    }

    // 2. MM/YYYY or MM-YYYY (common on FMCG packs)
    m = line.match(/\b(\d{1,2})[\/\-\.](\d{4})\b/);
    if (m) {
      const iso = toISO(m[2], m[1], 1);
      if (lo.match(/\b(exp|expiry|best before|use by|bb|bbd)\b/)) { expDate = expDate || iso; }
      if (lo.match(/\b(mfg|mfd|manufactured|dom|prod)\b/)) { mfgDate = mfgDate || iso; }
      if (!expDate && !mfgDate) expDate = iso;
      continue;
    }

    // 3. Month-name formats: "Jan 2025", "January 2025", "Jan/2025", "01 Jan 2025"
    const months = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
    const mNameMatch = lo.match(/\b(\d{1,2})?\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[.\s\/\-]*(\d{2,4})\b/);
    if (mNameMatch) {
      const mIdx = months.indexOf(mNameMatch[2]) + 1;
      const yr = mNameMatch[3].length === 2 ? '20' + mNameMatch[3] : mNameMatch[3];
      const dy = mNameMatch[1] || 1;
      const iso = toISO(yr, mIdx, dy);
      if (lo.match(/\b(exp|expiry|best before|use by|bb)\b/)) { expDate = expDate || iso; }
      if (lo.match(/\b(mfg|mfd|manufactured|dom)\b/)) { mfgDate = mfgDate || iso; }
      if (!expDate && !mfgDate) expDate = iso;
      continue;
    }

    // 4. "Best Before N months" / "Best Before N years" (relative)
    //    Calculate expDate from mfgDate or today
    const bbMonths = lo.match(/best\s*before\s*(\d+)\s*months?/);
    if (bbMonths) {
      const base = mfgDate ? new Date(mfgDate) : new Date(today);
      base.setMonth(base.getMonth() + parseInt(bbMonths[1]));
      expDate = expDate || base.toISOString().split('T')[0];
      continue;
    }

    const bbYears = lo.match(/best\s*before\s*(\d+)\s*years?/);
    if (bbYears) {
      const base = mfgDate ? new Date(mfgDate) : new Date(today);
      base.setFullYear(base.getFullYear() + parseInt(bbYears[1]));
      expDate = expDate || base.toISOString().split('T')[0];
      continue;
    }

    // 5. "Use within N months" / "Use within N days"
    const uwMonths = lo.match(/use\s*within\s*(\d+)\s*months?/);
    if (uwMonths) {
      const base = mfgDate ? new Date(mfgDate) : new Date(today);
      base.setMonth(base.getMonth() + parseInt(uwMonths[1]));
      expDate = expDate || base.toISOString().split('T')[0];
      continue;
    }

    const uwDays = lo.match(/use\s*within\s*(\d+)\s*days?/);
    if (uwDays) {
      const base = mfgDate ? new Date(mfgDate) : new Date(today);
      base.setDate(base.getDate() + parseInt(uwDays[1]));
      expDate = expDate || base.toISOString().split('T')[0];
      continue;
    }

    // 6. Standalone 4-digit year that looks like a future expiry year
    const yearOnly = lo.match(/\b(202[4-9]|203\d)\b/);
    if (yearOnly && lo.match(/\b(exp|expiry|best before|bb)\b/)) {
      expDate = expDate || `${yearOnly[1]}-12-31`;
    }
  }

  // ── Guess product name: first "title-case" line with 2+ alphabetic words ──
  for (const line of lines) {
    if (line.length > 3 && line.length < 50 && /[a-zA-Z]{3}/.test(line) && !/\d{4}/.test(line)) {
      nameGuess = line.trim();
      break;
    }
  }

  return { expDate, mfgDate, nameGuess };
}
