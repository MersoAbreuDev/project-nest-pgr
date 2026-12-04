import {
  EscalonamentoAnterior,
  EscalonamentoItem,
  EscalonamentoRow,
  PiapResumo,
} from './escalonamentos.types';

function paraNumero(valor: string): number {
  return Number(valor);
}

function paraNumeroOuNulo(valor: string | null): number | null {
  return valor === null ? null : paraNumero(valor);
}

function montarAnterior(row: EscalonamentoRow): EscalonamentoAnterior | null {
  if (row.anterior_id === null) {
    return null;
  }
  return {
    id: paraNumero(row.anterior_id),
    nivel_origem: row.anterior_nivel_origem,
    nivel_destino: row.anterior_nivel_destino,
  };
}

function montarResumoPiap(row: EscalonamentoRow): PiapResumo | null {
  if (row.piap_encontrado_id === null) {
    return null;
  }
  return {
    problema: row.piap_problema,
    status: row.piap_status,
    planta_id: row.piap_planta_id,
  };
}

export function paraEscalonamentoItem(
  row: EscalonamentoRow,
): EscalonamentoItem {
  return {
    id: paraNumero(row.id),
    piap_id: paraNumero(row.piap_id),
    nivel_origem: row.nivel_origem,
    nivel_destino: row.nivel_destino,
    campo_escalonado_id: paraNumeroOuNulo(row.campo_escalonado_id),
    escalonamento_anterior: montarAnterior(row),
    motivo: row.motivo,
    criado_em: row.criado_em,
    piap_resumo: montarResumoPiap(row),
  };
}
