const QRCode = require('qrcode');

// The one QR recipe for the whole project. The poster's contact QR and the
// business card's contact QR are the same code because they are generated here
// from the same URL with the same options — byte-identical output, not a copy.
const QR_OPTIONS = { width: 600, margin: 4, errorCorrectionLevel: 'M' };

async function generateQrDataUrl(url) {
  if (!url) {
    return null;
  }
  return QRCode.toDataURL(url, QR_OPTIONS);
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function field(fieldName, content) {
  if (!content) {
    return '';
  }
  return `<p class="poster-${fieldName}">${escapeHtml(content)}</p>`;
}

async function generatePosterHTML(poster, cssContent) {
  const qrDataUrl = await generateQrDataUrl(poster.qrUrl);

  const bodyItems = (poster.body || [])
    .filter((item) => item)
    .map((item) => `    <li>${escapeHtml(item)}</li>`)
    .join('\n');

  const qrBlock = qrDataUrl
    ? `      <div class="poster-qr">
        <img class="poster-qr-img" src="${qrDataUrl}" alt="QR code — ${escapeHtml(poster.qrUrl)}">
        <span class="poster-qr-caption">Scan me</span>
      </div>`
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${poster.name ? escapeHtml(poster.name) + ' — Websites for local businesses' : 'Websites for local businesses'}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Nunito+Sans:ital,wght@0,400;0,600;0,700;1,400&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500&display=swap" rel="stylesheet">
  <style>${cssContent}</style>
</head>
<body class="poster-page">
  <div class="poster">
    ${poster.headline ? `<h1 class="poster-headline">${escapeHtml(poster.headline)}</h1>` : ''}
    ${field('hook', poster.hook)}
    ${bodyItems ? `<ul class="poster-body">\n${bodyItems}\n  </ul>` : ''}
    ${field('cta', poster.cta)}
    ${field('offer', poster.offer)}
    <div class="poster-bottom">
      ${field('footer', poster.footer)}
${qrBlock}
    </div>
  </div>
</body>
</html>`;
}

module.exports = { generatePosterHTML, generateQrDataUrl };
