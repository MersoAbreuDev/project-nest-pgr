import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DashboardController } from '../dashboard/dashboard.controller';
import { DashboardService } from '../dashboard/dashboard.service';
import { EscalonamentosController } from '../escalonamentos/escalonamentos.controller';
import { EscalonamentosService } from '../escalonamentos/escalonamentos.service';
import { HealthController } from '../health/health.controller';
import { HealthService } from '../health/health.service';
import { PiapsController } from '../piaps/piaps.controller';
import { PiapsService } from '../piaps/piaps.service';
import { ReunioesController } from '../reunioes/reunioes.controller';
import { ResumoReuniaoController } from '../resumo-reuniao/resumo-reuniao.controller';
import { ResumoReuniaoService } from '../resumo-reuniao/resumo-reuniao.service';
import { ReunioesService } from '../reunioes/reunioes.service';
import {
  CAMINHO_DOCUMENTACAO,
  CAMINHO_DOCUMENTO_JSON,
  TITULO_PAGINA,
  configurarDocumentacao,
} from './documentacao';

const NIVEIS = ['N1', 'N2', 'N3', 'N4', 'N5'];
const RESPOSTAS_PADRAO = ['200', '400', '405', '500'];

function resumoDosParametros(operacao: {
  parameters: { name: string; required: boolean; in: string }[];
}): [string, string, boolean][] {
  return operacao.parameters.map((parametro) => [
    parametro.name,
    parametro.in,
    parametro.required,
  ]);
}

