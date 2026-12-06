import { TEMPO_LIMITE_MS, VisualizadorService } from './visualizador.service';

describe('VisualizadorService', () => {
  let buscar: jest.SpyInstance;

  beforeEach(() => {
    buscar = jest.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('consulta a propria API pela porta local e mede a resposta', async () => {
    buscar.mockResolvedValue(new Response('{"ok":"ação"}', { status: 201 }));

    const resultado = await new VisualizadorService().consultar(
      3300,
      '/api/piaps?nivel=N1',
    );

    expect(buscar).toHaveBeenCalledWith(
      'http://127.0.0.1:3300/api/piaps?nivel=N1',
      expect.objectContaining({
        redirect: 'manual',
        signal: expect.any(AbortSignal),
      }),
    );
    expect(resultado).toEqual({
      status: 201,
      duracaoMs: expect.any(Number),
      bytes: 15,
      texto: '{"ok":"ação"}',
    });
    expect(TEMPO_LIMITE_MS).toBe(10_000);
  });

  it('propaga a falha de conexao para quem chamou', async () => {
    buscar.mockRejectedValue(new TypeError('fetch failed'));

    await expect(
      new VisualizadorService().consultar(3300, '/health'),
    ).rejects.toThrow('fetch failed');
  });
});
