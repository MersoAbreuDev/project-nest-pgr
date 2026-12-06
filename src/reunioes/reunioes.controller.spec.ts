import { ReunioesController } from './reunioes.controller';
import { ReunioesService } from './reunioes.service';
import { ListagemReunioes } from './reunioes.types';

const LISTAGEM: ListagemReunioes = {
  total: 0,
  tempo_ms: 1,
  consultas_sql: 1,
  itens: [],
};

describe('ReunioesController', () => {
  it('repassa os filtros brutos ao service e devolve a listagem', async () => {
    const listar = jest.fn().mockResolvedValue(LISTAGEM);
    const controller = new ReunioesController({
      listar,
    } as unknown as ReunioesService);

    await expect(controller.listar('2', 'N3', 'A')).resolves.toBe(LISTAGEM);

    expect(listar).toHaveBeenCalledWith('2', 'N3', 'A');
  });

  it('repassa indefinido quando os filtros nao sao informados', async () => {
    const listar = jest.fn().mockResolvedValue(LISTAGEM);
    const controller = new ReunioesController({
      listar,
    } as unknown as ReunioesService);

    await controller.listar();

    expect(listar).toHaveBeenCalledWith(undefined, undefined, undefined);
  });
});
