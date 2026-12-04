import { URL_SCALAR_CDN, renderizarPaginaScalar } from './pagina-scalar';

const OPCOES = {
  titulo: 'CR Digital - Documentação',
  urlDocumento: '/docs-json',
  tema: 'purple',
};

describe('renderizarPaginaScalar', () => {
  it('gera um documento HTML completo em portugues', () => {
    const html = renderizarPaginaScalar(OPCOES);

    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('<html lang="pt-BR">');
    expect(html).toContain('<title>CR Digital - Documentação</title>');
  });

  it('aponta o Scalar para o documento OpenAPI', () => {
    const html = renderizarPaginaScalar(OPCOES);

    expect(html).toContain('id="api-reference"');
    expect(html).toContain('data-url="/docs-json"');
  });

  it('carrega o script do Scalar do CDN com versao fixa', () => {
    const html = renderizarPaginaScalar(OPCOES);

    expect(URL_SCALAR_CDN).toMatch(/@scalar\/api-reference@\d+\.\d+\.\d+$/);
    expect(html).toContain(`<script src="${URL_SCALAR_CDN}"></script>`);
  });

  it('envia a configuracao de tema e layout como JSON valido no atributo', () => {
    const html = renderizarPaginaScalar(OPCOES);
    const bruto = /data-configuration="([^"]*)"/.exec(html)?.[1] ?? '';
    const configuracao = JSON.parse(bruto.replace(/&quot;/g, '"'));

    expect(configuracao).toMatchObject({ theme: 'purple', layout: 'modern' });
  });

  it('desativa as ferramentas promocionais e a telemetria do Scalar', () => {
    const html = renderizarPaginaScalar(OPCOES);
    const bruto = /data-configuration="([^"]*)"/.exec(html)?.[1] ?? '';
    const configuracao = JSON.parse(bruto.replace(/&quot;/g, '"'));

    expect(configuracao.showDeveloperTools).toBe('never');
    expect(configuracao.telemetry).toBe(false);
  });

  it('escapa o titulo para nao permitir injecao de HTML', () => {
    const html = renderizarPaginaScalar({
      ...OPCOES,
      titulo: '<script>alert("x")</script> & \'cia\'',
    });

    expect(html).not.toContain('<script>alert');
    expect(html).toContain(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;cia&#39;',
    );
  });

  it('escapa a url do documento no atributo', () => {
    const html = renderizarPaginaScalar({
      ...OPCOES,
      urlDocumento: '/x" onerror="alert(1)',
    });

    expect(html).not.toContain('data-url="/x" onerror');
    expect(html).toContain('data-url="/x&quot; onerror=&quot;alert(1)"');
  });
});
