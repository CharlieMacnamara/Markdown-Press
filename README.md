# Markdown Press

Write in Markdown, run one command, get a polished print-ready PDF. Markdown Press started as a CV generator and now builds user guides, posters, business cards, worksheets, cheat sheets and shelf-edge strips from the same plain-text source.

Uses Puppeteer with Firefox for pixel-perfect A4 output, Tailwind CSS for layout and `pdf-lib` for page numbering and PDF metadata.

## Quick Start

```bash
git clone https://github.com/CharlieMacnamara/Markdown-Press.git
cd Markdown-Press
npm install
PUPPETEER_BROWSER=firefox npx puppeteer browsers install firefox
npm run build:css
cp input.example.md input.md   # Create your personal CV
./src/cli.js build --default
```

Requires Node 24.9+. The browser is downloaded once into `~/.cache/puppeteer`.

The binary is `markdown-press`. The old `markdowncv` name still works as a compatibility alias, and `run-markdowncv.sh` delegates to `run-markdown-press.sh`.

## Formats

| Format | Command | Output |
|--------|---------|--------|
| User guide | `markdown-press build --guide` | Multi-page A4 PDF with cover, contents, part openers and figures |
| CV | `markdown-press build --default` | One-page A4 CV |
| Poster | `markdown-press build --poster` | One-page A4 shop-window poster |
| Business card | `markdown-press build --card` | Double-sided 85 × 55 mm card |
| Worksheet | `markdown-press build --worksheet` | One-page A4 shift sheet |
| Cheat sheet | `markdown-press build --cheatsheet` | One-page A4 till reference |
| Clearance signs | `markdown-press build --juices-5` | A4 landscape sign |
| Data strips | `markdown-press build --strips` | Six 285 × 30 mm shelf strips |

## User guide export

Turn a Markdown file into a multi-page A4 guide with a cover, description page, contents, a part opener before each part, and section pages with figures and callouts.

```bash
markdown-press build --guide --input guide.md --output example-user-guide.pdf
markdown-press build --guide --input guide.md --output guide.pdf --html-only
```

### The guide file

```markdown
# Example Co — Owner & Customer Guide

subtitle: Requesting a service, using the portal and running the job book
description: A practical guide to every screen and common operation.
version: 1.0
date: 5 December 2026
wordmark: Example Co
brand: #1d4e89
accent: #b8960c
font-display: assets/fonts/zodiak-latin.woff2
font-body: assets/fonts/geist-sans-latin.woff2

## About this guide
type: about

### Who this guide is for
...

## Part 1 — Public site and booking
part-description: What a customer sees before they book.

### Requesting a clean
1. Choose a service.
2. Choose a visit plan.

![The booking drawer, step 1](screenshots/example-step-1.jpg)

> **Tip:** A request is not a confirmed booking.
```

| Markdown | What it means |
|----------|---------------|
| `# Title` | Cover title and PDF title |
| `subtitle:` | Cover subtitle |
| `description:` | Cover and About description |
| `version:` / `date:` | Cover metadata |
| `wordmark:` / `logo:` | Text wordmark, or an image path to a logo |
| `brand:` / `accent:` / `canvas:` / `ink:` | Theme colours |
| `font-display:` / `font-body:` | Optional `.woff2` files embedded in the PDF |
| `## Part` | A part opener that starts a new page; in flow mode its first section follows it |
| `type: about` | Render the part as the description page instead of an opener |
| `part-description:` | One-line purpose on the part opener |
| `### Section` | A section; starts a new page by default |
| `#### Operation` | A sub-heading inside a section |
| `![Caption](path)` | A figure; the alt text becomes the numbered caption |
| `> **Tip:** ...` | A callout (Tip, Note, Warning or Important) |
| `<!-- pagebreak -->` | Force a page break inside a section |
| `section-break: flow` | Let sections share pages instead of starting each on a new page |

Local images and fonts resolve from the guide file's directory and are embedded as data URIs, so the HTML and PDF are self-contained. Missing assets fail the build rather than producing a broken page. Use the `![caption](path)` figure syntax: raw HTML `<img>` tags are passed through and are not embedded, and a remote image URL stays remote.

