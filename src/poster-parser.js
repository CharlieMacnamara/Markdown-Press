// Standalone parser for the poster.md key:value format.
// NOT related to src/parser.js (the CV markdown parser) — do not cross-require.

const KEY_RE = /^([a-z-]+):\s?(.*)$/;
const BULLET_RE = /^-\s?(.*)$/;
const HEADING_RE = /^#\s?(.*)$/;

// Normalize `qr-url` to the camelCase `qrUrl` property on output.
const KEY_ALIASES = { 'qr-url': 'qrUrl' };

function parsePoster(source) {
  const poster = {
    name: '',
    headline: '',
    hook: '',
    offer: '',
    cta: '',
    qrUrl: '',
    footer: '',
    body: [],
  };

  const lines = String(source).split('\n');
  let inBody = false;

  for (const line of lines) {
    const heading = line.match(HEADING_RE);
    if (heading) {
      if (!poster.name) poster.name = heading[1];
      inBody = false;
      continue;
    }

    const keyLine = line.match(KEY_RE);
    if (keyLine) {
      inBody = false;
      const key = keyLine[1];
      if (key === 'body') {
        inBody = true;
      } else if (Object.prototype.hasOwnProperty.call(poster, KEY_ALIASES[key] || key)) {
        poster[KEY_ALIASES[key] || key] = keyLine[2];
      }
      continue;
    }

    if (inBody && line.trim() === '') {
      inBody = false;
      continue;
    }

    if (inBody) {
      const bullet = line.match(BULLET_RE);
      if (bullet) poster.body.push(bullet[1]);
    }
  }

  return poster;
}

module.exports = { parsePoster };
