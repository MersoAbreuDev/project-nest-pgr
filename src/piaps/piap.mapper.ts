import {
  AutorPiap,
  ComentarioDoPiap,
  ComentarioDoPiapRow,
  EscalonamentoDoPiap,
  EscalonamentoDoPiapRow,
  PiapItem,
  PiapRow,
} from './piaps.types';

export function paraEscalonamentoDoPiap(
  row: EscalonamentoDoPiapRow,
): EscalonamentoDoPiap {
  return {
    id: Number(row.id),
    nivel_origem: row.nivel_origem,
    nivel_destino: row.nivel_destino,
    campo_escalonado_id:
      row.campo_escalonado_id === null ? null : Number(row.campo_escalonado_id),
    motivo: row.motivo,
    criado_em: row.criado_em,
  };
}

export function paraComentarioDoPiap(
  row: ComentarioDoPiapRow,
): ComentarioDoPiap {
  return {
    id: Number(row.id),
    autor: row.autor,
    texto: row.texto,
    criado_em: row.criado_em,
  };
}

export function agruparPorPiap<TRow extends { piap_id: string }, TItem>(
  rows: TRow[],
  converter: (row: TRow) => TItem,
): Map<string, TItem[]> {
  const grupos = new Map<string, TItem[]>();
  for (const row of rows) {
    const grupo = grupos.get(row.piap_id) ?? [];
    grupo.push(converter(row));
    grupos.set(row.piap_id, grupo);
  }
  return grupos;
}

function montarAutor(row: PiapRow): AutorPiap | null {
  if (row.autor_id === null) {
    return null;
  }
  return { id: row.autor_id, nome: row.autor_nome, cargo: row.autor_cargo };
}

export function paraPiapItem(
  row: PiapRow,
  escalonamentos: EscalonamentoDoPiap[],
  comentarios: ComentarioDoPiap[],
): PiapItem {
  return {
    id: Number(row.id),
    planta_id: row.planta_id,
    reuniao_id: Number(row.reuniao_id),
    criado_por: montarAutor(row),
    problema: row.problema,
    impacto: row.impacto,
    acao_imediata: row.acao_imediata,
    top3: row.top3,
    go_and_see: row.go_and_see,
    suporte_solicitado: row.suporte_solicitado,
    status: row.status,
    criado_em: row.criado_em,
    escalonamentos,
    comentarios,
  };
}
