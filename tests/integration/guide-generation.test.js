const path = require('path');
const fs = require('fs');
const { PDFDocument } = require('pdf-lib');
const { parseGuide } = require('../../src/guide-parser');
const { generateGuideHTML, stampGuidePdf } = require('../../src/guide');
const { launchGuideBrowser } = require('../../src/browser');

const FIXTURES = path.join(__dirname, '..', 'fixtures');

async function buildFixtureHtml() {
  const markdown = await fs.promises.readFile(path.join(FIXTURES, 'basic-guide.md'), 'utf-8');
  const cssPath = path.join(__dirname, '..', '..', 'dist', 'output.css');

  let cssContent = '';
  try {
    cssContent = await fs.promises.readFile(cssPath, 'utf-8');
  } catch {
    cssContent = '/* no css built */';
  }

  const guide = parseGuide(markdown);
  const html = generateGuideHTML(guide, cssContent, { baseDir: FIXTURES });
  return { guide, html };
}

describe('Guide generation', () => {
  test('parses the cover, about page, parts and sections', async () => {
    const { guide, html } = await buildFixtureHtml();

    expect(guide.title).toBe('Example Co — Test Guide');
    expect(guide.subtitle).toBe('A small guide for the integration test');
    expect(guide.about).not.toBeNull();
    expect(guide.parts).toHaveLength(2);
    expect(guide.parts[0].sections).toHaveLength(1);
    expect(guide.parts[0].sections[0].number).toBe('1.1');

    expect(html).toContain('guide-cover');
    expect(html).toContain('About this guide');
    expect(html).toContain('Contents');
    expect(html).toContain('href="#section-1-1"');
    expect(html).toContain('href="#part-1"');
    expect(html).toContain('Part 1');
    expect(html).toContain('Accepting a request');
    expect(html).toContain('Figure 1.1');
    expect(html).toContain('guide-callout--tip');
    expect(html).toContain('guide-part-sections');
  });

  test('fails when a guide image is missing', async () => {
    const markdown = await fs.promises.readFile(path.join(FIXTURES, 'basic-guide.md'), 'utf-8');
    const guide = parseGuide(
      markdown.replace(
        /!\[[^\]]*\]\([^)]+\)/,
        '![Missing](screenshots/does-not-exist.png)'
      )
    );

    expect(() => generateGuideHTML(guide, '', { baseDir: FIXTURES })).toThrow(
      /Guide asset not found/
    );
  });

  test('renders an A4 PDF with a cover, contents and part pages', async () => {
    const { guide, html } = await buildFixtureHtml();

    // Uses an explicit GUIDE_CHROME_PATH, then a local Chrome or Playwright's
    // cached browser, then Puppeteer's Firefox.
    const browser = await launchGuideBrowser();

    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'networkidle0' });
      await page.evaluate(() => document.fonts.ready);

      const rawPdf = await page.pdf({
        format: 'A4',
        printBackground: true,
        preferCSSPageSize: true,
        margin: { top: '0', right: '0', bottom: '0', left: '0' },
        timeout: 60000,
      });

      const rawBytes = Buffer.isBuffer(rawPdf) ? rawPdf : Buffer.from(rawPdf);
      expect(rawBytes.subarray(0, 5).toString()).toBe('%PDF-');

      const stamped = await stampGuidePdf(rawBytes, {
        title: guide.title,
        author: guide.author,
        subject: guide.description,
        footer: guide.footer,
      });

      const doc = await PDFDocument.load(stamped);
      expect(doc.getPageCount()).toBeGreaterThanOrEqual(6);
      expect(doc.getTitle()).toBe(guide.title);
    } finally {
      await browser.close();
    }
  }, 90000);
});
