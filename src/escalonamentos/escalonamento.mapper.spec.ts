import { paraEscalonamentoItem } from './escalonamento.mapper';
import { EscalonamentoRow } from './escalonamentos.types';

function linha(parcial: Partial<EscalonamentoRow> = {}): EscalonamentoRow {
  return {
    id: '5',
    piap_id: '4',
    nivel_origem: 'N4',
    nivel_destino: 'N5',
    campo_escalonado_id: '4',
    motivo: 'Subida N4->N5',
    criado_em: '2026-04-29 11:00:00',
    anterior_id: '4',
    anterior_nivel_origem: 'N3',
    anterior_nivel_destino: 'N4',
    piap_encontrado_id: '4',
    piap_problema: 'Desvio operacional #4',
    piap_status: 'EM_TRATATIVA',
    piap_planta_id: 8,
    ...parcial,
  };
}

describe('paraEscalonamentoItem', () => {
  it('converte ids de texto (bigint do pg) para numero e monta o contrato', () => {
    expect(paraEscalonamentoItem(linha())).toEqual({
      id: 5,
      piap_id: 4,
      nivel_origem: 'N4',
      nivel_destino: 'N5',
      campo_escalonado_id: 4,
      escalonamento_anterior: {
        id: 4,
        nivel_origem: 'N3',
        nivel_destino: 'N4',
      },
      motivo: 'Subida N4->N5',
      criado_em: '2026-04-29 11:00:00',
      piap_resumo: {
        problema: 'Desvio operacional #4',
        status: 'EM_TRATATIVA',
        planta_id: 8,
      },
    });
  });

  it('devolve nulos quando nao ha encadeamento', () => {
    const item = paraEscalonamentoItem(
      linha({
        campo_escalonado_id: null,
        anterior_id: null,
        anterior_nivel_origem: null,
        anterior_nivel_destino: null,
      }),
    );

    expect(item.campo_escalonado_id).toBeNull();
    expect(item.escalonamento_anterior).toBeNull();
  });

  it('devolve piap_resumo nulo quando o PIAP nao existe', () => {
    const item = paraEscalonamentoItem(
      linha({
        piap_encontrado_id: null,
        piap_problema: null,
        piap_status: null,
        piap_planta_id: null,
      }),
    );

    expect(item.piap_resumo).toBeNull();
  });

  it('mantem campos nulos do PIAP existente', () => {
    const item = paraEscalonamentoItem(
      linha({ piap_problema: null, piap_status: null, piap_planta_id: null }),
    );

    expect(item.piap_resumo).toEqual({
      problema: null,
      status: null,
      planta_id: null,
    });
  });

  it('mantem criado_em nulo', () => {
    expect(
      paraEscalonamentoItem(linha({ criado_em: null })).criado_em,
    ).toBeNull();
  });
});
