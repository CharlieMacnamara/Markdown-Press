const fs = require('fs');
const path = require('path');
const MarkdownIt = require('markdown-it');
const { PDFDocument, StandardFonts, rgb } = require('pdf-lib');
const { partDisplayTitle } = require('./guide-parser');

const MIME_TYPES = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

function escapeHtml(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/`/g, '&#96;');
}

function isRemote(value) {
  return /^(?:https?:|data:|blob:)/i.test(String(value || ''));
}

function resolvePath(value, baseDir) {
  let raw = String(value || '').trim();
  if (!raw) throw new Error('A guide asset path is empty');

  // markdown-it normalises a path with spaces to `my%20shot.png`; decode it
  // back to a filesystem path. A literal `%` that is not valid encoding is
  // left alone.
  try {
    raw = decodeURIComponent(raw);
  } catch {
    // Keep the original value.
  }

  if (path.isAbsolute(raw)) return raw;
  return path.resolve(baseDir, raw);
}

function readAsset(value, baseDir) {
  if (isRemote(value)) return value;

  const fullPath = resolvePath(value, baseDir);
  const extension = path.extname(fullPath).toLowerCase();
  const mime = MIME_TYPES[extension];
  if (!mime) {
    throw new Error(
      `Unsupported guide asset type "${extension || '(none)'}" for ${fullPath}. ` +
        'Use PNG, JPEG, WebP, GIF, SVG, WOFF or WOFF2.'
    );
  }

  let bytes;
  try {
    bytes = fs.readFileSync(fullPath);
  } catch {
    throw new Error(
      `Guide asset not found: ${fullPath}. ` +
        'Paths in the guide resolve from the Markdown file; pass --assets to change the base directory.'
    );
  }

  return `data:${mime};base64,${bytes.toString('base64')}`;
}

function safeColour(value, fallback) {
  const colour = String(value || '').trim();
  return /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(colour) ||
    /^[a-z]+$/i.test(colour)
    ? colour
    : fallback;
}

function createMarkdown() {
  const md = MarkdownIt({
    html: true,
    linkify: true,
    typographer: true,
    breaks: false,
  });

  md.renderer.rules.image = (tokens, idx, options, env) => {
    const token = tokens[idx];
    const source = token.attrGet('src') || '';
    const alt = token.content || '';
    const dataUri = readAsset(source, env.baseDir);
    env.figureCount = (env.figureCount || 0) + 1;
    const label = env.sectionNumber
      ? `Figure ${env.sectionNumber}.${env.figureCount}`
      : `Figure ${env.figureCount}`;
    const caption = alt
      ? `<figcaption><span class="guide-figure-label">${escapeHtml(label)}</span> ${escapeHtml(alt)}</figcaption>`
      : '';

    return (
      `<figure class="guide-figure">` +
      `<img src="${escapeAttr(dataUri)}" alt="${escapeAttr(alt)}" loading="eager">` +
      `${caption}</figure>`
    );
  };

  return md;
}

function renderCallouts(html) {
  return html.replace(/<blockquote>([\s\S]*?)<\/blockquote>/g, (match, inner) => {
    const body = String(inner).trim();
    const labelled = body.match(/^<p>\s*<strong>([^<]+)<\/strong>\s*:?\s*/i);
    if (!labelled) {
      return `<aside class="guide-callout">${body}</aside>`;
    }

    const label = labelled[1].replace(/:$/, '').trim();
    const kind = label.toLowerCase();
    if (!['tip', 'note', 'warning', 'important', 'caution'].includes(kind)) {
      return `<aside class="guide-callout">${body}</aside>`;
    }

    // Keep every paragraph, list and line after the label. The label may share
    // a paragraph with the body or sit in its own paragraph.
    let remainder = body.slice(labelled[0].length);
    if (remainder.startsWith('</p>')) remainder = remainder.slice(4).trim();
    else if (remainder.endsWith('</p>')) remainder = remainder.slice(0, -4).trim();

    return (
      `<aside class="guide-callout guide-callout--${kind}">` +
      `<p class="guide-callout-label">${escapeHtml(label)}</p>` +
      `<div class="guide-callout-body">${remainder}</div>` +
      `</aside>`
    );
  });
}

function renderMarkdown(source, { baseDir, sectionNumber = '', figureCounter = null }) {
  if (!String(source || '').trim()) return '';

  const md = createMarkdown();
  const env = {
    baseDir,
    sectionNumber,
    figureCount: figureCounter ? figureCounter.value : 0,
  };
  let html = md.render(String(source), env);
  if (figureCounter) figureCounter.value = env.figureCount;

  // A figure is a block element; markdown-it wraps it in a paragraph because
  // the source is an inline image.
  html = html.replace(/<p>\s*(<figure[\s\S]*?<\/figure>)\s*<\/p>/g, '$1');
  html = renderCallouts(html);
  html = html.replace(/<!--\s*pagebreak\s*-->/gi, '<div class="guide-pagebreak" aria-hidden="true"></div>');
  return html;
}

function renderLegend() {
  return `<aside class="guide-legend" aria-label="Guide conventions">
    <p class="guide-legend-title">How to read this guide</p>
    <ul class="guide-legend-list">
      <li><span class="guide-legend-button">Button</span><span>A control to press</span></li>
      <li><span class="guide-legend-chip">Requested</span><span>A job or request status</span></li>
      <li><span class="guide-legend-callout">Tip</span><span>Something to know before you start</span></li>
      <li><span class="guide-legend-figure">Figure 1.1</span><span>A numbered screenshot</span></li>
    </ul>
  </aside>`;
}

function renderCover(guide, baseDir) {
  const mark = guide.logo
    ? `<img class="guide-cover-logo" src="${readAsset(guide.logo, baseDir)}" alt="${escapeAttr(guide.wordmark)}">`
    : `<span class="guide-wordmark"><span class="guide-wordmark-dot" aria-hidden="true"></span>${escapeHtml(guide.wordmark)}</span>`;

  const meta = [
    guide.version ? `Version ${guide.version}` : '',
    guide.date,
  ].filter(Boolean).join(' · ');

  return `<section class="guide-cover">
    <header class="guide-cover-top">
      ${mark}
      <span class="guide-cover-kicker">${escapeHtml(guide.kicker)}</span>
    </header>
    <div class="guide-cover-body">
      <h1 class="guide-cover-title">${escapeHtml(guide.title)}</h1>
      ${guide.subtitle ? `<p class="guide-cover-subtitle">${escapeHtml(guide.subtitle)}</p>` : ''}
      ${guide.description ? `<p class="guide-cover-description">${escapeHtml(guide.description)}</p>` : ''}
    </div>
    <footer class="guide-cover-foot">
      ${meta ? `<p class="guide-cover-meta">${escapeHtml(meta)}</p>` : ''}
      ${guide.footer ? `<p class="guide-cover-footer">${escapeHtml(guide.footer)}</p>` : ''}
    </footer>
  </section>`;
}

function renderAbout(guide, baseDir) {
  const about = guide.about;
  const figureCounter = { value: 0 };
  const body = about
    ? [
        about.intro ? renderMarkdown(about.intro, { baseDir, figureCounter }) : '',
        ...about.sections.map(
          (section) =>
            `<section class="guide-about-section">` +
            `<h3>${escapeHtml(section.title)}</h3>` +
            `${renderMarkdown(section.content, { baseDir, figureCounter })}` +
            `</section>`
        ),
      ].join('\n')
    : `<p>${escapeHtml(guide.description)}</p>`;

  return `<section class="guide-about">
    <p class="guide-kicker">Before you start</p>
    <h2 class="guide-about-title">${escapeHtml(about ? about.title : 'About this guide')}</h2>
    <div class="guide-about-body">${body}</div>
    ${renderLegend()}
  </section>`;
}

function renderContents(guide) {
  const aboutItem = guide.about
    ? `<li class="guide-toc-about">
        <span class="guide-toc-number">i</span>
        <span class="guide-toc-title">${escapeHtml(guide.about.title)}</span>
      </li>`
    : '';

  const partItems = guide.parts
    .map(
      (part) => `<li class="guide-toc-part">
        <span class="guide-toc-number">${escapeHtml(part.number)}</span>
        <span class="guide-toc-title">${escapeHtml(partDisplayTitle(part))}</span>
        <ol class="guide-toc-sections">
          ${part.sections
            .map(
              (section) =>
                `<li><span class="guide-toc-number">${escapeHtml(section.number)}</span>` +
                `<span>${escapeHtml(section.title)}</span></li>`
            )
            .join('')}
        </ol>
      </li>`
    )
    .join('');

  return `<section class="guide-contents">
    <p class="guide-kicker">Contents</p>
    <h2 class="guide-contents-title">What is in this guide</h2>
    <ol class="guide-toc">${aboutItem}${partItems}</ol>
  </section>`;
}

function renderPartDivider(part) {
  return `<section class="guide-part" id="part-${escapeAttr(part.number)}">
    <p class="guide-part-kicker">Part ${escapeHtml(part.number)}</p>
    <h2 class="guide-part-title">${escapeHtml(partDisplayTitle(part))}</h2>
    ${part.description ? `<p class="guide-part-description">${escapeHtml(part.description)}</p>` : ''}
    <ol class="guide-part-sections">
      ${part.sections
        .map(
          (section) =>
            `<li><span class="guide-part-section-number">${escapeHtml(section.number)}</span>` +
            `<span>${escapeHtml(section.title)}</span></li>`
        )
        .join('')}
    </ol>
  </section>`;
}

function renderSection(part, section, baseDir) {
  const id = `section-${String(section.number).replace(/\./g, '-')}`;
  return `<section class="guide-content" id="${escapeAttr(id)}">
    <header class="guide-section-header">
      <p class="guide-section-kicker">Part ${escapeHtml(part.number)} · Section ${escapeHtml(section.number)}</p>
      <h2 class="guide-section-title">${escapeHtml(section.title)}</h2>
    </header>
    <div class="guide-section-body">
      ${renderMarkdown(section.content, { baseDir, sectionNumber: section.number })}
    </div>
  </section>`;
}

function renderFontFaces(guide, baseDir) {
  const faces = [];
  const format = (file) => (path.extname(String(file || '')).toLowerCase() === '.woff' ? 'woff' : 'woff2');

  if (guide.fontDisplay) {
    faces.push(`@font-face{font-family:'Guide Display';src:url(${readAsset(guide.fontDisplay, baseDir)}) format('${format(guide.fontDisplay)}');font-style:normal;font-weight:100 900;font-display:swap;}`);
  }
  if (guide.fontBody) {
    faces.push(`@font-face{font-family:'Guide Body';src:url(${readAsset(guide.fontBody, baseDir)}) format('${format(guide.fontBody)}');font-style:normal;font-weight:100 900;font-display:swap;}`);
  }

  return faces.join('\n');
}

function generateGuideHTML(guide, cssContent, options = {}) {
  const baseDir = options.baseDir || process.cwd();
  const fontCss = renderFontFaces(guide, baseDir);

  const variables = [
    `--guide-brand:${safeColour(guide.brand, '#1d4e89')}`,
    `--guide-accent:${safeColour(guide.accent, '#b8960c')}`,
    `--guide-canvas:${safeColour(guide.canvas, '#f6f2eb')}`,
    `--guide-ink:${safeColour(guide.ink, '#1c1a1e')}`,
    `--guide-font-display:${guide.fontDisplay ? "'Guide Display', Georgia, serif" : 'Georgia, "Times New Roman", serif'}`,
    `--guide-font-body:${guide.fontBody ? "'Guide Body', system-ui, sans-serif" : 'system-ui, -apple-system, "Segoe UI", sans-serif'}`,
  ].join(';');

  const bodyClass = `guide-page${guide.sectionBreak === 'flow' ? ' guide-sections--flow' : ''}`;

  const content = guide.parts
    .map(
      (part) =>
        renderPartDivider(part) +
        part.sections.map((section) => renderSection(part, section, baseDir)).join('\n')
    )
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(guide.title)}</title>
  <style>${cssContent}
${fontCss}</style>
</head>
<body class="${bodyClass}" style="${variables}">
  ${renderCover(guide, baseDir)}
  ${renderAbout(guide, baseDir)}
  ${renderContents(guide)}
  ${content}
</body>
</html>`;
}

