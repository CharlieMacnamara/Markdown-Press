// Standalone parser for the clearance poster markdown format.
// NOT related to src/parser.js (the CV markdown parser) — do not cross-require.

const HEADLINE_RE = /^#\s+(.*)$/;
// Legacy tolerance: older sign sources carried a `qualifier:` line for the
// retired while-stocks-last variants. The key is still recognised so such a
// line is ignored rather than printed as message copy, but it is never
// rendered or returned. Only a line that starts with the literal `qualifier`
// key followed by `:` counts — a colon inside the message must never be
// mistaken for a key.
const LEGACY_QUALIFIER_RE = /^qualifier\s*:\s*(.*)$/;

// A sign paragraph is a run of non-blank lines; join them into one line.
function paragraphOf(lines) {
  return lines.join(' ').replace(/\s+/g, ' ').trim();
}

function parseSign(source) {
  const sign = {
    headline: '',
    message: '',
  };

  let paragraphLines = [];

  // The first plain paragraph is the message; anything after it is ignored.
  const flushParagraph = () => {
    if (!paragraphLines.length) return;
    const text = paragraphOf(paragraphLines);
    paragraphLines = [];
    if (text && !sign.message) sign.message = text;
  };

  for (const rawLine of String(source).split(/\r?\n/)) {
    const line = rawLine.trim();

    if (!line) {
      flushParagraph();
      continue;
    }

    if (line.startsWith('###')) {
      flushParagraph();
      continue;
    }

    const headline = line.match(HEADLINE_RE);
    if (headline) {
      flushParagraph();
      if (!sign.headline) sign.headline = headline[1].trim();
      continue;
    }

    if (LEGACY_QUALIFIER_RE.test(line)) {
      flushParagraph();
      continue;
    }

    paragraphLines.push(line);
  }

  flushParagraph();

  return sign;
}

module.exports = { parseSign };
