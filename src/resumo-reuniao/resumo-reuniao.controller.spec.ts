import type { Request } from 'express';
import { ResumoReuniaoController } from './resumo-reuniao.controller';
import { ResumoReuniaoService } from './resumo-reuniao.service';
import { RespostaResumoReuniao } from './resumo-reuniao.types';

const RESPOSTA = { tempo_ms: 1 } as RespostaResumoReuniao;

function criarController() {
  const obter = jest.fn().mockResolvedValue(RESPOSTA);
  const controller = new ResumoReuniaoController({
    obter,
  } as unknown as ResumoReuniaoService);
  return { controller, obter };
}

function requisicao(path: string): Request {
  return { path } as Request;
}

describe('ResumoReuniaoController', () => {
  it('repassa o caminho ao service e devolve a resposta', async () => {
    const { controller, obter } = criarController();

    await expect(
      controller.obter(requisicao('/api/reunioes/5/resumo')),
    ).resolves.toBe(RESPOSTA);

    expect(obter).toHaveBeenCalledWith('/api/reunioes/5/resumo');
  });

  it('a rota de compatibilidade com o legado usa o mesmo service', async () => {
    const { controller, obter } = criarController();

    await expect(
      controller.obterPorCaminhoDoLegado(
        requisicao('/api/reunioes/5/extra/resumo'),
      ),
    ).resolves.toBe(RESPOSTA);

    expect(obter).toHaveBeenCalledWith('/api/reunioes/5/extra/resumo');
  });
});
