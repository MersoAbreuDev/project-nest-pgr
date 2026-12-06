import { BadRequestException, NotFoundException } from '@nestjs/common';
import { resumoRow } from '../../test/support/resumo-reuniao-linhas';
import {
  criarContexto,
  executarComContexto,
  registrarConsulta,
} from '../observabilidade/contexto-requisicao';
import { ResumoReuniaoRepository } from './resumo-reuniao.repository';
import { ResumoReuniaoService } from './resumo-reuniao.service';
import { ResumoRow } from './resumo-reuniao.types';

function criarService(resumo: ResumoRow | null = resumoRow()) {
  const buscar = jest.fn().mockImplementation(() => {
    registrarConsulta(1);
    return Promise.resolve(resumo ?? undefined);
  });
  const service = new ResumoReuniaoService({
    buscar,
  } as unknown as ResumoReuniaoRepository);
  return { service, buscar };
}

async function erroDe<T extends Error>(promessa: Promise<unknown>): Promise<T> {
  try {
    await promessa;
  } catch (erro) {
    return erro as T;
  }
  throw new Error('deveria ter rejeitado');
}

describe('ResumoReuniaoService', () => {
  it('monta o resumo e informa as consultas medidas na requisicao', async () => {
    const { service } = criarService();

    const resposta = await executarComContexto(criarContexto('req-1'), () =>
      service.obter('/api/reunioes/5/resumo'),
    );

    expect(resposta.reuniao.id).toBe(5);
    expect(resposta.consultas_sql).toBe(1);
    expect(resposta.tempo_ms).toEqual(expect.any(Number));
    expect(resposta.tempo_total_pilares_segundos).toBe(180);
  });

  it('busca com o id lido do caminho', async () => {
    const { service, buscar } = criarService();

    await service.obter('/api/reunioes/005/resumo/');

    expect(buscar).toHaveBeenCalledWith('5');
  });

  it('id invalido responde 400 sem consultar o banco', async () => {
    const { service, buscar } = criarService();

    const erro = await erroDe<BadRequestException>(
      service.obter('/api/reunioes/abc/resumo'),
    );

    expect(erro).toBeInstanceOf(BadRequestException);
    expect(erro.getResponse()).toEqual({ erro: 'ID de reunião inválido' });
    expect(buscar).not.toHaveBeenCalled();
  });

  it('id acima do maior bigint responde 404 sem consultar o banco', async () => {
    const { service, buscar } = criarService();

    const erro = await erroDe<NotFoundException>(
      service.obter('/api/reunioes/9223372036854775808/resumo'),
    );

    expect(erro.getResponse()).toEqual({ erro: 'Reunião não encontrada' });
    expect(buscar).not.toHaveBeenCalled();
  });

  it('caminho que nao termina em resumo responde 404 de rota, sem consultar o banco', async () => {
    const { service, buscar } = criarService();

    const erro = await erroDe<NotFoundException>(
      service.obter('/api/reunioes/5'),
    );

    expect(erro).toBeInstanceOf(NotFoundException);
    expect(erro.getResponse()).toMatchObject({ message: 'Not Found' });
    expect(buscar).not.toHaveBeenCalled();
  });

  it('reuniao inexistente responde 404', async () => {
    const { service } = criarService(null);

    const erro = await erroDe<NotFoundException>(
      service.obter('/api/reunioes/5/resumo'),
    );

    expect(erro.getResponse()).toEqual({ erro: 'Reunião não encontrada' });
  });

  it('propaga falha do banco sem tratar', async () => {
    const { service, buscar } = criarService();
    buscar.mockRejectedValue(new Error('falha'));

    await expect(service.obter('/api/reunioes/5/resumo')).rejects.toThrow(
      'falha',
    );
  });
});
