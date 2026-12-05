const path = require('path');
const fs = require('fs');
const child_process = require('child_process');
const puppeteer = require('puppeteer');
const { PDFDocument } = require('pdf-lib');
const { parseSign } = require('../../src/sign-parser');
const { generateSignHTML } = require('../../src/sign');

const ROOT = path.join(__dirname, '..', '..');
const FIXTURES = path.join(__dirname, '..', 'fixtures');

// The four clearance posters: source, fixture, theme and exact copy.
const POSTERS = [
  {
    id: 'juices-5',
    fixturePath: path.join(FIXTURES, 'basic-juices-5mg.md'),
    sourcePath: path.join(ROOT, 'sign-juices-5mg.md'),
    theme: 'rose',
    headline: 'ALL JUICES £2',
    message: 'Clearance · 5mg',
    lead: 'ALL JUICES',
    price: '£2',
    splitMessage: false,
  },
  {
    id: 'juices-10',
    fixturePath: path.join(FIXTURES, 'basic-juices-10mg.md'),
    sourcePath: path.join(ROOT, 'sign-juices-10mg.md'),
    theme: 'blue',
    headline: 'ALL JUICES £2',
    message: 'Clearance · 10mg',
    lead: 'ALL JUICES',
    price: '£2',
    splitMessage: false,
  },
  {
    id: 'juices-20',
    fixturePath: path.join(FIXTURES, 'basic-juices-20mg.md'),
    sourcePath: path.join(ROOT, 'sign-juices-20mg.md'),
    theme: 'violet',
    headline: 'ALL JUICES £2',
    message: 'Clearance · 20mg',
    lead: 'ALL JUICES',
    price: '£2',
    splitMessage: false,
  },
  {
    id: 'pods',
    fixturePath: path.join(FIXTURES, 'basic-pods.md'),
    sourcePath: path.join(ROOT, 'sign-pods.md'),
    theme: 'pods',
    headline: 'ALL PODS £2.50',
    message: 'Clearance · kits & refills · all 20mg',
    lead: 'ALL PODS',
    price: '£2.50',
    splitMessage: true,
    messageLines: ['Clearance · kits & refills', 'all 20mg'],
  },
];

const POSTER_BY_ID = Object.fromEntries(POSTERS.map((poster) => [poster.id, poster]));

const posterCopy = (poster) => ({ headline: poster.headline, message: poster.message });

const escapeHtml = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const sourceOf = (poster) => [`# ${poster.headline}`, '', poster.message].join('\n');

const headlineHtmlFor = (poster) =>
  `<p class="sign-headline"><span class="sign-headline-lead">${poster.lead}</span> <span class="sign-headline-price">${poster.price}</span></p>`;

// The pod message renders as two explicit nowrap lines (see splitPodMessage in
// sign.js): every middot segment but the last on line one, the last segment on
// line two. The hidden separator keeps the exact source text in the DOM, so
// textContent still equals the source message.
const messageHtmlFor = (poster) =>
  poster.splitMessage
    ? `<p class="sign-message"><span class="sign-message-line">${escapeHtml(poster.messageLines[0])}</span><span class="sign-message-sep"> · </span><span class="sign-message-line">${escapeHtml(poster.messageLines[1])}</span></p>`
    : `<p class="sign-message">${escapeHtml(poster.message)}</p>`;

// The pod poster must never use the retired wording. The strings are assembled
// from parts so this test source itself stays free of the literal words it
// bans, while still proving the shipped pod documents never contain them.
const BANNED_POD_WORDS = ['dispos' + 'able', 'liqu' + 'ids', 'jui' + 'ces'];

// No poster may carry a logo, the shop name or an embedded image.
const LOGO_MARKERS = [
  'sign-header',
  'sign-logo',
  'Krazy Vapes',
  'krazy-vapes',
  'data:image/png;base64',
];

// A4 landscape in CSS pixels at 96 dpi: 297mm x 210mm.
const LANDSCAPE_WIDTH_PX = 1122.5;
const LANDSCAPE_HEIGHT_PX = 793.7;
// A4 landscape in PDF points: 841.89 x 595.28.
const LANDSCAPE_WIDTH_PT = 841.89;
const LANDSCAPE_HEIGHT_PT = 595.28;

