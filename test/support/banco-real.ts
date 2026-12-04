import { INestApplication } from '@nestjs/common';
import {
  criarAppComBancoReal,
  nomesDeIndices,
  planoDeExecucao,
} from './app-teste';
import { executarComBancoReal } from './paridade-legado';

export const suiteComBancoReal = executarComBancoReal
  ? describe
  : describe.skip;

export function usarBancoReal(): () => INestApplication {
  let app: INestApplication;

  beforeAll(async () => {
    app = await criarAppComBancoReal();
  });

  afterAll(async () => {
    await app.close();
  });

  return () => app;
}

export interface ConsultaComIndice {
  descricao: string;
  sql: string;
  indice: string;
}

export function descreverIndicesDeApoio(
  obterApp: () => INestApplication,
  tabelas: string[],
  indices: string[],
  consultas: ConsultaComIndice[],
): void {
  describe('indices de apoio', () => {
    it('existem no banco', async () => {
      const nomes = await nomesDeIndices(obterApp(), tabelas);

      expect(nomes).toEqual(expect.arrayContaining(indices));
    });

    it.each(consultas)(
      '$descricao usa o indice, e nao varre a tabela',
      async ({ sql, indice }) => {
        const texto = await planoDeExecucao(obterApp(), sql);

        expect(texto).toContain(indice);
        expect(texto).not.toContain('Seq Scan');
      },
    );
  });
}