Page numbers and a footer are stamped after rendering with `pdf-lib`. Pass `--no-page-numbers` to skip them.

The guide uses a local Chrome/Chromium when one is available (including a Playwright browser already cached on the machine), otherwise Puppeteer's Firefox. Pass `--chrome <path>` or set `GUIDE_CHROME_PATH` to choose a specific binary. No browser is downloaded implicitly.

## CV export

Copy `input.example.md` to `input.md` and edit with your CV content. The CLI reads `input.md` by default, falling back to `example.md`.

```bash
markdown-press build --default                 # Light theme
markdown-press build --default-dark            # Dark theme
markdown-press build --light                   # Soft light theme
markdown-press build --default --html-only     # HTML only, no PDF
markdown-press build --default --input my-cv.md  # Custom input file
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
markdown-press build --poster                  # Generate poster.pdf
markdown-press build --poster --html-only      # Fast preview: poster.html only, no PDF
markdown-press build --poster --input my-poster.md  # Use a different source file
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
2. Run `markdown-press build --poster --html-only` for a fast preview — open `poster.html` in your browser and scan the QR code with your phone to check it works.
3. When you're happy, run `markdown-press build --poster`.
4. Print `poster.pdf` at Actual Size / 100% on 100–160 gsm paper.

The design keeps all text at least 18mm inside the edge, so home-printer margins won't clip it. The poster fonts (Google Fonts) are loaded from the web at render time, so the printed page matches what you see in the preview.

## Business card export

Turn `card.md` into a print-ready, double-sided business card. The finished card is the UK/EU standard **85 × 55 mm, landscape**. Two PDFs are available so any shop can take it:

| Export | Command | Page size | Use it for |
|--------|---------|-----------|------------|
| Bleed (default) | `markdown-press build --card` | **91 × 61 mm** = 85 × 55 mm trim + a 3 mm bleed, with corner crop marks | A proper print shop — the colour reaches the edge with no white slivers after trimming |
| Exact trim | `markdown-press build --card-trim` | **85 × 55 mm**, no bleed, no crop marks | Shops that only accept the finished size, or desktop printing |

Either way it is the same design at the same finished size; the content sits in a 75 × 45 mm box in both, so only the padding and the paper change.

Page one is the front — a light ivory field with the copy in the left column (kicker, headline as the hero, then your name, role and website) and the imagery on the right. Page two is the back — the ivory contact side carrying your email, website and the **same contact QR code as the poster** (both are generated from the same `qr-url`, so the code is byte-for-byte identical).

### The imagery

The front's imagery comes from **`card-images/`** — up to **three transparent images** (PNG with alpha), embedded as base64 at build time so the HTML and PDF are self-contained. Drop up to three files in that folder (they are picked up in filename order) and rebuild; the current two are demo cut-outs (dragon, goblins) and are meant to be replaced with your own. Transparent backgrounds are the point: the images sit on the ivory field with no box around them.

**Two print pitfalls this design deliberately avoids** (both make the *PDF* differ from the browser preview):

- **CSS `filter`/`opacity` on images** — Firefox's PDF export **silently drops** any image inside such a composited layer. So black-and-white is baked into the PNG files, not applied in CSS.
- **CSS gradients for backgrounds** — macOS Preview / Quick Look mis-renders them (a soft wash can appear as a solid blob). So both textures are tiny **tiled PNGs**, not gradients: the front's dot grid (`--card-dots`) and the back's dotted box filled with the same dot grid.

If you add your own styling, stick to solid colours, borders, images and SVG; verify by opening the built PDF, not just the HTML preview.

```bash
markdown-press build --card                     # Bleed PDF: business-card.pdf (91 × 61 mm)
markdown-press build --card-trim                # Exact-trim PDF: business-card-trim.pdf (85 × 55 mm)
markdown-press build --card-uv                  # Spot-UV mask: business-card-uv.pdf (black on white)
markdown-press build --card --html-only         # Fast preview: business-card.html only
markdown-press build --card --input my-card.md  # Use a different source file
```

### Standard size notes

- The card is the **UK/EU standard 85 × 55 mm** — the wallet and card-holder size UK printers use. (The US/Canada standard differs at 89 × 51 mm; say the word if you need that variant.)
- It is a **landscape, double-sided** card: PDF page 1 is the front, page 2 the back.
- Print **Actual Size / 100%**, and for the bleed file ask them to **trim to 85 × 55 mm** at the crop marks.
- Ask for a **matte or uncoated** finish: gloss reflects pub and hall lighting and kills contrast. The design is high-contrast by construction — dark navy on a light field, about 15:1 — and the test suite enforces a 4.5:1 floor on every text pair.

### Premium finish

Recommended spec for a high-end result (any good print shop can do this):

| Choice | Why |
|--------|-----|
| **400–450 gsm** stock | Substantial in the hand; reads premium, not flimsy |
| **Soft-touch matte laminate** both sides | Velvety, no glare anywhere the card is handled |
| **Spot UV** on the gold accents | Subtle raised gloss on matte: the rule under "work.", the name underline, the two rings, the browser mark and the dotted box |
| **3.5 mm rounded corners** | Softens the edges; a small signal of care |
| **Painted edges** (optional) | A navy or gold edge stripe; the card stands out when stacked |

Generate the **spot-UV mask** with `markdown-press build --card-uv`. It is a black-on-white PDF at the same 91 × 61 mm bleed as the artwork, so it registers 1:1 — give the print shop both `business-card.pdf` and `business-card-uv.pdf`. Black = UV, white = no UV. (This is a standard "spot UV mask" / "UV plate"; if your printer wants the mask as a spot colour in the artwork instead, they can convert it.)

### The card file

`card.md` is a plain text file with one `key: value` line for each piece of copy. The `# Name` heading supplies the name on the front:

