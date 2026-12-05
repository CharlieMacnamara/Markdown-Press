// Shelf-edge data strips: six 285 x 30 mm strips on one A4 landscape sheet.
// The strip is the artwork, not the page: A4 is 210 mm tall, so six 30 mm
// strips use 180 mm; the remaining 29.5 mm becomes a 15 mm top margin and a
// 14.5 mm bottom margin. The rows are contiguous, so one cut separates two
// exact strips. Each strip is centred with 6 mm paper margin left and right:
// a 285 mm insert leaves 7.5 mm clearance at each end of a 300 mm holder, and
// keeps the cut guides inside a normal printer's printable width. The sheet is
// 209.5 mm, deliberately 0.5 mm under the page to avoid a blank second page.
const fs = require('fs');
const path = require('path');

const DEFAULT_ASSETS_DIR = path.join(__dirname, '..', 'strip-assets');

// The default deal copy is deliberately factual: quantity, bottle size and
// price. Both are genuine multi-buy/bundle prices at £10; the seeded choice
// only changes whether the strip offers three or four bottles.
const DEFAULT_DEALS = [
  '3 × 10ml £10',
  '4 × 10ml £10',
];

const IMAGE_EXTENSIONS = ['.svg', '.png', '.webp', '.jpg', '.jpeg'];
const EXTENSION_PRIORITY = Object.fromEntries(
  IMAGE_EXTENSIONS.map((extension, index) => [extension, index])
);
const MIME_TYPES = {
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// A seed can be a number, a numeric string or a short word. Numeric seeds are
// used directly so `seed: 20261128` is easy to read and share; words are
// hashed with FNV-1a so `--seed proof` is still reproducible.
function toSeed(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value >>> 0;

  const text = String(value == null ? '' : value).trim();
  if (!text) return 0;
  if (/^\d+$/.test(text)) return Number(text) >>> 0;

  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

// Mulberry32: tiny, deterministic, and good enough for picking a proof sheet's
// deal mix. The same seed always produces the same sheet.
function mulberry32(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(values, random) {
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return values;
}

function resolveStripSeed(strips, options = {}) {
  const raw = options.seed != null && options.seed !== ''
    ? options.seed
    : strips && strips.seed;

  return raw != null && raw !== '' ? toSeed(raw) : (Date.now() >>> 0);
}

// When every strip leaves `deal` blank, deal a balanced pack (three of each
// for a six-brand sheet) instead of six independent coin flips. That keeps the
// proof readable and guarantees both price points appear; the order is still
// seeded random. A partial source fills only its blanks at random.
function assignDeals(strips, seed, dealOptions = DEFAULT_DEALS) {
  const deals = Array.isArray(dealOptions) && dealOptions.length
    ? dealOptions.filter(Boolean)
    : DEFAULT_DEALS;
  const random = mulberry32(toSeed(seed));
  const assigned = strips.map((strip) => ({ ...strip }));
  const blanks = assigned
    .map((strip, index) => (strip.deal && !/^random$/i.test(strip.deal) ? -1 : index))
    .filter((index) => index >= 0);

  if (blanks.length === assigned.length) {
    const pool = assigned.map((_, index) => deals[index % deals.length]);
    shuffle(pool, random);
    blanks.forEach((index, poolIndex) => {
      assigned[index].deal = pool[poolIndex];
    });
    return assigned;
  }

  blanks.forEach((index) => {
    assigned[index].deal = deals[Math.floor(random() * deals.length)];
  });
  return assigned;
}

// Split "4 × 10ml £10" into the quantity lead and the price. The price is the
// visual anchor, so it gets its own span. A trailing separator or the word
// "for" is dropped, so the rendered block is just quantity + price.
function splitDeal(deal) {
  const text = String(deal || '').trim();
  const match = text.match(/^(.*?)\s*((?:£|&pound;)\s?\d+(?:\.\d{1,2})?)\s*$/i);
  if (!match) return { lead: text, price: '' };

  const lead = match[1]
    .replace(/\s*[—–-]\s*$/, '')
    .replace(/\s+for\s*$/i, '')
    .trim();

  return { lead, price: match[2].trim() };
}

function isPathInside(parent, child) {
  const relative = path.relative(parent, child);
  return relative && !relative.startsWith('..') && !path.isAbsolute(relative);
}

function readAsset(file, assetsDir) {
  const fullPath = path.join(assetsDir, file);
  if (!isPathInside(assetsDir, fullPath)) return null;

  const extension = path.extname(file).toLowerCase();
  const mime = MIME_TYPES[extension];
  if (!mime) return null;

  try {
    const base64 = fs.readFileSync(fullPath).toString('base64');
    return `data:${mime};base64,${base64}`;
  } catch {
    return null;
  }
}

// A brand can name a file explicitly (`logo: elux.svg`) or rely on the
// filename matching the brand slug (`elux.svg`, `bar-juice.png`). Prefix
// matches such as `bar-juice-5000.png` are accepted only when the slug starts
// with the brand slug plus a separator, never a random substring.
function findLogo(brand, logo, assetsDir) {
  if (!assetsDir) return null;

  const explicit = logo ? path.basename(String(logo).trim()) : '';
  if (explicit) {
    const dataUrl = readAsset(explicit, assetsDir);
    if (dataUrl) return { dataUrl, file: explicit };
  }

  let files;
  try {
    files = fs.readdirSync(assetsDir);
  } catch {
    return null;
  }

  const brandSlug = slugify(brand);
  if (!brandSlug) return null;

  const candidates = files
    .filter((file) => IMAGE_EXTENSIONS.includes(path.extname(file).toLowerCase()))
    .map((file) => ({ file, slug: slugify(path.basename(file, path.extname(file))) }))
    .filter(({ slug }) => slug === brandSlug || slug.startsWith(`${brandSlug}-`))
    .sort((a, b) => {
      if (a.slug.length !== b.slug.length) return a.slug.length - b.slug.length;
      const aExtension = path.extname(a.file).toLowerCase();
      const bExtension = path.extname(b.file).toLowerCase();
      return (
        (EXTENSION_PRIORITY[aExtension] ?? IMAGE_EXTENSIONS.length) -
        (EXTENSION_PRIORITY[bExtension] ?? IMAGE_EXTENSIONS.length)
      ) || a.file.localeCompare(b.file);
    });

  for (const candidate of candidates) {
    const dataUrl = readAsset(candidate.file, assetsDir);
    if (dataUrl) return { dataUrl, file: candidate.file };
  }

  return null;
}

function generateStripsHTML(strips, cssContent, options = {}) {
  const source = strips || { title: 'Data strips', strips: [] };
  const seed = options.seed != null ? toSeed(options.seed) : resolveStripSeed(source);
  const assigned = assignDeals(source.strips || [], seed, options.deals);
  const assetsDir = options.assetsDir === undefined ? DEFAULT_ASSETS_DIR : options.assetsDir;
  const title = source.title || 'Data strips';

  const stripHtml = assigned
    .map((strip) => {
      const logo = findLogo(strip.brand, strip.logo, assetsDir);
      const deal = splitDeal(strip.deal);
      const logoMarkup = logo
        ? `<img class="strip-logo" src="${logo.dataUrl}" alt="${escapeHtml(strip.brand)}">`
        : `<span class="strip-wordmark">${escapeHtml(strip.brand)}</span>`;
      const leadMarkup = deal.lead
        ? `<span class="strip-deal-lead">${escapeHtml(deal.lead)}</span>`
        : '';
      const priceMarkup = deal.price
        ? `<span class="strip-deal-price">${escapeHtml(deal.price)}</span>`
        : '';

      return `    <section class="strip" data-brand="${escapeHtml(strip.brand)}" data-deal="${escapeHtml(strip.deal)}">
      <div class="strip-logo-box">${logoMarkup}</div>
      <div class="strip-deal">${leadMarkup} ${priceMarkup}</div>
    </section>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en-GB">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="strip-seed" content="${seed}">
  <title>${escapeHtml(title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800;900&display=swap" rel="stylesheet">
  <style>${cssContent}</style>
  <style>/* The strip sheet is its own A4 landscape document; pin the paper so
     printing this HTML directly matches the CLI export. */
  @page { size: 297mm 210mm; margin: 0; }
  </style>
</head>
<body class="strips-page">
  <main class="strips-sheet" data-seed="${seed}">
${stripHtml}
  </main>
</body>
</html>`;
}

module.exports = {
  DEFAULT_DEALS,
  assignDeals,
  generateStripsHTML,
  resolveStripSeed,
  splitDeal,
  toSeed,
};
