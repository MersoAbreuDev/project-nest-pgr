import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { renderizarPaginaScalar } from './pagina-scalar';

export const CAMINHO_DOCUMENTACAO = 'docs';
export const CAMINHO_DOCUMENTO_JSON = 'docs-json';
export const TITULO_PAGINA = 'CR Digital - Documentação da API';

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

  app
    .getHttpAdapter()
    .get(`/${CAMINHO_DOCUMENTACAO}`, (_requisicao, resposta) => {
      resposta.type('text/html').send(pagina);
    });
}
