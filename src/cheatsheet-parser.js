// Standalone parser for the cheatsheet markdown format.
// NOT related to src/parser.js (the CV markdown parser) — do not cross-require.

const TITLE_RE = /^#\s+(.*)$/;
const SUBTITLE_RE = /^subtitle\s*:\s*(.*)$/;
const CALLOUT_RE = /^>\s?(.*)$/;
const SECTION_RE = /^##\s+(.*)$/;
const ORDERED_RE = /^(\s*)(\d+)\.\s+(.*)$/;
const BULLET_RE = /^(\s*)[-*]\s+(.*)$/;
const HEADING_NUMBER_RE = /^(\d+)\.\s+(.+)$/;
const RULE_RE = /^\s*-{3,}\s*$/;

function splitSectionHeading(heading) {
  const match = heading.match(HEADING_NUMBER_RE);
  if (!match) return { number: '', heading };
  return { number: match[1], heading: match[2].trim() };
}

function parseCheatSheet(source) {
  const cheatsheet = {
    title: '',
    subtitle: '',
    callout: '',
    sections: [],
  };

  const lines = String(source).split('\n');
  const calloutLines = [];
  const stack = [];
  let current = null;
  let seenSection = false;

  // Attach a list line at its indent: a deeper indent nests under the most
  // recent shallower item, an equal or shallower indent pops back to the
  // matching ancestor first so siblings share one list.
  function addItem(indent, text, marker) {
    if (!current || !text) return;

    while (stack.length > 0 && indent <= stack[stack.length - 1].indent) {
      stack.pop();
    }

    const item = { text, marker, children: [] };
    if (stack.length === 0) {
      current.items.push(item);
    } else {
      stack[stack.length - 1].item.children.push(item);
    }
    stack.push({ indent, item });
  }

  for (const line of lines) {
    if (line.trim() === '') continue;
    if (line.startsWith('###')) continue;
    if (RULE_RE.test(line)) continue;

    const section = line.match(SECTION_RE);
    if (section) {
      const parts = splitSectionHeading(section[1].trim());
      current = { number: parts.number, heading: parts.heading, lead: '', items: [] };
      cheatsheet.sections.push(current);
      stack.length = 0;
      seenSection = true;
      continue;
    }

    const title = line.match(TITLE_RE);
    if (title) {
      if (!cheatsheet.title) cheatsheet.title = title[1].trim();
      current = null;
      stack.length = 0;
      continue;
    }

    const subtitle = line.match(SUBTITLE_RE);
    if (subtitle) {
      cheatsheet.subtitle = subtitle[1].trim();
      continue;
    }

    const callout = line.match(CALLOUT_RE);
    if (callout && !seenSection) {
      const text = callout[1].trim();
      if (text) calloutLines.push(text);
      continue;
    }

    const ordered = line.match(ORDERED_RE);
    if (ordered) {
      addItem(ordered[1].length, ordered[3].trim(), 'ordered');
      continue;
    }

    const bullet = line.match(BULLET_RE);
    if (bullet) {
      addItem(bullet[1].length, bullet[2].trim(), 'bullet');
      continue;
    }

    // A paragraph line before a section's first item is its lead; after the
    // first item a plain paragraph lazily continues the item it follows.
    // Blockquote lines are callout syntax, never step text.
    if (current && current.items.length === 0 && !current.lead) {
      current.lead = line.trim();
    } else if (current && stack.length > 0 && !CALLOUT_RE.test(line)) {
      const item = stack[stack.length - 1].item;
      item.text = `${item.text}\n${line.trim()}`;
    }
  }

  cheatsheet.callout = calloutLines.join('\n');
  return cheatsheet;
}

module.exports = { parseCheatSheet };
