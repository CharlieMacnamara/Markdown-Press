const path = require('path');
const fs = require('fs');
const child_process = require('child_process');
const puppeteer = require('puppeteer');
const { PDFDocument } = require('pdf-lib');
const { parseWorksheet } = require('../../src/worksheet-parser');
const { generateWorksheetHTML } = require('../../src/worksheet');

const FIXTURE_PATH = path.join(__dirname, '..', 'fixtures', 'basic-worksheet.md');

const fullWorksheet = {
  title: 'Corner Shop — Shift Sheet',
  subtitle: 'Opening, closing and daily checks',
  sections: [
    {
      heading: 'Reminders',
      kind: 'notes',
      items: ['Clean when necessary', 'Greet each customer'],
    },
    {
      heading: 'When opening',
      kind: 'steps',
      items: ['Enter alarm code for open', 'Set register mode to "REG"'],
    },
  ],
};

describe('parseWorksheet', () => {
  test('parses a full valid source into the exact expected object', () => {
    const source = [
      '# Corner Shop — Shift Sheet',
      '',
      'subtitle: Opening, closing and daily checks',
      '',
      '## Reminders',
      '- Clean when necessary',
      '- Greet each customer',
      '',
      '## When opening',
      '- Enter alarm code for open',
      '- Set register mode to "REG"',
      '',
      '## When closing',
      '- Take the total from the card machine',
      '- Lock up the doors',
    ].join('\n');

    expect(parseWorksheet(source)).toEqual({
      title: 'Corner Shop — Shift Sheet',
      subtitle: 'Opening, closing and daily checks',
      sections: [
        {
          heading: 'Reminders',
          kind: 'notes',
          items: ['Clean when necessary', 'Greet each customer'],
        },
        {
          heading: 'When opening',
          kind: 'steps',
          items: ['Enter alarm code for open', 'Set register mode to "REG"'],
        },
        {
          heading: 'When closing',
          kind: 'steps',
          items: ['Take the total from the card machine', 'Lock up the doors'],
        },
      ],
    });
  });

  test('tolerates blank lines, unknown keys, ### headings and bullets before the first section', () => {
    const source = [
      '',
      '# Unknown Key Test',
      '',
      'owner: this is an unknown key',
      '- bullet before any section is ignored',
      '',
      '## When opening',
      '- first step',
      'wrapped line without a bullet is ignored',
      '',
      '### Not a section heading',
      '- second step',
      '',
      '## Reminders',
      '- note one',
    ].join('\n');

    expect(parseWorksheet(source)).toEqual({
      title: 'Unknown Key Test',
      subtitle: '',
      sections: [
        { heading: 'When opening', kind: 'steps', items: ['first step', 'second step'] },
        { heading: 'Reminders', kind: 'notes', items: ['note one'] },
      ],
    });
  });

  test('returns defaults for empty input and title-only input', () => {
    expect(parseWorksheet('')).toEqual({
      title: '',
      subtitle: '',
      sections: [],
    });

    expect(parseWorksheet('# Just A Title\n')).toEqual({
      title: 'Just A Title',
      subtitle: '',
      sections: [],
    });
  });

  test('preserves the order of multiple sections and their items', () => {
    const source = [
      '## First',
      '- one',
      '- two',
      '## Second',
      '- three',
      '## Third',
      '- four',
      '- five',
    ].join('\n');

    const result = parseWorksheet(source);
    expect(result.sections.map((section) => section.heading)).toEqual(['First', 'Second', 'Third']);
    expect(result.sections.map((section) => section.items)).toEqual([
      ['one', 'two'],
      ['three'],
      ['four', 'five'],
    ]);
  });

  test("classifies 'Notes' and 'Important' headings as notes", () => {
    const source = ['## Notes', '- a', '## Important', '- b'].join('\n');
    const result = parseWorksheet(source);

    expect(result.sections[0].kind).toBe('notes');
    expect(result.sections[1].kind).toBe('notes');
  });

  test("classifies a 'Reminders' heading as notes and other headings as steps", () => {
    const source = ['## Reminders', '- a', '## Closing procedure', '- b'].join('\n');
    const result = parseWorksheet(source);

    expect(result.sections[0].kind).toBe('notes');
    expect(result.sections[1].kind).toBe('steps');
  });

  test('trims whitespace from captured title, subtitle, headings and items', () => {
    const source = ['#   Padded Title  ', 'subtitle:   Padded subtitle  ', '##   Padded Heading  ', '-   Padded item  '].join('\n');

    expect(parseWorksheet(source)).toEqual({
      title: 'Padded Title',
      subtitle: 'Padded subtitle',
      sections: [{ heading: 'Padded Heading', kind: 'steps', items: ['Padded item'] }],
    });
  });
});

