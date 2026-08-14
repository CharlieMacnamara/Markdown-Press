const { parsePoster } = require('../../src/poster-parser');

describe('parsePoster', () => {
  test('parses a full valid source into the exact expected object', () => {
    const source = [
      '# Charlie Macnamara',
      '',
      'headline: Websites that bring you customers.',
      "hook: If your website doesn't bring in work, it isn't doing its job.",
      'offer: Get a free, honest review of your current website.',
      'cta: Scan the code to arrange yours.',
      'qr-url: https://charliemacnamara.uk/contact/',
      'footer: Charlie Macnamara · charliemacnamara.uk',
      'body:',
      '- Clear words, no tech jargon',
      '- Easy for your customers to use',
      '- Built for local businesses like yours',
    ].join('\n');

    expect(parsePoster(source)).toEqual({
      name: 'Charlie Macnamara',
      headline: 'Websites that bring you customers.',
      hook: "If your website doesn't bring in work, it isn't doing its job.",
      offer: 'Get a free, honest review of your current website.',
      cta: 'Scan the code to arrange yours.',
      qrUrl: 'https://charliemacnamara.uk/contact/',
      footer: 'Charlie Macnamara · charliemacnamara.uk',
      body: [
        'Clear words, no tech jargon',
        'Easy for your customers to use',
        'Built for local businesses like yours',
      ],
    });
  });

  test('tolerates blank lines and ignores unknown keys and stray lines', () => {
    const source = [
      '',
      '# Unknown Key Test',
      '',
      '',
      'headline: Real headline',
      'random: this is an unknown key',
      'seo: this too',
      '  indented: line without a key match is ignored',
      'body:',
      '- first bullet',
      '- second bullet',
      'wrapped line without a bullet is ignored',
      '',
      'footer: Bottom line',
    ].join('\n');

    expect(parsePoster(source)).toEqual({
      name: 'Unknown Key Test',
      headline: 'Real headline',
      hook: '',
      offer: '',
      cta: '',
      qrUrl: '',
      footer: 'Bottom line',
      body: ['first bullet', 'second bullet'],
    });
  });

  test('returns empty string fields and an empty body when every key is missing', () => {
    expect(parsePoster('')).toEqual({
      name: '',
      headline: '',
      hook: '',
      offer: '',
      cta: '',
      qrUrl: '',
      footer: '',
      body: [],
    });

    expect(parsePoster('# Just A Name\n\nbody:\n')).toEqual({
      name: 'Just A Name',
      headline: '',
      hook: '',
      offer: '',
      cta: '',
      qrUrl: '',
      footer: '',
      body: [],
    });
  });

  test('stops collecting body bullets at the next key line', () => {
    const source = [
      '# Body Cutoff',
      'body:',
      '- first bullet',
      '- second bullet',
      'cta: Buy now',
      '- third bullet is not part of the body',
      'footer: Bottom line',
    ].join('\n');

    const result = parsePoster(source);
    expect(result.body).toEqual(['first bullet', 'second bullet']);
    expect(result.cta).toBe('Buy now');
    expect(result.footer).toBe('Bottom line');
  });

  test('captures the name from the leading # heading', () => {
    const source = '# Jane Test\n\nheadline: Some headline\n';
    const result = parsePoster(source);
    expect(result.name).toBe('Jane Test');
  });
});
