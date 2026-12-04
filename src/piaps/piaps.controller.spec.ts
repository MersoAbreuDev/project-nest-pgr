import { PiapsController } from './piaps.controller';
import { PiapsService } from './piaps.service';
import { ListagemPiaps } from './piaps.types';

const LISTAGEM: ListagemPiaps = {
  total: 0,
  tempo_ms: 1,
  consultas_sql: 1,
  itens: [],
};

describe('PiapsController', () => {
  it('repassa os filtros brutos ao service e devolve a listagem', async () => {
    const listar = jest.fn().mockResolvedValue(LISTAGEM);
    const controller = new PiapsController({
      listar,
    } as unknown as PiapsService);

    await expect(controller.listar('ABERTO', 'true')).resolves.toBe(LISTAGEM);

    expect(listar).toHaveBeenCalledWith('ABERTO', 'true');
  });

  it('repassa indefinido quando os filtros nao sao informados', async () => {
    const listar = jest.fn().mockResolvedValue(LISTAGEM);
    const controller = new PiapsController({
      listar,
    } as unknown as PiapsService);

    await controller.listar();

    expect(listar).toHaveBeenCalledWith(undefined, undefined);
  });
});
