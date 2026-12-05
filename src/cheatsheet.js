const MarkdownIt = require('markdown-it');

const md = MarkdownIt({ html: false, breaks: true });

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Inline markdown is rendered by markdown-it; with html: false raw HTML in the
// source is escaped for us, so these values are never pre-escaped.
function renderInline(value) {
  return md.renderInline(String(value));
}

// Consecutive items sharing a marker collapse into one list; a marker change
// starts a new list.
function groupByMarker(items) {
  const groups = [];
  for (const item of items) {
    const group = groups[groups.length - 1];
    if (group && group.marker === item.marker) {
      group.items.push(item);
    } else {
      groups.push({ marker: item.marker, items: [item] });
    }
  }
  return groups;
}

function renderStep(item) {
  const children = item.children || [];
  const nested = children.length > 0 ? renderLists(children, true) : '';
  return `<li class="cheatsheet-step cheatsheet-step--${item.marker}"><span class="cheatsheet-step-text">${renderInline(item.text)}</span>${nested}</li>`;
}

function renderLists(items, nested) {
  return groupByMarker(items)
    .map((group) => {
      const tag = group.marker === 'ordered' ? 'ol' : 'ul';
      const classes = `cheatsheet-steps${nested ? ' cheatsheet-steps--nested' : ''} cheatsheet-steps--${group.marker}`;
      const steps = group.items.map((item) => renderStep(item)).join('\n');
      return `        <${tag} class="${classes}">
${steps}
        </${tag}>`;
    })
    .join('\n');
}

function renderSection(section, index) {
  const number = section.number || '';
  const numberSpan = number
    ? `<span class="cheatsheet-section-number">${renderInline(number)}</span>\n          `
    : '';
  const lead = section.lead
    ? `\n        <p class="cheatsheet-section-lead">${renderInline(section.lead)}</p>`
    : '';

  return `      <section class="cheatsheet-section cheatsheet-section--accent-${(index % 5) + 1}">
        <h2 class="cheatsheet-section-heading">
          ${numberSpan}<span class="cheatsheet-section-title">${renderInline(section.heading)}</span>
        </h2>${lead}
${renderLists(section.items, false)}
      </section>`;
}

function generateCheatSheetHTML(cheatsheet, cssContent) {
  const title = cheatsheet.title || '';
  const subtitle = cheatsheet.subtitle || '';
  const callout = cheatsheet.callout || '';
  const sections = (cheatsheet.sections || []).filter(
    (section) => section.items && section.items.length > 0
  );

  const titleLine = title
    ? `      <h1 class="cheatsheet-title">${renderInline(title)}</h1>\n`
    : '';
  const subtitleLine = subtitle
    ? `      <p class="cheatsheet-subtitle">${renderInline(subtitle)}</p>\n`
    : '';
  const calloutBlock = callout
    ? `    <aside class="cheatsheet-callout">
      <span class="cheatsheet-callout-label">Before you start</span>
      <p class="cheatsheet-callout-text">${renderInline(callout)}</p>
    </aside>
`
    : '';
  const sectionBlocks = sections.map((section, index) => renderSection(section, index)).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title ? escapeHtml(title) : 'Cheat sheet'}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Nunito+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>${cssContent}</style>
</head>
<body class="cheatsheet-page">
  <div class="cheatsheet">
    <header class="cheatsheet-header">
${titleLine}${subtitleLine}    </header>
${calloutBlock}    <main class="cheatsheet-sections">
${sectionBlocks}    </main>
  </div>
</body>
</html>`;
}

module.exports = { generateCheatSheetHTML };
