import { interpretarFiltroPlanta } from './filtro-planta';

describe('interpretarFiltroPlanta', () => {
  it.each([undefined, null, '', '   ', '\t\n', 7, {}])(
    'trata %p como filtro ausente',
    (valor) => {
      expect(interpretarFiltroPlanta(valor)).toEqual({ tipo: 'ausente' });
    },
  );

  it.each([
    ['1', 1],
    ['  3  ', 3],
    ['007', 7],
    ['0', 0],
    ['2147483647', 2147483647],
  ])('aceita %j como %d', (valor, plantaId) => {
    expect(interpretarFiltroPlanta(valor)).toEqual({
      tipo: 'valido',
      plantaId,
    });
  });

  it.each(['2147483648', '99999999999', '99999999999999999999999'])(
    'reconhece %s como acima do maior id possivel',
    (valor) => {
      expect(interpretarFiltroPlanta(valor)).toEqual({
        tipo: 'fora_do_intervalo',
      });
    },
  );

  it.each(['abc', '-1', '1.5', '+1', '1 OR 1=1', '1;DROP', '\uff11', '0x10'])(
    'rejeita %j devolvendo o valor como recebido',
    (valor) => {
      expect(interpretarFiltroPlanta(valor)).toEqual({
        tipo: 'invalido',
        valorRecebido: valor,
      });
    },
  );

  it('preserva os espacos do valor recebido ao rejeitar', () => {
    expect(interpretarFiltroPlanta('  x ')).toEqual({
      tipo: 'invalido',
      valorRecebido: '  x ',
    });
  });

  it('une parametros repetidos com virgula e rejeita', () => {
    expect(interpretarFiltroPlanta(['1', '2'])).toEqual({
      tipo: 'invalido',
      valorRecebido: '1,2',
    });
  });
});
