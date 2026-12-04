import { ReuniaoItem, ReuniaoRow } from './reunioes.types';

export function paraReuniaoItem(row: ReuniaoRow): ReuniaoItem {
  return {
    id: Number(row.id),
    planta_id: row.planta_id,
    planta_nome: row.planta_nome,
    nivel: row.nivel,
    data_reuniao: row.data_reuniao,
    dia_semana: row.dia_semana,
    inicio: row.inicio,
    fim: row.fim,
    status: row.status,
    campo_timer_segundos: row.campo_timer_segundos,
    resumo_texto: row.resumo_texto,
    total_participantes: row.total_participantes,
    total_presentes: row.total_presentes,
    total_piaps: row.total_piaps,
    total_planos_abertos: row.total_planos_abertos,
  };
}
