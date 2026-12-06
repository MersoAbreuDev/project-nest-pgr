import { paraKpi, paraSnapshots } from './dashboard.mapper';
import { SnapshotMedicaoRow } from './dashboard.types';

function linha(parcial: Partial<SnapshotMedicaoRow> = {}): SnapshotMedicaoRow {
  return {
    snapshot_id: '10',
    planta_id: 2,
    periodo: '2026-12-31',
    delay: 11.5,
    speed_loss: 14.7,
    waste: 3.4,
    oee: 59.7,
    kpi_json: { tendencia: 'QUEDA' },
    recalculado: true,
    medicao_id: '100',
    indicador_id: 1,
    indicador_encontrado_id: 1,
    indicador_nome: 'Delay',
    indicador_unidade: '%',
    indicador_meta: 8,
    limite_verde: 4,
    limite_amarelo: 8,
    real: 6,
    acumulado: 5.5,
    override_valor: null,
    origem: 'TELEMETRIA',
    meta_id: null,
    meta_valor: null,
    meta_tipo_periodo: null,
    ...parcial,
  };
}

describe('paraKpi', () => {
  it('monta o KPI com a meta padrao do indicador quando nao ha meta do periodo', () => {
    expect(paraKpi(linha())).toEqual({
      medicao_id: 100,
      indicador_id: 1,
      nome: 'Delay',
      unidade: '%',
      real: 6,
      acumulado: 5.5,
      override_valor: null,
      valor_efetivo: 6,
      meta: 8,
      tipo_periodo: 'DIA',
      origem: 'TELEMETRIA',
      semaforo: 'AMARELO',
    });
  });

  it('mantem a ordem dos campos do contrato do legado', () => {
    expect(Object.keys(paraKpi(linha()))).toEqual([
      'medicao_id',
      'indicador_id',
      'nome',
      'unidade',
      'real',
      'acumulado',
      'override_valor',
      'valor_efetivo',
      'meta',
      'tipo_periodo',
      'origem',
      'semaforo',
    ]);
  });

  describe('override', () => {
    it('usa o valor informado manualmente no lugar do real', () => {
      const kpi = paraKpi(linha({ override_valor: '3,5', real: 6 }));

      expect(kpi.override_valor).toBe(35);
      expect(kpi.valor_efetivo).toBe(35);
      expect(kpi.semaforo).toBe('VERMELHO');
    });

    it('aceita override zero', () => {
      const kpi = paraKpi(linha({ override_valor: '0', real: 6 }));

      expect(kpi.override_valor).toBe(0);
      expect(kpi.valor_efetivo).toBe(0);
    });

    it.each([null, '', '   ', 'abc'])(
      'ignora o override %j e usa o real',
      (override) => {
        const kpi = paraKpi(linha({ override_valor: override, real: 6 }));

        expect(kpi.override_valor).toBeNull();
        expect(kpi.valor_efetivo).toBe(6);
      },
    );
  });

  describe('meta', () => {
    it('usa a meta do periodo e o tipo de periodo', () => {
      const kpi = paraKpi(
        linha({ meta_id: '1', meta_valor: ' 9.5 ', meta_tipo_periodo: 'MES' }),
      );

      expect(kpi.meta).toBe(9.5);
      expect(kpi.tipo_periodo).toBe('MES');
    });

    it('cai na meta do indicador quando o valor da meta nao e numerico', () => {
      const kpi = paraKpi(
        linha({ meta_id: '1', meta_valor: 'abc', meta_tipo_periodo: 'ANO' }),
      );

      expect(kpi.meta).toBe(8);
      expect(kpi.tipo_periodo).toBe('ANO');
    });

    it('cai na meta do indicador quando o valor da meta e nulo', () => {
      const kpi = paraKpi(linha({ meta_id: '1', meta_valor: null }));

      expect(kpi.meta).toBe(8);
    });

    it.each([null, '', '  '])(
      'usa DIA quando o tipo de periodo da meta e %j',
      (tipo) => {
        const kpi = paraKpi(
          linha({ meta_id: '1', meta_valor: '5', meta_tipo_periodo: tipo }),
        );

        expect(kpi.tipo_periodo).toBe('DIA');
      },
    );

    it('usa zero quando o indicador nao tem meta padrao', () => {
      expect(paraKpi(linha({ indicador_meta: null })).meta).toBe(0);
    });
  });

  describe('valores padrao para nulos', () => {
    it('usa zero, origem SISTEMA e unidade percentual', () => {
      const kpi = paraKpi(
        linha({
          real: null,
          acumulado: null,
          origem: null,
          indicador_unidade: null,
          limite_verde: null,
          limite_amarelo: null,
        }),
      );

      expect(kpi).toMatchObject({
        real: 0,
        acumulado: 0,
        origem: 'SISTEMA',
        unidade: '%',
        valor_efetivo: 0,
        semaforo: 'VERDE',
      });
    });

    it('usa Desconhecido quando o nome do indicador e nulo', () => {
      expect(paraKpi(linha({ indicador_nome: null })).nome).toBe(
        'Desconhecido',
      );
    });
  });

  describe('indicador nao encontrado', () => {
    const semIndicador = {
      indicador_id: null,
      indicador_encontrado_id: null,
      indicador_nome: null,
      indicador_unidade: null,
      indicador_meta: null,
      limite_verde: null,
      limite_amarelo: null,
    };

    it('usa nome desconhecido, unidade percentual, meta zero e semaforo verde', () => {
      expect(paraKpi(linha({ ...semIndicador, real: 500 }))).toMatchObject({
        indicador_id: 0,
        nome: 'Desconhecido',
        unidade: '%',
        meta: 0,
        semaforo: 'VERDE',
      });
    });

    it('ainda usa a meta do periodo quando ela existe', () => {
      const kpi = paraKpi(
        linha({
          ...semIndicador,
          meta_id: '1',
          meta_valor: '12',
          meta_tipo_periodo: 'MES',
        }),
      );

      expect(kpi.meta).toBe(12);
      expect(kpi.tipo_periodo).toBe('MES');
    });

    it('usa zero quando a meta do periodo tambem nao e numerica', () => {
      const kpi = paraKpi(
        linha({ ...semIndicador, meta_id: '1', meta_valor: 'x' }),
      );

      expect(kpi.meta).toBe(0);
    });
  });

  describe('semaforo do OEE', () => {
    it('trata maior como melhor', () => {
      const kpi = paraKpi(
        linha({
          indicador_nome: 'OEE',
          limite_verde: 85,
          limite_amarelo: 75,
          real: 80,
        }),
      );

      expect(kpi.semaforo).toBe('AMARELO');
    });
  });
});

