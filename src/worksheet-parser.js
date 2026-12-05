// Standalone parser for the worksheet markdown checklist format.
// NOT related to src/parser.js (the CV markdown parser) — do not cross-require.

const TITLE_RE = /^#\s+(.*)$/;
const SUBTITLE_RE = /^subtitle\s*:\s*(.*)$/;
const SECTION_RE = /^##\s+(.*)$/;
const BULLET_RE = /^-\s+(.*)$/;

// Headings that render as reminders rather than checkable steps.
const NOTE_KINDS = new Set(['reminders', 'notes', 'important']);

function sectionKind(heading) {
  return NOTE_KINDS.has(heading.toLowerCase()) ? 'notes' : 'steps';
}

function parseWorksheet(source) {
  const worksheet = {
    title: '',
    subtitle: '',
    sections: [],
  };

  const lines = String(source).split('\n');
  let current = null;

  for (const line of lines) {
    if (line.startsWith('###')) continue;

    const section = line.match(SECTION_RE);
    if (section) {
      const heading = section[1].trim();
      current = { heading, kind: sectionKind(heading), items: [] };
      worksheet.sections.push(current);
      continue;
    }

    const title = line.match(TITLE_RE);
    if (title) {
      if (!worksheet.title) worksheet.title = title[1].trim();
      current = null;
      continue;
    }

    const subtitle = line.match(SUBTITLE_RE);
    if (subtitle) {
      worksheet.subtitle = subtitle[1].trim();
      continue;
    }

    const bullet = line.match(BULLET_RE);
    if (bullet && current) {
      const item = bullet[1].trim();
      if (item) current.items.push(item);
    }
  }

  return worksheet;
}

module.exports = { parseWorksheet };
