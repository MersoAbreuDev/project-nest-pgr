import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { EscalonamentosController } from '../escalonamentos/escalonamentos.controller';
import { EscalonamentosService } from '../escalonamentos/escalonamentos.service';
import { HealthController } from '../health/health.controller';
import { HealthService } from '../health/health.service';
import { PiapsController } from '../piaps/piaps.controller';
import { PiapsService } from '../piaps/piaps.service';
import { ReunioesController } from '../reunioes/reunioes.controller';
import { ReunioesService } from '../reunioes/reunioes.service';
import {
  CAMINHO_DOCUMENTACAO,
  CAMINHO_DOCUMENTO_JSON,
  TITULO_PAGINA,
  configurarDocumentacao,
} from './documentacao';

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
      ],
      providers: [
        { provide: HealthService, useValue: { check: jest.fn() } },
        { provide: EscalonamentosService, useValue: { listar: jest.fn() } },
        { provide: PiapsService, useValue: { listar: jest.fn() } },
        { provide: ReunioesService, useValue: { listar: jest.fn() } },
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
    expect(operacao.parameters[0].schema.enum).toEqual([
      'N1',
      'N2',
      'N3',
      'N4',
      'N5',
    ]);
    expect(Object.keys(operacao.responses)).toEqual([
      '200',
      '400',
      '405',
      '500',
    ]);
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
    expect(Object.keys(operacao.responses)).toEqual([
      '200',
      '400',
      '405',
      '500',
    ]);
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
    expect(operacao.parameters[1].schema.enum).toEqual([
      'N1',
      'N2',
      'N3',
      'N4',
      'N5',
    ]);
    expect(Object.keys(operacao.responses)).toEqual([
      '200',
      '400',
      '405',
      '500',
    ]);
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
