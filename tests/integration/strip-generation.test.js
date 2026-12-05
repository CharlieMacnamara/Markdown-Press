const path = require('path');
const fs = require('fs');
const child_process = require('child_process');
const puppeteer = require('puppeteer');
const { PDFDocument } = require('pdf-lib');
const { parseStrips } = require('../../src/strip-parser');
const {
  DEFAULT_DEALS,
  assignDeals,
  generateStripsHTML,
  resolveStripSeed,
  splitDeal,
  toSeed,
} = require('../../src/strip');

const ROOT = path.join(__dirname, '..', '..');
const FIXTURES = path.join(__dirname, '..', 'fixtures');
const FIXTURE_ASSETS = path.join(FIXTURES, 'strip-assets');
const FIXTURE_SOURCE = path.join(FIXTURES, 'basic-strips.md');
const REAL_ASSETS = path.join(ROOT, 'strip-assets');

// A4 landscape in PDF points and CSS pixels at 96 dpi.
const A4_WIDTH_PT = (297 * 72) / 25.4; // 841.89
const A4_HEIGHT_PT = (210 * 72) / 25.4; // 595.28
const CSS_PX_PER_MM = 96 / 25.4;
const STRIP_WIDTH_PX = 285 * CSS_PX_PER_MM; // 1077.17
const STRIP_HEIGHT_PX = 30 * CSS_PX_PER_MM; // 113.39
const SHEET_WIDTH_PX = 297 * CSS_PX_PER_MM; // 1122.52
const SHEET_HEIGHT_PX = 209.5 * CSS_PX_PER_MM; // 791.81
const SIDE_MARGIN_PX = 6 * CSS_PX_PER_MM; // 22.68
const TOP_MARGIN_PX = 15 * CSS_PX_PER_MM; // 56.69
const BOTTOM_MARGIN_PX = 14.5 * CSS_PX_PER_MM; // 54.80

describe('parseStrips', () => {
  test('parses the seed, brands, explicit logos and deals', () => {
    const source = [
      '# Vape liquid data strips',
      '',
      'seed: 20261128',
      '',
      '## Elux',
      'logo: elux.svg',
      '',
      '## Bar Liq',
      'deal: 4 × 10ml £10',
      '',
      '## Fumot',
    ].join('\n');

    expect(parseStrips(source)).toEqual({
      title: 'Vape liquid data strips',
      seed: '20261128',
      strips: [
        { brand: 'Elux', logo: 'elux.svg', deal: '' },
        { brand: 'Bar Liq', logo: '', deal: '4 × 10ml £10' },
        { brand: 'Fumot', logo: '', deal: '' },
      ],
    });
  });

  test('ignores comments, prose and a stray level-one heading after a brand', () => {
    const source = [
      '# Real title',
      '',
      '<!-- a note about the source -->',
      'this prose is ignored',
      '',
      '## Elux',
      'logo: elux.svg',
      '# Not a second title',
      '',
    ].join('\n');

    const result = parseStrips(source);
    expect(result.title).toBe('Real title');
    expect(result.strips).toEqual([{ brand: 'Elux', logo: 'elux.svg', deal: '' }]);
  });

  test('parses the committed data-strips.md source', () => {
    const source = fs.readFileSync(path.join(ROOT, 'data-strips.md'), 'utf-8');
    const result = parseStrips(source);

    expect(result.seed).toBe('20261128');
    expect(result.strips.map((strip) => strip.brand)).toEqual([
      'Elux',
      'Bar Liq',
      'Fumot',
      'Firerose',
      'Bar Juice',
      'Higo',
    ]);
    for (const strip of result.strips) {
      expect(strip.logo).toMatch(/\.(svg|png|webp|jpe?g)$/i);
    }
  });
});

describe('strip deal helpers', () => {
  test('splits the quantity lead from the price anchor', () => {
    expect(splitDeal('4 × 10ml for £10')).toEqual({ lead: '4 × 10ml', price: '£10' });
    expect(splitDeal('3 × 10ml £10')).toEqual({ lead: '3 × 10ml', price: '£10' });
    expect(splitDeal('4 for £10')).toEqual({ lead: '4', price: '£10' });
    expect(splitDeal('2 for £2.50')).toEqual({ lead: '2', price: '£2.50' });
    expect(splitDeal('£10')).toEqual({ lead: '', price: '£10' });
    expect(splitDeal('Free')).toEqual({ lead: 'Free', price: '' });
  });

  test('seeds are stable and accept numbers or words', () => {
    expect(toSeed(42)).toBe(42);
    expect(toSeed('42')).toBe(42);
    expect(toSeed('proof')).toBe(toSeed('proof'));
    expect(toSeed('proof')).not.toBe(toSeed('proof-2'));
    expect(resolveStripSeed({ seed: '42' })).toBe(42);
    expect(resolveStripSeed({ seed: '42' }, { seed: '7' })).toBe(7);
  });

  test('assigns a balanced, seeded mix when every deal is blank', () => {
    const strips = Array.from({ length: 6 }, (_, index) => ({
      brand: `Brand ${index + 1}`,
      logo: '',
      deal: '',
    }));

    const first = assignDeals(strips, toSeed('balanced'));
    const second = assignDeals(strips, toSeed('balanced'));

    expect(first.map((strip) => strip.deal)).toEqual(second.map((strip) => strip.deal));
    expect(first.filter((strip) => strip.deal === DEFAULT_DEALS[0])).toHaveLength(3);
    expect(first.filter((strip) => strip.deal === DEFAULT_DEALS[1])).toHaveLength(3);
  });

  test('keeps an explicit deal and only fills the blanks', () => {
    const strips = [
      { brand: 'Pinned', logo: '', deal: 'Pinned deal' },
      { brand: 'Blank', logo: '', deal: '' },
    ];

    const assigned = assignDeals(strips, 1);
    expect(assigned[0].deal).toBe('Pinned deal');
    expect(DEFAULT_DEALS).toContain(assigned[1].deal);
  });
});

