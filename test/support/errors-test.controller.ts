import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
} from '@nestjs/common';

@Controller('teste-erros')
export class ErrorsTestController {
  @Get('inesperado')
  inesperado(): never {
    throw new Error('password authentication failed for user "pgr_dev"');
  }

  @Get('texto')
  texto(): never {
    throw 'falha em texto puro';
  }

  @Get('dominio')
  dominio(): never {
    throw new BadRequestException({
      erro: 'plantaId inválido',
      valor_recebido: 'abc',
    });
  }

  @Get('nao-encontrado')
  naoEncontrado(): never {
    throw new NotFoundException({ erro: 'Reunião não encontrada' });
  }

  @Get('http-padrao')
  httpPadrao(): never {
    throw new BadRequestException();
  }

  @Get('validacao')
  validacao(): never {
    throw new BadRequestException({
      message: ['plantaId deve ser numérico', 'nivel deve ser N1 a N5'],
      error: 'Bad Request',
      statusCode: 400,
    });
  }

  @Get('proibido')
  proibido(): never {
    throw new ForbiddenException();
  }

  @Get('http-like')
  httpLike(): never {
    throw Object.assign(new Error('request entity too large'), { status: 413 });
  }

  @Get('banco-indisponivel')
  bancoIndisponivel(): never {
    throw Object.assign(new Error(''), { code: 'ECONNREFUSED' });
  }

  @Get('banco-timeout')
  bancoTimeout(): never {
    throw Object.assign(
      new Error('canceling statement due to statement timeout'),
      {
        code: '57014',
      },
    );
  }

  @Get('banco-parametro')
  bancoParametro(): never {
    throw Object.assign(
      new Error('invalid input syntax for type bigint: "99999999999999999999"'),
      { code: '22P02' },
    );
  }
}
