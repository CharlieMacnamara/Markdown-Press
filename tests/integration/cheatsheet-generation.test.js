const path = require('path');
const fs = require('fs');
const { parseCheatSheet } = require('../../src/cheatsheet-parser');
const { generateCheatSheetHTML } = require('../../src/cheatsheet');

const FIXTURE_PATH = path.join(__dirname, '..', 'fixtures', 'basic-cheatsheet.md');

const fullCheatSheet = {
  title: 'Corner Shop — Register Cheat Sheet',
  subtitle: 'Everyday till operations at a glance',
  callout: 'Control key must be set to **REG** before any sale.',
  sections: [
    {
      number: '1',
      heading: 'Standard Sale',
      lead: 'Follow these steps for every sale.',
      items: [
        {
          text: 'Type the price in pence (e.g., `1200`).',
          marker: 'ordered',
          children: [],
        },
        {
          text: 'Press **1 / 21**.',
          marker: 'ordered',
          children: [
            { text: '**Cash:** Press **TOTAL**.', marker: 'bullet', children: [] },
          ],
        },
      ],
    },
    {
      number: '',
      heading: 'Fixing Mistakes',
      lead: '',
      items: [
        { text: '**Made a typo?** Press **C**.', marker: 'bullet', children: [] },
        { text: 'Then retype the price.', marker: 'ordered', children: [] },
        { text: 'Finally check the total.', marker: 'bullet', children: [] },
      ],
    },
  ],
};

