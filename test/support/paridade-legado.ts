import { INestApplication } from '@nestjs/common';
import request from 'supertest';

export interface CasoLegado {
  caminho: string;
  status: number;
  corpo?: Record<string, unknown>;
  igual_a?: string;
}

export type CasosLegado = Record<string, CasoLegado>;

export const executarComBancoReal = process.env.PGR_DB_INTEGRATION === '1';

function semCamposVolateis(
  corpo: Record<string, unknown>,
): Record<string, unknown> {
  const { tempo_ms: _tempo, consultas_sql: _consultas, ...resto } = corpo;
  return resto;
}

function esperadoDe(
  casos: CasosLegado,
  caso: CasoLegado,
): Record<string, unknown> {
  const origem = caso.igual_a ? casos[caso.igual_a] : caso;
  return origem.corpo as Record<string, unknown>;
}

export function descreverParidadeComLegado(
  obterApp: () => INestApplication,
  casos: CasosLegado,
): void {
  describe('paridade com o legado', () => {
    it.each(Object.entries(casos))(
      'caso %s devolve o mesmo que o legado',
      async (_nome, caso) => {
        const res = await request(obterApp().getHttpServer()).get(caso.caminho);

        expect(res.status).toBe(caso.status);
        expect(semCamposVolateis(res.body)).toEqual(esperadoDe(casos, caso));
      },
    );
  });
}
