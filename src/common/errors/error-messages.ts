const TITULOS_POR_STATUS: Record<number, string> = {
  400: 'Requisição inválida',
  401: 'Não autorizado',
  403: 'Acesso negado',
  404: 'Recurso não encontrado',
  405: 'Método não permitido',
  408: 'Tempo da requisição esgotado',
  409: 'Conflito de estado',
  413: 'Conteúdo muito grande',
  414: 'Endereço muito longo',
  415: 'Formato não suportado',
  422: 'Dados não processáveis',
  429: 'Muitas requisições',
  500: 'Erro interno',
  501: 'Recurso não implementado',
  502: 'Falha de comunicação',
  503: 'Serviço indisponível',
  504: 'Tempo de resposta esgotado',
};

const DETALHES_POR_STATUS: Record<number, string> = {
  400: 'A requisição é inválida. Verifique os dados enviados e tente novamente.',
  401: 'É necessário se autenticar para acessar este recurso.',
  403: 'Você não tem permissão para acessar este recurso.',
  404: 'O recurso solicitado não foi encontrado.',
  405: 'Este recurso não aceita o método utilizado na requisição.',
  408: 'A requisição demorou demais para ser enviada. Tente novamente.',
  409: 'A operação conflita com o estado atual do recurso.',
  413: 'O conteúdo enviado é maior do que o permitido.',
  414: 'O endereço solicitado é longo demais.',
  415: 'O formato do conteúdo enviado não é suportado.',
  422: 'Não foi possível processar os dados enviados.',
  429: 'Foram feitas muitas requisições em pouco tempo. Aguarde e tente novamente.',
  500: 'Não foi possível processar sua solicitação. Tente novamente em instantes.',
  501: 'Este recurso ainda não está disponível.',
  502: 'Falha na comunicação com um serviço interno. Tente novamente em instantes.',
  503: 'O serviço está temporariamente indisponível. Tente novamente em instantes.',
  504: 'O serviço demorou demais para responder. Tente novamente em instantes.',
};

const TITULO_PADRAO_4XX = 'Requisição inválida';
const TITULO_PADRAO_5XX = 'Erro interno';
const DETALHE_PADRAO_4XX =
  'Não foi possível atender à requisição. Verifique os dados enviados e tente novamente.';
const DETALHE_PADRAO_5XX =
  'Não foi possível processar sua solicitação. Tente novamente em instantes.';

export function tituloParaStatus(status: number): string {
  return (
    TITULOS_POR_STATUS[status] ??
    (status >= 500 ? TITULO_PADRAO_5XX : TITULO_PADRAO_4XX)
  );
}

export function detalheParaStatus(status: number): string {
  return (
    DETALHES_POR_STATUS[status] ??
    (status >= 500 ? DETALHE_PADRAO_5XX : DETALHE_PADRAO_4XX)
  );
}
