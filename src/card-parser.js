// Standalone parser for the card.md key:value format.
// NOT related to src/parser.js (the CV markdown parser) — do not cross-require.
// The poster parser is a close cousin but the card has its own, smaller field
// set (no body list), so the two stay separate.

const KEY_RE = /^([a-z-]+):\s?(.*)$/;
const HEADING_RE = /^#\s?(.*)$/;

// Normalize `qr-url` / `qr-caption` to the camelCase properties on output.
const KEY_ALIASES = { 'qr-url': 'qrUrl', 'qr-caption': 'qrCaption' };

function parseCard(source) {
  const card = {
    name: '',
    kicker: '',
    headline: '',
    role: '',
    heading: '',
    pitch: '',
    email: '',
    website: '',
    offer: '',
    qrUrl: '',
    qrCaption: '',
  };

  const lines = String(source).split('\n');

  for (const line of lines) {
    const headingMatch = line.match(HEADING_RE);
    if (headingMatch) {
      if (!card.name) card.name = headingMatch[1];
      continue;
    }

    const keyLine = line.match(KEY_RE);
    if (keyLine) {
      const key = KEY_ALIASES[keyLine[1]] || keyLine[1];
      if (Object.prototype.hasOwnProperty.call(card, key)) {
        card[key] = keyLine[2];
      }
    }
  }

  return card;
}

module.exports = { parseCard };
