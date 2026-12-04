import { BadRequestException } from '@nestjs/common';
import {
  criarContexto,
  executarComContexto,
  registrarConsulta,
} from '../observabilidade/contexto-requisicao';
import { PiapsRepository } from './piaps.repository';
import { PiapsService } from './piaps.service';
import {
  ComentarioDoPiapRow,
  EscalonamentoDoPiapRow,
  PiapRow,
} from './piaps.types';

function piap(id: string, parcial: Partial<PiapRow> = {}): PiapRow {
  return {
    id,
    planta_id: 5,
    reuniao_id: '2',
    autor_id: 65,
    autor_nome: 'Autor',
    autor_cargo: 'Operador',
    problema: `Problema ${id}`,
    impacto: 'Impacto',
    acao_imediata: 'Acao',
    top3: false,
    go_and_see: false,
    suporte_solicitado: true,
    status: 'ABERTO',
    criado_em: '2026-10-22 08:15:00',
    ...parcial,
  };
}

function escalonamento(id: string, piapId: string): EscalonamentoDoPiapRow {
  return {
    id,
    piap_id: piapId,
    nivel_origem: 'N4',
    nivel_destino: 'N5',
    campo_escalonado_id: null,
    motivo: 'Subida',
    criado_em: '2026-10-22 09:00:00',
  };
}

function comentario(id: string, piapId: string): ComentarioDoPiapRow {
  return {
    id,
    piap_id: piapId,
    autor: 'Fulano',
    texto: 'Texto',
    criado_em: '2026-12-01 12:30:00',
  };
}

function criarService(
  dados: {
    piaps?: PiapRow[];
    escalonamentos?: EscalonamentoDoPiapRow[];
    comentarios?: ComentarioDoPiapRow[];
  } = {},
) {
  const listar = jest.fn().mockImplementation(async () => {
    registrarConsulta(1);
    return dados.piaps ?? [piap('1')];
  });
  const listarEscalonamentos = jest.fn().mockImplementation(async () => {
    registrarConsulta(1);
    return dados.escalonamentos ?? [];
  });
  const listarComentarios = jest.fn().mockImplementation(async () => {
    registrarConsulta(1);
    return dados.comentarios ?? [];
  });
  const service = new PiapsService({
    listar,
    listarEscalonamentos,
    listarComentarios,
  } as unknown as PiapsRepository);
  return { service, listar, listarEscalonamentos, listarComentarios };
}

function emRequisicao<T>(executar: () => Promise<T>): Promise<T> {
  return executarComContexto(criarContexto('teste'), executar);
}

async function erroDe(
  promessa: Promise<unknown>,
): Promise<BadRequestException> {
  try {
    await promessa;
  } catch (erro) {
    return erro as BadRequestException;
  }
  throw new Error('era esperado um erro');
}

