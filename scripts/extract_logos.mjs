import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

const SRC = 'C:/Users/hixtm/.gemini/antigravity/brain/09a564d5-d38c-4960-941e-66eba06b74c1/.user_uploaded/media_1796135807791_fe91381b.jpg';
const OUT_COLOR = path.resolve('public/logos/color');
const OUT_MONO = path.resolve('public/logos/mono');
fs.mkdirSync(OUT_COLOR, { recursive: true });
fs.mkdirSync(OUT_MONO, { recursive: true });

const meta = await sharp(SRC).metadata();
const W = meta.width;
const H = meta.height;
console.log(`Source image: ${W}x${H}`);

// Reference has 12 rows. Let's compute normalized row centers (row 0..11)
// Looking at the image: row 0 starts around y=16.5%, row 11 ends around y=87.3%
// Left logo column is centered around x=12.8%, right logo column around x=87.2%
const rowCount = 12;
const firstRowCenterY = 0.190;
const lastRowCenterY = 0.848;
const stepY = (lastRowCenterY - firstRowCenterY) / (rowCount - 1);

const leftX = 0.128;
const rightX = 0.871;
const boxW = Math.round(W * 0.062);
const boxH = Math.round(H * 0.044);

// Map each unique team to its cleanest (row, side) in the reference image
const targets = [
  { slug: 'nizhegorodets',     row: 0, side: 'left'  },
  { slug: 'nevskaya-druzhina', row: 0, side: 'right' },
  { slug: 'sparta',            row: 1, side: 'left'  },
  { slug: 'shuyskie-lastochki',row: 2, side: 'left'  },
  { slug: 'lada',              row: 2, side: 'right' },
  { slug: 'nika',              row: 3, side: 'left'  },
  { slug: 'neva',              row: 5, side: 'right' },
  { slug: 'u-piter',           row: 7, side: 'right' },
  { slug: 'okkervil',          row: 8, side: 'left'  },
  { slug: 'varyag',            row: 8, side: 'right' },
  { slug: 'ska-2',             row: 9, side: 'right' },
  { slug: 'nord-city',         row: 11, side: 'left' },
];

function extractCleanLogo(raw, w, h) {
  // Flood-fill from border pixels that are light gray/white (card background ~230..255)
  const visited = new Uint8Array(w * h);
  const bg = new Uint8Array(w * h);
  const queue = [];

  const isLightBg = (idx) => {
    const r = raw[idx * 4], g = raw[idx * 4 + 1], b = raw[idx * 4 + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const sat = maxC - minC;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    return lum > 205 && sat < 28;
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

  // Apply alpha: transparent for bg, soft anti-aliased edge for near-bg pixels touching bg
  const colorOut = Buffer.from(raw);
  const monoOut = Buffer.from(raw);

  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (bg[i]) {
        colorOut[i * 4 + 3] = 0;
        monoOut[i * 4 + 3] = 0;
      } else {
        const r = raw[i * 4], g = raw[i * 4 + 1], b = raw[i * 4 + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        // Monochrome charcoal (#2C2C2C) with contrast-preserved grayscale
        const gray = Math.max(44, Math.min(235, Math.round(44 + (lum / 255) * 185)));
        monoOut[i * 4] = gray;
        monoOut[i * 4 + 1] = gray;
        monoOut[i * 4 + 2] = gray;
        monoOut[i * 4 + 3] = 255;

        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return { colorOut, monoOut, crop: { left: 0, top: 0, width: w, height: h } };
  }
  const pad = 2;
  const left = Math.max(0, minX - pad);
  const top = Math.max(0, minY - pad);
  const width = Math.min(w - left, maxX - minX + 1 + pad * 2);
  const height = Math.min(h - top, maxY - minY + 1 + pad * 2);
  return { colorOut, monoOut, crop: { left, top, width, height } };
}

for (const t of targets) {
  const cy = Math.round(H * (firstRowCenterY + t.row * stepY));
  const cx = Math.round(W * (t.side === 'left' ? leftX : rightX));
  const left = Math.max(0, cx - Math.round(boxW / 2));
  const top = Math.max(0, cy - Math.round(boxH / 2));

  const { data, info } = await sharp(SRC)
    .extract({ left, top, width: boxW, height: boxH })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { colorOut, monoOut, crop } = extractCleanLogo(data, info.width, info.height);

  // Resize tightly cropped logo to fit nicely inside 128x128 transparent square
  const makeSquarePng = async (buf, outFile) => {
    await sharp(buf, { raw: { width: info.width, height: info.height, channels: 4 } })
      .extract(crop)
      .resize(112, 112, { fit: 'inside', withoutEnlargement: false })
      .extend({
        top: 8, bottom: 8, left: 8, right: 8,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .resize(128, 128, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile(outFile);
  };

  await makeSquarePng(colorOut, path.join(OUT_COLOR, `${t.slug}.png`));
  await makeSquarePng(monoOut, path.join(OUT_MONO, `${t.slug}.png`));
  console.log(`Extracted ${t.slug}: crop=${crop.width}x${crop.height}`);
}
