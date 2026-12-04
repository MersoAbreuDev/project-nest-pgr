import {
  consultasDaRequisicao,
  contextoAtual,
  criarContexto,
  executarComContexto,
  registrarConsulta,
} from './contexto-requisicao';

describe('contexto da requisicao', () => {
  it('nasce zerado e com o request id informado', () => {
    expect(criarContexto('abc')).toEqual({
      requestId: 'abc',
      consultas: 0,
      tempoBancoMs: 0,
    });
  });

  it('fora de uma requisicao nao ha contexto e o registro e ignorado', () => {
    expect(contextoAtual()).toBeUndefined();
    expect(consultasDaRequisicao()).toBe(0);

    expect(() => registrarConsulta(5)).not.toThrow();
  });

  it('acumula consultas e tempo de banco dentro do contexto', () => {
    const contexto = criarContexto('abc');

    executarComContexto(contexto, () => {
      registrarConsulta(2.5);
      registrarConsulta(1.5);
      expect(consultasDaRequisicao()).toBe(2);
    });

    expect(contexto.consultas).toBe(2);
    expect(contexto.tempoBancoMs).toBe(4);
  });

  it('mantem o contexto atraves de chamadas assincronas', async () => {
    const contexto = criarContexto('assincrono');

    const lido = await executarComContexto(contexto, async () => {
      await new Promise((resolver) => setTimeout(resolver, 1));
      registrarConsulta(1);
      return contextoAtual();
    });

    expect(lido).toBe(contexto);
    expect(contexto.consultas).toBe(1);
  });

  it('isola requisicoes concorrentes', async () => {
    const a = criarContexto('a');
    const b = criarContexto('b');

    await Promise.all([
      executarComContexto(a, async () => {
        registrarConsulta(1);
        await new Promise((resolver) => setTimeout(resolver, 2));
        registrarConsulta(1);
      }),
      executarComContexto(b, async () => {
        await new Promise((resolver) => setTimeout(resolver, 1));
        registrarConsulta(1);
      }),
    ]);

    expect(a.consultas).toBe(2);
    expect(b.consultas).toBe(1);
  });
});
