import {
  indicadorRow,
  pilar,
  resumoRow,
  resumoRowSemFilhos,
} from '../../test/support/resumo-reuniao-linhas';
import {
  paraIndicadores,
  paraResposta,
  somarTempoDosPilares,
} from './resumo-reuniao.mapper';

describe('somarTempoDosPilares', () => {
  it('soma o tempo de todos os pilares', () => {
    expect(
      somarTempoDosPilares([
        pilar({ timer_segundos: 180 }),
        pilar({ timer_segundos: 240 }),
      ]),
    ).toBe(420);
  });

  it('sem pilares a soma e zero', () => {
    expect(somarTempoDosPilares([])).toBe(0);
  });

  it('estoura como inteiro de 32 bits, igual ao legado', () => {
    expect(
      somarTempoDosPilares([
        pilar({ timer_segundos: 2000000000 }),
        pilar({ timer_segundos: 2000000000 }),
      ]),
    ).toBe(-294967296);
  });
});

describe('paraIndicadores', () => {
  it('sem override, o valor efetivo e o real', () => {
    expect(paraIndicadores([indicadorRow()])).toEqual([
      {
        id: 953,
        indicador_id: 4,
        nome: 'OEE',
        unidade: '%',
        periodo: '2026-01-05',
        real: 78.9,
        acumulado: 80.1,
        override_valor: null,
        valor_efetivo: 78.9,
        origem: 'TELEMETRIA',
        semaforo: 'VERDE',
      },
    ]);
  });

  it.each([
    ['75', 75],
    [' 6 ', 6],
    ['4,49', 449],
    ['(3)', -3],
    ['5-', -5],
    ['1e1', 10],
  ])('override %j vira o valor efetivo %d', (override, esperado) => {
    const [indicador] = paraIndicadores([
      indicadorRow({ override_valor: override }),
    ]);

    expect(indicador.override_valor).toBe(esperado);
    expect(indicador.valor_efetivo).toBe(esperado);
  });

  it.each(['abc', '  ', '', '-'])(
    'override %j nao numerico e ignorado',
    (override) => {
      const [indicador] = paraIndicadores([
        indicadorRow({ override_valor: override }),
      ]);

      expect(indicador.override_valor).toBeNull();
      expect(indicador.valor_efetivo).toBe(78.9);
    },
  );

  it('calcula o semaforo com o valor efetivo e os limites do indicador', () => {
    const [indicador] = paraIndicadores([
      indicadorRow({
        override_valor: '60',
        limite_verde: 70,
        limite_amarelo: 80,
      }),
    ]);

    expect(indicador.semaforo).toBe('VERMELHO');
  });

  it('indicador nao cadastrado fica VERDE, qualquer que seja o valor', () => {
    const [indicador] = paraIndicadores([
      indicadorRow({
        indicador_encontrado: false,
        nome: 'KPI',
        real: 999,
        limite_verde: 0,
        limite_amarelo: 0,
      }),
    ]);

    expect(indicador.semaforo).toBe('VERDE');
  });
});

describe('paraResposta', () => {
  it('monta o resumo na ordem de campos do legado', () => {
    const resposta = paraResposta(resumoRow(), 4, 1);

    expect(Object.keys(resposta)).toEqual([
      'tempo_ms',
      'consultas_sql',
      'reuniao',
      'tempo_total_pilares_segundos',
      'participantes',
      'pilares',
      'indicadores',
      'planos_acao',
      'piaps',
      'comentarios',
    ]);
    expect(resposta.tempo_ms).toBe(4);
    expect(resposta.consultas_sql).toBe(1);
  });

  it('converte o id da reuniao e preserva os campos da planta', () => {
    const { reuniao } = paraResposta(resumoRow(), 0, 1);

    expect(reuniao).toEqual({
      id: 5,
      planta_id: 8,
      planta: { nome: 'Unidade Industrial Teta', codigo: 'PL-08' },
      nivel: 'N3',
      data_reuniao: '2026-01-05',
      dia_semana: 'SEGUNDA',
      inicio: '2026-01-05 06:00:00',
      fim: '2026-01-05 06:25:00',
      status: 'CONCLUIDA',
      campo_timer_segundos: 900,
      resumo_texto: 'Ritual N3',
    });
  });

  it('planta ausente continua nula', () => {
    const { reuniao } = paraResposta(
      resumoRow({ planta_id: 0, planta: null }),
      0,
      1,
    );

    expect(reuniao.planta).toBeNull();
  });

  it('repassa as secoes ja montadas pelo banco e soma o tempo dos pilares', () => {
    const row = resumoRow();

    const resposta = paraResposta(row, 0, 1);

    expect(resposta.participantes).toBe(row.participantes);
    expect(resposta.pilares).toBe(row.pilares);
    expect(resposta.planos_acao).toBe(row.planos_acao);
    expect(resposta.piaps).toBe(row.piaps);
    expect(resposta.comentarios).toBe(row.comentarios);
    expect(resposta.tempo_total_pilares_segundos).toBe(180);
    expect(resposta.indicadores).toHaveLength(1);
  });

  it('reuniao sem filhos devolve listas vazias e tempo zero', () => {
    expect(paraResposta(resumoRowSemFilhos(), 0, 1)).toMatchObject({
      tempo_total_pilares_segundos: 0,
      participantes: [],
      pilares: [],
      indicadores: [],
      planos_acao: [],
      piaps: [],
      comentarios: [],
    });
  });
});
