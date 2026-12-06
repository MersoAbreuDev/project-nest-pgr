import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  criarContexto,
  executarComContexto,
  registrarConsulta,
} from '../observabilidade/contexto-requisicao';
import { DashboardRepository } from './dashboard.repository';
import { DashboardService } from './dashboard.service';
import { SnapshotMedicaoRow } from './dashboard.types';

const PLANTA = { id: 2, nome: 'Beta', codigo: 'PL-02' };

function linha(snapshotId: string): SnapshotMedicaoRow {
  return {
    snapshot_id: snapshotId,
    planta_id: 2,
    periodo: '2026-12-31',
    delay: 1,
    speed_loss: 2,
    waste: 3,
    oee: 80,
    kpi_json: { tendencia: 'MELHORA' },
    recalculado: false,
    medicao_id: null,
    indicador_id: null,
    indicador_encontrado_id: null,
    indicador_nome: null,
    indicador_unidade: null,
    indicador_meta: null,
    limite_verde: null,
    limite_amarelo: null,
    real: null,
    acumulado: null,
    override_valor: null,
    origem: null,
    meta_id: null,
    meta_valor: null,
    meta_tipo_periodo: null,
  };
}

function criarService(
  planta: typeof PLANTA | null = PLANTA,
  linhas: SnapshotMedicaoRow[] = [linha('1')],
) {
  const buscarPlanta = jest.fn().mockImplementation(() => {
    registrarConsulta(1);
    return Promise.resolve(planta ?? undefined);
  });
  const listarSnapshots = jest.fn().mockImplementation(() => {
    registrarConsulta(1);
    return Promise.resolve(linhas);
  });
  const service = new DashboardService({
    buscarPlanta,
    listarSnapshots,
  } as unknown as DashboardRepository);
  return { service, buscarPlanta, listarSnapshots };
}

async function erroDe<T extends Error>(promessa: Promise<unknown>): Promise<T> {
  try {
    await promessa;
  } catch (erro) {
    return erro as T;
  }
  throw new Error('deveria ter rejeitado');
}

describe('DashboardService', () => {
  it('monta a resposta com a planta, o tempo e os snapshots', async () => {
    const { service } = criarService(PLANTA, [linha('2'), linha('1')]);

    const resposta = await service.obter('/api/dashboard/2');

    expect(resposta.planta).toEqual(PLANTA);
    expect(resposta.snapshots.map((s) => s.id)).toEqual([2, 1]);
    expect(resposta.tempo_ms).toEqual(expect.any(Number));
    expect(Object.keys(resposta)).toEqual([
      'planta',
      'tempo_ms',
      'consultas_sql',
      'snapshots',
    ]);
  });

  it('usa o limite padrao de 10 snapshots', async () => {
    const { service, listarSnapshots } = criarService();

    await service.obter('/api/dashboard/2');

    expect(listarSnapshots).toHaveBeenCalledWith(2, 10);
  });

  it('usa a janela de dias informada', async () => {
    const { service, listarSnapshots } = criarService();

    await service.obter('/api/dashboard/2', '5');

    expect(listarSnapshots).toHaveBeenCalledWith(2, 5);
  });

  it('ignora a janela de dias invalida', async () => {
    const { service, listarSnapshots } = criarService();

    await service.obter('/api/dashboard/2', '99');

    expect(listarSnapshots).toHaveBeenCalledWith(2, 10);
  });

  it('devolve snapshots vazios quando a planta nao tem snapshots', async () => {
    const { service } = criarService(PLANTA, []);

    const resposta = await service.obter('/api/dashboard/2');

    expect(resposta.snapshots).toEqual([]);
  });

  it('rejeita o id invalido sem consultar o banco', async () => {
    const { service, buscarPlanta } = criarService();

    const erro = await erroDe<BadRequestException>(
      service.obter('/api/dashboard/abc'),
    );

    expect(erro).toBeInstanceOf(BadRequestException);
    expect(erro.getResponse()).toEqual({ erro: 'ID de planta inválido' });
    expect(buscarPlanta).not.toHaveBeenCalled();
  });

  it('responde planta nao encontrada quando ela nao existe', async () => {
    const { service, listarSnapshots } = criarService(null);

    const erro = await erroDe<NotFoundException>(
      service.obter('/api/dashboard/13'),
    );

    expect(erro).toBeInstanceOf(NotFoundException);
    expect(erro.getResponse()).toEqual({ erro: 'Planta não encontrada' });
    expect(listarSnapshots).not.toHaveBeenCalled();
  });

  it('id acima do maior possivel responde planta nao encontrada sem consultar', async () => {
    const { service, buscarPlanta } = criarService();

    const erro = await erroDe<NotFoundException>(
      service.obter('/api/dashboard/99999999999'),
    );

    expect(erro.getResponse()).toEqual({ erro: 'Planta não encontrada' });
    expect(buscarPlanta).not.toHaveBeenCalled();
  });

  it('informa as consultas medidas na requisicao', async () => {
    const { service } = criarService();

    const resposta = await executarComContexto(criarContexto('req-1'), () =>
      service.obter('/api/dashboard/2'),
    );

    expect(resposta.consultas_sql).toBe(2);
  });
});
