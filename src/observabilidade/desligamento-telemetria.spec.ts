import { DesligamentoTelemetria } from './desligamento-telemetria';
import * as sdk from './sdk';

describe('DesligamentoTelemetria', () => {
  it('desliga a telemetria quando a aplicacao encerra', async () => {
    const desligar = jest
      .spyOn(sdk, 'desligarTelemetria')
      .mockResolvedValue(undefined);

    await new DesligamentoTelemetria().onApplicationShutdown();

    expect(desligar).toHaveBeenCalledTimes(1);
    desligar.mockRestore();
  });
});
