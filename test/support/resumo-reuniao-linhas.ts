import {
  ComentarioDaReuniao,
  EscalonamentoDaReuniao,
  IndicadorRow,
  ParticipanteDaReuniao,
  PiapDaReuniao,
  PilarDaReuniao,
  PlanoAcaoDaReuniao,
  ResumoRow,
} from '../../src/resumo-reuniao/resumo-reuniao.types';

export function participante(
  parcial: Partial<ParticipanteDaReuniao> = {},
): ParticipanteDaReuniao {
  return {
    pessoa_id: 17,
    nome: 'Maria Souza',
    email: 'maria@empresa.com',
    cargo: 'Supervisora',
    presente: true,
    papel: 'FACILITADOR',
    ...parcial,
  };
}

export function pilar(parcial: Partial<PilarDaReuniao> = {}): PilarDaReuniao {
  return {
    pilar_id: 2,
    descricao: 'Qualidade',
    ordem: 2,
    timer_segundos: 180,
    observacao: 'Sem desvios.',
    ...parcial,
  };
}

export function indicadorRow(
  parcial: Partial<IndicadorRow> = {},
): IndicadorRow {
  return {
    id: 953,
    indicador_id: 4,
    indicador_encontrado: true,
    nome: 'OEE',
    unidade: '%',
    periodo: '2026-01-05',
    real: 78.9,
    acumulado: 80.1,
    override_valor: null,
    origem: 'TELEMETRIA',
    limite_verde: 85,
    limite_amarelo: 75,
    ...parcial,
  };
}

export function plano(
  parcial: Partial<PlanoAcaoDaReuniao> = {},
): PlanoAcaoDaReuniao {
  return {
    id: 301,
    dono: { id: 17, nome: 'Maria Souza', cargo: 'Supervisora' },
    descricao: 'Trocar rolamento.',
    prazo: '2026-01-12',
    status: 'EM_ANDAMENTO',
    semaforo: 'AMARELO',
    concluido: false,
    comentarios: [
      { texto: 'Aguardando peça.', criado_em: '2026-01-06 09:30:00' },
    ],
    ...parcial,
  };
}

export function escalonamento(
  parcial: Partial<EscalonamentoDaReuniao> = {},
): EscalonamentoDaReuniao {
  return {
    id: 41,
    nivel_origem: 'N1',
    nivel_destino: 'N2',
    campo_escalonado_id: null,
    motivo: 'Sem solução na linha.',
    ...parcial,
  };
}

export function piap(parcial: Partial<PiapDaReuniao> = {}): PiapDaReuniao {
  return {
    id: 88,
    criado_por_id: 17,
    problema: 'Falha na seladora.',
    impacto: 'Perda de 2 h.',
    acao_imediata: 'Parada preventiva.',
    top3: true,
    go_and_see: false,
    suporte_solicitado: false,
    status: 'ABERTO',
    criado_em: '2026-01-05 07:10:00',
    escalonamentos: [escalonamento()],
    ...parcial,
  };
}

export function comentario(
  parcial: Partial<ComentarioDaReuniao> = {},
): ComentarioDaReuniao {
  return {
    id: 12,
    autor: 'Maria Souza',
    texto: 'Reunião objetiva.',
    criado_em: '2026-01-05 08:00:00',
    ...parcial,
  };
}

export function resumoRow(parcial: Partial<ResumoRow> = {}): ResumoRow {
  return {
    id: '5',
    planta_id: 8,
    planta: { nome: 'Unidade Industrial Teta', codigo: 'PL-08' },
    nivel: 'N3',
    data_reuniao: '2026-01-05',
    dia_semana: 'SEGUNDA',
    inicio: '2026-01-05 06:00:00',
    fim: '2026-01-05 06:25:00',
    status: 'CONCLUIDA',
    campo_timer_segundos: 900,
    resumo_texto: 'Ritual N3',
    participantes: [participante()],
    pilares: [pilar()],
    indicadores: [indicadorRow()],
    planos_acao: [plano()],
    piaps: [piap()],
    comentarios: [comentario()],
    ...parcial,
  };
}

export function resumoRowSemFilhos(
  parcial: Partial<ResumoRow> = {},
): ResumoRow {
  return resumoRow({
    participantes: [],
    pilares: [],
    indicadores: [],
    planos_acao: [],
    piaps: [],
    comentarios: [],
    ...parcial,
  });
}
