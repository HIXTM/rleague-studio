import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const OUT_COLOR = path.resolve('public/logos/color');
const OUT_MONO = path.resolve('public/logos/mono');
const OUT_JSON = path.resolve('src/data/teams.generated.json');
fs.mkdirSync(OUT_COLOR, { recursive: true });
fs.mkdirSync(OUT_MONO, { recursive: true });

function translit(str) {
  const map = {
    а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',
    н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sch',
    ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'
  };
  return str
    .toLowerCase()
    .split('')
    .map(c => (c in map ? map[c] : c))
    .join('')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getInitials(name) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

function cleanAndTrim(raw, w, h) {
  // Check if image already has real transparency
  let transparentCount = 0;
  for (let i = 0; i < w * h; i++) {
    if (raw[i * 4 + 3] < 240) transparentCount++;
  }
  const hasAlpha = transparentCount > w * h * 0.05;

  const colorOut = Buffer.from(raw);
  const monoOut = Buffer.from(raw);

  if (!hasAlpha) {
    // Flood-fill white/near-white background from edges
    const visited = new Uint8Array(w * h);
    const bg = new Uint8Array(w * h);
    const queue = [];

    const isLightBg = (idx) => {
      const r = raw[idx * 4], g = raw[idx * 4 + 1], b = raw[idx * 4 + 2];
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      return lum > 225 && sat < 25;
    };

    for (let x = 0; x < w; x++) {
      for (const y of [0, h - 1]) {
        const i = y * w + x;
        if (!visited[i] && isLightBg(i)) { visited[i] = 1; bg[i] = 1; queue.push(i); }
      }
    }
    for (let y = 0; y < h; y++) {
      for (const x of [0, w - 1]) {
        const i = y * w + x;
        if (!visited[i] && isLightBg(i)) { visited[i] = 1; bg[i] = 1; queue.push(i); }
      }
    }

    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      const cx = cur % w, cy = (cur - cx) / w;
      const neighbors = [
        cx > 0 ? cur - 1 : -1,
        cx < w - 1 ? cur + 1 : -1,
        cy > 0 ? cur - w : -1,
        cy < h - 1 ? cur + w : -1,
      ];
      for (const n of neighbors) {
        if (n >= 0 && !visited[n] && isLightBg(n)) {
          visited[n] = 1;
          bg[n] = 1;
          queue.push(n);
        }
      }
    }

    for (let i = 0; i < w * h; i++) {
      if (bg[i]) {
        colorOut[i * 4 + 3] = 0;
        monoOut[i * 4 + 3] = 0;
      }
    }
  }

  // Compute tight bounding box of non-transparent pixels & build monochrome buffer
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const a = colorOut[i * 4 + 3];
      if (a > 20) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;

        const r = colorOut[i * 4], g = colorOut[i * 4 + 1], b = colorOut[i * 4 + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const gray = Math.max(44, Math.min(235, Math.round(44 + (lum / 255) * 185)));
        monoOut[i * 4] = gray;
        monoOut[i * 4 + 1] = gray;
        monoOut[i * 4 + 2] = gray;
        monoOut[i * 4 + 3] = a;
      } else {
        monoOut[i * 4 + 3] = 0;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return { colorOut, monoOut, crop: { left: 0, top: 0, width: w, height: h } };
  }
  return {
    colorOut,
    monoOut,
    crop: { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 },
  };
}

// Fetch teams page from rliga.join.hockey
const res = await fetch('https://rliga.join.hockey/participants/teams');
const html = await res.text();

// Parse each team block: look for /team/<id> link + logo img + team title
const teamMap = new Map();
const cardRegex = /href="\/team\/(\d+)"[\s\S]{0,1200}?src="(https:\/\/st\.joinsport\.io\/team\/\1\/logo\/[^"]+)"[\s\S]{0,600}?<div[^>]*class="[^"]*title[^"]*"[^>]*>([\s\S]*?)<\/div>/gi;
let m;
while ((m = cardRegex.exec(html)) !== null) {
  const id = m[1];
  const logoUrl = m[2];
  const name = m[3].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  if (name && !teamMap.has(name.toLowerCase())) {
    teamMap.set(name.toLowerCase(), { id, name, logoUrl });
  }
}

// Fallback parser if HTML structure differs slightly
if (teamMap.size < 10) {
  const logoMatches = [...html.matchAll(/https:\/\/st\.joinsport\.io\/team\/(\d+)\/logo\/[^"'\s)]+/gi)];
  for (const lm of logoMatches) {
    const id = lm[1];
    const logoUrl = lm[0];
    const idx = lm.index;
    const chunk = html.slice(idx, idx + 800);
    // Find nearest text inside an anchor to /team/<id> or heading
    const nameMatch =
      chunk.match(/<a[^>]+href="\/team\/\d+"[^>]*>\s*([^<]{2,60})\s*<\/a>/i) ||
      chunk.match(/<div[^>]*class="[^"]*name[^"]*"[^>]*>\s*([^<]{2,60})\s*<\/div>/i) ||
      chunk.match(/<span[^>]*>\s*([А-ЯЁA-Z][^<]{1,50})\s*<\/span>/i);
    if (nameMatch) {
      const name = nameMatch[1].replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
      if (name && !teamMap.has(name.toLowerCase())) {
        teamMap.set(name.toLowerCase(), { id, name, logoUrl });
      }
    }
  }
}

console.log(`Found ${teamMap.size} teams on rliga.join.hockey`);

const catalog = [];
for (const team of teamMap.values()) {
  const slug = translit(team.name) || `team-${team.id}`;
  try {
    // Try higher-res original URL first (without _100x100), fallback to _100x100
    const hiResUrl = team.logoUrl.replace(/_\d+x\d+(\.\w+)$/, '$1');
    let imgRes = await fetch(hiResUrl);
    if (!imgRes.ok) imgRes = await fetch(team.logoUrl);
    if (!imgRes.ok) continue;

    const buf = Buffer.from(await imgRes.arrayBuffer());
    const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const { colorOut, monoOut, crop } = cleanAndTrim(data, info.width, info.height);

    const saveSquare = async (rawBuf, outPath) => {
      await sharp(rawBuf, { raw: { width: info.width, height: info.height, channels: 4 } })
        .extract(crop)
        .resize(144, 144, { fit: 'inside', withoutEnlargement: false })
        .resize(160, 160, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toFile(outPath);
    };

    await saveSquare(colorOut, path.join(OUT_COLOR, `${slug}.png`));
    await saveSquare(monoOut, path.join(OUT_MONO, `${slug}.png`));

    catalog.push({
      slug,
      name: team.name,
      aliases: [team.name.toLowerCase()],
      initials: getInitials(team.name),
    });
    console.log(`  OK: ${team.name} -> ${slug}.png`);
  } catch (err) {
    console.error(`  FAIL: ${team.name}:`, err.message);
  }
}

fs.writeFileSync(OUT_JSON, JSON.stringify(catalog, null, 2));
console.log(`Saved ${catalog.length} teams to src/data/teams.generated.json`);
