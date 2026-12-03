import { ARENAS, DIVISIONS } from '../brand/tokens.js';

const MONTHS_RU = {
  января: 'ЯНВАРЯ', янв: 'ЯНВАРЯ', '01': 'ЯНВАРЯ',
  февраля: 'ФЕВРАЛЯ', фев: 'ФЕВРАЛЯ', '02': 'ФЕВРАЛЯ',
  марта: 'МАРТА', мар: 'МАРТА', '03': 'МАРТА',
  апреля: 'АПРЕЛЯ', апр: 'АПРЕЛЯ', '04': 'АПРЕЛЯ',
  мая: 'МАЯ', '05': 'МАЯ',
  июня: 'ИЮНЯ', июн: 'ИЮНЯ', '06': 'ИЮНЯ',
  июля: 'ИЮЛЯ', июл: 'ИЮЛЯ', '07': 'ИЮЛЯ',
  августа: 'АВГУСТА', авг: 'АВГУСТА', '08': 'АВГУСТА',
  сентября: 'СЕНТЯБРЯ', сен: 'СЕНТЯБРЯ', сент: 'СЕНТЯБРЯ', '09': 'СЕНТЯБРЯ',
  октября: 'ОКТЯБРЯ', окт: 'ОКТЯБРЯ', '10': 'ОКТЯБРЯ',
  ноября: 'НОЯБРЯ', ноя: 'НОЯБРЯ', '11': 'НОЯБРЯ',
  декабря: 'ДЕКАБРЯ', дек: 'ДЕКАБРЯ', '12': 'ДЕКАБРЯ',
};

export function normalizeDivision(raw) {
  if (!raw) return '';
  let cleaned = raw
    .trim()
    .replace(/[()[\],.;:|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

  // Handle "Р-лига u10", "Р-лига 3", "Р-лига w", "R-League 2", etc.
  const leaguePrefix = cleaned.match(/^(?:р|p|r)[\s-]*лига\s+(.+)$/i) || cleaned.match(/^r[\s-]*league\s+(.+)$/i);
  if (leaguePrefix) {
    cleaned = leaguePrefix[1].trim();
    if (/^[1-4]$/.test(cleaned)) return `Р${cleaned}`;
    if (cleaned === 'w' || cleaned === 'ж') return 'Pw';
  }

  for (const d of DIVISIONS) {
    if (d.id.toLowerCase() === cleaned || d.aliases.includes(cleaned)) {
      return d.id;
    }
  }
  return '';
}

function detectArena(text) {
  const low = text.toLowerCase();
  // Check specific field #2 before generic Fabrika #1
  const ordered = [...ARENAS].sort((a, b) => (b.id === 'fabrika-2' ? 1 : a.id === 'fabrika-2' ? -1 : 0));
  for (const a of ordered) {
    if (a.keywords.some(k => low.includes(k))) return a.id;
  }
  if (low.includes('фабрика') || low.includes('софийск') || low.includes('fabrika')) return 'fabrika-1';
  return null;
}

function detectDate(text) {
  // Numeric: 18.10.2026 or 18/10/2026 or 18-10-2026
  const numMatch = text.match(/\b(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2,4}))?\b/);
  if (numMatch) {
    const day = parseInt(numMatch[1], 10);
    const monKey = numMatch[2].padStart(2, '0');
    const year = numMatch[3] ? (numMatch[3].length === 2 ? `20${numMatch[3]}` : numMatch[3]) : '2026';
    if (MONTHS_RU[monKey] && day >= 1 && day <= 31) {
      return `${day} ${MONTHS_RU[monKey]} ${year}`;
    }
  }
  // Russian text date: 18 октября 2026
  const ruMatch = text.match(/\b(\d{1,2})\s+([а-яё]+)(?:\s+(\d{4}))?\b/i);
  if (ruMatch) {
    const day = parseInt(ruMatch[1], 10);
    const mon = MONTHS_RU[ruMatch[2].toLowerCase()];
    const year = ruMatch[3] || '2026';
    if (mon && day >= 1 && day <= 31) {
      return `${day} ${mon} ${year}`;
    }
  }
  return null;
}

