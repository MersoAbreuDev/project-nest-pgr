import { BadRequestException, Injectable } from '@nestjs/common';
import { NIVEIS_HIERARQUICOS } from '../escalonamentos/escalonamentos.types';
import { interpretarFiltroNivel } from '../escalonamentos/filtro-nivel';
import { textoDoParametro } from '../common/texto/parametro-texto';
import { consultasDaRequisicao } from '../observabilidade/contexto-requisicao';
import { interpretarFiltroPlanta } from './filtro-planta';
import { interpretarFiltroTurno } from './filtro-turno';
import { paraReuniaoItem } from './reuniao.mapper';
import { LIMITE_PADRAO_REUNIOES } from './reunioes.constants';
import { ReunioesRepository } from './reunioes.repository';
import { FiltrosReunioes, ListagemReunioes } from './reunioes.types';

interface FiltrosInterpretados {
  filtros: FiltrosReunioes;
  semResultado: boolean;
}

@Injectable()
export class ReunioesService {
  constructor(private readonly repository: ReunioesRepository) {}

  async listar(
    plantaIdBruto?: unknown,
    nivelBruto?: unknown,
    turnoBruto?: unknown,
  ): Promise<ListagemReunioes> {
    const inicio = performance.now();
    const { filtros, semResultado } = this.interpretarFiltros(
      plantaIdBruto,
      nivelBruto,
      turnoBruto,
    );

    const linhas = semResultado
      ? []
      : await this.repository.listar(filtros, LIMITE_PADRAO_REUNIOES);
    const itens = linhas.map(paraReuniaoItem);

    return {
      total: itens.length,
      tempo_ms: Math.round(performance.now() - inicio),
      consultas_sql: consultasDaRequisicao(),
      itens,
    };
  }

  private interpretarFiltros(
    plantaIdBruto: unknown,
    nivelBruto: unknown,
    turnoBruto: unknown,
  ): FiltrosInterpretados {
    const planta = interpretarFiltroPlanta(plantaIdBruto);
    if (planta.tipo === 'invalido') {
      throw new BadRequestException({
        erro: 'plantaId inválido',
        valor_recebido: planta.valorRecebido,
      });
    }

    const nivel = interpretarFiltroNivel(textoDoParametro(nivelBruto));
    if (nivel.tipo === 'invalido') {
      throw new BadRequestException({
        erro: 'nivel inválido',
        valores_aceitos: [...NIVEIS_HIERARQUICOS],
      });
    }

    return {
      filtros: {
        plantaId: planta.tipo === 'valido' ? planta.plantaId : undefined,
        nivel: nivel.tipo === 'valido' ? nivel.nivel : undefined,
        turno: interpretarFiltroTurno(turnoBruto),
      },
      semResultado: planta.tipo === 'fora_do_intervalo',
    };
  }
}