| Key | Side | What it means |
|-----|------|---------------|
| `kicker` | Front | The small tracked line naming what you do (e.g. "Websites for local businesses") |
| `headline` | Front | The big serif hook — the main message |
| `role` | Front | Your role under your name (e.g. "Web design & build") |
| `website` | Front + back | Your web address |
| `heading` | Back | The contact-side heading |
| `pitch` | Back | One sentence on what you offer |
| `email` | Back | Your email address |
| `offer` | Back | The closing selling line (e.g. the one-time fee) |
| `qr-url` | Back | The link the QR code points to — use the same one as `poster.md` to reuse the poster's QR |
| `qr-caption` | Back | The line under the QR code |

Each field takes a single line. If you leave a line out, that part of the card simply doesn't appear — nothing is invented for you.

### How to iterate

1. Edit `card.md` with your latest wording.
2. Run `markdown-press build --card --html-only` for a fast preview — open `business-card.html` in your browser and scan the QR code with your phone to check it works.
3. When you're happy, run `markdown-press build --card` (bleed) — or `--card-trim` if your shop wants the exact size.
4. Take the PDF to the print shop. Give them **`business-card.pdf`** if they trim from a larger sheet, or **`business-card-trim.pdf`** if they want the exact 85 × 55 mm. Print **double-sided (duplex), landscape, Actual Size / 100%, matte**, and for the bleed file ask them to **trim to 85 × 55 mm** at the crop marks. No copy sits closer than 5 mm to the trim edge, so nothing can be cut off.

`card.md` is committed (it is your public business details, not personal data).

## Worksheet export

Turn `work-itinerary.md` into a print-ready single-page A4 shift sheet for hanging on a wall at work.

```bash
markdown-press build --worksheet                      # Generate worksheet.pdf
markdown-press build --worksheet --html-only          # Preview: worksheet.html only
markdown-press build --worksheet --input my-sheet.md  # Use a different source file
```

### The worksheet file

`work-itinerary.md` is plain Markdown with a small, fixed shape:

