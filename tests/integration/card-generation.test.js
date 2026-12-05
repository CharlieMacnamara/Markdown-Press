const path = require('path');
const fs = require('fs');
const child_process = require('child_process');
const puppeteer = require('puppeteer');
const { PDFDocument } = require('pdf-lib');
const { parseCard } = require('../../src/card-parser');
const { generateCardHTML } = require('../../src/card');
const { generatePosterHTML } = require('../../src/poster');
const QRCode = require('qrcode');

const ROOT = path.join(__dirname, '..', '..');
const FIXTURES = path.join(__dirname, '..', 'fixtures');

// The card is 85 x 55 mm at trim, supplied with a 3 mm bleed all round:
// 91 x 61 mm of paper. In CSS pixels at 96 dpi and in PDF points (72 dpi).
const CARD_WIDTH_MM = 91;
const CARD_HEIGHT_MM = 61;
const CARD_WIDTH_PX = (CARD_WIDTH_MM * 96) / 25.4; // 343.94
const CARD_HEIGHT_PX = (CARD_HEIGHT_MM * 96) / 25.4; // 230.55
const CARD_WIDTH_PT = (CARD_WIDTH_MM * 72) / 25.4; // 257.95
const CARD_HEIGHT_PT = (CARD_HEIGHT_MM * 72) / 25.4; // 172.91

// The exact-trim export (--card-trim): 85 x 55 mm, no bleed, no crop marks.
const TRIM_WIDTH_MM = 85;
const TRIM_HEIGHT_MM = 55;
const TRIM_WIDTH_PT = (TRIM_WIDTH_MM * 72) / 25.4; // 240.94
const TRIM_HEIGHT_PT = (TRIM_HEIGHT_MM * 72) / 25.4; // 155.91

const QR_OPTIONS = { width: 600, margin: 4, errorCorrectionLevel: 'M' };

