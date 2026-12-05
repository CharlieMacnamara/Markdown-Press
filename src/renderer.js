const sectionRenderers = {
  Skills(html) {
    const formatList = (s) =>
      s
        .replace(/<ul>/g, '<div class="skills-grid">')
        .replace(/<\/ul>/g, '</div>')
        .replace(/<li>/g, '<div class="skill-item">')
        .replace(/<\/li>/g, '</div>')
        .replace(/<p>/g, '')
        .replace(/<\/p>/g, '');

    if (!/<h3>/.test(html)) return formatList(html);

    const groups = html
      .split(/<h3>/)
      .slice(1)
      .map(chunk => {
        const end = chunk.indexOf('</h3>');
        const label = chunk.slice(0, end).trim();
        const rest = chunk.slice(end + 5);
        return `<div class="skill-group"><div class="skill-group-title">${label}</div>${formatList(rest)}</div>`;
      });

    return `<div class="skill-groups">${groups.join('')}</div>`;
  },

  Details(html) {
    return html
      .replace(/<p><strong>/g, '<div class="details-item"><div class="details-label">')
      .replace(/<\/strong><\/p>/g, '</div>')
      .replace(/<p>/g, '<div class="details-value">')
      .replace(/<\/p>/g, '</div></div>');
  },

  Links(html) {
    return html
      .replace(/<p>/g, '<div class="details-item">')
      .replace(/<\/p>/g, '</div>')
      .replace(/<a /g, '<a class="text-blue-600 hover:text-blue-800" ');
  },

  Profile(html) {
    return html.replace(/<p>/g, '<p class="text-base text-gray-600 leading-relaxed">');
  },

  'Employment History'(html) {
    const periodRe = /^(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+)?\d{4}\s*[—–-]\s*(?:(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+)?\d{4}|Present|Current)$/;

    const entries = html.replace(
      /<h3>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>((?:\s*<p>[\s\S]*?<\/p>)*)/g,
      (_, title, firstP, restP) => {
        const isPeriod = (s) => periodRe.test(s.trim());
        let companyHtml = '';
        let periodHtml = '';
        let remaining = restP;

        if (isPeriod(firstP)) {
          periodHtml = `<div class="job-period">${firstP}</div>`;
        } else {
          const nextP = restP.match(/^\s*<p>([\s\S]*?)<\/p>/);
          if (nextP && isPeriod(nextP[1])) {
            companyHtml = `<p class="job-company">${firstP}</p>`;
            periodHtml = `<div class="job-period">${nextP[1]}</div>`;
            remaining = restP.slice(nextP[0].length);
          } else {
            companyHtml = `<p class="job-description">${firstP}</p>`;
          }
        }

        const headerContent = `<h3 class="job-title">${title}</h3>${companyHtml}${periodHtml}`;

        const restHtml = remaining
          .replace(/<p>Notable clients:<\/p>/g, '<h4 class="job-section-title">Notable clients:</h4>')
          .replace(/<p>(Key achievements:|Achievements:)<\/p>/g, '<h4 class="job-section-title">$1</h4>')
          .replace(/<p>/g, '<p class="job-description">')
          .replace(/<ul>/g, '<ul class="achievements-list">')
          .replace(/<li>/g, '<li class="achievement-item">');

        return `<div class="job-entry"><div class="job-header">${headerContent}</div>${restHtml}</div>`;
      }
    );

    const withLists = entries
      .replace(/<ul>/g, '<ul class="achievements-list">')
      .replace(/<li>/g, '<li class="achievement-item">');

    return `<div class="job-entries">${withLists}</div>`;
  },

  References(html) {
    const referenceBlocks = html.split(/(?=<h3>)/).filter(block => block.trim());
    
    const referenceCards = referenceBlocks.map(block => {
      const nameMatch = block.match(/<h3>(.*?)<\/h3>/);
      const name = nameMatch ? nameMatch[1] : '';
      
      const contentAfterH3 = block.replace(/<h3>.*?<\/h3>/, '').trim();
      
      const contentParts = contentAfterH3
        .split(/<\/p>\s*<p>|<br\s*\/?>|\n/)
        .map(part => part.replace(/<\/?p>/g, '').trim())
        .filter(part => part);
      
      let cardHtml = `<div class="reference-card">`;
      cardHtml += `<h3 class="reference-name">${name}</h3>`;
      cardHtml += `<div class="reference-content">`;
      
      contentParts.forEach(part => {
        if (part.includes('mailto:') || part.includes('tel:')) {
          const links = part.match(/<a[^>]*>.*?<\/a>/g) || [];
          const separators = part.split(/<a[^>]*>.*?<\/a>/);
          
          links.forEach((link, index) => {
            const styledLink = link.replace(/<a /g, '<a class="reference-contact" ');
            cardHtml += styledLink;
            if (index < links.length - 1 && separators[index + 1]) {
              cardHtml += separators[index + 1];
            }
          });
        } else if (part.includes('@')) {
          cardHtml += `<div class="reference-contact">${part}</div>`;
        } else if (part.includes('tel:') || part.match(/^\+?\d[\d\s-]+$/)) {
          cardHtml += `<div class="reference-contact">${part}</div>`;
        } else {
          cardHtml += `<div class="reference-position">${part}</div>`;
        }
      });
      
      cardHtml += `</div></div>`;
      return cardHtml;
    }).join('');
    
    return `<div class="reference-section">${referenceCards}</div>`;
  },
};

function renderSection(section) {
  const renderFn = sectionRenderers[section.title];
  if (!renderFn) return '';

  const content = renderFn(section.rawHtml);

  return `
    <section class="section">
      <h2 class="section-title">${section.title}</h2>
      ${content}
    </section>
  `;
}

function renderSidebar(sections) {
  return sections.map(renderSection).join('');
}

function renderMainContent(sections) {
  return sections.map(renderSection).join('');
}

module.exports = { renderSidebar, renderMainContent };