describe('generateStripsHTML', () => {
  async function fixtureSource() {
    return fs.promises.readFile(FIXTURE_SOURCE, 'utf-8');
  }

  test('renders six A4-landscape strips with the page size pinned', async () => {
    const html = generateStripsHTML(parseStrips(await fixtureSource()), '/* css */', {
      seed: 42,
      assetsDir: FIXTURE_ASSETS,
    });

    expect(html).toContain('@page { size: 297mm 210mm; margin: 0; }');
    expect(html).toContain('<body class="strips-page">');
    expect(html).toContain('<main class="strips-sheet" data-seed="42">');
    expect(html.match(/<section class="strip"/g)).toHaveLength(6);
    expect(html).toContain('data-brand="Elux"');
    expect(html).toContain('data-brand="Bar Liq"');
    expect(html).toContain('data-brand="Fumot"');
    expect(html).toContain('data-brand="Firerose"');
    expect(html).toContain('data-brand="Bar Juice"');
    expect(html).toContain('data-brand="Higo"');
    expect(html).toContain('data:image/svg+xml;base64,');
    expect(html.match(/class="strip-deal-price">£10<\/span>/g)).toHaveLength(6);
  });

  test('falls back to a text wordmark when no asset matches', async () => {
    const html = generateStripsHTML(parseStrips(await fixtureSource()), '/* css */', {
      seed: 42,
      assetsDir: null,
    });

    expect(html.match(/class="strip-wordmark"/g)).toHaveLength(6);
    expect(html).not.toContain('<img class="strip-logo"');
  });

  test('embeds the real brand assets when the default directory is used', async () => {
    const html = generateStripsHTML(parseStrips(await fixtureSource()), '/* css */', {
      seed: 42,
      assetsDir: REAL_ASSETS,
    });

    expect(html).toContain('data:image/svg+xml;base64,');
    expect(html).toContain('data:image/png;base64,');
    expect(html).not.toContain('class="strip-wordmark"');
  });

  test('escapes brand and deal text', () => {
    const strips = {
      title: 'Escaping',
      seed: '1',
      strips: [{ brand: '<script>alert(1)</script>', logo: '', deal: '4 × 10ml £10' }],
    };
    const html = generateStripsHTML(strips, '/* css */', { seed: 1, assetsDir: null });

    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });
});

