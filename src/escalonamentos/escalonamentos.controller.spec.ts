import { EscalonamentosController } from './escalonamentos.controller';
import { EscalonamentosService } from './escalonamentos.service';
import { ListagemEscalonamentos } from './escalonamentos.types';

describe('EscalonamentosController', () => {
  const resposta: ListagemEscalonamentos = {
    total: 0,
    tempo_ms: 1,
    consultas_sql: 1,
    itens: [],
  };

  it('delega ao service repassando os filtros de query', async () => {
    const listar = jest.fn().mockResolvedValue(resposta);
    const controller = new EscalonamentosController({
      listar,
    } as unknown as EscalonamentosService);

    await expect(controller.listar('N1', 'N2')).resolves.toBe(resposta);

    expect(listar).toHaveBeenCalledWith('N1', 'N2');
  });

  it('repassa filtros ausentes como undefined', async () => {
    const listar = jest.fn().mockResolvedValue(resposta);
    const controller = new EscalonamentosController({
      listar,
    } as unknown as EscalonamentosService);

    await controller.listar();

    expect(listar).toHaveBeenCalledWith(undefined, undefined);
  });
});
