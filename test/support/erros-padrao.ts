import { INestApplication } from '@nestjs/common';
import request from 'supertest';

export function descreverMetodoNaoPermitido(
  obterApp: () => INestApplication,
  query: jest.Mock,
  caminho: string,
): void {
  describe('405', () => {
    it.each(['post', 'put', 'patch', 'delete'] as const)(
      '%s responde 405 sem tocar no banco',
      async (metodo) => {
        const res = await request(obterApp().getHttpServer())
          [metodo](caminho)
          .expect(405);

        expect(res.body.erro).toBeDefined();
        expect(query).not.toHaveBeenCalled();
      },
    );
  });
}

export function descreverFalhasDoBanco(
  obterApp: () => INestApplication,
  query: jest.Mock,
  caminho: string,
  termoInterno: string,
): void {
  describe('falhas do banco', () => {
    it('falha na consulta responde mensagem amigavel sem vazar detalhes', async () => {
      query.mockRejectedValue(
        new Error(`relation "${termoInterno}" does not exist at position 123`),
      );

      const res = await request(obterApp().getHttpServer())
        .get(caminho)
        .expect(500);

      expect(res.body.erro).toBe('Erro interno');
      expect(JSON.stringify(res.body)).not.toContain(termoInterno);
      expect(res.body.detalhe).toBe(
        'Não foi possível processar sua solicitação. Tente novamente em instantes.',
      );
    });

    it('banco indisponivel responde mensagem especifica', async () => {
      query.mockRejectedValue(
        Object.assign(new Error('conexao recusada'), { code: 'ECONNREFUSED' }),
      );

      const res = await request(obterApp().getHttpServer())
        .get(caminho)
        .expect(500);

      expect(res.body.erro).toBe('Banco de dados indisponível');
    });
  });
}
