import type { Request, Response } from 'express';
import {
  MENSAGEM_FALHA_NA_CONSULTA,
  MENSAGEM_ROTA_INVALIDA,
  VisualizadorController,
} from './visualizador.controller';
import { VisualizadorService } from './visualizador.service';

function criar(consultar: jest.Mock) {
  const controller = new VisualizadorController({
    consultar,
  } as unknown as VisualizadorService);
  const res = { status: jest.fn() } as unknown as Response;
  const req = (porta?: number) =>
    ({ socket: { localPort: porta } }) as unknown as Request;
  return { controller, res, req };
}

describe('VisualizadorController', () => {
  it('consulta a rota pela porta em que a requisicao chegou', async () => {
    const consultar = jest.fn().mockResolvedValue({
      status: 200,
      duracaoMs: 3,
      bytes: 2,
      texto: '{}',
    });
    const { controller, res, req } = criar(consultar);

    const html = await controller.pagina('/api/piaps', req(4321), res);

    expect(consultar).toHaveBeenCalledWith(4321, '/api/piaps');
    expect(html).toContain('<span class="selo sucesso">200</span>');
    expect(res.status).not.toHaveBeenCalled();
  });

  it('sem porta conhecida usa zero, o que faz a consulta falhar com aviso', async () => {
    const consultar = jest.fn().mockRejectedValue(new Error('recusada'));
    const { controller, res, req } = criar(consultar);

    const html = await controller.pagina('/health', req(), res);

    expect(consultar).toHaveBeenCalledWith(0, '/health');
    expect(res.status).toHaveBeenCalledWith(502);
    expect(html).toContain(MENSAGEM_FALHA_NA_CONSULTA);
  });

  it('sem rota, mostra o formulario sem consultar nada', async () => {
    const consultar = jest.fn();
    const { controller, res, req } = criar(consultar);

    const html = await controller.pagina(undefined, req(1), res);

    expect(consultar).not.toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
    expect(html).toContain('Digite uma rota da API');
  });

  it('rota invalida responde 400 com a mensagem e a rota digitada', async () => {
    const consultar = jest.fn();
    const { controller, res, req } = criar(consultar);

    const html = await controller.pagina('/docs', req(1), res);

    expect(consultar).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(html).toContain(MENSAGEM_ROTA_INVALIDA);
    expect(html).toContain('value="/docs"');
  });

  it('rota repetida na consulta e tratada como invalida', async () => {
    const { controller, res, req } = criar(jest.fn());

    const html = await controller.pagina(['/api/a', '/api/b'], req(1), res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(html).toContain('<input name="rota" value=""');
  });
});
