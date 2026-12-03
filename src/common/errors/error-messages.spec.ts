import { detalheParaStatus, tituloParaStatus } from './error-messages';

describe('error-messages', () => {
  describe('tituloParaStatus', () => {
    it.each([
      [400, 'Requisição inválida'],
      [401, 'Não autorizado'],
      [403, 'Acesso negado'],
      [404, 'Recurso não encontrado'],
      [405, 'Método não permitido'],
      [429, 'Muitas requisições'],
      [500, 'Erro interno'],
      [503, 'Serviço indisponível'],
    ])('retorna o titulo mapeado para %i', (status, titulo) => {
      expect(tituloParaStatus(status)).toBe(titulo);
    });

    it('usa o titulo padrao de 4xx para status nao mapeado', () => {
      expect(tituloParaStatus(418)).toBe('Requisição inválida');
    });

    it('usa o titulo padrao de 5xx para status nao mapeado', () => {
      expect(tituloParaStatus(599)).toBe('Erro interno');
    });
  });

  describe('detalheParaStatus', () => {
    it('retorna o detalhe mapeado', () => {
      expect(detalheParaStatus(403)).toBe(
        'Você não tem permissão para acessar este recurso.',
      );
    });

    it('usa o detalhe padrao de 4xx para status nao mapeado', () => {
      expect(detalheParaStatus(418)).toContain('Verifique os dados enviados');
    });

    it('usa o detalhe padrao de 5xx para status nao mapeado', () => {
      expect(detalheParaStatus(599)).toContain('Tente novamente em instantes');
    });

    it('nunca expoe texto em ingles dos erros padrao do Nest', () => {
      for (const status of [400, 401, 403, 404, 405, 500, 502, 503]) {
        expect(detalheParaStatus(status)).not.toMatch(
          /exception|bad request|internal server|not found/i,
        );
      }
    });
  });
});
