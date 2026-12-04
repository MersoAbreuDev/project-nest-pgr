import { interpretarFiltroStatus } from './filtro-status';

describe('interpretarFiltroStatus', () => {
  it.each([undefined, null, '', '   ', '\t\n'])(
    'trata %j como filtro ausente',
    (valor) => {
      expect(interpretarFiltroStatus(valor)).toEqual({ tipo: 'ausente' });
    },
  );

  it.each([
    ['ABERTO', 'ABERTO'],
    ['aberto', 'ABERTO'],
    ['  em_tratativa  ', 'EM_TRATATIVA'],
    ['Em_Analise', 'EM_ANALISE'],
    ['CONCLUIDO', 'CONCLUIDO'],
    ['status_2', 'STATUS_2'],
    ['123', '123'],
    ['_', '_'],
  ])('aceita %j como %s', (valor, esperado) => {
    expect(interpretarFiltroStatus(valor)).toEqual({
      tipo: 'valido',
      status: esperado,
    });
  });

  it.each([
    'A-B',
    "A' OR 1=1--",
    'ABERTO;DROP TABLE piap',
    'EM ANALISE',
    'ABERTO,CONCLUIDO',
    ',',
    'AN\u00c1LISE',
    'STRA\u00dfE',
    '\u0131\u0131',
    'ABERTO\nCONCLUIDO',
    '%',
  ])('rejeita %j', (valor) => {
    expect(interpretarFiltroStatus(valor)).toEqual({ tipo: 'invalido' });
  });

  it('rejeita parametro repetido, que chega como lista', () => {
    expect(interpretarFiltroStatus(['ABERTO', 'CONCLUIDO'])).toEqual({
      tipo: 'invalido',
    });
  });

  it.each([42, true, { a: 'b' }])(
    'rejeita valor que nao e texto: %j',
    (valor) => {
      expect(interpretarFiltroStatus(valor)).toEqual({ tipo: 'invalido' });
    },
  );

  it('converte o s longo em S, como o legado, mas nao o i sem ponto', () => {
    expect(interpretarFiltroStatus('\u017fTATUS')).toEqual({
      tipo: 'valido',
      status: 'STATUS',
    });
    expect(interpretarFiltroStatus('EM_ANAL\u0131SE')).toEqual({
      tipo: 'invalido',
    });
  });
});
