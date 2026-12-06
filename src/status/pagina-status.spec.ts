import { PontoSerie } from './historico-status';
import {
  escalaMaxima,
  formatarDuracao,
  formatarMs,
  formatarPercentual,
  graficoDeLatencia,
  graficoDeRequisicoes,
  renderizarPaginaStatus,
} from './pagina-status';
import { DadosStatus, JANELAS } from './status.service';

const INICIO = Date.UTC(2026, 11, 6, 15, 0, 0);

function ponto(indice: number, parcial: Partial<PontoSerie> = {}): PontoSerie {
  return {
    inicio: INICIO + indice * 60_000,
    requisicoes: 0,
    errosCliente: 0,
    errosServidor: 0,
    mediaMs: null,
    p95Ms: null,
    maxMs: null,
    ...parcial,
  };
}

function comRequisicoes(indice: number, parcial: Partial<PontoSerie> = {}) {
  return ponto(indice, {
    requisicoes: 10,
    mediaMs: 4,
    p95Ms: 10,
    maxMs: 12,
    ...parcial,
  });
}

function dados(parcial: Partial<DadosStatus> = {}): DadosStatus {
  return {
    geral: 'operacional',
    motivo: 'API e banco de dados respondendo normalmente.',
    banco: { disponivel: true, latenciaMs: 2.34 },
    iniciadoEm: INICIO,
    geradoEm: INICIO + 3 * 3_600_000 + 12 * 60_000,
    consultasAcumuladas: 1234,
    janela: JANELAS[0],
    janelas: JANELAS,
    resumo: {
      requisicoes: 120,
      errosCliente: 3,
      errosServidor: 2,
      taxaErroServidor: 2 / 120,
      mediaMs: 4.2,
      p95Ms: 25,
      maxMs: 80,
    },
    serie: [comRequisicoes(0), comRequisicoes(1), comRequisicoes(2)],
    ...parcial,
  };
}

describe('formatacao', () => {
  it('formata milissegundos com uma casa abaixo de 10 e inteiro acima', () => {
    expect(formatarMs(null)).toBe('—');
    expect(formatarMs(2.34)).toBe('2,3 ms');
    expect(formatarMs(25.6)).toBe('26 ms');
  });

  it('formata percentual em portugues', () => {
    expect(formatarPercentual(0)).toBe('0%');
    expect(formatarPercentual(0.0167)).toBe('1,7%');
  });

  it('formata duracao em minutos, horas e dias', () => {
    expect(formatarDuracao(30_000)).toBe('menos de 1 min');
    expect(formatarDuracao(5 * 60_000)).toBe('5 min');
    expect(formatarDuracao(3 * 3_600_000 + 12 * 60_000)).toBe('3 h 12 min');
    expect(formatarDuracao(2 * 86_400_000 + 5 * 3_600_000)).toBe('2 d 5 h');
  });

  it('escolhe uma escala redonda para o eixo', () => {
    expect(escalaMaxima(0)).toBe(1);
    expect(escalaMaxima(1)).toBe(1);
    expect(escalaMaxima(3)).toBe(5);
    expect(escalaMaxima(7)).toBe(10);
    expect(escalaMaxima(12)).toBe(20);
    expect(escalaMaxima(87)).toBe(100);
    expect(escalaMaxima(200)).toBe(200);
  });
});

describe('graficoDeRequisicoes', () => {
  it('mostra mensagem quando nao ha requisicoes', () => {
    const svg = graficoDeRequisicoes([ponto(0), ponto(1)]);

    expect(svg).toContain('Sem requisições neste período');
    expect(svg).not.toContain('<rect');
  });

  it('desenha uma barra por periodo com cores por tipo de resposta', () => {
    const svg = graficoDeRequisicoes([
      comRequisicoes(0),
      comRequisicoes(1, { errosCliente: 2, errosServidor: 3 }),
      ponto(2),
    ]);

    expect(svg.match(/<g><title>/g)).toHaveLength(3);
    expect(svg).toContain('fill="#7c3aed"');
    expect(svg).toContain('fill="#f59e0b"');
    expect(svg).toContain('fill="#dc2626"');
    expect(svg).toContain('10 requisições, 2 erros 4xx, 3 erros 5xx');
  });

  it('nao desenha segmento para o que for zero', () => {
    const svg = graficoDeRequisicoes([comRequisicoes(0, { errosCliente: 10 })]);

    expect(svg.match(/<rect /g)).toHaveLength(1);
    expect(svg).toContain('fill="#f59e0b"');
  });

  it('usa horario de Brasilia nos rotulos do eixo', () => {
    const svg = graficoDeRequisicoes(
      Array.from({ length: 12 }, (_, indice) => comRequisicoes(indice)),
    );

    expect(svg).toContain('>12:00</text>');
  });
});