describe('paraSnapshots', () => {
  it('agrupa as medicoes de cada snapshot, preservando a ordem', () => {
    const snapshots = paraSnapshots([
      linha({ snapshot_id: '10', medicao_id: '100' }),
      linha({ snapshot_id: '10', medicao_id: '101' }),
      linha({ snapshot_id: '9', periodo: '2026-12-30', medicao_id: '90' }),
    ]);

    expect(snapshots.map((s) => [s.id, s.kpis.length])).toEqual([
      [10, 2],
      [9, 1],
    ]);
    expect(snapshots[0].kpis.map((k) => k.medicao_id)).toEqual([100, 101]);
  });

  it('monta o snapshot sem medicoes quando a linha nao tem medicao', () => {
    const snapshots = paraSnapshots([linha({ medicao_id: null })]);

    expect(snapshots).toHaveLength(1);
    expect(snapshots[0].kpis).toEqual([]);
  });

  it('devolve lista vazia sem linhas', () => {
    expect(paraSnapshots([])).toEqual([]);
  });

  it('converte os campos e mantem a ordem do contrato do legado', () => {
    const [snapshot] = paraSnapshots([linha({ medicao_id: null })]);

    expect(snapshot).toEqual({
      id: 10,
      planta_id: 2,
      periodo: '2026-12-31',
      delay: 11.5,
      speed_loss: 14.7,
      waste: 3.4,
      oee: 59.7,
      tendencia: 'QUEDA',
      recalculado: true,
      kpis: [],
    });
    expect(Object.keys(snapshot)).toEqual([
      'id',
      'planta_id',
      'periodo',
      'delay',
      'speed_loss',
      'waste',
      'oee',
      'tendencia',
      'recalculado',
      'kpis',
    ]);
  });

  it('usa zero e falso para valores nulos', () => {
    const [snapshot] = paraSnapshots([
      linha({
        medicao_id: null,
        planta_id: null,
        delay: null,
        speed_loss: null,
        waste: null,
        oee: null,
        recalculado: null,
      }),
    ]);

    expect(snapshot).toMatchObject({
      planta_id: 0,
      delay: 0,
      speed_loss: 0,
      waste: 0,
      oee: 0,
      recalculado: false,
    });
  });

  it('calcula a tendencia pelo OEE do snapshot anterior da lista quando o valor gravado nao e texto', () => {
    const snapshots = paraSnapshots([
      linha({ snapshot_id: '3', oee: 80, kpi_json: { tendencia: 'QUEDA' } }),
      linha({ snapshot_id: '2', oee: 70, kpi_json: { tendencia: 5 } }),
      linha({ snapshot_id: '1', oee: 90, kpi_json: null }),
    ]);

    expect(snapshots.map((s) => s.tendencia)).toEqual([
      'QUEDA',
      'QUEDA',
      'ESTAVEL',
    ]);
  });

  it('o primeiro snapshot sem tendencia texto fica ESTAVEL por nao ter anterior', () => {
    const [primeiro] = paraSnapshots([
      linha({ medicao_id: null, oee: 90, kpi_json: { tendencia: 5 } }),
    ]);

    expect(primeiro.tendencia).toBe('ESTAVEL');
  });
});
