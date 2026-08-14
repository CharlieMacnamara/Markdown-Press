const path = require('path');
const fs = require('fs');
const child_process = require('child_process');
const puppeteer = require('puppeteer');
const { PDFDocument } = require('pdf-lib');
const { parsePoster } = require('../../src/poster-parser');
const { generatePosterHTML } = require('../../src/poster');
const QRCode = require('qrcode');

describe('parsePoster', () => {
  test('parses a full valid source into the exact expected object', () => {
    const source = [
      '# Charlie Macnamara',
      '',
      'headline: Websites that bring you customers.',
      "hook: If your website doesn't bring in work, it isn't doing its job.",
      'offer: Get a free, honest review of your current website.',
      'cta: Scan the code to arrange yours.',
      'qr-url: https://charliemacnamara.uk/contact/',
      'footer: Charlie Macnamara · charliemacnamara.uk',
      'body:',
      '- Clear words, no tech jargon',
      '- Easy for your customers to use',
      '- Built for local businesses like yours',
    ].join('\n');

    expect(parsePoster(source)).toEqual({
      name: 'Charlie Macnamara',
      headline: 'Websites that bring you customers.',
      hook: "If your website doesn't bring in work, it isn't doing its job.",
      offer: 'Get a free, honest review of your current website.',
      cta: 'Scan the code to arrange yours.',
      qrUrl: 'https://charliemacnamara.uk/contact/',
      footer: 'Charlie Macnamara · charliemacnamara.uk',
      body: [
        'Clear words, no tech jargon',
        'Easy for your customers to use',
        'Built for local businesses like yours',
      ],
    });
  });

  test('tolerates blank lines and ignores unknown keys and stray lines', () => {
    const source = [
      '',
      '# Unknown Key Test',
      '',
      '',
      'headline: Real headline',
      'random: this is an unknown key',
      'seo: this too',
      '  indented: line without a key match is ignored',
      'body:',
      '- first bullet',
      '- second bullet',
      'wrapped line without a bullet is ignored',
      '',
      'footer: Bottom line',
    ].join('\n');

    expect(parsePoster(source)).toEqual({
      name: 'Unknown Key Test',
      headline: 'Real headline',
      hook: '',
      offer: '',
      cta: '',
      qrUrl: '',
      footer: 'Bottom line',
      body: ['first bullet', 'second bullet'],
    });
  });

  test('returns empty string fields and an empty body when every key is missing', () => {
    expect(parsePoster('')).toEqual({
      name: '',
      headline: '',
      hook: '',
      offer: '',
      cta: '',
      qrUrl: '',
      footer: '',
      body: [],
    });

    expect(parsePoster('# Just A Name\n\nbody:\n')).toEqual({
      name: 'Just A Name',
      headline: '',
      hook: '',
      offer: '',
      cta: '',
      qrUrl: '',
      footer: '',
      body: [],
    });
  });

  test('stops collecting body bullets at the next key line', () => {
    const source = [
      '# Body Cutoff',
      'body:',
      '- first bullet',
      '- second bullet',
      'cta: Buy now',
      '- third bullet is not part of the body',
      'footer: Bottom line',
    ].join('\n');

    const result = parsePoster(source);
    expect(result.body).toEqual(['first bullet', 'second bullet']);
    expect(result.cta).toBe('Buy now');
    expect(result.footer).toBe('Bottom line');
  });

  test('captures the name from the leading # heading', () => {
    const source = '# Jane Test\n\nheadline: Some headline\n';
    const result = parsePoster(source);
    expect(result.name).toBe('Jane Test');
  });
});