describe('parseSign', () => {
  for (const poster of POSTERS) {
    test(`parses the ${poster.id} inline source into the exact expected object`, () => {
      expect(parseSign(sourceOf(poster))).toEqual(posterCopy(poster));
    });

    test(`parses the committed ${poster.id} fixture into the exact copy`, async () => {
      const source = await fs.promises.readFile(poster.fixturePath, 'utf-8');
      expect(parseSign(source)).toEqual(posterCopy(poster));
    });

    test(`parses the real ${path.basename(poster.sourcePath)} at the repo root into the exact copy`, async () => {
      const source = await fs.promises.readFile(poster.sourcePath, 'utf-8');
      expect(parseSign(source)).toEqual(posterCopy(poster));
    });
  }

  test('keeps the middle dot in the message', () => {
    expect(parseSign(sourceOf(POSTERS[0])).message).toContain('·');
  });

  test('tolerates a missing message', () => {
    expect(parseSign(`# ${POSTERS[0].headline}`)).toEqual({
      headline: POSTERS[0].headline,
      message: '',
    });
  });

  test('tolerates a missing headline', () => {
    expect(parseSign(POSTERS[0].message)).toEqual({
      headline: '',
      message: POSTERS[0].message,
    });
  });

  test('returns empty string fields when every part is missing', () => {
    expect(parseSign('')).toEqual({ headline: '', message: '' });
  });

  test('ignores extra paragraphs after the message', () => {
    expect(parseSign(`${sourceOf(POSTERS[0])}\n\nA trailing paragraph that is not part of the sign`)).toEqual(
      posterCopy(POSTERS[0])
    );
  });

  test('captures the headline from the leading # heading', () => {
    const parsed = parseSign(`# ${POSTERS[1].headline}\n\n${POSTERS[1].message}`);
    expect(parsed.headline).toBe(POSTERS[1].headline);
  });

  test('a colon inside the message is never parsed as a key', () => {
    const parsed = parseSign(`# ${POSTERS[0].headline}\n\nA colon inside the message: stays a message.`);

    expect(parsed.message).toBe('A colon inside the message: stays a message.');
  });

  test('a word ending in "qualifier:" is not the qualifier key', () => {
    const parsed = parseSign(`# ${POSTERS[0].headline}\n\nA qualifier: is not a key here.`);

    expect(parsed.message).toBe('A qualifier: is not a key here.');
  });

  test('a legacy qualifier line from the retired stocks variants is ignored, never returned', () => {
    const legacy = `${sourceOf(POSTERS[0])}\n\nqualifier: While stocks last`;
    expect(parseSign(legacy)).toEqual(posterCopy(POSTERS[0]));
  });

  test('the committed sources carry the deal copy and no qualifier line', async () => {
    for (const poster of POSTERS) {
      for (const sourcePath of [poster.sourcePath, poster.fixturePath]) {
        const source = await fs.promises.readFile(sourcePath, 'utf-8');
        expect(source).toContain(poster.headline);
        expect(source).toContain(poster.message);
        expect(source.toLowerCase()).not.toContain('qualifier');
      }
    }
  });

  test('the committed juice sources use the clearance wording', async () => {
    for (const poster of POSTERS.filter((entry) => entry.theme !== 'pods')) {
      const source = await fs.promises.readFile(poster.sourcePath, 'utf-8');
      expect(source).toContain('JUICES');
      expect(source).not.toContain('£10');
      expect(source).not.toContain('FOR 5');
    }
  });

  test('the committed pod sources use pod terminology and never the retired words', async () => {
    for (const sourcePath of [POSTER_BY_ID.pods.sourcePath, POSTER_BY_ID.pods.fixturePath]) {
      const source = await fs.promises.readFile(sourcePath, 'utf-8');
      expect(source).toContain('ALL PODS £2.50');
      expect(source).toContain('kits & refills');
      for (const banned of BANNED_POD_WORDS) {
        expect(source.toLowerCase()).not.toContain(banned);
      }
    }
  });

  test('the retired sign.md source is gone', () => {
    expect(fs.existsSync(path.join(ROOT, 'sign.md'))).toBe(false);
  });
});