function pdfSafeText(font, value, size) {
  let safe = '';
  for (const character of String(value || '')) {
    try {
      font.widthOfTextAtSize(character, size);
      safe += character;
    } catch {
      safe += '?';
    }
  }
  return safe;
}

async function stampGuidePdf(pdfBytes, options = {}) {
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const pages = pdfDoc.getPages();
  const footer = options.footer || options.title || '';
  const showPageNumbers = options.pageNumbers !== false;
  const muted = rgb(0.42, 0.39, 0.35);
  const line = rgb(0.85, 0.82, 0.77);

  pages.forEach((page, index) => {
    // The cover is deliberately clean; every later page carries the running
    // footer and a page number unless the caller opted out.
    if (!showPageNumbers || index === 0) return;

    const { width } = page.getSize();
    const y = 20;
    page.drawLine({ start: { x: 40, y: 30 }, end: { x: width - 40, y: 30 }, thickness: 0.5, color: line });

    if (footer) {
      page.drawText(pdfSafeText(font, footer, 7), { x: 40, y, size: 7, font, color: muted });
    }

    const label = `Page ${index + 1} of ${pages.length}`;
    const labelWidth = font.widthOfTextAtSize(label, 7);
    page.drawText(label, { x: width - 40 - labelWidth, y, size: 7, font, color: muted });
  });

  pdfDoc.setTitle(options.title || '');
  pdfDoc.setAuthor(options.author || '');
  pdfDoc.setSubject(options.subject || '');
  pdfDoc.setCreator('Markdown Press');
  pdfDoc.setProducer('Markdown Press');

  return pdfDoc.save();
}

module.exports = { generateGuideHTML, renderMarkdown, readAsset, stampGuidePdf };
