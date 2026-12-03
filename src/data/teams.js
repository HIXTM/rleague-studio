import GENERATED_TEAMS from './teams.generated.json';

// Extra convenient aliases for common short names / English spellings
const EXTRA_ALIASES = {
  'ifbk-akuly': ['sharks masters', 'sharks', 'акулы'],
  'varyag': ['варяг'],
  'hokkeynyy-gorod-ska': ['хг ска', 'ска'],
  'hokkeynyy-gorod-ska-2': ['хг ска-2', 'ска-2', 'ска 2'],
  'yu-piter': ['юпитер', 'ю питер', 'u-piter'],
  'nord-siti': ['nord city', 'норд-сити'],
  'dyussh-chempion': ['дюсш чемпион', 'чемпион', 'сш чемпион', 'дюсш'],
};

function normKey(s) {
  return (s || '')
    .replace(/&#34;|&quot;/gi, '')
    .replace(/["'«»„“]/g, '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ')
    .trim();
}

export const TEAMS = GENERATED_TEAMS.map(t => ({
  ...t,
  aliases: [...new Set([normKey(t.name), ...(t.aliases || []).map(normKey), ...(EXTRA_ALIASES[t.slug] || []).map(normKey)])].filter(Boolean),
}));

export function resolveTeam(rawName, customLogos = {}) {
  const clean = (rawName || '').replace(/&#34;|&quot;/gi, '"').trim();
  const low = normKey(clean);

  // 1. Custom uploaded logo first
  if (customLogos[low]) {
    return { name: clean, logoUrl: customLogos[low], initials: getInitials(clean), isCustom: true };
  }

  // 2. Exact name or alias match
  for (const t of TEAMS) {
    if (normKey(t.name) === low || t.aliases.includes(low)) {
      return {
        name: clean || t.name,
        slug: t.slug,
        colorLogo: `./logos/color/${t.slug}.png`,
        monoLogo: `./logos/mono/${t.slug}.png`,
        initials: t.initials,
      };
    }
  }

  // 3. Partial match (longest alias wins so "Оккервиль Black" beats "Оккервиль")
  let best = null;
  let bestLen = 0;
  for (const t of TEAMS) {
    for (const a of t.aliases) {
      if (a.length >= 4 && low.includes(a) && a.length > bestLen) {
        best = t;
        bestLen = a.length;
      }
    }
  }
  if (best) {
    return {
      name: clean || best.name,
      slug: best.slug,
      colorLogo: `./logos/color/${best.slug}.png`,
      monoLogo: `./logos/mono/${best.slug}.png`,
      initials: best.initials,
    };
  }

  return {
    name: clean || 'Команда',
    slug: null,
    colorLogo: null,
    monoLogo: null,
    initials: getInitials(clean),
  };
}

export function getInitials(name) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}