function stripQuotes(s) {
  let out = (s || '').trim();
  while (out.length >= 2 && /^["'«»„“]/.test(out) && /["'«»„“]$/.test(out)) {
    out = out.slice(1, -1).trim();
  }
  return out;
}

function splitTeams(str) {
  const cleaned = str.trim();
  // Try explicit separators: " - ", " — ", " – ", " vs ", " против ", " : ", "\t"
  const seps = [/\t+/, /\s+vs\.?\s+/i, /\s+против\s+/i, /\s+[—–-]\s+/, /\s*—\s*/, /\s*–\s*/, /\s+:\s+/];
  for (const sep of seps) {
    const parts = cleaned.split(sep).map(stripQuotes).filter(Boolean);
    if (parts.length >= 2) {
      return [parts[0], parts.slice(1).join(' ')];
    }
  }
  // Fallback: hyphen without spaces if not part of known hyphenated names like "СКА-2" or "Ю-Питер"
  const safeHyphen = cleaned.replace(/(СКА|Ю)-/gi, '$1§').split('-').map(s => stripQuotes(s.replace(/§/g, '-'))).filter(Boolean);
  if (safeHyphen.length === 2) return safeHyphen;
  return [stripQuotes(cleaned), ''];
}

/**
 * Universal schedule parser.
 * Accepts almost any human or Excel-pasted format:
 *   "NEVA Arena Centre, 18.10.2026"
 *   "09:00 | U10 | Нижегородец - Невская Дружина"
 *   "10:00 Спарта Dark — Нижегородец (Pw)"
 *   "11.00\tPw\tШуйские ласточки\tЛада"
 */
export function parseScheduleText(rawText) {
  const lines = (rawText || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  let arenaId = null;
  let dateStr = null;
  let headerDivision = '';
  const matches = [];

  for (const line of lines) {
    // Strip full numeric dates before checking for time so "25.10.2026" is never misread as time
    const lineNoDate = line.replace(/\b\d{1,2}[./-]\d{1,2}[./-]\d{2,4}\b/g, ' ');
    const timeMatch = lineNoDate.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/);

    if (!timeMatch) {
      // Metadata line (arena, date, or division header)
      const a = detectArena(line);
      if (a) arenaId = a;
      const d = detectDate(line);
      if (d) dateStr = d;
      for (const tok of line.split(/[\s,|/]+/)) {
        const div = normalizeDivision(tok);
        if (div) headerDivision = div;
      }
      continue;
    }

    // Match line!
    const hh = timeMatch[1].padStart(2, '0');
    const mm = timeMatch[2];
    const time = `${hh}:${mm}`;

    // Also check if arena is mentioned on the same line
    const lineArena = detectArena(line);
    if (lineArena && !arenaId) arenaId = lineArena;

    // Remove time from line
    let rest = line.replace(timeMatch[0], ' ').trim();

    // Remove leading/trailing pipes or separators
    rest = rest.replace(/^[|,;–—-]+\s*/, '').replace(/\s*[|,;–—-]+$/, '').trim();

    // Check if pipe-delimited or tab-delimited columns
    let div = '';
    let home = '';
    let away = '';

    const pipeCols = rest.split(/\s*[|]\s*/).filter(Boolean);
    const tabCols = rest.split(/\t+/).map(s => s.trim()).filter(Boolean);

    if (pipeCols.length >= 2 || tabCols.length >= 2) {
      const cols = pipeCols.length >= 2 ? pipeCols : tabCols;
      const teamCols = [];
      for (const col of cols) {
        const maybeDiv = normalizeDivision(col);
        if (maybeDiv && !div) {
          div = maybeDiv;
        } else {
          teamCols.push(col);
        }
      }
      if (teamCols.length >= 2) {
        home = teamCols[0];
        away = teamCols[1];
      } else if (teamCols.length === 1) {
        [home, away] = splitTeams(teamCols[0]);
      }
    } else {
      // Free-form line: extract division token from start, end, or parentheses
      const parenMatch = rest.match(/\(([^)]+)\)/);
      if (parenMatch) {
        const maybeDiv = normalizeDivision(parenMatch[1]);
        if (maybeDiv) {
          div = maybeDiv;
          rest = rest.replace(parenMatch[0], ' ').trim();
        }
      }
      if (!div) {
        const tokens = rest.split(/\s+/);
        if (tokens.length >= 3) {
          const firstDiv = normalizeDivision(tokens[0]);
          const lastDiv = normalizeDivision(tokens[tokens.length - 1]);
          if (firstDiv) {
            div = firstDiv;
            rest = tokens.slice(1).join(' ');
          } else if (lastDiv) {
            div = lastDiv;
            rest = tokens.slice(0, -1).join(' ');
          }
        }
      }
      [home, away] = splitTeams(rest);
    }

    matches.push({
      id: `m_${matches.length}_${Date.now()}`,
      time,
      division: div || headerDivision || '',
      home: home.trim(),
      away: away.trim(),
    });
  }

  // Auto-suggest theme based on detected divisions
  const uniqueDivs = [...new Set(matches.map(m => m.division).filter(Boolean))];
  let suggestedTheme = 'mono';
  let suggestedDivision = headerDivision || (uniqueDivs.length === 1 ? uniqueDivs[0] : 'Р3');

  if (uniqueDivs.length === 1) {
    if (uniqueDivs[0] === 'Pw') suggestedTheme = 'magenta';
    else suggestedTheme = 'blue';
  } else if (uniqueDivs.length === 0 && headerDivision) {
    suggestedTheme = headerDivision === 'Pw' ? 'magenta' : 'blue';
  }

  return {
    arenaId,
    dateStr,
    matches,
    suggestedTheme,
    suggestedDivision,
  };
}
