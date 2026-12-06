import { DadosStatus, JANELAS, StatusService } from './status.service';
import { StatusController } from './status.controller';

describe('StatusController', () => {
  const dados = {
    geral: 'operacional',
    motivo: 'Tudo certo.',
    banco: { disponivel: true, latenciaMs: 2 },
    iniciadoEm: 0,
    geradoEm: 60_000,
    consultasAcumuladas: 1,
    janela: JANELAS[0],
    janelas: JANELAS,
    resumo: {
      requisicoes: 0,
      errosCliente: 0,
      errosServidor: 0,
      taxaErroServidor: 0,
      mediaMs: null,
      p95Ms: null,
      maxMs: null,
    },
    serie: [],
  } as DadosStatus;

  function criar() {
    const obter = jest.fn().mockResolvedValue(dados);
    const controller = new StatusController({
      obter,
    } as unknown as StatusService);
    return { controller, obter };
  }

  it('renderiza a pagina com os dados da janela pedida', async () => {
    const { controller, obter } = criar();

    const html = await controller.pagina('6h');

    expect(obter).toHaveBeenCalledWith(JANELAS[1]);
    expect(html).toContain('<strong>Operacional</strong>');
  });

  it('usa a janela padrao quando nenhuma e informada', async () => {
    const { controller, obter } = criar();

    await controller.pagina();

    expect(obter).toHaveBeenCalledWith(JANELAS[0]);
  });
});
