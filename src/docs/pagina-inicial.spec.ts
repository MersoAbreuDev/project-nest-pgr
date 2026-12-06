import { renderizarPaginaInicial } from './pagina-inicial';

const OPCOES = {
  titulo: 'CR Digital - API',
  subtitulo: 'Backend do CR Digital.',
  urlDocumentacao: '/docs',
  urlDocumentoJson: '/docs-json',
  urlSaude: '/health',
  rotas: [
    { caminho: '/api/piaps', descricao: 'PIAPs', link: true },
    { caminho: '/api/dashboard/{plantaId}', descricao: 'Dashboard' },
  ],
};

describe('renderizarPaginaInicial', () => {
  it('gera um documento HTML completo em portugues', () => {
    const html = renderizarPaginaInicial(OPCOES);

    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('<html lang="pt-BR">');
    expect(html).toContain('<title>CR Digital - API</title>');
    expect(html).toContain('<h1>CR Digital - API</h1>');
    expect(html).toContain('<p>Backend do CR Digital.</p>');
  });

  it('traz o botao principal para a documentacao e os links de apoio', () => {
    const html = renderizarPaginaInicial(OPCOES);

    expect(html).toContain(
      '<a class="botao" href="/docs">Abrir a documentação</a>',
    );
    expect(html).toContain('href="/docs-json">Documento OpenAPI</a>');
    expect(html).toContain('href="/health">Status da API</a>');
  });

  it('lista as rotas, com link so nas que podem ser abertas direto', () => {
    const html = renderizarPaginaInicial(OPCOES);

    expect(html).toContain(
      '<a class="rota" href="/api/piaps"><code>GET /api/piaps</code></a>',
    );
    expect(html).toContain('<li><code>GET /api/dashboard/{plantaId}</code>');
    expect(html).not.toContain('href="/api/dashboard/{plantaId}"');
  });

  it('nao depende de nenhum recurso externo', () => {
    const html = renderizarPaginaInicial(OPCOES);

    expect(html).not.toMatch(/(src|href)="https?:/);
    expect(html).not.toContain('<script');
  });

  it('escapa titulo, subtitulo, links e rotas', () => {
    const html = renderizarPaginaInicial({
      titulo: '<b>x</b>',
      subtitulo: '"a" & \'b\'',
      urlDocumentacao: '/d" onclick="x',
      urlDocumentoJson: '/j',
      urlSaude: '/s',
      rotas: [{ caminho: '/r"><i>', descricao: '<u>', link: true }],
    });

    expect(html).toContain('<h1>&lt;b&gt;x&lt;/b&gt;</h1>');
    expect(html).toContain('&quot;a&quot; &amp; &#39;b&#39;');
    expect(html).toContain('href="/d&quot; onclick=&quot;x"');
    expect(html).toContain('href="/r&quot;&gt;&lt;i&gt;"');
    expect(html).toContain('<span>&lt;u&gt;</span>');
    expect(html).not.toContain('<i>');
  });
});
