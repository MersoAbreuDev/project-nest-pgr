import { BadRequestException } from '@nestjs/common';
import {
  criarContexto,
  executarComContexto,
  registrarConsulta,
} from '../observabilidade/contexto-requisicao';
import { EscalonamentosRepository } from './escalonamentos.repository';
import { EscalonamentosService } from './escalonamentos.service';
import { EscalonamentoRow } from './escalonamentos.types';

const LINHA: EscalonamentoRow = {
  id: '1',
  piap_id: '1',
  nivel_origem: 'N4',
  nivel_destino: 'N5',
  campo_escalonado_id: null,
  motivo: 'Subida',
  criado_em: '2026-10-22 09:00:00',
  anterior_id: null,
  anterior_nivel_origem: null,
  anterior_nivel_destino: null,
  piap_encontrado_id: '1',
  piap_problema: 'Desvio',
  piap_status: 'ABERTO',
  piap_planta_id: 5,
};

function criarService(rows: EscalonamentoRow[] = [LINHA]) {
  const listar = jest.fn().mockImplementation(async () => {
    registrarConsulta(2);
    return rows;
  });
  const service = new EscalonamentosService({
    listar,
  } as unknown as EscalonamentosRepository);
  return { service, listar };
}

async function erroDe(
  promessa: Promise<unknown>,
): Promise<BadRequestException> {
  try {
    await promessa;
  } catch (erro) {
    return erro as BadRequestException;
  }
  throw new Error('era esperado um erro');
}

describe('EscalonamentosService', () => {
  it('monta o contrato com total, tempo, consultas e itens', async () => {
    const { service } = criarService();

    const resultado = await executarComContexto(criarContexto('teste'), () =>
      service.listar(undefined, undefined),
    );

    expect(resultado.total).toBe(1);
    expect(resultado.consultas_sql).toBe(1);
    expect(resultado.tempo_ms).toEqual(expect.any(Number));
    expect(resultado.tempo_ms).toBeGreaterThanOrEqual(0);
    expect(resultado.itens).toHaveLength(1);
    expect(resultado.itens[0]).toMatchObject({
      id: 1,
      piap_id: 1,
      piap_resumo: { problema: 'Desvio', status: 'ABERTO', planta_id: 5 },
    });
  });

  it('consultas_sql e zero quando nao ha requisicao em andamento', async () => {
    const { service } = criarService();

    const resultado = await service.listar(undefined, undefined);

    expect(resultado.consultas_sql).toBe(0);
  });

  it('total acompanha a quantidade de itens', async () => {
    const { service } = criarService([LINHA, { ...LINHA, id: '2' }]);

    const resultado = await service.listar(undefined, undefined);

    expect(resultado.total).toBe(2);
    expect(resultado.itens.map((item) => item.id)).toEqual([1, 2]);
  });

  it('lista vazia devolve total zero', async () => {
    const { service } = criarService([]);

    await expect(service.listar(undefined, undefined)).resolves.toMatchObject({
      total: 0,
      itens: [],
    });
  });

  it('usa o limite padrao de 15 itens', async () => {
    const { service, listar } = criarService();

    await service.listar(undefined, undefined);

    expect(listar).toHaveBeenCalledWith(
      { nivelOrigem: undefined, nivelDestino: undefined },
      15,
    );
  });

  it('normaliza e repassa os filtros ao repository', async () => {
    const { service, listar } = criarService();

    await service.listar(' n3 ', 'N4');

    expect(listar).toHaveBeenCalledWith(
      { nivelOrigem: 'N3', nivelDestino: 'N4' },
      15,
    );
  });

  it('ignora filtros em branco', async () => {
    const { service, listar } = criarService();

    await service.listar('   ', '');

    expect(listar).toHaveBeenCalledWith(
      { nivelOrigem: undefined, nivelDestino: undefined },
      15,
    );
  });

  it('rejeita nivelOrigem invalido com 400 e mensagem do legado', async () => {
    const { service, listar } = criarService();

    const erro = await erroDe(service.listar('N9', undefined));

    expect(erro).toBeInstanceOf(BadRequestException);
    expect(erro.getStatus()).toBe(400);
    expect(erro.getResponse()).toEqual({ erro: 'nivelOrigem inválido' });
    expect(listar).not.toHaveBeenCalled();
  });

  it('rejeita nivelDestino invalido com 400 e mensagem do legado', async () => {
    const { service, listar } = criarService();

    const erro = await erroDe(service.listar('N1', 'X'));

    expect(erro.getResponse()).toEqual({ erro: 'nivelDestino inválido' });
    expect(listar).not.toHaveBeenCalled();
  });

  it('valida a origem antes do destino', async () => {
    const { service } = criarService();

    const erro = await erroDe(service.listar('N9', 'N8'));

    expect(erro.getResponse()).toEqual({ erro: 'nivelOrigem inválido' });
  });

  it('rejeita parametro repetido (lista) como invalido', async () => {
    const { service } = criarService();

    const erro = await erroDe(service.listar(['N1', 'N2'], undefined));

    expect(erro.getResponse()).toEqual({ erro: 'nivelOrigem inválido' });
  });

  it('propaga a falha do repository', async () => {
    const listar = jest.fn().mockRejectedValue(new Error('banco caiu'));
    const service = new EscalonamentosService({
      listar,
    } as unknown as EscalonamentosRepository);

    await expect(service.listar(undefined, undefined)).rejects.toThrow(
      'banco caiu',
    );
  });
});