describe('parseCheatSheet', () => {
  test('parses a full valid source into the exact expected object', () => {
    const source = [
      '# Register Cheat Sheet',
      '',
      'subtitle: Everyday till operations',
      '',
      '> Control key must be set to **REG**.',
      '> Ask a supervisor if unsure.',
      '',
      '## 1. Standard Sale',
      '',
      '1. Type the price in pence.',
      '2. Settle the payment:',
      '   * **Cash:** Press **TOTAL**.',
      '   * **Card:** Press **card**.',
      '',
      '## Handy Extras',
      '',
      '* Check the receipt roll.',
      '* **Made a typo?** Press **C**.',
    ].join('\n');

    expect(parseCheatSheet(source)).toEqual({
      title: 'Register Cheat Sheet',
      subtitle: 'Everyday till operations',
      callout: 'Control key must be set to **REG**.\nAsk a supervisor if unsure.',
      sections: [
        {
          number: '1',
          heading: 'Standard Sale',
          lead: '',
          items: [
            { text: 'Type the price in pence.', marker: 'ordered', children: [] },
            {
              text: 'Settle the payment:',
              marker: 'ordered',
              children: [
                { text: '**Cash:** Press **TOTAL**.', marker: 'bullet', children: [] },
                { text: '**Card:** Press **card**.', marker: 'bullet', children: [] },
              ],
            },
          ],
        },
        {
          number: '',
          heading: 'Handy Extras',
          lead: '',
          items: [
            { text: 'Check the receipt roll.', marker: 'bullet', children: [] },
            { text: '**Made a typo?** Press **C**.', marker: 'bullet', children: [] },
          ],
        },
      ],
    });
  });

  test('supports nesting at two depths and pops back to siblings', () => {
    const source = [
      '## Deep Nesting',
      '1. top one',
      '   * child a',
      '     * grandchild',
      '   * child b',
      '2. top two',
      '* bullet sibling',
    ].join('\n');

    expect(parseCheatSheet(source)).toEqual({
      title: '',
      subtitle: '',
      callout: '',
      sections: [
        {
          number: '',
          heading: 'Deep Nesting',
          lead: '',
          items: [
            {
              text: 'top one',
              marker: 'ordered',
              children: [
                {
                  text: 'child a',
                  marker: 'bullet',
                  children: [
                    { text: 'grandchild', marker: 'bullet', children: [] },
                  ],
                },
                { text: 'child b', marker: 'bullet', children: [] },
              ],
            },
            { text: 'top two', marker: 'ordered', children: [] },
            { text: 'bullet sibling', marker: 'bullet', children: [] },
          ],
        },
      ],
    });
  });

  test('returns defaults for empty input and title-only input', () => {
    expect(parseCheatSheet('')).toEqual({
      title: '',
      subtitle: '',
      callout: '',
      sections: [],
    });

    expect(parseCheatSheet('# Just A Title\n')).toEqual({
      title: 'Just A Title',
      subtitle: '',
      callout: '',
      sections: [],
    });
  });

  test('ignores horizontal rules, blank lines, ### headings and late blockquotes, but keeps paragraph continuations', () => {
    const source = [
      '# Rules Test',
      '',
      '## Steps',
      '---',
      '### Not a section heading',
      '1. First step',
      'A stray paragraph after the first item continues it.',
      '2. Second step',
      '',
      '> A late blockquote after the first section is not a callout',
      '---',
    ].join('\n');

    expect(parseCheatSheet(source)).toEqual({
      title: 'Rules Test',
      subtitle: '',
      callout: '',
      sections: [
        {
          number: '',
          heading: 'Steps',
          lead: '',
          items: [
            {
              text: 'First step\nA stray paragraph after the first item continues it.',
              marker: 'ordered',
              children: [],
            },
            { text: 'Second step', marker: 'ordered', children: [] },
          ],
        },
      ],
    });
  });

  test('preserves the order of sections and items', () => {
    const source = [
      '## First',
      '1. one',
      '2. two',
      '## Second',
      '* three',
      '## Third',
      '1. four',
      '2. five',
    ].join('\n');

    const result = parseCheatSheet(source);
    expect(result.sections.map((section) => section.heading)).toEqual([
      'First',
      'Second',
      'Third',
    ]);
    expect(result.sections.map((section) => section.items.map((item) => item.text))).toEqual([
      ['one', 'two'],
      ['three'],
      ['four', 'five'],
    ]);
    expect(result.sections.map((section) => section.number)).toEqual(['', '', '']);
  });

  test('trims whitespace from captured title, subtitle, headings, numbers and items', () => {
    const source = [
      '#   Padded Title  ',
      'subtitle:   Padded subtitle  ',
      '##   1.   Padded Heading  ',
      '  1.   Padded item  ',
    ].join('\n');

    expect(parseCheatSheet(source)).toEqual({
      title: 'Padded Title',
      subtitle: 'Padded subtitle',
      callout: '',
      sections: [
        {
          number: '1',
          heading: 'Padded Heading',
          lead: '',
          items: [{ text: 'Padded item', marker: 'ordered', children: [] }],
        },
      ],
    });
  });

  test('captures a lead paragraph before the first item and appends later paragraphs to the item above', () => {
    const source = [
      '## Knocking Money Off',
      '',
      'Use this method to discount a purchase:',
      '',
      '1. Key in the original price.',
      'This trailing note continues the first step.',
      '2. Press **(-)**.',
    ].join('\n');

    expect(parseCheatSheet(source)).toEqual({
      title: '',
      subtitle: '',
      callout: '',
      sections: [
        {
          number: '',
          heading: 'Knocking Money Off',
          lead: 'Use this method to discount a purchase:',
          items: [
            {
              text: 'Key in the original price.\nThis trailing note continues the first step.',
              marker: 'ordered',
              children: [],
            },
            { text: 'Press **(-)**.', marker: 'ordered', children: [] },
          ],
        },
      ],
    });
  });

  test('appends a continuation line to the most recent nested item', () => {
    const source = [
      '## 3. Fixing Mistakes',
      '',
      '* **Made a typo?**',
      '  1. Press **C**.',
      '     Clear the display and retype the price.',
      '  2. Press **TOTAL**.',
      '* Another bullet',
    ].join('\n');

    expect(parseCheatSheet(source)).toEqual({
      title: '',
      subtitle: '',
      callout: '',
      sections: [
        {
          number: '3',
          heading: 'Fixing Mistakes',
          lead: '',
          items: [
            {
              text: '**Made a typo?**',
              marker: 'bullet',
              children: [
                {
                  text: 'Press **C**.\nClear the display and retype the price.',
                  marker: 'ordered',
                  children: [],
                },
                { text: 'Press **TOTAL**.', marker: 'ordered', children: [] },
              ],
            },
            { text: 'Another bullet', marker: 'bullet', children: [] },
          ],
        },
      ],
    });
  });

  test('keeps inline markdown literal in captured values', () => {
    const source = [
      '## 1. Keys',
      'Type `1200` then press **1 / 21**.',
      '',
      '1. Press **TOTAL**.',
    ].join('\n');

    const result = parseCheatSheet(source);
    expect(result.sections[0].lead).toBe('Type `1200` then press **1 / 21**.');
    expect(result.sections[0].items[0].text).toBe('Press **TOTAL**.');
  });
});

