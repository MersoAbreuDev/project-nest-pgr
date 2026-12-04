import { BadRequestException, Injectable } from '@nestjs/common';
import { consultasDaRequisicao } from '../observabilidade/contexto-requisicao';
import { interpretarFiltroStatus } from './filtro-status';
import { interpretarFiltroTop3 } from './filtro-top3';
import {
  agruparPorPiap,
  paraComentarioDoPiap,
  paraEscalonamentoDoPiap,
  paraPiapItem,
} from './piap.mapper';
import {
  LIMITE_COMENTARIOS_POR_PIAP,
  LIMITE_PADRAO_PIAPS,
} from './piaps.constants';
import { PiapsRepository } from './piaps.repository';
import { FiltrosPiaps, ListagemPiaps } from './piaps.types';

@Injectable()
export class PiapsService {
  constructor(private readonly repository: PiapsRepository) {}

  async listar(
    statusBruto: unknown,
    top3Bruto: unknown,
  ): Promise<ListagemPiaps> {
    const inicio = performance.now();
    const filtros = this.interpretarFiltros(statusBruto, top3Bruto);

    const piaps = await this.repository.listar(filtros, LIMITE_PADRAO_PIAPS);
    const ids = piaps.map((piap) => piap.id);

    const escalonamentos =
      ids.length > 0 ? await this.repository.listarEscalonamentos(ids) : [];
    const comentarios =
      ids.length > 0
        ? await this.repository.listarComentarios(
            ids,
            LIMITE_COMENTARIOS_POR_PIAP,
          )
        : [];

    const escalonamentosPorPiap = agruparPorPiap(
      escalonamentos,
      paraEscalonamentoDoPiap,
    );
    const comentariosPorPiap = agruparPorPiap(
      comentarios,
      paraComentarioDoPiap,
    );

    const itens = piaps.map((piap) =>
      paraPiapItem(
        piap,
        escalonamentosPorPiap.get(piap.id) ?? [],
        comentariosPorPiap.get(piap.id) ?? [],
      ),
    );

    return {
      total: itens.length,
      tempo_ms: Math.round(performance.now() - inicio),
      consultas_sql: consultasDaRequisicao(),
      itens,
    };
  }

  private interpretarFiltros(
    statusBruto: unknown,
    top3Bruto: unknown,
  ): FiltrosPiaps {
    const status = interpretarFiltroStatus(statusBruto);
    if (status.tipo === 'invalido') {
      throw new BadRequestException({ erro: 'Filtro de status inválido' });
    }
    return {
      status: status.tipo === 'valido' ? status.status : undefined,
      top3: interpretarFiltroTop3(top3Bruto),
    };
  }
}