| Markdown | What it means |
|----------|---------------|
| `# Title` | The sheet title |
| `subtitle: text` | Optional subtitle line under the title |
| `## Section` | Each block of the sheet |
| `- step` | Each item in a block |

Sections named `Reminders`, `Notes` or `Important` render as plain notes without check boxes, while every other section gets a printable check box.

`work-itinerary.md` is gitignored (personal/local), unlike `poster.md` which is committed.

The sheet prints on one A4 portrait page and the boxes suit laminating for a dry-erase marker.

## Cheat sheet export

Turn `register-cheat-sheet.md` into a print-ready single-page A4 till-reference sheet.

```bash
markdown-press build --cheatsheet                      # Generate cheatsheet.pdf
markdown-press build --cheatsheet --html-only          # Preview: cheatsheet.html only
markdown-press build --cheatsheet --input my-sheet.md  # Use a different source file
```

### The cheat sheet file

`register-cheat-sheet.md` is plain Markdown with a small, fixed shape:

| Markdown | What it means |
|----------|---------------|
| `# Title` | The sheet title |
| `subtitle: text` | Optional subtitle line under the title |
| `> Callout text` | Optional highlighted warning shown before the sections |
| `## N. Section` | A numbered procedure block (the number becomes a badge) |
| `1. step` | A numbered step |
| `* sub-step` / `- sub-step` | A nested sub-step under the step above it |
| `**key**` | A register key, rendered as a keycap |
| `` `1200` `` | A pence amount, rendered as a monospace chip |

`register-cheat-sheet.md` is committed (it is a shared till reference, not personal data).

The sheet prints on one A4 page.

## Clearance poster export

Turn the deal sources into four loud, print-ready A4 landscape clearance posters for the shop — a deep themed panel with a splash motif and one centred deal stack. None of the posters carries a logo or the shop name, so all four can go up together without repeating your branding.

| Poster | Source | Theme | Copy |
|--------|--------|-------|------|
| 5mg juices | `sign-juices-5mg.md` | Deep plum/rose | `ALL JUICES £2` · `Clearance · 5mg` |
| 10mg juices | `sign-juices-10mg.md` | Deep blue | `ALL JUICES £2` · `Clearance · 10mg` |
| 20mg juices | `sign-juices-20mg.md` | Deep violet/magenta | `ALL JUICES £2` · `Clearance · 20mg` |
| Pods | `sign-pods.md` | Forest green/teal | `ALL PODS £2.50` · `Clearance · kits & refills · all 20mg` |

```bash
markdown-press build --juices-5                   # Generate sign-juices-5mg.pdf
markdown-press build --juices-10                  # Generate sign-juices-10mg.pdf
markdown-press build --juices-20                  # Generate sign-juices-20mg.pdf
markdown-press build --pods                       # Generate sign-pods.pdf
markdown-press build --juices-20 --html-only      # Fast preview: HTML only, no PDF
markdown-press build --pods --input my-pods.md    # Use a different source file
```

`--sign` is kept as a backwards-compatible alias for `--juices-10`.

### The poster files

Each source is plain Markdown with two parts:

| Markdown | What it means |
|----------|---------------|
| `# Headline` | The big line — keep it short and legible through door glass |
| Paragraph | The message under the headline, in sentence case |

The last word of the headline is printed oversized as the price: `ALL JUICES £2` sets `£2` as the eye magnet below `ALL JUICES`, with the message underneath. The price auto-fits its column — it renders at full display size when it fits and scales down cleanly when it doesn't, so a longer price like `ALL PODS £2.50` never overflows or clips.

All four sources are committed (they are shared shop signs, not personal data). If a part is left out, that part of the poster simply doesn't appear; extra paragraphs after the message are ignored. A legacy `qualifier:` line from the retired while-stocks-last variants is ignored rather than printed.

The pod message is set as two lines — every `·` segment but the last on the first line, the final segment on its own — so a phrase like `kits & refills` can never break mid-phrase. If the message has no `·` separator it stays a single plain line.

### Pod terminology

