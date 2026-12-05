// Google Fonts: a loud display face for the headline, a clean sans for support.
const FONT_LINK =
  'https://fonts.googleapis.com/css2?family=Lilita+One&family=Outfit:wght@400;600;800&display=swap';

// The colour schemes the clearance posters ship with. The theme name maps to
// the .sign--theme-* class in input.css that swaps the --sign-* custom
// properties: deep blue for the 10mg juices clearance, deep violet/magenta for
// the 20mg juices clearance, deep plum/rose for the 5mg juices clearance and
// teal/lime on forest green for the pods.
const SIGN_THEMES = ['blue', 'violet', 'rose', 'pods'];

function resolveTheme(theme) {
  return SIGN_THEMES.includes(theme) ? theme : 'blue';
}

// Decorative splash motif, echoing the mascot's splash art. Drawn for the
// 297x210 landscape canvas as one centred composition: a wide glow behind the
// deal stack with two softer pools at the sides, foam waves along the bottom
// and droplets around the edges. Colours come from --sign-splash-* custom
// properties so the same motif re-skins per theme (blue, violet, rose,
// pods). It is pure decoration: aria-hidden, behind the copy, never carrying
// information.
const SPLASH_SVG = `      <svg class="sign-splashes" viewBox="0 0 297 210" preserveAspectRatio="none" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="sign-glow" cx="50%" cy="50%" r="62%">
            <stop offset="0%" style="stop-color: var(--sign-splash-glow)" stop-opacity="0.5"/>
            <stop offset="45%" style="stop-color: var(--sign-splash-glow)" stop-opacity="0.24"/>
            <stop offset="75%" style="stop-color: var(--sign-splash-glow)" stop-opacity="0.07"/>
            <stop offset="100%" style="stop-color: var(--sign-splash-glow)" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <ellipse cx="148" cy="100" rx="112" ry="92" fill="url(#sign-glow)"/>
        <ellipse cx="46" cy="106" rx="62" ry="60" fill="url(#sign-glow)" opacity="0.45"/>
        <ellipse cx="252" cy="106" rx="62" ry="60" fill="url(#sign-glow)" opacity="0.45"/>
        <path d="M0 176 C 20 166 38 182 58 176 C 82 168 96 150 122 158 C 148 166 164 184 190 176 C 214 168 232 152 258 160 C 276 165 288 176 297 170 L297 210 L0 210 Z" style="fill: var(--sign-splash-glow)" fill-opacity="0.28"/>
        <path d="M0 210 L0 152 C 5 141 18 139 25 148 C 32 157 28 169 37 176 C 46 183 58 176 67 183 C 76 190 73 202 82 207 C 88 210 98 209 104 210 Z" style="fill: var(--sign-splash-deep)" fill-opacity="0.5"/>
        <path d="M297 210 L297 164 C 290 156 278 158 273 166 C 268 174 271 184 263 190 C 256 196 246 192 240 197 C 235 202 237 207 236 210 Z" style="fill: var(--sign-splash-deep)" fill-opacity="0.38"/>
        <path d="M100 210 C 108 199 120 196 128 202 C 134 207 136 209 137 210 Z" style="fill: var(--sign-splash-mid)" fill-opacity="0.32"/>
        <path d="M252 84 C 258 92 258 98 252 101 C 246 98 246 92 252 84 Z" style="fill: var(--sign-splash-mid)" fill-opacity="0.4"/>
        <path d="M30 58 C 36 66 36 72 30 75 C 24 72 24 66 30 58 Z" style="fill: var(--sign-splash-mid)" fill-opacity="0.45"/>
        <circle cx="20" cy="120" r="4.6" style="fill: var(--sign-splash-mid)" fill-opacity="0.5"/>
        <circle cx="34" cy="104" r="2.6" style="fill: var(--sign-splash-mid)" fill-opacity="0.42"/>
        <circle cx="13" cy="88" r="2" style="fill: var(--sign-splash-light)" fill-opacity="0.4"/>
        <circle cx="128" cy="126" r="5" style="fill: var(--sign-splash-deep)" fill-opacity="0.45"/>
        <circle cx="114" cy="110" r="2.8" style="fill: var(--sign-splash-mid)" fill-opacity="0.4"/>
        <circle cx="140" cy="96" r="2.2" style="fill: var(--sign-splash-light)" fill-opacity="0.36"/>
        <circle cx="266" cy="128" r="5.2" style="fill: var(--sign-splash-deep)" fill-opacity="0.45"/>
        <circle cx="280" cy="110" r="2.8" style="fill: var(--sign-splash-mid)" fill-opacity="0.4"/>
        <circle cx="250" cy="146" r="2.4" style="fill: var(--sign-splash-light)" fill-opacity="0.38"/>
        <circle cx="62" cy="196" r="3.2" style="fill: var(--sign-splash-light)" fill-opacity="0.55"/>
        <circle cx="78" cy="188" r="2" style="fill: var(--sign-splash-light)" fill-opacity="0.45"/>
        <circle cx="48" cy="184" r="1.8" style="fill: var(--sign-splash-mid)" fill-opacity="0.5"/>
        <circle cx="188" cy="198" r="3" style="fill: var(--sign-splash-light)" fill-opacity="0.5"/>
        <circle cx="205" cy="190" r="2" style="fill: var(--sign-splash-mid)" fill-opacity="0.42"/>
        <circle cx="222" cy="196" r="1.8" style="fill: var(--sign-splash-light)" fill-opacity="0.42"/>
      </svg>`;

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// The headline's last word is the number the eye should land on first, so it
// is rendered as an oversized price: "ALL JUICES £2" -> "ALL JUICES" + "£2".
// Single-word headlines simply become the price.
function splitHeadline(headline) {
  const tokens = String(headline || '').trim().split(/\s+/).filter(Boolean);
  const price = tokens.length ? tokens.pop() : '';
  const lead = tokens.join(' ');

  return { lead, price };
}