describe('PiapsService', () => {
  it('monta o contrato com total, tempo, consultas e itens', async () => {
    const { service } = criarService({
      piaps: [piap('1'), piap('2')],
      escalonamentos: [escalonamento('10', '1')],
      comentarios: [comentario('20', '2')],
    });

    const resultado = await emRequisicao(() =>
      service.listar(undefined, undefined),
    );

    expect(resultado.total).toBe(2);
    expect(resultado.tempo_ms).toEqual(expect.any(Number));
    expect(resultado.tempo_ms).toBeGreaterThanOrEqual(0);
    expect(resultado.itens).toHaveLength(2);
  });

  it('executa exatamente 3 consultas, qualquer que seja o numero de PIAPs', async () => {
    const piaps = Array.from({ length: 12 }, (_, i) => piap(String(i + 1)));
    const { service, listar, listarEscalonamentos, listarComentarios } =
      criarService({ piaps });

    const resultado = await emRequisicao(() =>
      service.listar(undefined, undefined),
    );

    expect(resultado.consultas_sql).toBe(3);
    expect(listar).toHaveBeenCalledTimes(1);
    expect(listarEscalonamentos).toHaveBeenCalledTimes(1);
    expect(listarComentarios).toHaveBeenCalledTimes(1);
  });

  it('busca escalonamentos e comentarios de todos os PIAPs de uma vez, com limite de 5 comentarios', async () => {
    const { service, listarEscalonamentos, listarComentarios } = criarService({
      piaps: [piap('1'), piap('2'), piap('3')],
    });

    await service.listar(undefined, undefined);

    expect(listarEscalonamentos).toHaveBeenCalledWith(['1', '2', '3']);
    expect(listarComentarios).toHaveBeenCalledWith(['1', '2', '3'], 5);
  });

  it('usa o limite padrao de 12 PIAPs', async () => {
    const { service, listar } = criarService();

    await service.listar(undefined, undefined);

    expect(listar).toHaveBeenCalledWith({}, 12);
  });

  it('distribui escalonamentos e comentarios para o PIAP correto', async () => {
    const { service } = criarService({
      piaps: [piap('1'), piap('2'), piap('3')],
      escalonamentos: [
        escalonamento('10', '1'),
        escalonamento('11', '1'),
        escalonamento('12', '3'),
      ],
      comentarios: [comentario('20', '2'), comentario('21', '3')],
    });

    const { itens } = await service.listar(undefined, undefined);

    expect(itens[0].escalonamentos.map((e) => e.id)).toEqual([10, 11]);
    expect(itens[0].comentarios).toEqual([]);
    expect(itens[1].escalonamentos).toEqual([]);
    expect(itens[1].comentarios.map((c) => c.id)).toEqual([20]);
    expect(itens[2].escalonamentos.map((e) => e.id)).toEqual([12]);
    expect(itens[2].comentarios.map((c) => c.id)).toEqual([21]);
  });

  it('sem PIAPs, nao consulta escalonamentos nem comentarios', async () => {
    const { service, listarEscalonamentos, listarComentarios } = criarService({
      piaps: [],
    });

    const resultado = await emRequisicao(() =>
      service.listar(undefined, undefined),
    );

    expect(resultado).toMatchObject({ total: 0, itens: [], consultas_sql: 1 });
    expect(listarEscalonamentos).not.toHaveBeenCalled();
    expect(listarComentarios).not.toHaveBeenCalled();
  });

  it('consultas_sql e zero quando nao ha requisicao em andamento', async () => {
    const { service } = criarService();

    const resultado = await service.listar(undefined, undefined);

    expect(resultado.consultas_sql).toBe(0);
  });

  describe('filtros', () => {
    it('normaliza o status para maiusculas antes de consultar', async () => {
      const { service, listar } = criarService();

      await service.listar('  aberto ', undefined);

      expect(listar).toHaveBeenCalledWith({ status: 'ABERTO' }, 12);
    });

    it('ignora status em branco', async () => {
      const { service, listar } = criarService();

      await service.listar('   ', undefined);

      expect(listar).toHaveBeenCalledWith({}, 12);
    });

    it.each([
      ['true', true],
      ['sim', true],
      ['1', true],
      ['false', false],
      ['nao', false],
      ['0', false],
    ])('top3=%s vira %s', async (bruto, esperado) => {
      const { service, listar } = criarService();

      await service.listar(undefined, bruto);

      expect(listar).toHaveBeenCalledWith({ top3: esperado }, 12);
    });

    it('ignora top3 desconhecido sem erro', async () => {
      const { service, listar } = criarService();

      await service.listar(undefined, 'talvez');

      expect(listar).toHaveBeenCalledWith({}, 12);
    });

    it('combina status e top3', async () => {
      const { service, listar } = criarService();

      await service.listar('ABERTO', 'true');

      expect(listar).toHaveBeenCalledWith({ status: 'ABERTO', top3: true }, 12);
    });
  });

  describe('validacao', () => {
    it.each(['A-B', "X' OR 1=1--", ['A', 'B']])(
      'rejeita status %j com 400 e a mensagem do legado, sem consultar o banco',
      async (invalido) => {
        const { service, listar } = criarService();

        const erro = await erroDe(service.listar(invalido, undefined));

        expect(erro).toBeInstanceOf(BadRequestException);
        expect(erro.getStatus()).toBe(400);
        expect(erro.getResponse()).toEqual({
          erro: 'Filtro de status inválido',
        });
        expect(listar).not.toHaveBeenCalled();
      },
    );

    it('o status invalido tem prioridade mesmo com top3 valido', async () => {
      const { service } = criarService();

      const erro = await erroDe(service.listar('X-Y', 'true'));

      expect(erro.getResponse()).toEqual({ erro: 'Filtro de status inválido' });
    });
  });

  it('propaga falhas do repositorio sem engolir o erro', async () => {
    const { service, listarEscalonamentos } = criarService();
    listarEscalonamentos.mockRejectedValue(new Error('banco caiu'));

    await expect(service.listar(undefined, undefined)).rejects.toThrow(
      'banco caiu',
    );
  });
});
