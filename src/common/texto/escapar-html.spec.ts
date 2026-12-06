import { escaparHtml } from './escapar-html';

describe('escaparHtml', () => {
  it('escapa os cinco caracteres especiais do HTML', () => {
    expect(escaparHtml(`<a href="x">'&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;',
    );
  });

  it('nao altera texto comum e escapa o e comercial uma unica vez', () => {
    expect(escaparHtml('Ação 100%')).toBe('Ação 100%');
    expect(escaparHtml('&amp;')).toBe('&amp;amp;');
  });
});
