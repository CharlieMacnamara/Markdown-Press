#!/usr/bin/env node

const { program } = require('commander');
const puppeteer = require('puppeteer');
const fs = require('fs').promises;
const fsSync = require('fs');
const path = require('path');
const http = require('http');
const picocolors = require('picocolors');
const { generateHTML } = require('./template');
const { generatePosterHTML } = require('./poster');
const { parsePoster } = require('./poster-parser');
const { generateCardHTML } = require('./card');
const { parseCard } = require('./card-parser');
const { parseWorksheet } = require('./worksheet-parser');
const { generateWorksheetHTML } = require('./worksheet');
const { parseCheatSheet } = require('./cheatsheet-parser');
const { generateCheatSheetHTML } = require('./cheatsheet');
const { parseSign } = require('./sign-parser');
const { generateSignHTML } = require('./sign');
const { parseStrips } = require('./strip-parser');
const { generateStripsHTML, resolveStripSeed } = require('./strip');
const { parseGuide } = require('./guide-parser');
const { generateGuideHTML, stampGuidePdf } = require('./guide');
const { launchGuideBrowser } = require('./browser');

const pc = picocolors;

const ERROR_HELP = {
  MARKDOWN_NOT_FOUND: { message: 'Could not find input markdown file', suggestion: 'Create input.md or specify --input' },
  CSS_BUILD_FAILED: { message: 'Failed to build CSS', suggestion: 'Run "npm install" and try again' },
  BROWSER_LAUNCH_FAILED: { message: 'Failed to launch browser', suggestion: 'Ensure Chrome is installed' },
  PDF_GENERATION_FAILED: { message: 'Failed to generate PDF', suggestion: 'Check disk space and permissions' },
  POSTER_NOT_FOUND: { message: 'Could not find poster source', suggestion: 'Create poster.md or specify --input' },
  CARD_NOT_FOUND: { message: 'Could not find card source', suggestion: 'Create card.md or specify --input' },
  WORKSHEET_NOT_FOUND: { message: 'Could not find worksheet source', suggestion: 'Create work-itinerary.md or specify --input' },
  CHEATSHEET_NOT_FOUND: { message: 'Could not find cheat sheet source', suggestion: 'Create register-cheat-sheet.md or specify --input' },
  SIGN_JUICES_5_NOT_FOUND: { message: 'Could not find 5mg juices poster source', suggestion: 'Create sign-juices-5mg.md or specify --input' },
  SIGN_JUICES_10_NOT_FOUND: { message: 'Could not find 10mg juices poster source', suggestion: 'Create sign-juices-10mg.md or specify --input' },
  SIGN_JUICES_20_NOT_FOUND: { message: 'Could not find 20mg juices poster source', suggestion: 'Create sign-juices-20mg.md or specify --input' },
  PODS_NOT_FOUND: { message: 'Could not find pod poster source', suggestion: 'Create sign-pods.md or specify --input' },
  STRIPS_NOT_FOUND: { message: 'Could not find data strip source', suggestion: 'Create data-strips.md or specify --input' },
  GUIDE_NOT_FOUND: { message: 'Could not find guide source', suggestion: 'Create guide.md or specify --input' },
  GUIDE_EMPTY: { message: 'The guide has no parts', suggestion: 'Add a "## Part" heading and rebuild' },
  GUIDE_RENDER_FAILED: { message: 'Failed to render the guide', suggestion: 'Check the missing asset path in the error above' },
};

function resolveInputPath(inputOption) {
  if (inputOption) return inputOption;
  if (fsSync.existsSync('input.md')) return 'input.md';
  return 'example.md';
}

function resolvePosterPath(inputOption) {
  if (inputOption) return inputOption;
  if (fsSync.existsSync('poster.md')) return 'poster.md';
  return null;
}

function resolveCardPath(inputOption) {
  if (inputOption) return inputOption;
  if (fsSync.existsSync('card.md')) return 'card.md';
  return null;
}

function resolveWorksheetPath(inputOption) {
  if (inputOption) return inputOption;
  if (fsSync.existsSync('work-itinerary.md')) return 'work-itinerary.md';
  return null;
}

