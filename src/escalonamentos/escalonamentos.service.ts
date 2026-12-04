import { BadRequestException, Injectable } from '@nestjs/common';
import { consultasDaRequisicao } from '../observabilidade/contexto-requisicao';
import { LIMITE_PADRAO_ESCALONAMENTOS } from './escalonamentos.constants';
import { paraEscalonamentoItem } from './escalonamento.mapper';
import { EscalonamentosRepository } from './escalonamentos.repository';
import {
  FiltrosEscalonamentos,
  ListagemEscalonamentos,
  NivelHierarquico,
} from './escalonamentos.types';
import { FiltroNivel, interpretarFiltroNivel } from './filtro-nivel';

function exigirNivelValido(
  filtro: FiltroNivel,
  campo: 'nivelOrigem' | 'nivelDestino',
): NivelHierarquico | undefined {
  if (filtro.tipo === 'invalido') {
    throw new BadRequestException({ erro: `${campo} inválido` });
  }
  return filtro.tipo === 'valido' ? filtro.nivel : undefined;
}

@Injectable()
export class EscalonamentosService {
  constructor(private readonly repository: EscalonamentosRepository) {}

  async listar(
    nivelOrigemBruto: unknown,
    nivelDestinoBruto: unknown,
  ): Promise<ListagemEscalonamentos> {
    const inicio = performance.now();

    const filtros: FiltrosEscalonamentos = {
      nivelOrigem: exigirNivelValido(
        interpretarFiltroNivel(nivelOrigemBruto),
        'nivelOrigem',
      ),
      nivelDestino: exigirNivelValido(
        interpretarFiltroNivel(nivelDestinoBruto),
        'nivelDestino',
      ),
    };

    const linhas = await this.repository.listar(
      filtros,
      LIMITE_PADRAO_ESCALONAMENTOS,
    );
    const itens = linhas.map(paraEscalonamentoItem);

    return {
      total: itens.length,
      tempo_ms: Math.round(performance.now() - inicio),
      consultas_sql: consultasDaRequisicao(),
      itens,
    };
  }
}