describe('generatePosterHTML', () => {
  const fullPoster = {
    name: 'Jane Test',
    headline: 'Websites that bring you customers.',
    hook: "If your website doesn't bring in work, it isn't doing its job.",
    offer: 'Get a free, honest review of your current website.',
    cta: 'Scan the code, or visit example.test to arrange yours.',
    qrUrl: 'https://example.test/contact',
    footer: 'Jane Test · example.test',
    body: ['Clear words, no tech jargon', 'Easy for your customers to use'],
  };

  test('renders a full HTML document with all poster copy and classes', async () => {
    const html = await generatePosterHTML(fullPoster, '.poster {}');

    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('<meta charset="UTF-8">');
    expect(html).toContain(
      '<meta name="viewport" content="width=device-width, initial-scale=1.0">'
    );
    expect(html).toContain('<title>Jane Test — Websites for local businesses</title>');
    expect(html).toContain('<body class="poster-page">');
    expect(html).toContain(
      '<h1 class="poster-headline">Websites that bring you customers.</h1>'
    );
    expect(html).toContain(
      "<p class=\"poster-hook\">If your website doesn't bring in work, it isn't doing its job.</p>"
    );
    expect(html).toContain(
      '<p class="poster-offer">Get a free, honest review of your current website.</p>'
    );
    expect(html).toContain(
      '<p class="poster-cta">Scan the code, or visit example.test to arrange yours.</p>'
    );
    expect(html).toContain('<p class="poster-footer">Jane Test · example.test</p>');
    expect(html).toContain('<ul class="poster-body">');
    expect(html).toContain('<li>Clear words, no tech jargon</li>');
    expect(html).toContain('<li>Easy for your customers to use</li>');
    expect(html).toContain('<div class="poster-bottom">');
    expect(html).toContain('<span class="poster-qr-caption">Scan me</span>');
    expect(html).toContain('<style>.poster {}</style>');
  }, 30000);

  test('embeds a QR data URL for the poster URL, byte-identical to qrcode output', async () => {
    const html = await generatePosterHTML(fullPoster, '');

    const expectedQr = await QRCode.toDataURL('https://example.test/contact', {
      width: 600,
      margin: 4,
      errorCorrectionLevel: 'M',
    });

    expect(html).toContain(
      '<img class="poster-qr-img" src="data:image/png;base64,'
    );
    expect(html).toContain(expectedQr);
    expect(html).toContain('alt="QR code — https://example.test/contact"');
    expect(expectedQr.startsWith('data:image/png;base64,')).toBe(true);
  }, 30000);

  test('omits empty fields and the whole QR block when qrUrl is empty', async () => {
    const html = await generatePosterHTML(
      { name: '', headline: '', hook: '', offer: '', cta: '', qrUrl: '', footer: '', body: [] },
      ''
    );

    expect(html).not.toContain('poster-qr');
    expect(html).not.toContain('poster-hook');
    expect(html).not.toContain('poster-offer');
    expect(html).not.toContain('poster-cta');
    expect(html).not.toContain('poster-footer');
    expect(html).not.toContain('poster-headline');
    expect(html).not.toContain('<ul class="poster-body">');
    expect(html).not.toContain('data:image/png;base64,');
    expect(html).toContain('<title>Websites for local businesses</title>');
  });

  test('omits the body list entirely when body is empty', async () => {
    const html = await generatePosterHTML({ ...fullPoster, body: [] }, '');
    expect(html).not.toContain('<ul class="poster-body">');
    expect(html).not.toContain('<li>');
  }, 30000);

  test('escapes &, < and > in text content and the QR alt attribute', async () => {
    const html = await generatePosterHTML(
      { ...fullPoster, qrUrl: 'https://example.test/contact?ref=a&b', headline: 'A <B> & C' },
      ''
    );

    expect(html).toContain('<h1 class="poster-headline">A &lt;B&gt; &amp; C</h1>');
    expect(html).toContain('alt="QR code — https://example.test/contact?ref=a&amp;b"');
    expect(html).not.toContain('poster-headline">A <B>');
    expect(html).not.toContain('ref=a&b"');
  }, 30000);
});

describe('poster PDF render', () => {
  let browser;
  let cssContent;
  let cssAvailable = false;

  beforeAll(async () => {
    browser = await puppeteer.launch({
      browser: 'firefox',
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    try {
      child_process.execSync('npm run build:css', { stdio: 'pipe' });
      cssContent = await fs.promises.readFile(
        path.join(__dirname, '..', '..', 'dist', 'output.css'),
        'utf-8'
      );
      cssAvailable = true;
    } catch {
      cssContent = '/* no css built */';
    }
  }, 30000);

  afterAll(async () => {
    if (browser) await browser.close();
  });

  test('renders the fixture poster as exactly 1 A4 page', async () => {
    const markdown = await fs.promises.readFile(
      path.join(__dirname, '..', 'fixtures', 'basic-poster.md'),
      'utf-8'
    );
    const poster = parsePoster(markdown);
    const html = await generatePosterHTML(poster, cssContent);

    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });

    const tmpPdf = path.join(__dirname, '..', '..', 'poster-test-output.pdf');
    try {
      await page.pdf({
        path: tmpPdf,
        format: 'A4',
        printBackground: true,
        margin: { top: '0', right: '0', bottom: '0', left: '0' },
        timeout: 30000,
      });

      const data = await fs.promises.readFile(tmpPdf);
      const doc = await PDFDocument.load(data);
      expect(doc.getPageCount()).toBe(1);

      const pdfPage = doc.getPage(0);
      expect(pdfPage.getWidth()).toBeGreaterThanOrEqual(595.28 - 1);
      expect(pdfPage.getWidth()).toBeLessThanOrEqual(595.28 + 1);
      expect(pdfPage.getHeight()).toBeGreaterThanOrEqual(841.89 - 1);
      expect(pdfPage.getHeight()).toBeLessThanOrEqual(841.89 + 1);

      if (cssAvailable) {
        const [width, height] = await page.evaluate(() => {
          const rect = document.querySelector('.poster').getBoundingClientRect();
          return [rect.width, rect.height];
        });
        expect(width).toBeGreaterThanOrEqual(793.7 - 2);
        expect(width).toBeLessThanOrEqual(793.7 + 2);
        expect(height).toBeGreaterThanOrEqual(1122.5 - 2);
        expect(height).toBeLessThanOrEqual(1122.5 + 2);
      }
    } finally {
      await fs.promises.unlink(tmpPdf).catch(() => {});
    }
  }, 60000);
});
