import {
  HistoricoStatus,
  MINUTO_MS,
  MINUTOS_GUARDADOS,
} from './historico-status';

const AGORA = Date.UTC(2026, 11, 6, 15, 30, 0);

describe('HistoricoStatus', () => {
  let historico: HistoricoStatus;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(AGORA);
    historico = new HistoricoStatus();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('guarda o momento em que comecou a medir', () => {
    expect(historico.iniciadoEm).toBe(AGORA);
  });

  it('sem requisicoes devolve resumo zerado e latencias nulas', () => {
    expect(historico.resumo(60)).toEqual({
      requisicoes: 0,
      errosCliente: 0,
      errosServidor: 0,
      taxaErroServidor: 0,
      mediaMs: null,
      p95Ms: null,
      maxMs: null,
    });
  });

  it('separa sucesso, erro de cliente (4xx) e erro de servidor (5xx)', () => {
    historico.registrar({ status: 200, duracaoMs: 10 });
    historico.registrar({ status: 304, duracaoMs: 10 });
    historico.registrar({ status: 404, duracaoMs: 10 });
    historico.registrar({ status: 500, duracaoMs: 10 });

    const resumo = historico.resumo(60);

    expect(resumo.requisicoes).toBe(4);
    expect(resumo.errosCliente).toBe(1);
    expect(resumo.errosServidor).toBe(1);
    expect(resumo.taxaErroServidor).toBe(0.25);
  });

  it('calcula media e maxima exatas', () => {
    historico.registrar({ status: 200, duracaoMs: 10 });
    historico.registrar({ status: 200, duracaoMs: 30 });

    const resumo = historico.resumo(60);

    expect(resumo.mediaMs).toBe(20);
    expect(resumo.maxMs).toBe(30);
  });

  it('estima o p95 pela faixa de tempo, limitado pela maxima observada', () => {
    for (let i = 0; i < 19; i++) {
      historico.registrar({ status: 200, duracaoMs: 3 });
    }
    historico.registrar({ status: 200, duracaoMs: 80 });

    expect(historico.resumo(60).p95Ms).toBe(5);

    historico.registrar({ status: 200, duracaoMs: 80 });
    historico.registrar({ status: 200, duracaoMs: 80 });

    expect(historico.resumo(60).p95Ms).toBe(80);
  });

  it('usa a maxima observada quando passa da maior faixa', () => {
    historico.registrar({ status: 200, duracaoMs: 9000 });

    expect(historico.resumo(60).p95Ms).toBe(9000);
  });

  it('agrupa por minuto e deixa vazios os minutos sem requisicao', () => {
    historico.registrar({ status: 200, duracaoMs: 10 });
    jest.setSystemTime(AGORA + 2 * MINUTO_MS);
    historico.registrar({ status: 500, duracaoMs: 40 });

    const serie = historico.serie(3, 1);

    expect(serie).toHaveLength(3);
    expect(serie.map((ponto) => ponto.requisicoes)).toEqual([1, 0, 1]);
    expect(serie[0].inicio).toBe(AGORA);
    expect(serie[1]).toMatchObject({
      mediaMs: null,
      p95Ms: null,
      maxMs: null,
    });
    expect(serie[2].errosServidor).toBe(1);
  });

  it('agrupa varios minutos em um ponto quando a janela e maior', () => {
    historico.registrar({ status: 200, duracaoMs: 10 });
    jest.setSystemTime(AGORA + MINUTO_MS);
    historico.registrar({ status: 404, duracaoMs: 20 });
    jest.setSystemTime(AGORA + 4 * MINUTO_MS);

    const serie = historico.serie(5, 5);

    expect(serie).toHaveLength(1);
    expect(serie[0]).toMatchObject({
      requisicoes: 2,
      errosCliente: 1,
      mediaMs: 15,
      maxMs: 20,
    });
  });

  it('o resumo considera apenas a janela pedida', () => {
    historico.registrar({ status: 200, duracaoMs: 10 });
    jest.setSystemTime(AGORA + 10 * MINUTO_MS);

    expect(historico.resumo(5).requisicoes).toBe(0);
    expect(historico.resumo(11).requisicoes).toBe(1);
  });

  it('descarta o que passou do periodo guardado', () => {
    historico.registrar({ status: 200, duracaoMs: 10 });
    jest.setSystemTime(AGORA + MINUTOS_GUARDADOS * MINUTO_MS);
    historico.registrar({ status: 200, duracaoMs: 10 });

    expect(historico.resumo(MINUTOS_GUARDADOS + 10).requisicoes).toBe(1);
  });
});