The pod poster uses the correct post-ban UK terms: the device is a **pod kit** / **pod system**, the consumable is a **prefilled pod** / **replacement pod** / **pod refill**, and the legal big-puff alternative is a **big puff pod kit**. The pre-ban single-use wording is deliberately never used on this poster.

### Printing

Every poster prints on one A4 landscape page (297 × 210 mm) with every line of copy at least 12mm inside the trim edge, so a home printer's white margin can never eat the deal. If the printer leaves a white border, the inset panel still looks deliberate. Print at Actual Size / 100%; the PDF's page is already landscape, so choose A4 and landscape orientation (or let the page size drive the printer).

## Shelf-edge data strips export

Print six 30 mm-high shelf-edge data strips on one A4 landscape sheet. Each strip is **285 × 30 mm**, centred on the paper with a 6 mm margin left and right. That leaves 7.5 mm clearance at each end of a 300 mm holder, so the insert slides in comfortably instead of buckling against the end lips, and it keeps the cut guides inside a normal printer's printable width. Six is the safe maximum per sheet once a real printer's top and bottom margins are allowed for.

```bash
markdown-press build --strips                     # Generate data-strips.pdf
markdown-press build --strips --html-only         # Preview: data-strips.html only
markdown-press build --strips --seed 20261128     # Reproduce a particular deal mix
markdown-press build --strips --input my-strips.md
```

### The strip file

`data-strips.md` is a small, hand-editable Markdown file:

| Markdown | What it means |
|----------|---------------|
| `# Title` | The sheet title (used in the HTML document title) |
| `seed: 20261128` | Seed for the random deal mix — the same seed always prints the same sheet |
| `## Brand` | Starts one strip |
| `logo: elux.svg` | Optional file in `strip-assets/`; omit it and the filename is matched to the brand slug |
| `deal: 4 × 10ml £10` | Optional; pins the copy for that brand |

When `deal` is left out, the builder deals a **balanced, seeded mix** of the two default deals:

- `3 × 10ml £10`
- `4 × 10ml £10`

A six-brand sheet therefore gets three of each, shuffled from the seed. `--seed` overrides the file's seed and prints the seed it used, so any sheet can be reprinted exactly. The layout is built for six strips; a seventh brand needs a second sheet (or a different template).

### Logo assets

Logos live in **`strip-assets/`** and are embedded as base64 at build time, so the HTML and PDF are self-contained. If a file is missing, that strip falls back to a designed text wordmark rather than a broken image. See `strip-assets/README.md` for the source of each logo, the trademark note and how to replace one.

### Printing

The sheet is A4 landscape (297 × 210 mm):

| Item | Value |
|------|-------|
| Strips per sheet | **6** |
| Strip size | **285 × 30 mm** |
| Side margin | **6 mm** each side — 7.5 mm clearance at each end of a 300 mm holder |
| Top / bottom margin | **15 mm / 14.5 mm** |
| Between strips | **0 mm** — shared cut lines, with a 0.3 mm mid-grey guide |
| Sheet height | **209.5 mm**, deliberately 0.5 mm under the page so Firefox cannot add a blank second page |
| Safe area inside each strip | 4 mm top/bottom, 10 mm left/right |
| Paper | 160–200 gsm matt/silk card; avoid thin 80–120 gsm paper (it curls in the channel) |

Print at **Actual Size / 100%**, A4 landscape, margins **none**, and do not use "fit to page". Cut along the seven shared guide lines: the rows are contiguous, so one straight cut separates two exact 30 mm strips. The strip is 285 mm wide on 297 mm paper, leaving a 6 mm white margin at each side; no copy sits within 10 mm of the strip edge, so the printer's unprintable edge cannot eat a logo or a price. If the holder's end lips are tighter than expected, the 285 mm width already gives 7.5 mm of clearance each end; do not enlarge it back to 297 mm without measuring the holder's internal window first.

### Bundle wording

