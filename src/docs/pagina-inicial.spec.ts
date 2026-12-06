import { renderizarPaginaInicial } from './pagina-inicial';

const OPCOES = {
  titulo: 'CR Digital - API',
  subtitulo: 'Backend do CR Digital.',
  urlDocumentacao: '/docs',
  urlStatus: '/status',
  rotas: [
    { caminho: '/api/piaps', descricao: 'PIAPs', exemplo: '/api/piaps' },
    {
      caminho: '/api/dashboard/{plantaId}',
      descricao: 'Dashboard',
      exemplo: '/api/dashboard/2',
    },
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

  it('traz o botao para a documentacao e o de status, sem o documento OpenAPI', () => {
    const html = renderizarPaginaInicial(OPCOES);

    expect(html).toContain(
      '<a class="botao" href="/docs">Abrir a documentação</a>',
    );
    expect(html).toContain('href="/status">Status da API</a>');
    expect(html).not.toContain('OpenAPI');
    expect(html).not.toContain('/docs-json');
  });

  it('cada rota abre a resposta formatada no visualizador', () => {
    const html = renderizarPaginaInicial(OPCOES);

    expect(html).toContain(
      '<a class="rota" href="/visualizar?rota=%2Fapi%2Fpiaps"><code>GET /api/piaps</code></a>',
    );
    expect(html).not.toContain('href="/api/piaps"');
  });

  it('rota com parametro abre um exemplo e mostra qual e', () => {
    const html = renderizarPaginaInicial(OPCOES);

    expect(html).toContain(
      'href="/visualizar?rota=%2Fapi%2Fdashboard%2F2"><code>GET /api/dashboard/{plantaId}</code></a>',
    );
    expect(html).toContain('<small>exemplo: /api/dashboard/2</small>');
    expect(html).not.toContain('<small>exemplo: /api/piaps</small>');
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
      urlStatus: '/s',
      rotas: [{ caminho: '/r"><i>', descricao: '<u>', exemplo: '/e"<b>' }],
    });

    expect(html).toContain('<h1>&lt;b&gt;x&lt;/b&gt;</h1>');
    expect(html).toContain('&quot;a&quot; &amp; &#39;b&#39;');
    expect(html).toContain('href="/d&quot; onclick=&quot;x"');
    expect(html).toContain('<code>GET /r&quot;&gt;&lt;i&gt;</code>');
    expect(html).toContain('<small>exemplo: /e&quot;&lt;b&gt;</small>');
    expect(html).toContain('<span>&lt;u&gt;</span>');
    expect(html).not.toContain('<i>');
  });
});
