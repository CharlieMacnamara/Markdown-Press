// Browser selection for the guide renderer.
//
// Every existing export uses Puppeteer's bundled Firefox. The guide can also
// use a Chrome/Chromium binary when one is available, because Chrome's print
// pipeline is the better-tested path for long, illustrated documents. Nothing
// is downloaded implicitly: an explicit `--chrome` / GUIDE_CHROME_PATH wins,
// then a locally installed Chrome or the browser Playwright already cached,
// then Puppeteer's Firefox.

const fs = require('fs');
const os = require('os');
const path = require('path');
const puppeteer = require('puppeteer');

function playwrightChromeCandidates(root) {
  let builds = [];
  try {
    builds = fs
      .readdirSync(root)
      .filter((name) => name.startsWith('chromium-'))
      .sort()
      .reverse();
  } catch {
    return [];
  }

  return builds.flatMap((build) => [
    path.join(root, build, 'chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'),
    path.join(root, build, 'chrome-mac', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'),
    path.join(root, build, 'chrome-linux', 'chrome'),
    path.join(root, build, 'chrome-win', 'chrome.exe'),
  ]);
}

function findChrome() {
  const candidates = [];

  if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright')
    );
  } else if (process.platform === 'linux') {
    candidates.push(
      '/usr/bin/google-chrome',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      path.join(os.homedir(), '.cache', 'ms-playwright')
    );
  } else if (process.platform === 'win32') {
    candidates.push(
      path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(os.homedir(), 'AppData', 'Local', 'ms-playwright')
    );
  }

  for (const candidate of candidates) {
    if (!candidate) continue;
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
    for (const nested of playwrightChromeCandidates(candidate)) {
      if (fs.existsSync(nested)) return nested;
    }
  }

  return '';
}

function resolveChromePath(options = {}) {
  return String(
    options.chrome ||
      process.env.GUIDE_CHROME_PATH ||
      process.env.CHROME_PATH ||
      findChrome() ||
      ''
  ).trim();
}

async function launchGuideBrowser(options = {}) {
  const chromePath = resolveChromePath(options);

  if (chromePath) {
    const puppeteerCore = require('puppeteer-core');
    return puppeteerCore.launch({
      executablePath: chromePath,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
  }

  return puppeteer.launch({
    browser: 'firefox',
    headless: true,
  });
}

module.exports = { findChrome, launchGuideBrowser, resolveChromePath };