describe('generateSignHTML', () => {
  for (const poster of POSTERS) {
    test(`renders the ${poster.id} poster with the ${poster.theme} theme and no logo`, () => {
      const html = generateSignHTML(posterCopy(poster), '.sign {}', poster.theme);

      expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
      expect(html).toContain('<html lang="en">');
      expect(html).toContain('<meta charset="UTF-8">');
      expect(html).toContain(
        '<meta name="viewport" content="width=device-width, initial-scale=1.0">'
      );
      expect(html).toContain(`<title>${poster.headline}</title>`);
      expect(html).toContain('<body class="sign-page">');
      expect(html).toContain(`<div class="sign sign--theme-${poster.theme}">`);
      expect(html).toContain('<div class="sign-panel">');
      expect(html).toContain('<div class="sign-main">');
      expect(html).toContain('class="sign-splashes"');
      expect(html).toContain(headlineHtmlFor(poster));
      expect(html).toContain(messageHtmlFor(poster));
      for (const marker of LOGO_MARKERS) {
        expect(html).not.toContain(marker);
      }
      expect(html).not.toContain('sign-qualifier');
      expect(html).not.toContain('sign--core');
      expect(html).not.toContain('sign--stocks');
      expect(html).toContain('family=Lilita+One');
      expect(html).toContain('family=Outfit');
      expect(html).not.toContain('family=Inter');
      expect(html).toContain('<style>.sign {}</style>');
      expect(html).toContain('@page { size: 297mm 210mm; margin: 0; }');
    });
  }

  test('never uses the retired deal wording anywhere in any document', () => {
    const retiredWord = 'liqu' + 'ids';

    for (const poster of POSTERS) {
      const html = generateSignHTML(posterCopy(poster), '.sign {}', poster.theme).toLowerCase();
      expect(html).not.toContain(retiredWord);
    }

    expect(generateSignHTML(posterCopy(POSTER_BY_ID['juices-10']), '', 'blue').toLowerCase()).toContain('juices');
    expect(generateSignHTML(posterCopy(POSTER_BY_ID['juices-20']), '', 'violet').toLowerCase()).toContain('juices');

    const podsHtml = generateSignHTML(posterCopy(POSTER_BY_ID.pods), '', 'pods').toLowerCase();
    for (const banned of BANNED_POD_WORDS) {
      expect(podsHtml).not.toContain(banned);
    }
    expect(podsHtml).toContain('kits &amp; refills');
  });

  test('defaults to the blue theme and unknown themes fall back to blue', () => {
    expect(generateSignHTML(posterCopy(POSTER_BY_ID['juices-10']), '.sign {}')).toContain('sign--theme-blue');
    expect(generateSignHTML(posterCopy(POSTER_BY_ID['juices-10']), '.sign {}', 'neon')).toContain('sign--theme-blue');
  });

  test('the violet theme is its own class', () => {
    const html = generateSignHTML(posterCopy(POSTER_BY_ID['juices-20']), '', 'violet');
    expect(html).toContain('<div class="sign sign--theme-violet">');
    expect(html).not.toContain('sign--theme-blue');
  });

  test('the rose theme is its own class', () => {
    const html = generateSignHTML(posterCopy(POSTER_BY_ID['juices-5']), '', 'rose');
    expect(html).toContain('<div class="sign sign--theme-rose">');
    expect(html).not.toContain('sign--theme-violet');
    expect(html).not.toContain('sign--theme-blue');
  });

  test('omits empty parts and falls back to a generic title', () => {
    const html = generateSignHTML({ headline: '', message: '' }, '');

    expect(html).not.toContain('sign-headline');
    expect(html).not.toContain('sign-message');
    expect(html).toContain('<title>Deal poster</title>');
  });

  test('a single-word headline becomes the oversized price with no lead span', () => {
    const html = generateSignHTML({ headline: 'SALE', message: '' }, '', 'blue');

    expect(html).toContain('<p class="sign-headline"><span class="sign-headline-price">SALE</span></p>');
    expect(html).not.toContain('sign-headline-lead');
  });

  test('escapes &, < and > in the sign copy', () => {
    const html = generateSignHTML({ headline: 'A <B> & C', message: 'x < y' }, '', 'violet');

    expect(html).toContain('<span class="sign-headline-lead">A &lt;B&gt; &amp;</span>');
    expect(html).toContain('<span class="sign-headline-price">C</span>');
    expect(html).toContain('<p class="sign-message">x &lt; y</p>');
    expect(html).not.toContain('A <B>');
    expect(html).not.toContain('x < y');
  });

  test('a pod message without a middot separator stays a plain single paragraph', () => {
    const html = generateSignHTML({ headline: 'H', message: 'Back soon' }, '', 'pods');

    expect(html).toContain('<p class="sign-message">Back soon</p>');
    expect(html).not.toContain('sign-message-line');
  });

  test('the juices posters never receive the pod line markup', () => {
    for (const poster of POSTERS.filter((entry) => !entry.splitMessage)) {
      const html = generateSignHTML(posterCopy(poster), '.sign {}', poster.theme);
      expect(html).toContain(messageHtmlFor(poster));
      expect(html).not.toContain('sign-message-line');
      expect(html).not.toContain('sign-message-sep');
    }
  });
});

