# Markdown CV Generator

Write your CV in Markdown, run one command, get a polished PDF. Uses Puppeteer with Firefox for pixel-perfect A4 output with adaptive layout.

## Quick Start

```bash
git clone https://github.com/CharlieMacnamara/Markdown-CV-Generator.git
cd Markdown-CV-Generator
npm install
PUPPETEER_BROWSER=firefox npx puppeteer browsers install firefox
npm run build:css
cp input.example.md input.md   # Create your personal CV
./src/cli.js build --default
```

Requires Node 22. The browser is downloaded once into `~/.cache/puppeteer`.

## Usage

Copy `input.example.md` to `input.md` and edit with your CV content. The CLI reads `input.md` by default, falling back to `example.md`.

```bash
markdowncv build --default                 # Light theme
markdowncv build --default-dark            # Dark theme
markdowncv build --light                   # Soft light theme
markdowncv build --default --html-only     # HTML only, no PDF
markdowncv build --default --input my-cv.md  # Custom input file
```

The output saves as `[role]-[name]-resume.pdf` (or `[name]-resume.pdf`).

### Development

```bash
npm run dev          # Live preview at localhost:3000
npm run build:css    # Build Tailwind CSS only
npm test             # Run integration tests
```

## Poster export

Turn `poster.md` into a print-ready A4 shop-window poster. The poster is one clean page, readable from a few metres, with a scannable QR code pointing at your contact page.

```bash
markdowncv build --poster                  # Generate poster.pdf
markdowncv build --poster --html-only      # Fast preview: poster.html only, no PDF
markdowncv build --poster --input my-poster.md  # Use a different source file
```

### The poster file

`poster.md` is a plain text file with one `key: value` line for each piece of copy:

| Key | What it means |
|-----|---------------|
| `headline` | The big line at the top — the main message |
| `hook` | The sentence right under the headline that draws people in |
| `offer` | What the reader gets (e.g. a free review) |
| `cta` | The call to action — what you want them to do |
| `qr-url` | The link the QR code points to |
| `footer` | The small line at the bottom (e.g. your name and website) |
| `body` | The list of points in the middle, one `- item` per line |

Each field takes a single line — keep it to one sentence. If you leave a line out, that part of the poster simply doesn't appear; nothing is invented for you.

### How to iterate

1. Edit `poster.md` with your latest wording.
2. Run `markdowncv build --poster --html-only` for a fast preview — open `poster.html` in your browser and scan the QR code with your phone to check it works.
3. When you're happy, run `markdowncv build --poster`.
4. Print `poster.pdf` at Actual Size / 100% on 100–160 gsm paper.

The design keeps all text at least 18mm inside the edge, so home-printer margins won't clip it. The poster fonts (Google Fonts) are loaded from the web at render time, so the printed page matches what you see in the preview.

## Project Structure

```
├── input.md              # Your CV (gitignored — personal data stays local)
├── input.example.md      # Distributable template example
├── poster.md             # Your shop-window poster copy (committed)

├── src/
│   ├── cli.js            # CLI entry point (commander) — reads input.md first
│   ├── template.js       # HTML generation from markdown
│   ├── parser.js         # Markdown section parser (sidebar vs main routing)
│   ├── renderer.js       # Section renderers with semantic HTML
│   ├── poster.js         # Poster HTML generation with embedded QR code
│   ├── poster-parser.js  # Reads the poster.md key: value format
│   └── styles/
│       └── input.css     # Tailwind v4 + CV layout (A4-fill, adaptive)
├── tests/
│   └── integration/      # Puppeteer PDF generation tests
├── puppeteer.config.js   # Firefox download & cache config
└── .node-version         # Node 22
```

## Technical Details

| Concern | Tool |
|---------|------|
| PDF gen | Puppeteer + Firefox |
| Markdown | markdown-it |
| Styling | Tailwind CSS v4 |
| CLI | commander |
| Tests | Jest + Puppeteer + pdf-lib |

The layout adapts to content length — the grid fills the full A4 page (297mm), with sidebar and main columns stretching via flex. Skills and job entries distribute evenly to avoid white space.

## License

MIT