function resolveCheatSheetPath(inputOption) {
  if (inputOption) return inputOption;
  if (fsSync.existsSync('register-cheat-sheet.md')) return 'register-cheat-sheet.md';
  return null;
}

function resolveJuices5Path(inputOption) {
  if (inputOption) return inputOption;
  if (fsSync.existsSync('sign-juices-5mg.md')) return 'sign-juices-5mg.md';
  return null;
}

function resolveJuices10Path(inputOption) {
  if (inputOption) return inputOption;
  if (fsSync.existsSync('sign-juices-10mg.md')) return 'sign-juices-10mg.md';
  return null;
}

function resolveJuices20Path(inputOption) {
  if (inputOption) return inputOption;
  if (fsSync.existsSync('sign-juices-20mg.md')) return 'sign-juices-20mg.md';
  return null;
}

function resolvePodsPath(inputOption) {
  if (inputOption) return inputOption;
  if (fsSync.existsSync('sign-pods.md')) return 'sign-pods.md';
  return null;
}

function resolveStripsPath(inputOption) {
  if (inputOption) return inputOption;
  if (fsSync.existsSync('data-strips.md')) return 'data-strips.md';
  return null;
}

function resolveGuidePath(inputOption) {
  if (inputOption) return fsSync.existsSync(inputOption) ? inputOption : null;
  if (fsSync.existsSync('guide.md')) return 'guide.md';
  return null;
}

// The four clearance posters share one layout and one builder; only the
// source, theme and filenames differ. There is no logo and no stocks variant:
// each poster is a single centred composition with a theme skin.
const SIGN_TARGETS = {
  juices5: {
    label: '5mg juices poster',
    posterName: '5mg juices poster',
    prefix: 'sign-juices-5mg',
    theme: 'rose',
    resolveSource: resolveJuices5Path,
    errorType: 'SIGN_JUICES_5_NOT_FOUND',
    missingMessage: 'Could not find 5mg juices poster source',
  },
  juices10: {
    label: '10mg juices poster',
    posterName: '10mg juices poster',
    prefix: 'sign-juices-10mg',
    theme: 'blue',
    resolveSource: resolveJuices10Path,
    errorType: 'SIGN_JUICES_10_NOT_FOUND',
    missingMessage: 'Could not find 10mg juices poster source',
  },
  juices20: {
    label: '20mg juices poster',
    posterName: '20mg juices poster',
    prefix: 'sign-juices-20mg',
    theme: 'violet',
    resolveSource: resolveJuices20Path,
    errorType: 'SIGN_JUICES_20_NOT_FOUND',
    missingMessage: 'Could not find 20mg juices poster source',
  },
  pods: {
    label: 'pod poster',
    posterName: 'Pod poster',
    prefix: 'sign-pods',
    theme: 'pods',
    resolveSource: resolvePodsPath,
    errorType: 'PODS_NOT_FOUND',
    missingMessage: 'Could not find pod poster source',
  },
};

// The old sign exports (sign.* and the retired while-stocks-last twins) are
// removed on every build so the working tree only carries current outputs.
const STALE_SIGN_OUTPUTS = [
  'sign.html',
  'sign.pdf',
  'sign-while-stocks-last.html',
  'sign-while-stocks-last.pdf',
  'sign-pods-while-stocks-last.html',
  'sign-pods-while-stocks-last.pdf',
];

const log = {
  info: (msg) => console.log(pc.blue(msg)),
  success: (msg) => console.log(pc.green(`✓ ${msg}`)),
  warn: (msg) => console.log(pc.yellow(`⚠ ${msg}`)),
  error: (msg, type) => {
    console.error(pc.red(`✘ Error: ${msg}`));
    if (type && ERROR_HELP[type]) {
      console.error(pc.yellow(`  → ${ERROR_HELP[type].message}`));
      console.error(pc.cyan(`  💡 ${ERROR_HELP[type].suggestion}`));
    }
  },
  step: (n, total, msg) => console.log(pc.blue(`[${n}/${total}] ${msg}`)),
};

