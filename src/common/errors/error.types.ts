export interface RequestInfo {
  readonly method: string;
  readonly path: string;
  readonly originalUrl?: string;
}

export interface ErroPadrao {
  erro: string;
  detalhe: string;
  mensagens?: string[];
}

export interface ErroRotaNaoEncontrada {
  erro: 'Rota não encontrada';
  caminho: string;
}

export interface ErroMetodoNaoPermitido {
  erro: 'Método não permitido';
  metodo_recebido: string;
}

export interface ErroDeDominio {
  erro: string;
  [campo: string]: unknown;
}

export type ErrorBody =
  ErroPadrao | ErroRotaNaoEncontrada | ErroMetodoNaoPermitido | ErroDeDominio;

export interface MappedError {
  status: number;
  body: ErrorBody;
}
