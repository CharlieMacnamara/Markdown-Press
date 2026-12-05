// Standalone parser for the user-guide Markdown format.
//
// The source is deliberately plain Markdown:
//
//   # Secure Clean — Owner & Customer Guide
//
//   subtitle: Requesting a clean, using the portal and running the job book
//   description: A practical guide to every screen and common operation.
//
//   ## About this guide
//   type: about
//
//   ## Public site and booking
//   part-description: What a customer sees before they book.
//
//   ### Requesting a clean
//   ...
//
// A `##` heading starts a part, a `###` heading starts a section and a `####`
// heading is an operation inside that section. Metadata is a flat `key: value`
// block before the first part, so there is no YAML dependency and no nesting to
// get wrong.

const TITLE_RE = /^#\s+(.*)$/;
const PART_RE = /^##\s+(.*)$/;
const SECTION_RE = /^###\s+(.*)$/;
const META_RE = /^([a-z][a-z0-9-]*)\s*:\s*(.*)$/i;
const COMMENT_RE = /^<!--.*-->$/;

const ABOUT_TITLE_RE = /^about\b/i;

function cleanTitle(value) {
  return String(value || '')
    .replace(/^\uFEFF/, '')
    .replace(/\s+#+\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function createPart(title) {
  return {
    title: cleanTitle(title),
    type: 'part',
    description: '',
    intro: '',
    sections: [],
  };
}

function createSection(title) {
  return {
    title: cleanTitle(title),
    content: '',
    number: '',
  };
}

function parseGuide(source) {
  const lines = String(source).replace(/\r\n?/g, '\n').split('\n');
  const meta = {};
  const parts = [];

  let title = '';
  let currentPart = null;
  let currentSection = null;
  let inPreamble = true;
  let fence = null;
  let inComment = false;

  const appendIntro = (line) => {
    if (!currentPart) return;
    currentPart.intro += `${line}\n`;
  };

  const appendContent = (line) => {
    if (currentSection) {
      currentSection.content += `${line}\n`;
    } else if (currentPart) {
      appendIntro(line);
    }
  };

  const closeSection = () => {
    if (currentSection) {
      currentSection.content = currentSection.content.trim();
      currentSection = null;
    }
  };

  const closePart = () => {
    closeSection();
    if (currentPart) {
      currentPart.intro = currentPart.intro.trim();
      parts.push(currentPart);
      currentPart = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (!trimmed) {
      if (!inPreamble) appendContent('');
      continue;
    }

    // A fenced code block is body copy, never document structure: a `##` line
    // inside a fence must not create a part and a `key: value` line inside one
    // must not become metadata.
    if (fence) {
      if (!inPreamble) appendContent(line);
      const closing = new RegExp(`^\\${fence.marker[0]}{${fence.length},}\\s*$`);
      if (closing.test(trimmed)) fence = null;
      continue;
    }

    if (/^(?:```|~~~)/.test(trimmed)) {
      const marker = trimmed.match(/^(?:```+|~~~+)/)[0];
      fence = { marker, length: marker.length };
      if (!inPreamble) appendContent(line);
      continue;
    }

    // HTML comments may span lines. Treat the whole block as content so a
    // `##` inside a comment cannot split the guide.
    if (inComment) {
      if (!inPreamble) appendContent(line);
      if (trimmed.includes('-->')) inComment = false;
      continue;
    }

    if (trimmed.startsWith('<!--')) {
      if (!trimmed.includes('-->')) inComment = true;
      if (!inPreamble) appendContent(line);
      continue;
    }

    const partMatch = trimmed.match(PART_RE);
    if (partMatch) {
      closePart();
      inPreamble = false;
      currentPart = createPart(partMatch[1]);
      continue;
    }

    const sectionMatch = trimmed.match(SECTION_RE);
    if (sectionMatch) {
      if (!currentPart) currentPart = createPart('Guide');
      closeSection();
      inPreamble = false;
      currentSection = createSection(sectionMatch[1]);
      currentPart.sections.push(currentSection);
      continue;
    }

    if (inPreamble) {
      const titleMatch = trimmed.match(TITLE_RE);
      if (titleMatch && !title) {
        title = cleanTitle(titleMatch[1]);
        continue;
      }

      const metaMatch = trimmed.match(META_RE);
      if (metaMatch) {
        meta[metaMatch[1].toLowerCase()] = metaMatch[2].trim();
      }
      continue;
    }

    // Part metadata is read only before the first section, so a line that looks
    // like `type: about` inside body copy is never treated as configuration.
    if (currentPart && !currentSection && currentPart.sections.length === 0) {
      const metaMatch = trimmed.match(META_RE);
      if (metaMatch) {
        const key = metaMatch[1].toLowerCase();
        if (key === 'type') {
          currentPart.type = metaMatch[2].trim().toLowerCase() === 'about' ? 'about' : 'part';
          continue;
        }
        if (key === 'part-description') {
          currentPart.description = metaMatch[2].trim();
          continue;
        }
      }
    }

    appendContent(line);
  }

  closePart();

  const about = parts.find((part) => part.type === 'about') || null;
  const contentParts = parts.filter((part) => part.type !== 'about');

  const finalTitle = title || 'User guide';
  const wordmark = meta.wordmark || finalTitle;
  if (about && !about.title) about.title = 'About this guide';
  if (meta['about-title'] && about) about.title = meta['about-title'];

  contentParts.forEach((part, partIndex) => {
    part.number = String(partIndex + 1);
    if (!part.description) {
      // The first paragraph of the divider intro is a useful fallback, without
      // stealing the whole intro from the page.
      const firstLine = part.intro.split('\n').find((line) => line.trim());
      part.description = firstLine ? firstLine.replace(/^\s*[-*]\s*/, '').trim() : '';
    }
    part.sections.forEach((section, sectionIndex) => {
      section.number = `${part.number}.${sectionIndex + 1}`;
    });
  });

  return {
    title: finalTitle,
    subtitle: meta.subtitle || '',
    description: meta.description || '',
    version: meta.version || '',
    date: meta.date || '',
    author: meta.author || '',
    kicker: meta.kicker || 'User guide',
    wordmark,
    logo: meta.logo || '',
    footer: meta.footer || '',
    brand: meta.brand || '#1d4e89',
    accent: meta.accent || '#b8960c',
    canvas: meta.canvas || '#f6f2eb',
    ink: meta.ink || '#1c1a1e',
    fontDisplay: meta['font-display'] || '',
    fontBody: meta['font-body'] || '',
    sectionBreak: String(meta['section-break'] || '').trim().toLowerCase() === 'flow' ? 'flow' : 'page',
    about,
    parts: contentParts,
    meta,
  };
}

// A part title that already starts with "Part N" would be numbered twice. The
// renderer always adds its own number, so strip an author-supplied one.
function partDisplayTitle(part) {
  return String(part.title || '').replace(/^part\s+\d+\s*[—–:-]\s*/i, '').trim();
}

module.exports = { parseGuide, partDisplayTitle, ABOUT_TITLE_RE };
