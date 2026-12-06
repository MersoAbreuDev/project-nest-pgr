import { numeroComoLegado } from '../common/texto/numero-como-legado';
import { calcularSemaforoDoResumo } from './semaforo-resumo';
import {
  IndicadorDaReuniao,
  IndicadorRow,
  PilarDaReuniao,
  ResumoRow,
  RespostaResumoReuniao,
} from './resumo-reuniao.types';

function comoInteiroDe32Bits(valor: number): number {
  return Number(BigInt.asIntN(32, BigInt(valor)));
}

export function somarTempoDosPilares(pilares: PilarDaReuniao[]): number {
  return pilares.reduce(
    (total, pilar) => comoInteiroDe32Bits(total + pilar.timer_segundos),
    0,
  );
}

export function paraIndicadores(rows: IndicadorRow[]): IndicadorDaReuniao[] {
  return rows.map((row) => {
    const override = numeroComoLegado(row.override_valor) ?? null;
    const valorEfetivo = override ?? row.real;
    return {
      id: row.id,
      indicador_id: row.indicador_id,
      nome: row.nome,
      unidade: row.unidade,
      periodo: row.periodo,
      real: row.real,
      acumulado: row.acumulado,
      override_valor: override,
      valor_efetivo: valorEfetivo,
      origem: row.origem,
      semaforo: row.indicador_encontrado
        ? calcularSemaforoDoResumo(
            row.nome,
            valorEfetivo,
            row.limite_verde,
            row.limite_amarelo,
          )
        : 'VERDE',
    };
  });
}

export function paraResposta(
  row: ResumoRow,
  tempoMs: number,
  consultasSql: number,
): RespostaResumoReuniao {
  return {
    tempo_ms: tempoMs,
    consultas_sql: consultasSql,
    reuniao: {
      id: Number(row.id),
      planta_id: row.planta_id,
      planta: row.planta,
      nivel: row.nivel,
      data_reuniao: row.data_reuniao,
      dia_semana: row.dia_semana,
      inicio: row.inicio,
      fim: row.fim,
      status: row.status,
      campo_timer_segundos: row.campo_timer_segundos,
      resumo_texto: row.resumo_texto,
    },
    tempo_total_pilares_segundos: somarTempoDosPilares(row.pilares),
    participantes: row.participantes,
    pilares: row.pilares,
    indicadores: paraIndicadores(row.indicadores),
    planos_acao: row.planos_acao,
    piaps: row.piaps,
    comentarios: row.comentarios,
  };
}