async function ensureDir(dir) {
  try { await fs.access(dir); } catch { await fs.mkdir(dir, { recursive: true }); }
}

function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/[/\\:*?"<>|\u0000-\u001f]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '') || 'resume';
}

async function buildPoster(options) {
  log.info('\n🚀 Generating poster...\n');
  await ensureDir('dist');

  require('child_process').execSync('npm run build:css', { stdio: 'pipe' });

  const posterSource = resolvePosterPath(options.input);
  if (!posterSource) {
    log.error('Could not find poster source', 'POSTER_NOT_FOUND');
    process.exit(1);
  }
  log.info(`   Source: ${posterSource}`);

  const [markdownContent, cssContent] = await Promise.all([
    fs.readFile(posterSource, 'utf-8'),
    fs.readFile(path.join(__dirname, '../dist/output.css'), 'utf-8'),
  ]);

  const poster = parsePoster(markdownContent);
  const html = await generatePosterHTML(poster, cssContent);

  if (options.htmlOnly) {
    await fs.writeFile('poster.html', html);
    log.success('Poster saved to poster.html');
    return;
  }

  let server;

  try {
    const browser = await puppeteer.launch({
      browser: 'firefox',
      headless: true,
    });

    try {
      server = http.createServer((req, res) => {
        if (req.url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(html);
      });

      await new Promise(resolve => server.listen(0, 'localhost', resolve));
      const port = server.address().port;

      const page = await browser.newPage();
      await page.setViewport({ width: 1200, height: 1600 });
      await page.goto(`http://localhost:${port}`, { waitUntil: 'networkidle0', timeout: 30000 });

      await page.pdf({
        path: 'poster.pdf',
        format: 'A4',
        printBackground: true,
        margin: { top: '0', right: '0', bottom: '0', left: '0' },
        timeout: 60000,
      });

      log.success('Poster saved to poster.pdf\n');
    } finally {
      await browser.close();
    }
  } catch (err) {
    log.error(err.message);
    process.exit(1);
  } finally {
    if (server) {
      server.close(() => {
        setTimeout(() => process.exit(0), 100);
      });
    }
  }
}

async function buildCard(options) {
  log.info('\n🚀 Generating business card...\n');
  await ensureDir('dist');

  require('child_process').execSync('npm run build:css', { stdio: 'pipe' });

  const cardSource = resolveCardPath(options.input);
  if (!cardSource) {
    log.error('Could not find card source', 'CARD_NOT_FOUND');
    process.exit(1);
  }
  log.info(`   Source: ${cardSource}`);

  const [markdownContent, cssContent] = await Promise.all([
    fs.readFile(cardSource, 'utf-8'),
    fs.readFile(path.join(__dirname, '../dist/output.css'), 'utf-8'),
  ]);

  const card = parseCard(markdownContent);

  // Default is the print-ready bleed file (91 x 61 mm = 85 x 55 mm trim plus a
  // 3 mm bleed); --card-trim emits the exact 85 x 55 mm finished size instead;
  // --card-uv emits a black-on-white spot-UV mask aligned to the bleed file.
  const uv = !!options.cardUv;
  const bleed = uv ? true : !options.cardTrim;
  const base = uv ? 'business-card-uv' : bleed ? 'business-card' : 'business-card-trim';
  const paperWidth = bleed ? '91mm' : '85mm';
  const paperHeight = bleed ? '61mm' : '55mm';

  const html = await generateCardHTML(card, cssContent, { bleed, uv });

  if (options.htmlOnly) {
    await fs.writeFile(`${base}.html`, html);
    log.success(`Business card saved to ${base}.html`);
    return;
  }

  let server;

  try {
    const browser = await puppeteer.launch({
      browser: 'firefox',
      headless: true,
    });

    try {
      server = http.createServer((req, res) => {
        if (req.url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(html);
      });

      await new Promise(resolve => server.listen(0, 'localhost', resolve));
      const port = server.address().port;

      const page = await browser.newPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.goto(`http://localhost:${port}`, { waitUntil: 'networkidle0', timeout: 30000 });
      await page.evaluate(() => document.fonts.ready);

      // Two pages: page 1 is the front, page 2 the back. The page size is
      // driven by the @page size in the card HTML (width/height are the same
      // size, so a browser that ignores one still lands on the right paper).
      await page.pdf({
        path: `${base}.pdf`,
        width: paperWidth,
        height: paperHeight,
        printBackground: true,
        preferCSSPageSize: true,
        margin: { top: '0', right: '0', bottom: '0', left: '0' },
        timeout: 60000,
      });

      log.success(`Business card saved to ${base}.pdf\n`);
    } finally {
      await browser.close();
    }
  } catch (err) {
    log.error(err.message);
    process.exit(1);
  } finally {
    if (server) {
      server.close(() => {
        setTimeout(() => process.exit(0), 100);
      });
    }
  }
}

async function buildWorksheet(options) {
  log.info('\n🚀 Generating worksheet...\n');
  await ensureDir('dist');

  require('child_process').execSync('npm run build:css', { stdio: 'pipe' });

  const worksheetSource = resolveWorksheetPath(options.input);
  if (!worksheetSource) {
    log.error('Could not find worksheet source', 'WORKSHEET_NOT_FOUND');
    process.exit(1);
  }
  log.info(`   Source: ${worksheetSource}`);

  const [markdownContent, cssContent] = await Promise.all([
    fs.readFile(worksheetSource, 'utf-8'),
    fs.readFile(path.join(__dirname, '../dist/output.css'), 'utf-8'),
  ]);

  const worksheet = parseWorksheet(markdownContent);
  const html = generateWorksheetHTML(worksheet, cssContent);

  if (options.htmlOnly) {
    await fs.writeFile('worksheet.html', html);
    log.success('Worksheet saved to worksheet.html');
    return;
  }

  let server;

  try {
    const browser = await puppeteer.launch({
      browser: 'firefox',
      headless: true,
    });

    try {
      server = http.createServer((req, res) => {
        if (req.url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(html);
      });

      await new Promise(resolve => server.listen(0, 'localhost', resolve));
      const port = server.address().port;

      const page = await browser.newPage();
      await page.setViewport({ width: 1200, height: 1600 });
      await page.goto(`http://localhost:${port}`, { waitUntil: 'networkidle0', timeout: 30000 });

      await page.pdf({
        path: 'worksheet.pdf',
        format: 'A4',
        printBackground: true,
        margin: { top: '0', right: '0', bottom: '0', left: '0' },
        timeout: 60000,
      });

      log.success('Worksheet saved to worksheet.pdf\n');
    } finally {
      await browser.close();
    }
  } catch (err) {
    log.error(err.message);
    process.exit(1);
  } finally {
    if (server) {
      server.close(() => {
        setTimeout(() => process.exit(0), 100);
      });
    }
  }
}

async function buildCheatSheet(options) {
  log.info('\n🚀 Generating cheat sheet...\n');
  await ensureDir('dist');

  require('child_process').execSync('npm run build:css', { stdio: 'pipe' });

  const cheatsheetSource = resolveCheatSheetPath(options.input);
  if (!cheatsheetSource) {
    log.error('Could not find cheat sheet source', 'CHEATSHEET_NOT_FOUND');
    process.exit(1);
  }
  log.info(`   Source: ${cheatsheetSource}`);

  const [markdownContent, cssContent] = await Promise.all([
    fs.readFile(cheatsheetSource, 'utf-8'),
    fs.readFile(path.join(__dirname, '../dist/output.css'), 'utf-8'),
  ]);

  const cheatsheet = parseCheatSheet(markdownContent);
  const html = generateCheatSheetHTML(cheatsheet, cssContent);

  if (options.htmlOnly) {
    await fs.writeFile('cheatsheet.html', html);
    log.success('Cheat sheet saved to cheatsheet.html');
    return;
  }

  let server;

  try {
    const browser = await puppeteer.launch({
      browser: 'firefox',
      headless: true,
    });

    try {
      server = http.createServer((req, res) => {
        if (req.url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(html);
      });

      await new Promise(resolve => server.listen(0, 'localhost', resolve));
      const port = server.address().port;

      const page = await browser.newPage();
      await page.setViewport({ width: 1200, height: 1600 });
      await page.goto(`http://localhost:${port}`, { waitUntil: 'networkidle0', timeout: 30000 });

      await page.pdf({
        path: 'cheatsheet.pdf',
        format: 'A4',
        printBackground: true,
        margin: { top: '0', right: '0', bottom: '0', left: '0' },
        timeout: 60000,
      });

      log.success('Cheat sheet saved to cheatsheet.pdf\n');
    } finally {
      await browser.close();
    }
  } catch (err) {
    log.error(err.message);
    process.exit(1);
  } finally {
    if (server) {
      server.close(() => {
        setTimeout(() => process.exit(0), 100);
      });
    }
  }
}

async function removeStaleSignOutputs() {
  await Promise.all(STALE_SIGN_OUTPUTS.map((file) => fs.unlink(file).catch(() => {})));
}

async function buildSign(options, target) {
  const { label, posterName, prefix, theme } = target;
  const htmlName = `${prefix}.html`;
  const pdfName = `${prefix}.pdf`;

  log.info(`\n🚀 Generating ${label}...\n`);
  await ensureDir('dist');
  await removeStaleSignOutputs();

  require('child_process').execSync('npm run build:css', { stdio: 'pipe' });

  const signSource = target.resolveSource(options.input);
  if (!signSource) {
    log.error(target.missingMessage, target.errorType);
    process.exit(1);
  }
  log.info(`   Source: ${signSource}`);

  const [markdownContent, cssContent] = await Promise.all([
    fs.readFile(signSource, 'utf-8'),
    fs.readFile(path.join(__dirname, '../dist/output.css'), 'utf-8'),
  ]);

  const sign = parseSign(markdownContent);
  const html = generateSignHTML(sign, cssContent, theme);

  if (options.htmlOnly) {
    await fs.writeFile(htmlName, html);
    log.success(`${posterName} saved to ${htmlName}`);
    return;
  }

  let server;

  try {
    const browser = await puppeteer.launch({
      browser: 'firefox',
      headless: true,
    });

    try {
      server = http.createServer((req, res) => {
        if (req.url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(html);
      });

      await new Promise(resolve => server.listen(0, 'localhost', resolve));
      const port = server.address().port;

      const page = await browser.newPage();
      await page.setViewport({ width: 1600, height: 1200 });
      await page.goto(`http://localhost:${port}/`, { waitUntil: 'networkidle0', timeout: 30000 });
      await page.evaluate(() => document.fonts.ready);

      await page.pdf({
        path: pdfName,
        format: 'A4',
        landscape: true,
        printBackground: true,
        margin: { top: '0', right: '0', bottom: '0', left: '0' },
        timeout: 60000,
      });

      log.success(`${posterName} saved to ${pdfName}`);
      log.info('');
    } finally {
      await browser.close();
    }
  } catch (err) {
    log.error(err.message);
    process.exit(1);
  } finally {
    if (server) {
      server.close(() => {
        setTimeout(() => process.exit(0), 100);
      });
    }
  }
}

async function buildStrips(options) {
  log.info('\n🚀 Generating data strips...\n');
  await ensureDir('dist');

  require('child_process').execSync('npm run build:css', { stdio: 'pipe' });

  const stripSource = resolveStripsPath(options.input);
  if (!stripSource) {
    log.error('Could not find data strip source', 'STRIPS_NOT_FOUND');
    process.exit(1);
  }
  log.info(`   Source: ${stripSource}`);

  const [markdownContent, cssContent] = await Promise.all([
    fs.readFile(stripSource, 'utf-8'),
    fs.readFile(path.join(__dirname, '../dist/output.css'), 'utf-8'),
  ]);

  const strips = parseStrips(markdownContent);
  const seed = resolveStripSeed(strips, options);
  const html = generateStripsHTML(strips, cssContent, { seed });
  log.info(`   Seed: ${seed} · ${strips.strips.length} strips`);

  if (options.htmlOnly) {
    await fs.writeFile('data-strips.html', html);
    log.success('Data strips saved to data-strips.html');
    return;
  }

  let server;

  try {
    const browser = await puppeteer.launch({
      browser: 'firefox',
      headless: true,
    });

    try {
      server = http.createServer((req, res) => {
        if (req.url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(html);
      });

      await new Promise(resolve => server.listen(0, 'localhost', resolve));
      const port = server.address().port;

      const page = await browser.newPage();
      await page.setViewport({ width: 1600, height: 1200 });
      await page.goto(`http://localhost:${port}/`, { waitUntil: 'networkidle0', timeout: 30000 });
      await page.evaluate(() => document.fonts.ready);

      await page.pdf({
        path: 'data-strips.pdf',
        format: 'A4',
        landscape: true,
        printBackground: true,
        margin: { top: '0', right: '0', bottom: '0', left: '0' },
        timeout: 60000,
      });

      log.success('Data strips saved to data-strips.pdf\n');
    } finally {
      await browser.close();
    }
  } catch (err) {
    log.error(err.message);
    process.exit(1);
  } finally {
    if (server) {
      server.close(() => {
        setTimeout(() => process.exit(0), 100);
      });
    }
  }
}

async function buildGuide(options) {
  log.info('\n🚀 Generating guide...\n');

  // A guide is often rendered from the product repo, not from Markdown Press
  // itself. Build the stylesheet in the package root so `--input` can point
  // anywhere and the command still works from any working directory.
  const packageRoot = path.join(__dirname, '..');
  await ensureDir(path.join(packageRoot, 'dist'));
  require('child_process').execSync('npm run build:css', { cwd: packageRoot, stdio: 'pipe' });

  const guideSource = resolveGuidePath(options.input);
  if (!guideSource) {
    log.error('Could not find guide source', 'GUIDE_NOT_FOUND');
    process.exitCode = 1;
    return;
  }

  const absoluteSource = path.resolve(guideSource);
  const baseDir = options.assets ? path.resolve(options.assets) : path.dirname(absoluteSource);
  log.info(`   Source: ${absoluteSource}`);
  log.info(`   Assets: ${baseDir}`);

  let guide;
  let html;

  try {
    const [markdownContent, cssContent] = await Promise.all([
      fs.readFile(absoluteSource, 'utf-8'),
      fs.readFile(path.join(__dirname, '../dist/output.css'), 'utf-8'),
    ]);

    guide = parseGuide(markdownContent);
    if (!guide.parts.length) {
      log.error('The guide has no parts', 'GUIDE_EMPTY');
      process.exitCode = 1;
      return;
    }

    html = generateGuideHTML(guide, cssContent, { baseDir });
  } catch (err) {
    log.error(err.message, 'GUIDE_RENDER_FAILED');
    process.exitCode = 1;
    return;
  }

  const outputPath = options.output
    ? path.resolve(options.output)
    : path.join(path.dirname(absoluteSource), 'guide.pdf');
  const htmlPath = outputPath.replace(/\.pdf$/i, '.html');

  await ensureDir(path.dirname(outputPath));

  if (options.htmlOnly) {
    await fs.writeFile(htmlPath, html);
    log.success(`Guide saved to ${htmlPath}`);
    return;
  }

  let server;
  let browser;

  try {
    try {
      browser = await launchGuideBrowser({ chrome: options.chrome });
    } catch (err) {
      log.error(err.message, 'BROWSER_LAUNCH_FAILED');
      process.exitCode = 1;
      return;
    }

    server = http.createServer((req, res) => {
      if (req.url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(html);
    });

    await new Promise((resolve) => server.listen(0, 'localhost', resolve));
    const port = server.address().port;

    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 1600 });
    await page.goto(`http://localhost:${port}/`, { waitUntil: 'networkidle0', timeout: 60000 });
    await page.evaluate(() => document.fonts.ready);

    let pdfBytes;
    try {
      pdfBytes = await page.pdf({
        format: 'A4',
        printBackground: true,
        preferCSSPageSize: true,
        margin: { top: '0', right: '0', bottom: '0', left: '0' },
        timeout: 120000,
      });
    } catch (err) {
      log.error(err.message, 'PDF_GENERATION_FAILED');
      process.exitCode = 1;
      return;
    }

    if (!Buffer.isBuffer(pdfBytes)) pdfBytes = Buffer.from(pdfBytes);

    // Metadata is always written; --no-page-numbers only skips the footer and
    // page label, never the document properties.
    pdfBytes = await stampGuidePdf(pdfBytes, {
      title: guide.title,
      author: guide.author,
      subject: guide.description,
      footer: guide.footer || guide.title,
      pageNumbers: options.pageNumbers !== false,
    });

    await fs.writeFile(outputPath, pdfBytes);

    const sectionCount = guide.parts.reduce((total, part) => total + part.sections.length, 0);
    log.success(`Guide saved to ${outputPath}`);
    log.info(`   ${guide.parts.length} part(s), ${sectionCount} section(s)\n`);
  } catch (err) {
    log.error(err.message, 'GUIDE_RENDER_FAILED');
    process.exitCode = 1;
  } finally {
    if (browser) await browser.close().catch(() => {});
    if (server) await new Promise((resolve) => server.close(resolve));
  }
}

const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  if (args[i] === '-build') args[i] = 'build';
}
process.argv = [...process.argv.slice(0, 2), ...args];

program
  .name('markdown-press')
  .description('Build and serve print-ready documents from Markdown')
  .version('1.1.0');

program
  .command('build')
  .alias('-build')
  .description('Build a CV, guide, poster, card or sheet as PDF')
  .option('--default', 'Default light theme')
  .option('--default-dark', 'Dark theme')
  .option('--light', 'Light theme')
  .option('--html-only', 'HTML only, skip PDF')
  .option('--input <path>', 'Input markdown file (format-specific default)')
  .option('--guide', 'Build a multi-page user guide (reads guide.md)')
  .option('--output <path>', 'Output PDF path for --guide')
  .option('--assets <dir>', 'Base directory for guide images and fonts (default: the guide file directory)')
  .option('--chrome <path>', 'Chrome/Chromium executable for --guide (default: Firefox)')
  .option('--no-page-numbers', 'Skip the stamped guide footer and page numbers')
  .option('--poster', 'Build printable A4 shop-window poster (reads poster.md)')
  .option('--card', 'Build printable double-sided UK business card (reads card.md)')
  .option('--card-trim', 'Build the card at exact trim size (85 × 55 mm), no bleed or crop marks')
  .option('--card-uv', 'Build a spot-UV mask PDF (black on white) for a premium spot-UV finish')
  .option('--worksheet', 'Build printable A4 shift worksheet (reads work-itinerary.md)')
  .option('--cheatsheet', 'Build printable A4 register cheat sheet (reads register-cheat-sheet.md)')
  .option('--juices-5', 'Build printable A4 5mg juices clearance poster (reads sign-juices-5mg.md)')
  .option('--juices-10', 'Build printable A4 10mg juices clearance poster (reads sign-juices-10mg.md)')
  .option('--juices-20', 'Build printable A4 20mg juices clearance poster (reads sign-juices-20mg.md)')
  .option('--pods', 'Build printable A4 pod clearance poster (reads sign-pods.md)')
  .option('--strips', 'Build printable A4 landscape shelf-edge data strips (reads data-strips.md)')
  .option('--seed <seed>', 'Seed the random deal mix for --strips (number or short word)')
  .option('--sign', 'Alias for --juices-10 (10mg juices clearance poster)')
  .action(async (options) => {
    if (options.guide) {
      await buildGuide(options);
      return;
    }

    if (options.strips) {
      await buildStrips(options);
      return;
    }

    if (options.juices5) {
      await buildSign(options, SIGN_TARGETS.juices5);
      return;
    }

    if (options.juices10 || options.sign) {
      await buildSign(options, SIGN_TARGETS.juices10);
      return;
    }

    if (options.juices20) {
      await buildSign(options, SIGN_TARGETS.juices20);
      return;
    }

    if (options.pods) {
      await buildSign(options, SIGN_TARGETS.pods);
      return;
    }

    if (options.cheatsheet) {
      await buildCheatSheet(options);
      return;
    }

    if (options.worksheet) {
      await buildWorksheet(options);
      return;
    }

    if (options.poster) {
      await buildPoster(options);
      return;
    }

    if (options.card || options.cardTrim || options.cardUv) {
      await buildCard(options);
      return;
    }

    const activeTheme = ['default', 'defaultDark', 'light'].find(k => options[k]);
    if (!options.poster && !activeTheme) {
      log.error('No theme specified');
      console.log(pc.yellow('\nUsage: markdown-press build --default'));
      process.exit(1);
    }

    let server, tempHtmlPath;

    try {
      log.info('\n🚀 Generating CV...\n');
      await ensureDir('dist');

      log.step(1, 5, 'Building styles');
      require('child_process').execSync('npm run build:css', { stdio: 'pipe' });
      log.success('CSS built');

      log.step(2, 5, 'Reading content');
      const inputPath = resolveInputPath(options.input);
      log.info(`   Source: ${inputPath}`);
      const [markdownContent, cssContent] = await Promise.all([
        fs.readFile(inputPath, 'utf-8'),
        fs.readFile(path.join(__dirname, '../dist/output.css'), 'utf-8'),
      ]);
      log.success('Content loaded');

      log.step(3, 5, 'Generating HTML');
      const html = generateHTML(markdownContent, cssContent, options);

      tempHtmlPath = path.join(process.cwd(), 'temp-cv.html');
      await fs.writeFile(tempHtmlPath, html);
      log.success('HTML generated');

      const heading = markdownContent.split('\n')[0].replace('# ', '');
      const parts = heading.split('|').map(s => s.trim());
      const name = slugify(parts[1] || parts[0] || 'resume');
      const role = parts[1] ? slugify(parts[0]) : null;
      const pdfName = role ? `${role}-${name}-resume.pdf` : `${name}-resume.pdf`;
      const pdfPath = path.join(process.cwd(), pdfName);
      const htmlName = role ? `${role}-${name}-resume.html` : `${name}-resume.html`;
      const htmlPath = path.join(process.cwd(), htmlName);

      if (options.htmlOnly) {
        await fs.writeFile(htmlPath, html);
        log.success(`HTML saved to ${htmlPath}`);
        return;
      }

      log.step(4, 5, 'Rendering PDF');
      const browser = await puppeteer.launch({
        browser: 'firefox',
        headless: true,
      });

      try {
        server = http.createServer((req, res) => {
          if (req.url === '/favicon.ico') { res.writeHead(204); res.end(); return; }
          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end(html);
        });

        await new Promise(resolve => server.listen(0, 'localhost', resolve));
        const port = server.address().port;

        const page = await browser.newPage();
        await page.setViewport({ width: 1200, height: 1600 });
        await page.goto(`http://localhost:${port}`, { waitUntil: 'networkidle0', timeout: 30000 });

        log.step(5, 5, 'Writing PDF');
        await page.pdf({
          path: pdfPath,
          format: 'A4',
          printBackground: true,
          margin: { top: '20mm', right: '20mm', bottom: '20mm', left: '20mm' },
          timeout: 60000,
        });

        log.success(`PDF saved to ${pdfPath}\n`);
      } finally {
        await browser.close();
      }
    } catch (err) {
      log.error(err.message);
      if (tempHtmlPath) fs.unlink(tempHtmlPath).catch(() => {});
      process.exit(1);
    } finally {
      if (server) {
        server.close(() => {
          if (tempHtmlPath) fs.unlink(tempHtmlPath).catch(() => {});
          setTimeout(() => process.exit(0), 100);
        });
      }
    }
  });

program
  .command('serve')
  .description('Start development server')
  .action(() => {
    console.log(pc.blue('\n🚀 Starting dev server...\n'));
    require('child_process').spawn('npm', ['run', 'dev'], { stdio: 'inherit', shell: true });
  });

program.parse();
