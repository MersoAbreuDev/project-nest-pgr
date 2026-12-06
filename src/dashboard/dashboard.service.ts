import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { consultasDaRequisicao } from '../observabilidade/contexto-requisicao';
import { DashboardRepository } from './dashboard.repository';
import { paraSnapshots } from './dashboard.mapper';
import { RespostaDashboard } from './dashboard.types';
import { interpretarJanelaDias } from './filtro-dias';
import { interpretarPlantaIdDoCaminho } from './filtro-planta-id';

function plantaNaoEncontrada(): NotFoundException {
  return new NotFoundException({ erro: 'Planta não encontrada' });
}

@Injectable()
export class DashboardService {
  constructor(private readonly repository: DashboardRepository) {}

  async obter(
    caminho: string,
    diasBruto?: unknown,
  ): Promise<RespostaDashboard> {
    const inicio = performance.now();

    const filtro = interpretarPlantaIdDoCaminho(caminho);
    if (filtro.tipo === 'invalido') {
      throw new BadRequestException({ erro: 'ID de planta inválido' });
    }
    if (filtro.tipo === 'fora_do_intervalo') {
      throw plantaNaoEncontrada();
    }

    const limite = interpretarJanelaDias(diasBruto);
    const planta = await this.repository.buscarPlanta(filtro.plantaId);
    if (planta === undefined) {
      throw plantaNaoEncontrada();
    }

    const linhas = await this.repository.listarSnapshots(
      filtro.plantaId,
      limite,
    );

    return {
      planta: { id: planta.id, nome: planta.nome, codigo: planta.codigo },
      tempo_ms: Math.round(performance.now() - inicio),
      consultas_sql: consultasDaRequisicao(),
      snapshots: paraSnapshots(linhas),
    };
  }
}
