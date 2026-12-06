import {
  formatarTamanho,
  LIMITE_PARA_FORMATAR_BYTES,
  renderizarVisualizador,
} from './pagina-visualizador';
import { ResultadoConsulta } from './visualizador.service';

function resultado(
  parcial: Partial<ResultadoConsulta> = {},
): ResultadoConsulta {
  const texto = parcial.texto ?? '{"total":2,"dados":[{"id":1}]}';
  return {
    status: 200,
    duracaoMs: 4.26,
    bytes: Buffer.byteLength(texto),
    texto,
    ...parcial,
  };
}

describe('formatarTamanho', () => {
  it('mostra bytes abaixo de 1 KB e KB acima', () => {
    expect(formatarTamanho(512)).toBe('512 B');
    expect(formatarTamanho(11_911)).toBe('11,6 KB');
  });
});

describe('renderizarVisualizador', () => {
  it('gera um documento HTML em portugues com o titulo da rota', () => {
    const html = renderizarVisualizador({
      rota: '/api/piaps',
      resultado: resultado(),
    });

    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('<html lang="pt-BR">');
    expect(html).toContain('<title>GET /api/piaps - CR Digital</title>');
    expect(html).toContain('<h1>Resposta da API</h1>');
  });

  it('mostra o JSON formatado e colorido', () => {
    const html = renderizarVisualizador({
      rota: '/api/piaps',
      resultado: resultado(),
    });

    expect(html).toContain(
      '<pre>{\n  <span class="chave">&quot;total&quot;</span>',
    );
    expect(html).toContain('<span class="numero">2</span>');
  });

  it('mostra status, tempo, tamanho e o link para o JSON bruto', () => {
    const html = renderizarVisualizador({
      rota: '/api/piaps?nivel=N1',
      resultado: resultado(),
    });

    expect(html).toContain('<span class="selo sucesso">200</span>');
    expect(html).toContain('<span>4,3 ms</span>');
    expect(html).toContain('<span>30 B</span>');
    expect(html).toContain(
      '<a href="/api/piaps?nivel=N1">Abrir JSON bruto</a>',
    );
  });

  it.each([
    [400, 'cliente'],
    [404, 'cliente'],
    [500, 'servidor'],
  ])('colore o status %i como %s', (status, classe) => {
    const html = renderizarVisualizador({
      rota: '/api/x',
      resultado: resultado({ status }),
    });

    expect(html).toContain(`<span class="selo ${classe}">${status}</span>`);
  });

  it('mostra como texto o que nao for JSON', () => {
    const html = renderizarVisualizador({
      rota: '/api/x',
      resultado: resultado({ texto: 'falha <b>bruta</b>' }),
    });

    expect(html).toContain('<pre>falha &lt;b&gt;bruta&lt;/b&gt;</pre>');
  });

  it('nao formata resposta grande demais', () => {
    const html = renderizarVisualizador({
      rota: '/api/x',
      resultado: resultado({ bytes: LIMITE_PARA_FORMATAR_BYTES + 1 }),
    });

    expect(html).toContain('Resposta grande demais');
    expect(html).not.toContain('<pre>');
  });

  it('traz o formulario preenchido com a rota para trocar a consulta', () => {
    const html = renderizarVisualizador({
      rota: '/api/piaps',
      resultado: resultado(),
    });

    expect(html).toContain('<form action="/visualizar" method="get">');
    expect(html).toContain('<input name="rota" value="/api/piaps"');
  });

  it('sem rota, mostra o formulario vazio e a dica', () => {
    const html = renderizarVisualizador({ rota: '' });

    expect(html).toContain('<title>Consultar a API - CR Digital</title>');
    expect(html).toContain('<input name="rota" value=""');
    expect(html).toContain('Digite uma rota da API');
  });

  it('mostra a mensagem de erro e escapa a rota digitada', () => {
    const html = renderizarVisualizador({
      rota: '"><script>x</script>',
      erro: 'Rota inválida.',
    });

    expect(html).toContain('<p class="erro">Rota inválida.</p>');
    expect(html).not.toContain('<script>');
    expect(html).toContain('value="&quot;&gt;&lt;script&gt;x&lt;/script&gt;"');
  });

  it('traz a navegacao e nao depende de script nem recurso externo', () => {
    const html = renderizarVisualizador({ rota: '' });

    expect(html).toContain('<a href="/">Início</a>');
    expect(html).toContain('<a href="/docs">Documentação</a>');
    expect(html).toContain('<a href="/status">Status</a>');
    expect(html).not.toContain('<script');
    expect(html).not.toMatch(/(src|href)="https?:/);
  });
});