describe('clearance poster render', () => {
  let browser;
  const rendered = {};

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

    for (const poster of POSTERS) {
      const markdown = await fs.promises.readFile(poster.fixturePath, 'utf-8');
      const html = generateSignHTML(parseSign(markdown), cssContent, poster.theme);
      const page = await browser.newPage();
      await page.setViewport({ width: 1600, height: 1200 });
      await page.setContent(html, { waitUntil: 'networkidle0' });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await document.fonts.load("16px 'Lilita One'");
        await document.fonts.load("600 16px 'Outfit'");
        await document.fonts.load("800 16px 'Outfit'");
      });

      const tmpPdf = path.join(ROOT, `sign-test-${poster.id}.pdf`);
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
      const pdfPage = doc.getPage(0);

      const metrics = await page.evaluate(() => {
        const signBox = document.querySelector('.sign');
        const rect = signBox.getBoundingClientRect();
        const panel = document.querySelector('.sign-panel');
        const main = document.querySelector('.sign-main');
        const headline = document.querySelector('.sign-headline');
        const price = document.querySelector('.sign-headline-price');
        const lead = document.querySelector('.sign-headline-lead');
        const message = document.querySelector('.sign-message');
        const messageLines = Array.from(document.querySelectorAll('.sign-message-line'));

        const cssPxPerMm = 96 / 25.4;
        const insetMm = (element) => {
          const r = element.getBoundingClientRect();
          return (
            Math.min(r.left - rect.left, rect.right - r.right, r.top - rect.top, rect.bottom - r.bottom) /
            cssPxPerMm
          );
        };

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
        const centreOffset = (element) => {
          const r = element.getBoundingClientRect();
          return Math.abs((rect.left + rect.right) / 2 - (r.left + r.right) / 2);
        };

        const headlineRange = document.createRange();
        headlineRange.selectNodeContents(headline);
        const headlineStyles = getComputedStyle(headline);
        const priceStyles = getComputedStyle(price);
        const messageStyles = getComputedStyle(message);
        const panelBackground = getComputedStyle(panel).backgroundColor;

        return {
          width: rect.width,
          height: rect.height,
          contentOverflow: signBox.scrollHeight - signBox.clientHeight,
          panelOverflow: panel.scrollHeight - panel.clientHeight,
          headlineOverflow: Math.max(
            headline.scrollWidth - headline.clientWidth,
            headlineRange.getBoundingClientRect().width - headline.getBoundingClientRect().width
          ),
          priceOverflow: Math.max(
            price.scrollWidth - price.clientWidth,
            price.getBoundingClientRect().width - main.clientWidth
          ),
          headlineCentreOffsetPx: centreOffset(headline),
          messageCentreOffsetPx: centreOffset(message),
          headlineText: headline.textContent,
          leadText: lead ? lead.textContent : null,
          priceText: price.textContent,
          messageText: message.textContent,
          messageLineTexts: messageLines.map((line) => line.textContent),
          messageLineOverflow: messageLines.map((line) => Math.round(line.scrollWidth - line.clientWidth)),
          headlineFont: headlineStyles.fontFamily,
          headlineShadow: priceStyles.textShadow,
          panelBackground,
          headlineFontLoaded: document.fonts.check("16px 'Lilita One'"),
          supportFontLoaded: document.fonts.check("800 16px 'Outfit'"),
          headlineContrast: contrast(headlineStyles.color, panelBackground),
          priceFontSizePx: parseFloat(priceStyles.fontSize),
          leadFontSizePx: lead ? parseFloat(getComputedStyle(lead).fontSize) : 0,
          messagePx: parseFloat(messageStyles.fontSize),
          messageColour: messageStyles.color,
          messageFontWeight: Number(messageStyles.fontWeight),
          messageContrast: contrast(messageStyles.color, panelBackground),
          minCopyInsetMm: [headline, message]
            .filter(Boolean)
            .reduce((smallest, element) => Math.min(smallest, insetMm(element)), Infinity),
        };
      });

      rendered[poster.id] = {
        pageCount: doc.getPageCount(),
        pdfSize: { width: pdfPage.getWidth(), height: pdfPage.getHeight() },
        metrics,
        html,
      };
      await page.close();
    }
  }, 180000);

  afterAll(async () => {
    if (browser) await browser.close();
  });

  for (const poster of POSTERS) {
    test(`renders the ${poster.id} poster as 1 A4-landscape page with no clipping or overflow`, () => {
      const { pageCount, pdfSize, metrics, html } = rendered[poster.id];

      // The PDF page is A4 landscape: 841.89 x 595.28 pt — width > height.
      expect(pageCount).toBe(1);
      expect(pdfSize.width).toBeGreaterThanOrEqual(LANDSCAPE_WIDTH_PT - 1);
      expect(pdfSize.width).toBeLessThanOrEqual(LANDSCAPE_WIDTH_PT + 1);
      expect(pdfSize.height).toBeGreaterThanOrEqual(LANDSCAPE_HEIGHT_PT - 1);
      expect(pdfSize.height).toBeLessThanOrEqual(LANDSCAPE_HEIGHT_PT + 1);
      expect(pdfSize.width).toBeGreaterThan(pdfSize.height);

      // The .sign box is the exact A4-landscape canvas, with nothing clipped.
      expect(metrics.width).toBeGreaterThanOrEqual(LANDSCAPE_WIDTH_PX - 2);
      expect(metrics.width).toBeLessThanOrEqual(LANDSCAPE_WIDTH_PX + 2);
      expect(metrics.height).toBeGreaterThanOrEqual(LANDSCAPE_HEIGHT_PX - 2);
      expect(metrics.height).toBeLessThanOrEqual(LANDSCAPE_HEIGHT_PX + 2);
      expect(metrics.width).toBeGreaterThan(metrics.height);
      expect(metrics.contentOverflow).toBeLessThanOrEqual(1);
      expect(metrics.panelOverflow).toBeLessThanOrEqual(1);
      expect(metrics.headlineOverflow).toBeLessThanOrEqual(0);
      expect(metrics.priceOverflow).toBeLessThanOrEqual(0);

      // Centred composition: the deal stack sits on the canvas midline.
      expect(metrics.headlineCentreOffsetPx).toBeLessThanOrEqual(2);
      expect(metrics.messageCentreOffsetPx).toBeLessThanOrEqual(2);

      // No logo, no shop name, no embedded image anywhere in the poster
      // markup. The shared compiled stylesheet legitimately carries the
      // business card's base64 dot texture, so strip <style> blocks first;
      // the assertion is about the poster document, not the CSS bundle.
      const markup = html.replace(/<style>[\s\S]*?<\/style>/g, '');
      for (const marker of LOGO_MARKERS) {
        expect(markup).not.toContain(marker);
      }
      expect(markup).not.toContain('sign-qualifier');

      // The clearance copy is verbatim.
      expect(metrics.headlineText).toBe(poster.headline);
      expect(metrics.leadText).toBe(poster.lead);
      expect(metrics.priceText).toBe(poster.price);
      expect(metrics.messageText).toBe(poster.message);

      // The mid-phrase break is impossible on the pod poster.
      if (poster.splitMessage) {
        expect(metrics.messageLineTexts).toEqual(poster.messageLines);
        for (const lineOverflow of metrics.messageLineOverflow) {
          expect(lineOverflow).toBeLessThanOrEqual(1);
        }
      } else {
        expect(metrics.messageLineTexts).toEqual([]);
      }

      // The £2 is the eye magnet: much larger than the lead words and the
      // supporting line, in a real display face that is not a generic font.
      expect(metrics.priceFontSizePx).toBeGreaterThanOrEqual(360);
      expect(metrics.leadFontSizePx).toBeGreaterThanOrEqual(90);
      expect(metrics.priceFontSizePx).toBeGreaterThanOrEqual(metrics.leadFontSizePx * 2);
      expect(metrics.headlineFontLoaded).toBe(true);
      expect(metrics.supportFontLoaded).toBe(true);
      expect(metrics.headlineFont.toLowerCase()).toContain('lilita one');
      for (const banned of ['inter', 'roboto', 'arial', 'helvetica', 'open sans', 'system-ui']) {
        expect(metrics.headlineFont.toLowerCase()).not.toContain(banned);
      }

      // White copy on the deep panel: at least 7:1.
      expect(metrics.headlineContrast).toBeGreaterThanOrEqual(7);
      expect(metrics.messageColour).toBe('rgb(255, 255, 255)');
      expect(metrics.messageFontWeight).toBeGreaterThanOrEqual(800);
      expect(metrics.messageContrast).toBeGreaterThanOrEqual(7);
      expect(metrics.messagePx).toBeGreaterThanOrEqual(34);

      // Print safety: every line of copy stays >= 12mm inside the trim edge,
      // so a printer's white margin can never eat the deal.
      expect(metrics.minCopyInsetMm).toBeGreaterThanOrEqual(12);
    }, 60000);
  }

  test('the four posters use four mutually different themes', () => {
    const [rose, blue, violet, pods] = ['juices-5', 'juices-10', 'juices-20', 'pods'].map(
      (id) => rendered[id].metrics
    );

    const panels = [blue.panelBackground, violet.panelBackground, rose.panelBackground, pods.panelBackground];
    expect(new Set(panels).size).toBe(4);
    expect(blue.panelBackground).toBe('rgb(14, 27, 63)');
    expect(violet.panelBackground).toBe('rgb(59, 7, 100)');
    expect(rose.panelBackground).toBe('rgb(76, 5, 25)');
    expect(pods.panelBackground).toBe('rgb(11, 61, 43)');

    // Each theme also has its own headline shadow colour.
    const shadows = [blue.headlineShadow, violet.headlineShadow, rose.headlineShadow, pods.headlineShadow];
    expect(new Set(shadows).size).toBe(4);

    const channels = (rgb) => rgb.match(/[\d.]+/g).slice(0, 3).map(Number);

    const blueChannels = channels(blue.panelBackground);
    expect(blueChannels[2]).toBeGreaterThan(blueChannels[0]);
    expect(blueChannels[2]).toBeGreaterThan(blueChannels[1]);

    const violetChannels = channels(violet.panelBackground);
    expect(violetChannels[2]).toBeGreaterThan(violetChannels[0]);
    expect(violetChannels[0]).toBeGreaterThan(violetChannels[1]);

    // Rose is the warm plum: red-dominant with a blue-tinted shadow, unlike
    // the violet theme where blue leads on red.
    const roseChannels = channels(rose.panelBackground);
    expect(roseChannels[0]).toBeGreaterThan(roseChannels[2]);
    expect(roseChannels[2]).toBeGreaterThan(roseChannels[1]);

    const podsChannels = channels(pods.panelBackground);
    expect(podsChannels[1]).toBeGreaterThan(podsChannels[0]);
    expect(podsChannels[1]).toBeGreaterThan(podsChannels[2]);
  });

  // Synthetic long price: proves the auto-fit clamps a price that genuinely
  // exceeds the column (the shipped £2.50 fits at full size, so it cannot
  // exercise the clamp). This is mechanism test data, not poster copy.
  test('the price auto-fit scales a longer price down to the column instead of clipping', async () => {
    const sign = { headline: 'ALL PODS £25.50', message: 'Clearance · kits & refills · all 20mg' };
    const cssContent = await fs.promises.readFile(path.join(ROOT, 'dist', 'output.css'), 'utf-8');
    const html = generateSignHTML(sign, cssContent, 'pods');
    const page = await browser.newPage();
    await page.setViewport({ width: 1600, height: 1200 });
    await page.setContent(html, { waitUntil: 'networkidle0' });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await document.fonts.load("16px 'Lilita One'");
    });

    const metrics = await page.evaluate(() => {
      const main = document.querySelector('.sign-main');
      const headline = document.querySelector('.sign-headline');
      const price = document.querySelector('.sign-headline-price');
      const range = document.createRange();
      range.selectNodeContents(headline);

      return {
        priceText: price.textContent,
        priceFontSizePx: parseFloat(getComputedStyle(price).fontSize),
        priceOverflow: Math.max(
          price.scrollWidth - price.clientWidth,
          price.getBoundingClientRect().width - main.clientWidth
        ),
        headlineOverflow: Math.max(
          headline.scrollWidth - headline.clientWidth,
          range.getBoundingClientRect().width - headline.getBoundingClientRect().width
        ),
      };
    });
    await page.close();

    expect(metrics.priceText).toBe('£25.50');
    expect(metrics.priceFontSizePx).toBeLessThan(373); // scaled below the 280pt ceiling
    expect(metrics.priceFontSizePx).toBeGreaterThan(250); // still a loud price, not tiny
    expect(metrics.priceOverflow).toBeLessThanOrEqual(0);
    expect(metrics.headlineOverflow).toBeLessThanOrEqual(0);
  }, 60000);
});
