import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  InternalServerErrorException,
  MethodNotAllowedException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { mapException, RequestInfo } from './error-mapper';

function corpo(
  exception: unknown,
  request: RequestInfo,
): Record<string, unknown> {
  return { ...mapException(exception, request).body };
}

const GET: RequestInfo = { method: 'GET', path: '/api/inexistente' };
const POST: RequestInfo = { method: 'POST', path: '/health' };

describe('mapException', () => {
  describe('HttpException com corpo do dominio (campo erro)', () => {
    it('repassa o corpo e o status como foram definidos', () => {
      const exception = new BadRequestException({
        erro: 'plantaId inválido',
        valor_recebido: 'abc',
      });

      expect(mapException(exception, GET)).toEqual({
        status: 400,
        body: { erro: 'plantaId inválido', valor_recebido: 'abc' },
      });
    });

    it('preserva o 404 de recurso inexistente do dominio', () => {
      const exception = new NotFoundException({
        erro: 'Reunião não encontrada',
      });

      expect(mapException(exception, GET)).toEqual({
        status: 404,
        body: { erro: 'Reunião não encontrada' },
      });
    });

    it('nao reescreve para 405 quando o 404 e do dominio', () => {
      const exception = new NotFoundException({
        erro: 'Planta não encontrada',
      });

      expect(mapException(exception, POST).status).toBe(404);
    });
  });

  describe('rota inexistente e metodo nao permitido', () => {
    it('GET em rota inexistente vira 404 no formato do legado', () => {
      expect(mapException(new NotFoundException('Cannot GET /x'), GET)).toEqual(
        {
          status: 404,
          body: { erro: 'Rota não encontrada', caminho: '/api/inexistente' },
        },
      );
    });

    it('mostra o caminho da rota inexistente como o legado, a partir da URL original', () => {
      const request = {
        method: 'GET',
        path: '/api/%25ZZ',
        originalUrl: '/api/%75%2f%ZZ?q=%ZZ',
      };

      expect(mapException(new NotFoundException(), request)).toEqual({
        status: 404,
        body: { erro: 'Rota não encontrada', caminho: '/api/u%2F%25ZZ' },
      });
    });

    it('metodo diferente de GET vira 405 mesmo quando a rota nao existe', () => {
      const request = { method: 'DELETE', path: '/qualquer' };

      expect(mapException(new NotFoundException(), request)).toEqual({
        status: 405,
        body: { erro: 'Método não permitido', metodo_recebido: 'DELETE' },
      });
    });

    it('MethodNotAllowedException vira 405 com o metodo recebido', () => {
      expect(mapException(new MethodNotAllowedException(), POST)).toEqual({
        status: 405,
        body: { erro: 'Método não permitido', metodo_recebido: 'POST' },
      });
    });
  });

  describe('HttpException padrao do Nest', () => {
    it('400 padrao troca o texto em ingles por mensagem amigavel', () => {
      const { status, body } = mapException(new BadRequestException(), GET);

      expect(status).toBe(400);
      expect(body).toEqual({
        erro: 'Requisição inválida',
        detalhe:
          'A requisição é inválida. Verifique os dados enviados e tente novamente.',
      });
    });

    it('inclui a lista de mensagens de validacao quando existir', () => {
      const exception = new BadRequestException({
        message: ['campo a é obrigatório', 'campo b inválido'],
        error: 'Bad Request',
        statusCode: 400,
      });

      const body = corpo(exception, GET);

      expect(body.mensagens).toEqual([
        'campo a é obrigatório',
        'campo b inválido',
      ]);
    });

    it('ignora itens que nao sao texto na lista de mensagens', () => {
      const exception = new BadRequestException({
        message: ['valida', 10, null],
      });

      expect(corpo(exception, GET).mensagens).toEqual(['valida']);
    });

    it('nao inclui mensagens quando message nao e uma lista', () => {
      const exception = new BadRequestException({ message: 'texto solto' });

      expect(mapException(exception, GET).body).not.toHaveProperty('mensagens');
    });

    it('nao inclui mensagens quando a lista esta vazia', () => {
      const exception = new BadRequestException({ message: [] });

      expect(mapException(exception, GET).body).not.toHaveProperty('mensagens');
    });

    it('nao repassa o texto de uma HttpException criada com string', () => {
      const exception = new HttpException('detalhe interno secreto', 409);

      const { status, body } = mapException(exception, GET);

      expect(status).toBe(409);
      expect(JSON.stringify(body)).not.toContain('secreto');
      expect(body.erro).toBe('Conflito de estado');
    });

    it.each([
      [new UnauthorizedException(), 401, 'Não autorizado'],
      [new ForbiddenException(), 403, 'Acesso negado'],
      [new ConflictException(), 409, 'Conflito de estado'],
      [new BadGatewayException(), 502, 'Falha de comunicação'],
      [new InternalServerErrorException(), 500, 'Erro interno'],
    ])(
      'mapeia %p para o status e titulo corretos',
      (exception, status, erro) => {
        const result = mapException(exception, GET);

        expect(result.status).toBe(status);
        expect(result.body.erro).toBe(erro);
        expect(corpo(exception, GET).detalhe).toEqual(expect.any(String));
      },
    );

    it('usa mensagem generica para status sem mapeamento especifico', () => {
      const { status, body } = mapException(new HttpException('x', 418), GET);

      expect(status).toBe(418);
      expect(body.erro).toBe('Requisição inválida');
    });
  });

  describe('erros com status HTTP que nao sao HttpException', () => {
    it('usa statusCode quando presente', () => {
      const erro = Object.assign(new Error('entity.parse.failed'), {
        statusCode: 400,
      });

      expect(mapException(erro, POST)).toEqual({
        status: 400,
        body: {
          erro: 'Requisição inválida',
          detalhe:
            'A requisição é inválida. Verifique os dados enviados e tente novamente.',
        },
      });
    });

    it('usa status quando statusCode nao existe', () => {
      const erro = Object.assign(new Error('too large'), { status: 413 });

      expect(mapException(erro, GET).status).toBe(413);
    });

    it.each([
      [{ status: 200 }],
      [{ status: 399 }],
      [{ status: 600 }],
      [{ status: 'abc' }],
      [{ status: 404.5 }],
    ])('ignora status fora da faixa 400-599 (%p)', (erro) => {
      expect(mapException(erro, GET).status).toBe(500);
    });
  });

  describe('erros de banco de dados', () => {
    it('banco indisponivel vira 500 com mensagem amigavel', () => {
      const erro = Object.assign(new Error(''), { code: 'ECONNREFUSED' });

      expect(mapException(erro, GET)).toEqual({
        status: 500,
        body: {
          erro: 'Banco de dados indisponível',
          detalhe:
            'Não foi possível acessar o banco de dados no momento. Tente novamente em instantes.',
        },
      });
    });

    it('timeout de consulta vira 500 com mensagem propria', () => {
      const erro = Object.assign(new Error('canceling statement'), {
        code: '57014',
      });

      const { status, body } = mapException(erro, GET);

      expect(status).toBe(500);
      expect(body.erro).toBe('Consulta demorou demais');
    });

    it('dado invalido vira 400', () => {
      const erro = Object.assign(
        new Error('invalid input syntax for type bigint: "abc"'),
        { code: '22P02' },
      );

      const { status, body } = mapException(erro, GET);

      expect(status).toBe(400);
      expect(body.erro).toBe('Parâmetro inválido');
      expect(JSON.stringify(body)).not.toContain('bigint');
    });
  });

  describe('qualquer outro erro', () => {
    it('Error comum vira 500 sem vazar a mensagem interna', () => {
      const { status, body } = mapException(
        new Error('password authentication failed for user "pgr_dev"'),
        GET,
      );

      expect(status).toBe(500);
      expect(body).toEqual({
        erro: 'Erro interno',
        detalhe:
          'Não foi possível processar sua solicitação. Tente novamente em instantes.',
      });
      expect(JSON.stringify(body)).not.toContain('pgr_dev');
    });

    it.each([
      ['texto solto'],
      [null],
      [undefined],
      [42],
      [{ qualquer: 'coisa' }],
    ])('valor lancado que nao e Error (%p) vira 500', (valor) => {
      const { status, body } = mapException(valor, GET);

      expect(status).toBe(500);
      expect(body.erro).toBe('Erro interno');
    });
  });
});