describe('data strip PDF render', () => {
  let browser;
  let rendered;

  beforeAll(async () => {
    browser = await puppeteer.launch({
      browser: 'firefox',
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    child_process.execSync('npm run build:css', { stdio: 'pipe' });
    const cssContent = await fs.promises.readFile(
      path.join(ROOT, 'dist', 'output.css'),
      'utf-8'
    );
    const markdown = await fs.promises.readFile(FIXTURE_SOURCE, 'utf-8');
    const html = generateStripsHTML(parseStrips(markdown), cssContent, {
      seed: 42,
      assetsDir: FIXTURE_ASSETS,
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1600, height: 1200 });
    await page.setContent(html, { waitUntil: 'networkidle0' });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await document.fonts.load("900 16px 'Outfit'");
      await document.fonts.load("700 16px 'Outfit'");
    });

    const tmpPdf = path.join(ROOT, 'strip-test.pdf');
    await page.pdf({
      path: tmpPdf,
      format: 'A4',
      landscape: true,
      printBackground: true,
      margin: { top: '0', right: '0', bottom: '0', left: '0' },
      timeout: 30000,
    });

    const data = await fs.promises.readFile(tmpPdf);
    await fs.promises.unlink(tmpPdf).catch(() => {});
    const doc = await PDFDocument.load(data);

    const metrics = await page.evaluate(() => {
      const sheet = document.querySelector('.strips-sheet');
      const sheetRect = sheet.getBoundingClientRect();
      const strips = Array.from(document.querySelectorAll('.strip'));
      const dealText = (strip) => strip.querySelector('.strip-deal').textContent.trim();

      return {
        sheetWidth: sheetRect.width,
        sheetHeight: sheetRect.height,
        sheetOverflow: sheet.scrollHeight - sheet.clientHeight,
        seed: sheet.dataset.seed,
        fontLoaded: document.fonts.check("900 16px 'Outfit'"),
        strips: strips.map((strip) => {
          const rect = strip.getBoundingClientRect();
          return {
            brand: strip.dataset.brand,
            deal: strip.dataset.deal,
            text: dealText(strip),
            width: rect.width,
            height: rect.height,
            left: rect.left - sheetRect.left,
            right: sheetRect.right - rect.right,
            top: rect.top - sheetRect.top,
            bottom: sheetRect.bottom - rect.bottom,
            overflowX: strip.scrollWidth - strip.clientWidth,
            overflowY: strip.scrollHeight - strip.clientHeight,
          };
        }),
      };
    });

    rendered = {
      pageCount: doc.getPageCount(),
      pdfSize: { width: doc.getPage(0).getWidth(), height: doc.getPage(0).getHeight() },
      metrics,
      html,
    };
    await page.close();
  }, 120000);

  afterAll(async () => {
    if (browser) await browser.close();
  });

  test('is exactly one A4-landscape page', () => {
    expect(rendered.pageCount).toBe(1);
    expect(rendered.pdfSize.width).toBeGreaterThanOrEqual(A4_WIDTH_PT - 1);
    expect(rendered.pdfSize.width).toBeLessThanOrEqual(A4_WIDTH_PT + 1);
    expect(rendered.pdfSize.height).toBeGreaterThanOrEqual(A4_HEIGHT_PT - 1);
    expect(rendered.pdfSize.height).toBeLessThanOrEqual(A4_HEIGHT_PT + 1);
    expect(rendered.pdfSize.width).toBeGreaterThan(rendered.pdfSize.height);
  });

  test('lays out six 285 × 30mm strips inside the 209.5mm sheet', () => {
    const { metrics } = rendered;

    expect(metrics.seed).toBe('42');
    expect(metrics.sheetWidth).toBeGreaterThanOrEqual(SHEET_WIDTH_PX - 2);
    expect(metrics.sheetWidth).toBeLessThanOrEqual(SHEET_WIDTH_PX + 2);
    expect(metrics.sheetHeight).toBeGreaterThanOrEqual(SHEET_HEIGHT_PX - 2);
    expect(metrics.sheetHeight).toBeLessThanOrEqual(SHEET_HEIGHT_PX + 2);
    expect(metrics.sheetOverflow).toBeLessThanOrEqual(1);
    expect(metrics.strips).toHaveLength(6);

    for (const strip of metrics.strips) {
      expect(strip.width).toBeGreaterThanOrEqual(STRIP_WIDTH_PX - 2);
      expect(strip.width).toBeLessThanOrEqual(STRIP_WIDTH_PX + 2);
      expect(strip.height).toBeGreaterThanOrEqual(STRIP_HEIGHT_PX - 2);
      expect(strip.height).toBeLessThanOrEqual(STRIP_HEIGHT_PX + 2);
      expect(strip.left).toBeGreaterThanOrEqual(SIDE_MARGIN_PX - 2);
      expect(strip.left).toBeLessThanOrEqual(SIDE_MARGIN_PX + 2);
      expect(strip.right).toBeGreaterThanOrEqual(SIDE_MARGIN_PX - 2);
      expect(strip.right).toBeLessThanOrEqual(SIDE_MARGIN_PX + 2);
      expect(strip.overflowX).toBeLessThanOrEqual(1);
      expect(strip.overflowY).toBeLessThanOrEqual(1);
    }

    expect(metrics.strips[0].top).toBeGreaterThanOrEqual(TOP_MARGIN_PX - 2);
    expect(metrics.strips[0].top).toBeLessThanOrEqual(TOP_MARGIN_PX + 2);
    expect(metrics.strips[5].bottom).toBeGreaterThanOrEqual(BOTTOM_MARGIN_PX - 2);
    expect(metrics.strips[5].bottom).toBeLessThanOrEqual(BOTTOM_MARGIN_PX + 2);
    for (let index = 1; index < metrics.strips.length; index++) {
      const pitch = metrics.strips[index].top - metrics.strips[index - 1].top;
      expect(pitch).toBeGreaterThanOrEqual(STRIP_HEIGHT_PX - 2);
      expect(pitch).toBeLessThanOrEqual(STRIP_HEIGHT_PX + 2);
    }
    expect(metrics.fontLoaded).toBe(true);
  });

  test('renders every brand and its deal', () => {
    const { metrics } = rendered;

    expect(metrics.strips.map((strip) => strip.brand)).toEqual([
      'Elux',
      'Bar Liq',
      'Fumot',
      'Firerose',
      'Bar Juice',
      'Higo',
    ]);

    for (const strip of metrics.strips) {
      expect(strip.text).toMatch(/^[34] × 10ml £10$/);
      expect(DEFAULT_DEALS).toContain(strip.deal);
    }

    // Bar Liq is pinned in the fixture; the rest are filled from the seed.
    expect(metrics.strips[1].deal).toBe('3 × 10ml £10');
  });
});