describe('generateCheatSheetHTML', () => {
  test('renders a full HTML document with all cheatsheet copy and classes', () => {
    const html = generateCheatSheetHTML(fullCheatSheet, '.cheatsheet {}');

    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
    expect(html).toContain('<html lang="en">');
    expect(html).toContain('<meta charset="UTF-8">');
    expect(html).toContain(
      '<meta name="viewport" content="width=device-width, initial-scale=1.0">'
    );
    expect(html).toContain('<title>Corner Shop — Register Cheat Sheet</title>');
    expect(html).toContain('<body class="cheatsheet-page">');
    expect(html).toContain('<div class="cheatsheet">');
    expect(html).toContain('<header class="cheatsheet-header">');
    expect(html).toContain(
      '<h1 class="cheatsheet-title">Corner Shop — Register Cheat Sheet</h1>'
    );
    expect(html).toContain(
      '<p class="cheatsheet-subtitle">Everyday till operations at a glance</p>'
    );
    expect(html).toContain('<main class="cheatsheet-sections">');
    expect(html).toContain(
      '<section class="cheatsheet-section cheatsheet-section--accent-1">'
    );
    expect(html).toContain(
      '<section class="cheatsheet-section cheatsheet-section--accent-2">'
    );
    expect(html).toContain('<h2 class="cheatsheet-section-heading">');
    expect(html).toContain('<span class="cheatsheet-section-number">1</span>');
    expect(html).toContain('<span class="cheatsheet-section-title">Standard Sale</span>');
    expect(html).toContain(
      '<p class="cheatsheet-section-lead">Follow these steps for every sale.</p>'
    );
    expect(html).toContain('<ol class="cheatsheet-steps cheatsheet-steps--ordered">');
    expect(html).toContain('<li class="cheatsheet-step cheatsheet-step--ordered">');
    expect(html).toContain(
      '<span class="cheatsheet-step-text">Type the price in pence (e.g., <code>1200</code>).</span>'
    );
    expect(html).toContain(
      '<ul class="cheatsheet-steps cheatsheet-steps--nested cheatsheet-steps--bullet">'
    );
    expect(html).toContain(
      '<li class="cheatsheet-step cheatsheet-step--bullet"><span class="cheatsheet-step-text"><strong>Cash:</strong> Press <strong>TOTAL</strong>.</span></li>'
    );
    expect(html).toContain('<style>.cheatsheet {}</style>');
  });

  test('renders inline bold and code without escaping them', () => {
    const html = generateCheatSheetHTML(
      {
        title: '',
        subtitle: '',
        callout: '',
        sections: [
          {
            number: '',
            heading: 'Keys',
            lead: '',
            items: [
              { text: 'Press **1 / 21**, then key `1200` in pence.', marker: 'ordered', children: [] },
            ],
          },
        ],
      },
      ''
    );

    expect(html).toContain('<strong>1 / 21</strong>');
    expect(html).toContain('<code>1200</code>');
    expect(html).not.toContain('**1 / 21**');
    expect(html).not.toContain('`1200`');
  });

  test('escapes raw HTML appearing in the source', () => {
    const html = generateCheatSheetHTML(
      {
        title: '',
        subtitle: '',
        callout: '',
        sections: [
          {
            number: '',
            heading: 'Injection',
            lead: '',
            items: [
              { text: 'Run <script>alert(1)</script> now', marker: 'bullet', children: [] },
            ],
          },
        ],
      },
      ''
    );

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  test('renders the callout block with its label and omits it when empty', () => {
    const withCallout = generateCheatSheetHTML(fullCheatSheet, '');
    expect(withCallout).toContain('<aside class="cheatsheet-callout">');
    expect(withCallout).toContain(
      '<span class="cheatsheet-callout-label">Before you start</span>'
    );
    expect(withCallout).toContain(
      '<p class="cheatsheet-callout-text">Control key must be set to <strong>REG</strong> before any sale.</p>'
    );

    const withoutCallout = generateCheatSheetHTML({ ...fullCheatSheet, callout: '' }, '');
    expect(withoutCallout).not.toContain('cheatsheet-callout');
  });

  test('omits sections that have zero items entirely, including lead-only sections', () => {
    const html = generateCheatSheetHTML(
      {
        title: '',
        subtitle: '',
        callout: '',
        sections: [
          { number: '1', heading: 'Empty Steps', lead: '', items: [] },
          { number: '2', heading: 'Lead Only', lead: 'Nothing to do here.', items: [] },
          {
            number: '3',
            heading: 'Real Steps',
            lead: '',
            items: [{ text: 'do it', marker: 'ordered', children: [] }],
          },
        ],
      },
      ''
    );

    expect(html).not.toContain('Empty Steps');
    expect(html).not.toContain('Lead Only');
    expect(html).not.toContain('Nothing to do here.');
    expect(html).toContain('<span class="cheatsheet-section-title">Real Steps</span>');
    expect(html).toContain(
      '<li class="cheatsheet-step cheatsheet-step--ordered"><span class="cheatsheet-step-text">do it</span></li>'
    );
    expect((html.match(/<section /g) || []).length).toBe(1);
  });

  test('falls back to the Cheat sheet title tag and omits empty title and subtitle elements', () => {
    const html = generateCheatSheetHTML(
      {
        title: '',
        subtitle: '',
        callout: '',
        sections: [
          {
            number: '',
            heading: 'Steps',
            lead: '',
            items: [{ text: 'one', marker: 'ordered', children: [] }],
          },
        ],
      },
      ''
    );

    expect(html).toContain('<title>Cheat sheet</title>');
    expect(html).not.toContain('cheatsheet-title');
    expect(html).not.toContain('cheatsheet-subtitle');
    expect(html).toContain('<header class="cheatsheet-header">');
    expect(html).toContain('<span class="cheatsheet-section-title">Steps</span>');
  });

  test('returns a plain string synchronously', () => {
    const html = generateCheatSheetHTML(fullCheatSheet, '');
    expect(typeof html).toBe('string');
    expect(html).not.toBeInstanceOf(Promise);
  });

  test('groups consecutive items of one marker and splits when the marker alternates', () => {
    const html = generateCheatSheetHTML(
      {
        title: '',
        subtitle: '',
        callout: '',
        sections: [
          {
            number: '',
            heading: 'Mixed',
            lead: '',
            items: [
              { text: 'bullet one', marker: 'bullet', children: [] },
              { text: 'bullet two', marker: 'bullet', children: [] },
              { text: 'ordered one', marker: 'ordered', children: [] },
              { text: 'ordered two', marker: 'ordered', children: [] },
              { text: 'bullet three', marker: 'bullet', children: [] },
            ],
          },
        ],
      },
      ''
    );

    const bulletLists = html.match(
      /<ul class="cheatsheet-steps cheatsheet-steps--bullet">[\s\S]*?<\/ul>/g
    ) || [];
    const orderedLists = html.match(
      /<ol class="cheatsheet-steps cheatsheet-steps--ordered">[\s\S]*?<\/ol>/g
    ) || [];

    expect(bulletLists).toHaveLength(2);
    expect(orderedLists).toHaveLength(1);
    expect(bulletLists[0]).toContain('bullet one');
    expect(bulletLists[0]).toContain('bullet two');
    expect(bulletLists[0]).not.toContain('ordered one');
    expect(orderedLists[0]).toContain('ordered one');
    expect(orderedLists[0]).toContain('ordered two');
    expect(orderedLists[0]).not.toContain('bullet');
    expect(bulletLists[1]).toContain('bullet three');
    expect(bulletLists[1]).not.toContain('bullet one');
  });

  test('renders the checked-in fixture into a full document', () => {
    const cheatsheet = parseCheatSheet(fs.readFileSync(FIXTURE_PATH, 'utf-8'));
    const html = generateCheatSheetHTML(cheatsheet, '');

    expect(cheatsheet.sections).toHaveLength(3);
    expect(cheatsheet.sections.map((section) => section.number)).toEqual(['1', '2', '3']);
    expect(html).toContain('<title>Corner Shop — Register Cheat Sheet</title>');
    expect(html).toContain('<span class="cheatsheet-callout-label">Before you start</span>');
    expect(html).toContain('<span class="cheatsheet-section-title">Standard Sale</span>');
    expect(html).toContain('<span class="cheatsheet-section-title">Knocking Money Off</span>');
    expect(html).toContain(
      '<span class="cheatsheet-section-title">Fixing Mistakes &amp; Overcharges</span>'
    );
    expect(html).toContain('<code>1200</code>');
    expect(html).toContain(
      '<span class="cheatsheet-step-text"><strong>Cash:</strong> Press <strong>TOTAL</strong>.</span>'
    );
    expect(html).toContain(
      '<ol class="cheatsheet-steps cheatsheet-steps--nested cheatsheet-steps--ordered">'
    );
  });
});

describe('cheatsheet PDF render', () => {
  const child_process = require('child_process');
  const puppeteer = require('puppeteer');
  const { PDFDocument } = require('pdf-lib');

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

  test('renders the fixture cheat sheet as exactly 1 A4 page with no overflow', async () => {
    const markdown = await fs.promises.readFile(FIXTURE_PATH, 'utf-8');
    const worksheet = parseCheatSheet(markdown);
    const html = generateCheatSheetHTML(worksheet, cssContent);

    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });

    const tmpPdf = path.join(__dirname, '..', '..', 'cheatsheet-test-output.pdf');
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
          const rect = document.querySelector('.cheatsheet').getBoundingClientRect();
          return [rect.width, rect.height];
        });
        expect(width).toBeGreaterThanOrEqual(793.7 - 2);
        expect(width).toBeLessThanOrEqual(793.7 + 2);
        expect(height).toBeGreaterThanOrEqual(1122.5 - 2);
        expect(height).toBeLessThanOrEqual(1122.5 + 2);
      }

      const pageState = await page.evaluate(() => {
        const el = document.querySelector('.cheatsheet');
        return {
          calloutCount: document.querySelectorAll('.cheatsheet-callout').length,
          sectionCount: document.querySelectorAll('.cheatsheet-section').length,
          fit: {
            scrollHeight: el.scrollHeight,
            clientHeight: el.clientHeight,
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
          },
        };
      });

      expect(pageState.calloutCount).toBeGreaterThanOrEqual(1);
      expect(pageState.sectionCount).toBeGreaterThanOrEqual(3);

      const { scrollHeight, clientHeight, scrollWidth, clientWidth } = pageState.fit;
      const measurement = `scrollHeight=${scrollHeight} clientHeight=${clientHeight} scrollWidth=${scrollWidth} clientWidth=${clientWidth}`;
      expect({
        measurement,
        fitsVertically: scrollHeight <= clientHeight + 1,
        fitsHorizontally: scrollWidth <= clientWidth + 1,
      }).toEqual({
        measurement,
        fitsVertically: true,
        fitsHorizontally: true,
      });
    } finally {
      await fs.promises.unlink(tmpPdf).catch(() => {});
    }
  }, 60000);
});