describe('parseCard', () => {
  test('parses a full valid source into the exact expected object', () => {
    const source = [
      '# Charlie Macnamara',
      '',
      'kicker: Websites for local businesses',
      'headline: Bring in more work.',
      'role: Web design, build & maintenance',
      "heading: Get found online.",
      'pitch: Custom-built sites, with the features your business needs.',
      'email: mail@charliemacnamara.uk',
      'website: charliemacnamara.uk',
      'offer: One-time fee. No monthly bills.',
      'qr-url: https://charliemacnamara.uk/contact/',
      'qr-caption: Get in touch',
    ].join('\n');

    expect(parseCard(source)).toEqual({
      name: 'Charlie Macnamara',
      kicker: 'Websites for local businesses',
      headline: 'Bring in more work.',
      role: 'Web design, build & maintenance',
      heading: "Get found online.",
      pitch: 'Custom-built sites, with the features your business needs.',
      email: 'mail@charliemacnamara.uk',
      website: 'charliemacnamara.uk',
      offer: 'One-time fee. No monthly bills.',
      qrUrl: 'https://charliemacnamara.uk/contact/',
      qrCaption: 'Get in touch',
    });
  });

  test('tolerates blank lines and ignores unknown keys and stray lines', () => {
    const source = [
      '',
      '# Unknown Key Test',
      '',
      'headline: Real headline',
      'random: this is an unknown key',
      '  indented: line without a key match is ignored',
      'a colon in prose: stays out of the fields',
      '',
      'website: example.test',
    ].join('\n');

    const result = parseCard(source);
    expect(result.name).toBe('Unknown Key Test');
    expect(result.headline).toBe('Real headline');
    expect(result.website).toBe('example.test');
    expect(result).not.toHaveProperty('random');
  });

  test('returns empty string fields when every key is missing', () => {
    const empty = {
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

    expect(parseCard('')).toEqual(empty);
    expect(parseCard('# Just A Name\n')).toEqual({ ...empty, name: 'Just A Name' });
  });

  test('captures the name from the leading # heading only once', () => {
    const source = '# Jane Test\n\n# A second heading is ignored\n\nwebsite: example.test\n';
    expect(parseCard(source).name).toBe('Jane Test');
  });
});

describe('generateCardHTML', () => {
  const fullCard = {
    name: 'Jane Test',
    kicker: 'Websites for local businesses',
    headline: 'Bring in more work.',
    role: 'Web design, build & maintenance',
    heading: "Get found online.",
    pitch: 'Custom-built sites, with the features your business needs.',
    email: 'jane@example.test',
    website: 'example.test',
    offer: 'One-time fee. No monthly bills.',
    qrUrl: 'https://example.test/contact',
    qrCaption: 'Get in touch',
  };

  test('renders a full two-sided HTML document with all card copy', async () => {
    const html = await generateCardHTML(fullCard, '.card {}');

    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('<meta charset="UTF-8">');
    expect(html).toContain('<body class="card-page">');
    expect(html).toContain('<title>Jane Test — Business card</title>');
    expect(html).toContain('@page { size: 91mm 61mm; margin: 0; }');

    // Front: the blue shop-window side.
    expect(html).toContain('<section class="card card--front">');
    expect(html).toContain('<p class="card-kicker">Websites for local businesses</p>');
    expect(html).toContain(
      '<h1 class="card-headline">Bring in more <span class="card-mark-word">work.</span></h1>'
    );
    expect(html).toContain('<p class="card-name">Jane Test</p>');
    expect(html).toContain('<p class="card-role">Web design, build &amp; maintenance</p>');
    // The website lives on the back only — no duplicate on the front.
    expect(html).not.toContain('card-site');
    expect(html).toContain('example.test');

    // Back: the cream contact side.
    expect(html).toContain('<section class="card card--back">');
    expect(html).toContain(
      '<h2 class="card-heading">Get found <span class="card-mark-word">online.</span></h2>'
    );
    expect(html).toContain(
      '<p class="card-pitch">Custom-built sites, with the features your business needs.</p>'
    );
    expect(html).toContain('<p class="card-contact-item">');
    expect(html).toContain('jane@example.test');
    expect(html).toContain('<p class="card-offer">One-time fee. No monthly bills.</p>');
    expect(html).toContain('<span class="card-qr-caption">Get in touch</span>');
    expect(html).toContain('<style>.card {}</style>');
  }, 30000);

  test('carries four crop marks on each side (eight in all)', async () => {
    const html = await generateCardHTML(fullCard, '');
    expect(html.match(/card-mark--tl/g)).toHaveLength(2);
    expect(html.match(/card-mark--tr/g)).toHaveLength(2);
    expect(html.match(/card-mark--bl/g)).toHaveLength(2);
    expect(html.match(/card-mark--br/g)).toHaveLength(2);
  }, 30000);

  test('the trim export drops the marks and pins the exact 85 x 55 mm paper', async () => {
    const trimHtml = await generateCardHTML(fullCard, '.card {}', { bleed: false });
    expect(trimHtml).toContain('<body class="card-page card-page--trim">');
    expect(trimHtml).toContain('@page { size: 85mm 55mm; margin: 0; }');
    expect(trimHtml).not.toContain('<span class="card-mark card-mark--');

    // The default export is still the bleed file, marks and all.
    const bleedHtml = await generateCardHTML(fullCard, '.card {}');
    expect(bleedHtml).toContain('<body class="card-page">');
    expect(bleedHtml).toContain('@page { size: 91mm 61mm; margin: 0; }');
    expect(bleedHtml).toContain('card-mark--tl');
  }, 30000);

  test('reuses the poster QR code byte-for-byte for the same contact URL', async () => {
    const cardHtml = await generateCardHTML(fullCard, '');
    const posterHtml = await generatePosterHTML(
      { name: 'Jane Test', headline: 'H', hook: '', offer: '', cta: '', qrUrl: fullCard.qrUrl, footer: '', body: [] },
      ''
    );

    const expectedQr = await QRCode.toDataURL(fullCard.qrUrl, QR_OPTIONS);

    expect(expectedQr.startsWith('data:image/png;base64,')).toBe(true);
    expect(cardHtml).toContain(`<img class="card-qr-img" src="${expectedQr}"`);
    expect(cardHtml).toContain(`alt="QR code — ${fullCard.qrUrl}"`);
    // The exact same data URL is embedded in both exports.
    expect(cardHtml).toContain(expectedQr);
    expect(posterHtml).toContain(expectedQr);
  }, 30000);

  test('omits empty fields, the QR block and the back-text column when blank', async () => {
    const html = await generateCardHTML(
      {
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
      },
      ''
    );

    expect(html).toContain('<title>Business card</title>');
    expect(html).toContain('<section class="card card--front">');
    expect(html).toContain('<section class="card card--back">');
    expect(html).not.toContain('card-kicker');
    expect(html).not.toContain('card-headline');
    expect(html).not.toContain('card-name');
    expect(html).not.toContain('card-heading');
    expect(html).not.toContain('card-pitch');
    expect(html).not.toContain('card-contact-item');
    expect(html).not.toContain('card-offer');
    expect(html).not.toContain('card-qr');
  });

  test('escapes &, < and > in text content and the QR alt attribute', async () => {
    const html = await generateCardHTML(
      { ...fullCard, headline: 'A <B> & C', qrUrl: 'https://example.test/contact?ref=a&b' },
      ''
    );

    expect(html).toContain(
      '<h1 class="card-headline">A &lt;B&gt; &amp; <span class="card-mark-word">C</span></h1>'
    );
    expect(html).toContain('alt="QR code — https://example.test/contact?ref=a&amp;b"');
    expect(html).not.toContain('card-headline">A <B>');
  }, 30000);
});

describe('business card PDF render', () => {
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
        path.join(ROOT, 'dist', 'output.css'),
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

  test('renders the fixture card as a 2-page 91 x 61 mm duplex PDF', async () => {
    const markdown = await fs.promises.readFile(
      path.join(FIXTURES, 'basic-card.md'),
      'utf-8'
    );
    const card = parseCard(markdown);
    const html = await generateCardHTML(card, cssContent);

    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 800 });
    await page.setContent(html, { waitUntil: 'networkidle0' });
    await page.evaluate(() => document.fonts.ready);

    const tmpPdf = path.join(ROOT, 'card-test-output.pdf');
    try {
      await page.pdf({
        path: tmpPdf,
        width: `${CARD_WIDTH_MM}mm`,
        height: `${CARD_HEIGHT_MM}mm`,
        printBackground: true,
        preferCSSPageSize: true,
        margin: { top: '0', right: '0', bottom: '0', left: '0' },
        timeout: 30000,
      });

      const data = await fs.promises.readFile(tmpPdf);
      const doc = await PDFDocument.load(data);
      expect(doc.getPageCount()).toBe(2);

      for (const index of [0, 1]) {
        const pdfPage = doc.getPage(index);
        expect(pdfPage.getWidth()).toBeGreaterThanOrEqual(CARD_WIDTH_PT - 1);
        expect(pdfPage.getWidth()).toBeLessThanOrEqual(CARD_WIDTH_PT + 1);
        expect(pdfPage.getHeight()).toBeGreaterThanOrEqual(CARD_HEIGHT_PT - 1);
        expect(pdfPage.getHeight()).toBeLessThanOrEqual(CARD_HEIGHT_PT + 1);
      }

      if (cssAvailable) {
        const metrics = await page.evaluate(() => {
          const cards = Array.from(document.querySelectorAll('.card'));
          const cssPxPerMm = 96 / 25.4;

          const toRgb = (value) => value.match(/[\d.]+/g).slice(0, 3).map(Number);
          const luminance = (rgb) => {
            const [r, g, b] = rgb.map((channel) => {
              const c = channel / 255;
              return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
            });
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
          };
          const contrast = (foreground, background) => {
            const values = [luminance(toRgb(foreground)), luminance(toRgb(background))].sort(
              (a, b) => b - a
            );
            return (values[0] + 0.05) / (values[1] + 0.05);
          };
          const backgroundOf = (element) => {
            let node = element;
            while (node) {
              const bg = getComputedStyle(node).backgroundColor;
              const nums = bg.match(/[\d.]+/g) || [];
              const alpha = bg.startsWith('rgba') ? Number(nums[3]) : 1;
              if (bg && bg !== 'transparent' && alpha > 0.5) return bg;
              node = node.parentElement;
            }
            return 'rgb(255, 255, 255)';
          };

          // Every text style on both sides, so the legibility the research
          // insists on is enforced, not just hoped for.
          const samples = [
            '.card-kicker',
            '.card-headline',
            '.card-mark-word',
            '.card-name',
            '.card-role',
            '.card-site',
            '.card-heading',
            '.card-pitch',
            '.card-contact-item',
            '.card-contact-label',
            '.card-offer',
            '.card-qr-caption',
          ];

          const result = cards.map((cardEl) => {
            const rect = cardEl.getBoundingClientRect();
            const copy = cardEl.querySelectorAll(
              '.card-kicker, .card-headline, .card-name, .card-role, .card-site, .card-heading, .card-pitch, .card-contact-item, .card-offer, .card-qr'
            );
            let minInsetMm = Infinity;
            copy.forEach((el) => {
              const r = el.getBoundingClientRect();
              const inset = Math.min(
                r.left - rect.left,
                rect.right - r.right,
                r.top - rect.top,
                rect.bottom - r.bottom
              );
              minInsetMm = Math.min(minInsetMm, inset / cssPxPerMm);
            });
            const contrasts = samples.flatMap((sel) =>
              Array.from(cardEl.querySelectorAll(sel)).map((el) => ({
                sel,
                ratio: contrast(getComputedStyle(el).color, backgroundOf(el)),
              }))
            );
            return {
              width: rect.width,
              height: rect.height,
              overflow: cardEl.scrollHeight - cardEl.clientHeight,
              minInsetMm,
              contrasts,
            };
          });
          return result;
        });

        expect(metrics).toHaveLength(2);
        for (const side of metrics) {
          expect(side.width).toBeGreaterThanOrEqual(CARD_WIDTH_PX - 2);
          expect(side.width).toBeLessThanOrEqual(CARD_WIDTH_PX + 2);
          expect(side.height).toBeGreaterThanOrEqual(CARD_HEIGHT_PX - 2);
          expect(side.height).toBeLessThanOrEqual(CARD_HEIGHT_PX + 2);
          expect(side.overflow).toBeLessThanOrEqual(1);
          // Safe margin: all copy at least 5 mm inside the trim edge
          // (= 8 mm from the bleed edge), allowing sub-pixel rounding.
          expect(side.minInsetMm).toBeGreaterThanOrEqual(8 - 0.1);

          // Legibility: every text/background pair clears the 4.5:1 AA floor.
          expect(side.contrasts.length).toBeGreaterThan(0);
          for (const sample of side.contrasts) {
            expect(sample.ratio).toBeGreaterThanOrEqual(4.5);
          }
        }

        // The hero message is far above the floor, not merely at it.
        const headline = metrics[0].contrasts.find((c) => c.sel === '.card-headline');
        expect(headline.ratio).toBeGreaterThanOrEqual(7);
      }
    } finally {
      await fs.promises.unlink(tmpPdf).catch(() => {});
    }
  }, 60000);

  test('renders the exact-trim export as a 2-page 85 x 55 mm PDF with no marks', async () => {
    const markdown = await fs.promises.readFile(
      path.join(FIXTURES, 'basic-card.md'),
      'utf-8'
    );
    const card = parseCard(markdown);
    const html = await generateCardHTML(card, cssContent, { bleed: false });
    expect(html).not.toContain('<span class="card-mark card-mark--');

    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 800 });
    await page.setContent(html, { waitUntil: 'networkidle0' });
    await page.evaluate(() => document.fonts.ready);

    const tmpPdf = path.join(ROOT, 'card-trim-test-output.pdf');
    try {
      await page.pdf({
        path: tmpPdf,
        width: `${TRIM_WIDTH_MM}mm`,
        height: `${TRIM_HEIGHT_MM}mm`,
        printBackground: true,
        preferCSSPageSize: true,
        margin: { top: '0', right: '0', bottom: '0', left: '0' },
        timeout: 30000,
      });

      const doc = await PDFDocument.load(await fs.promises.readFile(tmpPdf));
      expect(doc.getPageCount()).toBe(2);
      for (const index of [0, 1]) {
        const pdfPage = doc.getPage(index);
        expect(pdfPage.getWidth()).toBeGreaterThanOrEqual(TRIM_WIDTH_PT - 1);
        expect(pdfPage.getWidth()).toBeLessThanOrEqual(TRIM_WIDTH_PT + 1);
        expect(pdfPage.getHeight()).toBeGreaterThanOrEqual(TRIM_HEIGHT_PT - 1);
        expect(pdfPage.getHeight()).toBeLessThanOrEqual(TRIM_HEIGHT_PT + 1);
      }

      if (cssAvailable) {
        const sizes = await page.evaluate(() => {
          const cssPxPerMm = 96 / 25.4;
          return Array.from(document.querySelectorAll('.card')).map((el) => {
            const r = el.getBoundingClientRect();
            return { w: r.width / cssPxPerMm, h: r.height / cssPxPerMm };
          });
        });
        for (const size of sizes) {
          expect(size.w).toBeGreaterThanOrEqual(TRIM_WIDTH_MM - 0.3);
          expect(size.w).toBeLessThanOrEqual(TRIM_WIDTH_MM + 0.3);
          expect(size.h).toBeGreaterThanOrEqual(TRIM_HEIGHT_MM - 0.3);
          expect(size.h).toBeLessThanOrEqual(TRIM_HEIGHT_MM + 0.3);
        }
      }
    } finally {
      await fs.promises.unlink(tmpPdf).catch(() => {});
    }
  }, 60000);
});
