import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { renderizarPaginaInicial } from './pagina-inicial';
import { renderizarPaginaScalar } from './pagina-scalar';

export const CAMINHO_DOCUMENTACAO = 'docs';
export const CAMINHO_DOCUMENTO_JSON = 'docs-json';
export const TITULO_PAGINA = 'CR Digital - Documentação da API';
export const TITULO_PAGINA_INICIAL = 'CR Digital - API';
export const SUBTITULO_PAGINA_INICIAL =
  'Backend que substitui o CR Digital legado, com o mesmo contrato HTTP e consultas otimizadas ao PostgreSQL.';

const ROTAS_DA_PAGINA_INICIAL = [
  {
    caminho: '/health',
    descricao: 'Saúde da API e do banco',
    exemplo: '/health',
  },
  {
    caminho: '/api/escalonamentos',
    descricao: 'Subida hierárquica entre níveis',
    exemplo: '/api/escalonamentos',
  },
  {
    caminho: '/api/piaps',
    descricao: 'Problemas registrados',
    exemplo: '/api/piaps',
  },
  {
    caminho: '/api/reunioes',
    descricao: 'Reuniões por nível e planta',
    exemplo: '/api/reunioes',
  },
  {
    caminho: '/api/dashboard/{plantaId}',
    descricao: 'Indicadores diários da planta',
    exemplo: '/api/dashboard/2',
  },
  {
    caminho: '/api/reunioes/{id}/resumo',
    descricao: 'Resumo completo de uma reunião',
    exemplo: '/api/reunioes/5/resumo',
  },
];

const DESCRICAO = [
  'Backend que substitui o CR Digital legado, com o mesmo contrato HTTP e consultas otimizadas ao PostgreSQL.',
  '',
  '**Regras gerais**',
  '- Todas as rotas aceitam somente `GET`. Qualquer outro método responde `405`.',
  '- Rota inexistente responde `404` com `{ "erro": "Rota não encontrada", "caminho": "..." }`.',
  '- Erros sempre trazem mensagem amigável em português; detalhes internos ficam apenas no log do servidor.',
].join('\n');

export function configurarDocumentacao(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('CR Digital - API')
    .setDescription(DESCRICAO)
    .setVersion('1.0.0')
    .addTag('Saúde', 'Verificação de disponibilidade da API e do banco')
    .addTag(
      'Escalonamentos',
      'Trilha de subida hierárquica entre níveis (N1 a N5)',
    )
    .addTag(
      'PIAPs',
      'Problemas registrados, com autor, escalonamentos e comentários',
    )
    .addTag(
      'Reuniões',
      'Reuniões por nível, com presença, PIAPs e planos de ação',
    )
    .addTag(
      'Dashboard',
      'Indicadores diários da planta, com meta, semáforo e tendência',
    )
    .build();

  const documento = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup(CAMINHO_DOCUMENTACAO, app, documento, {
    ui: false,
    jsonDocumentUrl: CAMINHO_DOCUMENTO_JSON,
  });

  const pagina = renderizarPaginaScalar({
    titulo: TITULO_PAGINA,
    urlDocumento: `/${CAMINHO_DOCUMENTO_JSON}`,
    tema: 'purple',
  });

  const paginaInicial = renderizarPaginaInicial({
    titulo: TITULO_PAGINA_INICIAL,
    subtitulo: SUBTITULO_PAGINA_INICIAL,
    urlDocumentacao: `/${CAMINHO_DOCUMENTACAO}`,
    urlStatus: '/status',
    rotas: ROTAS_DA_PAGINA_INICIAL,
  });

  const adaptador = app.getHttpAdapter();
  adaptador.get('/', (_requisicao, resposta) => {
    resposta.type('text/html').send(paginaInicial);
  });
  adaptador.get(`/${CAMINHO_DOCUMENTACAO}`, (_requisicao, resposta) => {
    resposta.type('text/html').send(pagina);
  });
}
