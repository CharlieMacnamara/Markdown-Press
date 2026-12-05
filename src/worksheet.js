function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderItem(item, kind) {
  const text = `<span class="worksheet-item-text">${escapeHtml(item)}</span>`;
  if (kind === 'notes') {
    return `          <li class="worksheet-item worksheet-item--note">${text}</li>`;
  }
  return `          <li class="worksheet-item"><span class="worksheet-box" aria-hidden="true"></span>${text}</li>`;
}

function renderSection(section) {
  const kind = escapeHtml(section.kind);
  const items = section.items.map((item) => renderItem(item, section.kind)).join('\n');

  return `      <section class="worksheet-section worksheet-section--${kind}">
        <h2 class="worksheet-section-heading">${escapeHtml(section.heading)}</h2>
        <ul class="worksheet-items">
${items}
        </ul>
      </section>`;
}

function generateWorksheetHTML(worksheet, cssContent) {
  const title = worksheet.title || '';
  const subtitle = worksheet.subtitle || '';
  const sections = (worksheet.sections || []).filter((section) => section.items && section.items.length > 0);

  const titleLine = title ? `      <h1 class="worksheet-title">${escapeHtml(title)}</h1>\n` : '';
  const subtitleLine = subtitle ? `      <p class="worksheet-subtitle">${escapeHtml(subtitle)}</p>\n` : '';
  const sectionBlocks = sections.map((section) => renderSection(section)).join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title ? escapeHtml(title) : 'Shift sheet'}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Nunito+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>${cssContent}</style>
</head>
<body class="worksheet-page">
  <div class="worksheet">
    <header class="worksheet-header">
${titleLine}${subtitleLine}    </header>
    <main class="worksheet-sections">
${sectionBlocks}    </main>
  </div>
</body>
</html>`;
}

module.exports = { generateWorksheetHTML };
