import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { ResumoRow } from './resumo-reuniao.types';

const FORMATO_DATA = `'YYYY-MM-DD'`;
const FORMATO_DATA_HORA = `'YYYY-MM-DD HH24:MI:SS'`;

const SELECT_RESUMO = `
  SELECT
    r.id,
    COALESCE(r.planta_id, 0) AS planta_id,
    CASE WHEN pl.id IS NULL THEN NULL
      ELSE json_build_object('nome', pl.nome, 'codigo', pl.codigo)
    END AS planta,
    COALESCE(r.nivel, 'N1') AS nivel,
    COALESCE(to_char(r.data_reuniao, ${FORMATO_DATA}), '') AS data_reuniao,
    COALESCE(r.dia_semana, '') AS dia_semana,
    COALESCE(to_char(r.inicio, ${FORMATO_DATA_HORA}), '') AS inicio,
    COALESCE(to_char(r.fim, ${FORMATO_DATA_HORA}), '') AS fim,
    COALESCE(r.status, '') AS status,
    COALESCE(r.campo_timer_segundos, 0) AS campo_timer_segundos,
    COALESCE(r.resumo_texto, '') AS resumo_texto,
    (
      SELECT COALESCE(json_agg(json_build_object(
        'pessoa_id', ru.pessoa_id,
        'nome', COALESCE(pe.nome, 'Desconhecido'),
        'email', pe.email,
        'cargo', pe.cargo,
        'presente', COALESCE(ru.presente, FALSE),
        'papel', COALESCE(ru.papel, 'PARTICIPANTE')
      ) ORDER BY ru.pessoa_id), '[]'::json)
      FROM reuniao_usuario ru
      LEFT JOIN pessoa pe ON pe.id = ru.pessoa_id
      WHERE ru.reuniao_id = r.id
    ) AS participantes,
    (
      SELECT COALESCE(json_agg(json_build_object(
        'pilar_id', rp.pilar_id,
        'descricao', COALESCE(pi.descricao, 'Pilar'),
        'ordem', COALESCE(pi.ordem, 0),
        'timer_segundos', COALESCE(rp.timer_segundos, 0),
        'observacao', COALESCE(rp.observacao, '')
      ) ORDER BY rp.pilar_id), '[]'::json)
      FROM reuniao_pilar rp
      LEFT JOIN pilar pi ON pi.id = rp.pilar_id
      WHERE rp.reuniao_id = r.id
    ) AS pilares,
    (
      SELECT COALESCE(json_agg(json_build_object(
        'id', v.id,
        'indicador_id', COALESCE(v.indicador_id, 0),
        'indicador_encontrado', i.id IS NOT NULL,
        'nome', COALESCE(i.nome, 'KPI'),
        'unidade', COALESCE(i.unidade, '%'),
        'periodo', COALESCE(to_char(v.periodo, ${FORMATO_DATA}), ''),
        'real', COALESCE(v.real, 0),
        'acumulado', COALESCE(v.acumulado, 0),
        'override_valor', v.override_valor,
        'origem', COALESCE(v.origem, 'SISTEMA'),
        'limite_verde', COALESCE(i.limite_verde, 0),
        'limite_amarelo', COALESCE(i.limite_amarelo, 0)
      ) ORDER BY v.id), '[]'::json)
      FROM indicador_valor v
      LEFT JOIN indicador i ON i.id = v.indicador_id
      WHERE v.reuniao_id = r.id
    ) AS indicadores,
    (
      SELECT COALESCE(json_agg(json_build_object(
        'id', a.id,
        'dono', CASE WHEN pe.id IS NULL THEN NULL
          ELSE json_build_object('id', a.dono_id, 'nome', pe.nome, 'cargo', pe.cargo)
        END,
        'descricao', COALESCE(a.descricao, ''),
        'prazo', COALESCE(to_char(a.prazo, ${FORMATO_DATA}), ''),
        'status', COALESCE(a.status, ''),
        'semaforo', COALESCE(a.semaforo, ''),
        'concluido', COALESCE(a.concluido, FALSE),
        'comentarios', (
          SELECT COALESCE(json_agg(json_build_object(
            'texto', c.texto,
            'criado_em', COALESCE(to_char(c.criado_em, ${FORMATO_DATA_HORA}), '')
          ) ORDER BY c.id), '[]'::json)
          FROM comentario c
          WHERE c.entidade_tipo = 'PLANO' AND c.entidade_id = a.id
        )
      ) ORDER BY a.id), '[]'::json)
      FROM plano_acao a
      LEFT JOIN pessoa pe ON pe.id = a.dono_id
      WHERE a.reuniao_id = r.id
    ) AS planos_acao,
    (
      SELECT COALESCE(json_agg(json_build_object(
        'id', p.id,
        'criado_por_id', COALESCE(p.criado_por, 0),
        'problema', p.problema,
        'impacto', p.impacto,
        'acao_imediata', p.acao_imediata,
        'top3', COALESCE(p.top3, FALSE),
        'go_and_see', COALESCE(p.go_and_see, FALSE),
        'suporte_solicitado', COALESCE(p.suporte_solicitado, FALSE),
        'status', p.status,
        'criado_em', COALESCE(to_char(p.criado_em, ${FORMATO_DATA_HORA}), ''),
        'escalonamentos', (
          SELECT COALESCE(json_agg(json_build_object(
            'id', e.id,
            'nivel_origem', COALESCE(e.nivel_origem, ''),
            'nivel_destino', COALESCE(e.nivel_destino, ''),
            'campo_escalonado_id', e.campo_escalonado_id,
            'motivo', COALESCE(e.motivo, '')
          ) ORDER BY e.id), '[]'::json)
          FROM escalonamento e
          WHERE e.piap_id = p.id
        )
      ) ORDER BY p.id), '[]'::json)
      FROM piap p
      WHERE p.reuniao_id = r.id
    ) AS piaps,
    (
      SELECT COALESCE(json_agg(json_build_object(
        'id', c.id,
        'autor', COALESCE(pe.nome, 'N/A'),
        'texto', c.texto,
        'criado_em', COALESCE(to_char(c.criado_em, ${FORMATO_DATA_HORA}), '')
      ) ORDER BY c.id), '[]'::json)
      FROM comentario c
      LEFT JOIN pessoa pe ON pe.id = c.pessoa_id
      WHERE c.entidade_tipo = 'REUNIAO' AND c.entidade_id = r.id
    ) AS comentarios
  FROM reuniao r
  LEFT JOIN planta pl ON pl.id = r.planta_id
  WHERE r.id = $1::bigint`;

@Injectable()
export class ResumoReuniaoRepository {
  constructor(private readonly database: DatabaseService) {}

  async buscar(reuniaoId: string): Promise<ResumoRow | undefined> {
    const resultado = await this.database.query<ResumoRow>(
      SELECT_RESUMO,
      [reuniaoId],
      'resumo.reuniao',
    );
    return resultado.rows[0];
  }
}