// The pod poster's message is a middot-separated list of deal facts. The copy
// must never break inside a phrase ("kits &" / "refills · all 20mg"), so pod
// messages are set as explicit lines instead: every middot segment but the
// last shares the first line, the final segment gets its own. See
// .sign--theme-pods .sign-message-line in input.css (nowrap), which makes the
// only possible break the dropped separator at the line change — never a
// space inside a phrase. Returns null for single-segment messages, which
// render as one plain paragraph.
function splitPodMessage(message) {
  const segments = String(message)
    .split(/\s*·\s*/)
    .map((segment) => segment.trim())
    .filter(Boolean);

  if (segments.length < 2) return null;

  return {
    lead: segments.slice(0, -1).join(' · '),
    tail: segments[segments.length - 1],
  };
}

// The hero price renders at its 280pt display ceiling and this script clamps
// it down to whatever width the deal column can hold, so a longer price like
// "£2.50" scales to fit instead of clipping: it only ever scales down, the
// ceiling stays in the stylesheet. The fit re-runs when the display font has
// loaded, because the fallback face can be wider than Lilita One. The price
// span is width:max-content + nowrap (input.css) so the measurement sees the
// real glyph width rather than a wrapped or inflated box.
const PRICE_FIT_SCRIPT = `  <script>
  (function () {
    var fit = function () {
      var price = document.querySelector('.sign-headline-price');
      var main = document.querySelector('.sign-main');
      if (!price || !main) return;
      price.style.fontSize = '';
      var available = main.clientWidth;
      for (var i = 0; i < 5 && available > 0; i++) {
        var width = price.getBoundingClientRect().width;
        if (width === 0 || width <= available) break;
        var size = parseFloat(getComputedStyle(price).fontSize);
        var next = Math.floor(size * (available / width) * 0.995);
        if (!(next > 0) || next >= size) break;
        price.style.fontSize = next + 'px';
      }
    };
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(fit);
      document.fonts.addEventListener('loadingdone', fit);
    }
    if (document.readyState === 'complete') {
      fit();
    } else {
      window.addEventListener('load', fit);
    }
  })();
  </script>`;

// theme: 'blue' (10mg juices clearance, default), 'violet' (20mg juices
// clearance), 'rose' (5mg juices clearance) or 'pods' (teal/lime on forest
// green); unknown themes fall back to blue so older callers never render
// unstyled. The poster carries no logo and no shop name — the deal stack is
// the whole composition.
function generateSignHTML(sign, cssContent, theme = 'blue') {
  const headline = sign.headline || '';
  const message = sign.message || '';
  const { lead: headlineLead, price: headlinePrice } = splitHeadline(headline);
  const resolvedTheme = resolveTheme(theme);
  const themeClass = `sign--theme-${resolvedTheme}`;
  const podMessageParts = resolvedTheme === 'pods' ? splitPodMessage(message) : null;

  const headlineLine = headline
    ? `        <p class="sign-headline">${
        headlineLead
          ? `<span class="sign-headline-lead">${escapeHtml(headlineLead)}</span> `
          : ''
      }<span class="sign-headline-price">${escapeHtml(headlinePrice)}</span></p>\n`
    : '';
  // The hidden separator keeps textContent — and so the copy read by tests and
  // assistive tech — byte-equal to the source message while the visible lines
  // break without a dangling middot.
  const messageLine = message
    ? podMessageParts
      ? `        <p class="sign-message"><span class="sign-message-line">${escapeHtml(podMessageParts.lead)}</span><span class="sign-message-sep"> · </span><span class="sign-message-line">${escapeHtml(podMessageParts.tail)}</span></p>\n`
      : `        <p class="sign-message">${escapeHtml(message)}</p>\n`
    : '';
  const title = headline ? escapeHtml(headline) : 'Deal poster';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="${FONT_LINK}" rel="stylesheet">
  <style>${cssContent}</style>
  <style>/* The sign is its own document printed on A4 landscape; pin the paper
     size so printing this HTML directly matches the CLI export. */
  @page { size: 297mm 210mm; margin: 0; }
  </style>
</head>
<body class="sign-page">
  <div class="sign ${themeClass}">
    <div class="sign-panel">
${SPLASH_SVG}
      <div class="sign-main">
${headlineLine}${messageLine}      </div>
    </div>
  </div>
${headlineLine ? PRICE_FIT_SCRIPT : ''}
</body>
</html>`;
}

module.exports = { generateSignHTML };