describe('generateWorksheetHTML', () => {
  test('renders a full HTML document with all worksheet copy and classes', () => {
    const html = generateWorksheetHTML(fullWorksheet, '.worksheet {}');

    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('<meta charset="UTF-8">');
    expect(html).toContain(
      '<meta name="viewport" content="width=device-width, initial-scale=1.0">'
    );
    expect(html).toContain('<title>Corner Shop — Shift Sheet</title>');
    expect(html).toContain('<body class="worksheet-page">');
    expect(html).toContain('<header class="worksheet-header">');
    expect(html).toContain('<h1 class="worksheet-title">Corner Shop — Shift Sheet</h1>');
    expect(html).toContain(
      '<p class="worksheet-subtitle">Opening, closing and daily checks</p>'
    );
    expect(html).toContain('<main class="worksheet-sections">');
    expect(html).toContain(
      '<section class="worksheet-section worksheet-section--notes">'
    );
    expect(html).toContain(
      '<section class="worksheet-section worksheet-section--steps">'
    );
    expect(html).toContain('<h2 class="worksheet-section-heading">Reminders</h2>');
    expect(html).toContain('<h2 class="worksheet-section-heading">When opening</h2>');
    expect(html).toContain('<ul class="worksheet-items">');
    expect(html).toContain(
      '<li class="worksheet-item"><span class="worksheet-box" aria-hidden="true"></span><span class="worksheet-item-text">Enter alarm code for open</span></li>'
    );
    expect(html).toContain(
      '<li class="worksheet-item"><span class="worksheet-box" aria-hidden="true"></span><span class="worksheet-item-text">Set register mode to "REG"</span></li>'
    );
    expect(html).toContain('<span class="worksheet-box" aria-hidden="true"></span>');
    expect(html).toContain('<style>.worksheet {}</style>');
  });

  test('omits the box span and adds the note class for notes sections', () => {
    const html = generateWorksheetHTML(fullWorksheet, '');

    expect(html).toContain('worksheet-item--note');
    expect(html).toContain(
      '<li class="worksheet-item worksheet-item--note"><span class="worksheet-item-text">Clean when necessary</span></li>'
    );
    expect(html).toContain(
      '<li class="worksheet-item worksheet-item--note"><span class="worksheet-item-text">Greet each customer</span></li>'
    );

    const notesSection = html.slice(
      html.indexOf('worksheet-section--notes'),
      html.indexOf('worksheet-section--steps')
    );
    expect(notesSection).not.toContain('worksheet-box');
  });

  test('omits sections that have zero items entirely', () => {
    const html = generateWorksheetHTML(
      {
        ...fullWorksheet,
        sections: [
          { heading: 'Empty steps', kind: 'steps', items: [] },
          { heading: 'Real steps', kind: 'steps', items: ['do it'] },
          { heading: 'Empty notes', kind: 'notes', items: [] },
        ],
      },
      ''
    );

    expect(html).not.toContain('Empty steps');
    expect(html).not.toContain('Empty notes');
    expect(html).toContain('<h2 class="worksheet-section-heading">Real steps</h2>');
    expect(html).toContain(
      '<li class="worksheet-item"><span class="worksheet-box" aria-hidden="true"></span><span class="worksheet-item-text">do it</span></li>'
    );
    expect((html.match(/<section /g) || []).length).toBe(1);
  });

  test('omits empty subtitle and empty title, falling back to the Shift sheet title tag', () => {
    const html = generateWorksheetHTML(
      { title: '', subtitle: '', sections: [{ heading: 'Steps', kind: 'steps', items: ['one'] }] },
      ''
    );

    expect(html).toContain('<title>Shift sheet</title>');
    expect(html).not.toContain('worksheet-title');
    expect(html).not.toContain('worksheet-subtitle');
    expect(html).toContain('<header class="worksheet-header">');
    expect(html).toContain('<h2 class="worksheet-section-heading">Steps</h2>');
  });

  test('escapes &, < and > in title, subtitle, headings and items', () => {
    const html = generateWorksheetHTML(
      {
        title: 'A <B> & C',
        subtitle: 'S <t> & u',
        sections: [
          { heading: 'H <b> & co', kind: 'steps', items: ['Do <this> & that'] },
          { heading: 'Notes & tips', kind: 'notes', items: ['Mind <them> & us'] },
        ],
      },
      ''
    );

    expect(html).toContain('<title>A &lt;B&gt; &amp; C</title>');
    expect(html).toContain('<h1 class="worksheet-title">A &lt;B&gt; &amp; C</h1>');
    expect(html).toContain('<p class="worksheet-subtitle">S &lt;t&gt; &amp; u</p>');
    expect(html).toContain('<h2 class="worksheet-section-heading">H &lt;b&gt; &amp; co</h2>');
    expect(html).toContain('<span class="worksheet-item-text">Do &lt;this&gt; &amp; that</span>');
    expect(html).toContain('<h2 class="worksheet-section-heading">Notes &amp; tips</h2>');
    expect(html).toContain('<span class="worksheet-item-text">Mind &lt;them&gt; &amp; us</span>');
    expect(html).not.toContain('<h1 class="worksheet-title">A <B>');
    expect(html).not.toContain('Do <this>');
  });

  test('returns a plain string synchronously', () => {
    const html = generateWorksheetHTML(fullWorksheet, '');
    expect(typeof html).toBe('string');
    expect(html).not.toBeInstanceOf(Promise);
  });

  test('renders the checked-in fixture into a full document', () => {
    const worksheet = parseWorksheet(fs.readFileSync(FIXTURE_PATH, 'utf-8'));
    const html = generateWorksheetHTML(worksheet, '');

    expect(html).toContain('<title>Corner Shop — Shift Sheet</title>');
    expect(html).toContain('<h2 class="worksheet-section-heading">When closing</h2>');
    expect(html).toContain(
      '<span class="worksheet-item-text">Lock up the doors</span>'
    );
    expect(html).toContain('worksheet-item--note');
    expect(html).toContain('worksheet-box');
  });
});

describe('worksheet PDF render', () => {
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

  test('renders the fixture worksheet as exactly 1 A4 page', async () => {
    const markdown = await fs.promises.readFile(FIXTURE_PATH, 'utf-8');
    const worksheet = parseWorksheet(markdown);
    const html = generateWorksheetHTML(worksheet, cssContent);

    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });

    const tmpPdf = path.join(__dirname, '..', '..', 'worksheet-test-output.pdf');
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
          const rect = document.querySelector('.worksheet').getBoundingClientRect();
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
