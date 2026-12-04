import { BadRequestException } from '@nestjs/common';
import {
  criarContexto,
  executarComContexto,
  registrarConsulta,
} from '../observabilidade/contexto-requisicao';
import { ReunioesRepository } from './reunioes.repository';
import { ReunioesService } from './reunioes.service';
import { ReuniaoRow } from './reunioes.types';

function reuniao(id: string): ReuniaoRow {
  return {
    id,
    planta_id: 2,
    planta_nome: 'Unidade Industrial Beta (PL-02)',
    nivel: 'N4',
    data_reuniao: '2026-02-13',
    dia_semana: 'sexta-feira',
    inicio: '2026-02-13 15:00:00',
    fim: '2026-02-13 15:45:00',
    status: 'CONCLUIDA',
    campo_timer_segundos: 953,
    resumo_texto: 'Resumo',
    total_participantes: 4,
    total_presentes: 3,
    total_piaps: 1,
    total_planos_abertos: 2,
  };
}

function criarService(linhas: ReuniaoRow[] = [reuniao('1')]) {
  const listar = jest.fn().mockImplementation(() => {
    registrarConsulta(1);
    return Promise.resolve(linhas);
  });
  const service = new ReunioesService({
    listar,
  } as unknown as ReunioesRepository);
  return { service, listar };
}

function erroDe(promessa: Promise<unknown>): Promise<BadRequestException> {
  return promessa.then(
    () => {
      throw new Error('deveria ter rejeitado');
    },
    (erro: BadRequestException) => erro,
  );
}

describe('ReunioesService', () => {
  it('monta a listagem com total, tempo e itens convertidos', async () => {
    const { service } = criarService([reuniao('1'), reuniao('2')]);

    const resultado = await service.listar();

    expect(resultado.total).toBe(2);
    expect(resultado.itens.map((item) => item.id)).toEqual([1, 2]);
    expect(resultado.tempo_ms).toEqual(expect.any(Number));
  });

  it('usa o limite padrao de 12 reunioes', async () => {
    const { service, listar } = criarService();

    await service.listar();

    expect(listar).toHaveBeenCalledWith(
      { plantaId: undefined, nivel: undefined, turno: undefined },
      12,
    );
  });

  it('interpreta os tres filtros antes de consultar', async () => {
    const { service, listar } = criarService();

    await service.listar(' 7 ', ' n3 ', 'noite');

    expect(listar).toHaveBeenCalledWith(
      { plantaId: 7, nivel: 'N3', turno: 'NOITE' },
      12,
    );
  });

  it('ignora turno desconhecido sem erro', async () => {
    const { service, listar } = criarService();

    await service.listar(undefined, undefined, 'zzz');

    expect(listar).toHaveBeenCalledWith(
      { plantaId: undefined, nivel: undefined, turno: undefined },
      12,
    );
  });

  it('rejeita plantaId invalido com o valor recebido', async () => {
    const { service, listar } = criarService();

    const erro = await erroDe(service.listar('abc'));

    expect(erro).toBeInstanceOf(BadRequestException);
    expect(erro.getResponse()).toEqual({
      erro: 'plantaId inválido',
      valor_recebido: 'abc',
    });
    expect(listar).not.toHaveBeenCalled();
  });

  it('rejeita plantaId repetido', async () => {
    const { service } = criarService();

    const erro = await erroDe(service.listar(['1', '2']));

    expect(erro.getResponse()).toEqual({
      erro: 'plantaId inválido',
      valor_recebido: '1,2',
    });
  });

  it('rejeita nivel invalido listando os valores aceitos', async () => {
    const { service, listar } = criarService();

    const erro = await erroDe(service.listar(undefined, 'N9'));

    expect(erro.getResponse()).toEqual({
      erro: 'nivel inválido',
      valores_aceitos: ['N1', 'N2', 'N3', 'N4', 'N5'],
    });
    expect(listar).not.toHaveBeenCalled();
  });

  it('rejeita nivel repetido', async () => {
    const { service } = criarService();

    const erro = await erroDe(service.listar(undefined, ['N1', 'N2']));

    expect(erro.getResponse()).toMatchObject({ erro: 'nivel inválido' });
  });

  it('valida plantaId antes de nivel', async () => {
    const { service } = criarService();

    const erro = await erroDe(service.listar('x', 'y'));

    expect(erro.getResponse()).toMatchObject({ erro: 'plantaId inválido' });
  });

  it('plantaId acima do maior id possivel devolve lista vazia sem consultar', async () => {
    const { service, listar } = criarService();

    const resultado = await service.listar('99999999999');

    expect(resultado).toMatchObject({ total: 0, itens: [] });
    expect(listar).not.toHaveBeenCalled();
  });

  it('plantaId acima do maior id ainda valida o nivel', async () => {
    const { service } = criarService();

    const erro = await erroDe(service.listar('99999999999', 'N9'));

    expect(erro.getResponse()).toMatchObject({ erro: 'nivel inválido' });
  });

  it('informa as consultas medidas na requisicao', async () => {
    const { service } = criarService();

    const resultado = await executarComContexto(criarContexto('req-1'), () =>
      service.listar(),
    );

    expect(resultado.consultas_sql).toBe(1);
  });
});