describe('configurarDocumentacao', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [
        HealthController,
        EscalonamentosController,
        PiapsController,
        ReunioesController,
        DashboardController,
        ResumoReuniaoController,
      ],
      providers: [
        { provide: HealthService, useValue: { check: jest.fn() } },
        { provide: EscalonamentosService, useValue: { listar: jest.fn() } },
        { provide: PiapsService, useValue: { listar: jest.fn() } },
        { provide: ReunioesService, useValue: { listar: jest.fn() } },
        { provide: DashboardService, useValue: { obter: jest.fn() } },
        { provide: ResumoReuniaoService, useValue: { obter: jest.fn() } },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    configurarDocumentacao(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serve a pagina de documentacao do Scalar em /docs', async () => {
    const res = await request(app.getHttpServer())
      .get(`/${CAMINHO_DOCUMENTACAO}`)
      .expect(200);

    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain(TITULO_PAGINA);
    expect(res.text.toLowerCase()).toContain('scalar');
    expect(res.text).toContain(`/${CAMINHO_DOCUMENTO_JSON}`);
  });

  it('serve a pagina inicial amigavel em / com o link para a documentacao', async () => {
    const res = await request(app.getHttpServer()).get('/').expect(200);

    expect(res.headers['content-type']).toMatch(/text\/html/);
    expect(res.text).toContain(`href="/${CAMINHO_DOCUMENTACAO}"`);
    expect(res.text).toContain('href="/status"');
    expect(res.text).not.toContain(`href="/${CAMINHO_DOCUMENTO_JSON}"`);
    expect(res.text).toContain('href="/visualizar?rota=%2Fhealth"');
  });

  it('a pagina inicial lista exatamente as rotas documentadas', async () => {
    const res = await request(app.getHttpServer()).get('/').expect(200);
    const listadas = [...res.text.matchAll(/<code>GET ([^<]+)<\/code>/g)]
      .map((m) => m[1])
      .sort((a, b) => a.localeCompare(b));
    const documentadas = Object.keys(
      (await request(app.getHttpServer()).get('/docs-json')).body.paths,
    ).sort((a, b) => a.localeCompare(b));

    expect(listadas).toEqual(documentadas);
  });

  it('nao serve mais a interface antiga do Swagger UI', async () => {
    const res = await request(app.getHttpServer()).get(
      `/${CAMINHO_DOCUMENTACAO}`,
    );

    expect(res.text.toLowerCase()).not.toContain('swagger-ui');
  });

  it('expoe o documento OpenAPI em /docs-json', async () => {
    const res = await request(app.getHttpServer())
      .get(`/${CAMINHO_DOCUMENTO_JSON}`)
      .expect(200);

    expect(res.body.openapi).toMatch(/^3\./);
    expect(res.body.info).toMatchObject({
      title: 'CR Digital - API',
      version: '1.0.0',
    });
    expect(res.body.info.description).toContain('somente `GET`');
    expect(res.body.tags.map((tag: { name: string }) => tag.name)).toEqual([
      'Saúde',
      'Escalonamentos',
      'PIAPs',
      'Reuniões',
      'Dashboard',
    ]);
  });

  it('documenta somente GET nas rotas', async () => {
    const res = await request(app.getHttpServer()).get(
      `/${CAMINHO_DOCUMENTO_JSON}`,
    );

    expect(Object.keys(res.body.paths)).toEqual(
      expect.arrayContaining([
        '/health',
        '/api/escalonamentos',
        '/api/piaps',
        '/api/reunioes',
        '/api/dashboard/{plantaId}',
        '/api/reunioes/{id}/resumo',
      ]),
    );
    for (const caminho of Object.values(res.body.paths)) {
      expect(Object.keys(caminho as object)).toEqual(['get']);
    }
  });

  it('documenta filtros, respostas e exemplos de /api/escalonamentos', async () => {
    const res = await request(app.getHttpServer()).get(
      `/${CAMINHO_DOCUMENTO_JSON}`,
    );
    const operacao = res.body.paths['/api/escalonamentos'].get;

    expect(operacao.tags).toEqual(['Escalonamentos']);
    expect(resumoDosParametros(operacao)).toEqual([
      ['nivelOrigem', 'query', false],
      ['nivelDestino', 'query', false],
    ]);
    expect(operacao.parameters[0].schema.enum).toEqual(NIVEIS);
    expect(Object.keys(operacao.responses)).toEqual(RESPOSTAS_PADRAO);
  });

  it('documenta filtros, respostas e exemplos de /api/piaps', async () => {
    const res = await request(app.getHttpServer()).get(
      `/${CAMINHO_DOCUMENTO_JSON}`,
    );
    const operacao = res.body.paths['/api/piaps'].get;

    expect(operacao.tags).toEqual(['PIAPs']);
    expect(resumoDosParametros(operacao)).toEqual([
      ['status', 'query', false],
      ['top3', 'query', false],
    ]);
    expect(operacao.parameters[0].schema).toEqual({
      type: 'string',
      example: 'ABERTO',
    });
    expect(Object.keys(operacao.responses)).toEqual(RESPOSTAS_PADRAO);
  });

  it('documenta filtros, respostas e exemplos de /api/reunioes', async () => {
    const res = await request(app.getHttpServer()).get(
      `/${CAMINHO_DOCUMENTO_JSON}`,
    );
    const operacao = res.body.paths['/api/reunioes'].get;

    expect(operacao.tags).toEqual(['Reuniões']);
    expect(resumoDosParametros(operacao)).toEqual([
      ['plantaId', 'query', false],
      ['nivel', 'query', false],
      ['turno', 'query', false],
    ]);
    expect(operacao.parameters[1].schema.enum).toEqual(NIVEIS);
    expect(Object.keys(operacao.responses)).toEqual(RESPOSTAS_PADRAO);
  });

  it('descreve os schemas de reunioes e o erro de filtro', async () => {
    const res = await request(app.getHttpServer()).get(
      `/${CAMINHO_DOCUMENTO_JSON}`,
    );
    const schemas = res.body.components.schemas;

    expect(Object.keys(schemas)).toEqual(
      expect.arrayContaining([
        'ListagemReunioes',
        'ReuniaoItem',
        'ErroFiltroReuniaoDto',
      ]),
    );
    expect(schemas.ListagemReunioes.required).toEqual(
      expect.arrayContaining(['total', 'tempo_ms', 'consultas_sql', 'itens']),
    );
    expect(schemas.ReuniaoItem.required).toEqual(
      expect.arrayContaining(['planta_nome', 'total_planos_abertos']),
    );
    expect(schemas.ErroFiltroReuniaoDto.required).toEqual(['erro']);
  });

  it('documenta o parametro de caminho, o filtro e as respostas de /api/dashboard/{plantaId}', async () => {
    const res = await request(app.getHttpServer()).get(
      `/${CAMINHO_DOCUMENTO_JSON}`,
    );
    const operacao = res.body.paths['/api/dashboard/{plantaId}'].get;

    expect(operacao.tags).toEqual(['Dashboard']);
    expect(resumoDosParametros(operacao)).toEqual([
      ['dias', 'query', false],
      ['plantaId', 'path', true],
    ]);
    expect(Object.keys(operacao.responses)).toEqual([
      '200',
      '400',
      '404',
      '405',
      '500',
    ]);
  });

  it('descreve os schemas do dashboard com kpis aninhados e semaforo enumerado', async () => {
    const res = await request(app.getHttpServer()).get(
      `/${CAMINHO_DOCUMENTO_JSON}`,
    );
    const schemas = res.body.components.schemas;

    expect(Object.keys(schemas)).toEqual(
      expect.arrayContaining([
        'RespostaDashboard',
        'PlantaDoDashboard',
        'SnapshotDoDashboard',
        'KpiDoSnapshot',
      ]),
    );
    expect(schemas.RespostaDashboard.required).toEqual(
      expect.arrayContaining([
        'planta',
        'tempo_ms',
        'consultas_sql',
        'snapshots',
      ]),
    );
    expect(schemas.SnapshotDoDashboard.properties.kpis.type).toBe('array');
    expect(schemas.KpiDoSnapshot.properties.override_valor.nullable).toBe(true);
    expect(schemas.KpiDoSnapshot.properties.semaforo.enum).toEqual([
      'VERDE',
      'AMARELO',
      'VERMELHO',
    ]);
  });

  it('documenta o parametro de caminho e as respostas de /api/reunioes/{id}/resumo', async () => {
    const res = await request(app.getHttpServer()).get(
      `/${CAMINHO_DOCUMENTO_JSON}`,
    );
    const operacao = res.body.paths['/api/reunioes/{id}/resumo'].get;

    expect(operacao.tags).toEqual(['Reuniões']);
    expect(resumoDosParametros(operacao)).toEqual([['id', 'path', true]]);
    expect(Object.keys(operacao.responses)).toEqual([
      '200',
      '400',
      '404',
      '405',
      '500',
    ]);
  });

  it('nao documenta a rota de compatibilidade com o legado', async () => {
    const res = await request(app.getHttpServer()).get(
      `/${CAMINHO_DOCUMENTO_JSON}`,
    );

    expect(Object.keys(res.body.paths)).not.toContain(
      '/api/reunioes/{caminho}',
    );
  });

  it('descreve os schemas do resumo com listas aninhadas e semaforo enumerado', async () => {
    const res = await request(app.getHttpServer()).get(
      `/${CAMINHO_DOCUMENTO_JSON}`,
    );
    const schemas = res.body.components.schemas;

    expect(Object.keys(schemas)).toEqual(
      expect.arrayContaining([
        'RespostaResumoReuniao',
        'DadosDaReuniao',
        'PlantaDaReuniao',
        'ParticipanteDaReuniao',
        'PilarDaReuniao',
        'IndicadorDaReuniao',
        'PlanoAcaoDaReuniao',
        'PiapDaReuniao',
        'EscalonamentoDaReuniao',
        'ComentarioDaReuniao',
      ]),
    );
    expect(schemas.RespostaResumoReuniao.required).toEqual(
      expect.arrayContaining([
        'reuniao',
        'tempo_total_pilares_segundos',
        'participantes',
        'pilares',
        'indicadores',
        'planos_acao',
        'piaps',
        'comentarios',
      ]),
    );
    expect(schemas.DadosDaReuniao.properties.planta.nullable).toBe(true);
    expect(schemas.PlanoAcaoDaReuniao.properties.dono.nullable).toBe(true);
    expect(schemas.PiapDaReuniao.properties.escalonamentos.type).toBe('array');
    expect(schemas.IndicadorDaReuniao.properties.semaforo.enum).toEqual([
      'VERDE',
      'AMARELO',
      'VERMELHO',
    ]);
  });

  it('descreve os schemas de PIAPs com autor anulavel e listas aninhadas', async () => {
    const res = await request(app.getHttpServer()).get(
      `/${CAMINHO_DOCUMENTO_JSON}`,
    );
    const schemas = res.body.components.schemas;

    expect(Object.keys(schemas)).toEqual(
      expect.arrayContaining([
        'ListagemPiaps',
        'PiapItem',
        'AutorPiap',
        'EscalonamentoDoPiap',
        'ComentarioDoPiap',
      ]),
    );
    expect(schemas.ListagemPiaps.required).toEqual(
      expect.arrayContaining(['total', 'tempo_ms', 'consultas_sql', 'itens']),
    );
    expect(schemas.PiapItem.properties.criado_por.nullable).toBe(true);
    expect(schemas.PiapItem.properties.escalonamentos.type).toBe('array');
    expect(schemas.PiapItem.properties.comentarios.type).toBe('array');
    expect(schemas.ComentarioDoPiap.properties.texto.nullable).toBe(true);
  });

  it('descreve os schemas de resposta com campos anulaveis', async () => {
    const res = await request(app.getHttpServer()).get(
      `/${CAMINHO_DOCUMENTO_JSON}`,
    );
    const schemas = res.body.components.schemas;

    expect(Object.keys(schemas)).toEqual(
      expect.arrayContaining([
        'ListagemEscalonamentos',
        'EscalonamentoItem',
        'EscalonamentoAnterior',
        'PiapResumo',
        'HealthOk',
        'HealthErro',
        'ErroSimplesDto',
        'ErroPadraoDto',
      ]),
    );
    expect(schemas.ListagemEscalonamentos.required).toEqual(
      expect.arrayContaining(['total', 'tempo_ms', 'consultas_sql', 'itens']),
    );
    expect(
      schemas.EscalonamentoItem.properties.campo_escalonado_id,
    ).toMatchObject({ nullable: true, type: 'number' });
    expect(schemas.EscalonamentoItem.properties.piap_resumo.nullable).toBe(
      true,
    );
  });

  it('documenta /health com 200, 405 e 500', async () => {
    const res = await request(app.getHttpServer()).get(
      `/${CAMINHO_DOCUMENTO_JSON}`,
    );
    const operacao = res.body.paths['/health'].get;

    expect(operacao.tags).toEqual(['Saúde']);
    expect(Object.keys(operacao.responses)).toEqual(['200', '405', '500']);
  });
});