describe('graficoDeLatencia', () => {
  it('mostra mensagem quando nao ha requisicoes', () => {
    expect(graficoDeLatencia([ponto(0)])).toContain(
      'Sem requisições neste período',
    );
  });

  it('liga os pontos com media e p95', () => {
    const svg = graficoDeLatencia([
      comRequisicoes(0),
      comRequisicoes(1),
      comRequisicoes(2),
    ]);

    expect(svg.match(/<polyline /g)).toHaveLength(2);
    expect(svg).toContain('stroke="#dc2626"');
    expect(svg).toContain('stroke="#7c3aed"');
    expect(svg).toContain('média 4 ms');
  });

  it('interrompe a linha nos periodos sem requisicao', () => {
    const svg = graficoDeLatencia([
      comRequisicoes(0),
      comRequisicoes(1),
      ponto(2),
      comRequisicoes(3),
    ]);

    expect(svg.match(/<polyline /g)).toHaveLength(2);
    expect(svg.match(/<circle /g)).toHaveLength(2);
  });

  it('desenha um ponto isolado como circulo', () => {
    const svg = graficoDeLatencia([ponto(0), comRequisicoes(1), ponto(2)]);

    expect(svg).not.toContain('<polyline');
    expect(svg.match(/<circle /g)).toHaveLength(2);
  });
});

describe('renderizarPaginaStatus', () => {
  it('gera um documento HTML em portugues que se atualiza sozinho', () => {
    const html = renderizarPaginaStatus(dados());

    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('<html lang="pt-BR">');
    expect(html).toContain('<title>CR Digital - Status da API</title>');
    expect(html).toContain('<meta http-equiv="refresh" content="30" />');
  });

  it('mostra o estado geral e o motivo', () => {
    const html = renderizarPaginaStatus(dados());

    expect(html).toContain('class="cartao estado operacional"');
    expect(html).toContain('<strong>Operacional</strong>');
    expect(html).toContain('respondendo normalmente');
  });

  it.each([
    ['instavel', 'Instável'],
    ['fora', 'Fora do ar'],
  ] as const)('traduz o estado %s', (geral, rotulo) => {
    const html = renderizarPaginaStatus(dados({ geral, motivo: 'x' }));

    expect(html).toContain(`class="cartao estado ${geral}"`);
    expect(html).toContain(`<strong>${rotulo}</strong>`);
  });

  it('mostra os indicadores do periodo', () => {
    const html = renderizarPaginaStatus(dados());

    expect(html).toContain('<strong>No ar</strong>');
    expect(html).toContain('resposta em 2,3 ms');
    expect(html).toContain('<strong>120</strong>');
    expect(html).toContain('1,7% das requisições');
    expect(html).toContain('<strong>25 ms</strong>');
    expect(html).toContain('média 4,2 ms');
    expect(html).toContain('<strong>3 h 12 min</strong>');
    expect(html).toContain('1.234 consultas SQL');
  });

  it('mostra banco fora do ar', () => {
    const html = renderizarPaginaStatus(
      dados({ banco: { disponivel: false, latenciaMs: 5 } }),
    );

    expect(html).toContain('<strong>Fora do ar</strong><small>');
  });

  it('traz as abas de periodo e marca a ativa', () => {
    const html = renderizarPaginaStatus(dados({ janela: JANELAS[1] }));

    expect(html).toContain('<a href="/status?janela=1h">Última hora</a>');
    expect(html).toContain(
      '<a href="/status?janela=6h" class="ativa">6 horas</a>',
    );
    expect(html).toContain('<a href="/status?janela=24h">24 horas</a>');
  });

  it('traz os dois graficos e os links de navegacao', () => {
    const html = renderizarPaginaStatus(dados());

    expect(html.match(/<svg /g)).toHaveLength(2);
    expect(html).toContain('<h2>Requisições</h2>');
    expect(html).toContain('<h2>Tempo de resposta</h2>');
    expect(html).toContain('<a href="/">Início</a>');
    expect(html).toContain('<a href="/docs">Documentação</a>');
  });

  it('avisa que o historico recomeca quando a API reinicia', () => {
    const html = renderizarPaginaStatus(dados());

    expect(html).toContain('recomeça quando o serviço reinicia');
    expect(html).toContain('Horários de Brasília');
  });

  it('nao depende de script nem de recurso externo', () => {
    const html = renderizarPaginaStatus(dados());

    expect(html).not.toContain('<script');
    expect(html).not.toMatch(/(src|href)="https?:/);
  });

  it('escapa o motivo exibido', () => {
    const html = renderizarPaginaStatus(dados({ motivo: '<img src=x>' }));

    expect(html).toContain('&lt;img src=x&gt;');
    expect(html).not.toContain('<img');
  });
});