The default copy is deliberately factual: quantity, bottle size and price. Current UK-wide guidance (DHSC, IBVTA and ACS) confirms that genuine multi-buy pricing is still allowed — the IBVTA guidance explicitly gives "2 for £10" on e-liquids as a lawful example. The `4 = £10` form is not standard retail wording and reads like an equation or a typo, so the builder uses `3 × 10ml £10` and `4 × 10ml £10`, with the price on its own line. Both price points are £10; the seeded random choice only changes whether the strip offers three or four bottles.

Two things to check before a real print run:

- **Price Marking Order 2004:** a multibuy label should also show the single selling price and the unit price, with any conditions prominent. This proof of concept leaves them out because the single price is not in the source; add them to `deal:` for a production label.
- **Scotland:** the 2027 advertising ban and the proposed vape display/price-label rules point towards plain, factual price information. Avoid "free", "deal", "offer", "save" and other promotional language. This is general guidance, not legal advice; get the final offer signed off by Trading Standards or the client.

## Project Structure

```
├── input.md              # Your CV (gitignored — personal data stays local)
├── input.example.md      # Distributable template example
├── poster.md             # Your shop-window poster copy (committed)
├── card.md               # Your double-sided business card copy (committed)
├── sign-juices-5mg.md    # 5mg juices clearance poster copy — rose theme (committed)
├── sign-juices-10mg.md   # 10mg juices clearance poster copy — blue theme (committed)
├── sign-juices-20mg.md   # 20mg juices clearance poster copy — violet theme (committed)
├── sign-pods.md          # Pod clearance poster copy — teal/green theme (committed)
├── data-strips.md        # Shelf-edge strip brands, logos and seeded deal mix (committed)
├── work-itinerary.md     # Your shift sheet (gitignored)

├── strip-assets/         # Brand logos embedded into the strip sheet (committed)
├── src/
│   ├── cli.js            # CLI entry point (commander) — format-specific defaults
│   ├── browser.js        # Guide browser: Firefox by default, Chrome when supplied
│   ├── template.js       # CV HTML generation from markdown
│   ├── parser.js         # CV markdown section parser (sidebar vs main routing)
│   ├── renderer.js       # CV section renderers with semantic HTML
│   ├── guide.js          # Multi-page guide HTML, embedded assets and PDF stamping
│   ├── guide-parser.js   # Reads the guide.md part/section/metadata format
│   ├── poster.js         # Poster HTML generation with embedded QR code
│   ├── poster-parser.js  # Reads the poster.md key: value format
│   ├── card.js           # Double-sided business card HTML + reused contact QR
│   ├── card-parser.js    # Reads the card.md key: value format
│   ├── worksheet.js      # Worksheet HTML generation
│   ├── worksheet-parser.js  # Reads the worksheet markdown format
│   ├── sign.js           # Clearance poster HTML generation (blue/violet/rose/pods themes), no logo
│   ├── sign-parser.js    # Reads the clearance poster markdown format
│   ├── strip.js          # A4 landscape shelf-edge strip HTML + seeded deal mix
│   ├── strip-parser.js   # Reads the data-strips.md brand/logo/deal format
│   └── styles/
│       └── input.css     # Tailwind v4 + CV, guide and sign/strip layouts
├── tests/
│   ├── fixtures/         # One source fixture per format
│   └── integration/      # Puppeteer PDF generation tests
├── puppeteer.config.js   # Firefox download & cache config
└── .node-version         # Node 24.9+
```

## Technical Details

| Concern | Tool |
|---------|------|
| PDF gen | Puppeteer + Firefox (guide: Firefox, or Chrome via `--chrome`) |
| PDF page numbers, metadata | pdf-lib |
| Markdown | markdown-it |
| Styling | Tailwind CSS v4 |
| CLI | commander |
| Tests | Jest + Puppeteer + pdf-lib |

The CV layout adapts to content length — the grid fills the full A4 page (297mm), with sidebar and main columns stretching via flex. Skills and job entries distribute evenly to avoid white space. The guide uses explicit page sections instead: cover, About, Contents, one part opener per part (its first section follows in flow mode), and section pages that start on a new page unless `section-break: flow` is set.

## License

MIT
