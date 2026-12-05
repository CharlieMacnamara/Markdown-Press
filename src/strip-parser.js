// Standalone parser for the shelf-edge data strip markdown format.
// NOT related to src/parser.js (the CV markdown parser) — do not cross-require.
//
// The source is deliberately small and hand-editable:
//
//   # Vape liquid data strips
//
//   seed: 20261128
//
//   ## Elux
//   logo: elux.svg
//
//   ## Bar Liq
//   deal: 4 × 10ml — £10
//
// A brand heading starts a strip. `logo` names a file in strip-assets/;
// `deal` pins the copy. When `deal` is left out the builder picks one of its
// default deals from the seeded random stream, so a reprint is reproducible.

const TITLE_RE = /^#\s+(.*)$/;
const BRAND_RE = /^##\s+(.*)$/;
const KEY_RE = /^(seed|logo|deal)\s*:\s*(.*)$/i;
const COMMENT_RE = /^<!--.*-->$/;

function parseStrips(source) {
  const result = {
    title: 'Data strips',
    seed: null,
    strips: [],
  };

  let current = null;

  for (const rawLine of String(source).split(/\r?\n/)) {
    const line = rawLine.trim();

    if (!line) continue;
    if (COMMENT_RE.test(line)) continue;

    const title = line.match(TITLE_RE);
    if (title) {
      // Only the first level-one heading is the document title; a stray one
      // after a brand must not silently rename the sheet.
      if (!current && result.strips.length === 0) result.title = title[1].trim();
      continue;
    }

    const brand = line.match(BRAND_RE);
    if (brand) {
      current = {
        brand: brand[1].trim(),
        logo: '',
        deal: '',
      };
      result.strips.push(current);
      continue;
    }

    const key = line.match(KEY_RE);
    if (key) {
      const name = key[1].toLowerCase();
      const value = key[2].trim();

      if (name === 'seed' && !current) {
        result.seed = value;
      } else if (current) {
        current[name] = value;
      }
      continue;
    }

    // Anything else (prose, a blockquote note, a stray table row) is ignored:
    // the strip source is a small fixed format, not general Markdown.
  }

  return result;
}

module.exports = { parseStrips };
