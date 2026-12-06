import { DatabaseService } from '../database/database.service';
import { HealthService } from '../health/health.service';
import { HistoricoStatus, ResumoPeriodo } from './historico-status';
import {
  avaliarEstado,
  escolherJanela,
  JANELA_PADRAO,
  JANELAS,
  StatusService,
} from './status.service';

function resumo(parcial: Partial<ResumoPeriodo> = {}): ResumoPeriodo {
  return {
    requisicoes: 100,
    errosCliente: 0,
    errosServidor: 0,
    taxaErroServidor: 0,
    mediaMs: 5,
    p95Ms: 10,
    maxMs: 20,
    ...parcial,
  };
}

const BANCO_OK = { disponivel: true, latenciaMs: 3 };

describe('escolherJanela', () => {
  it.each(JANELAS.map((janela) => janela.chave))(
    'aceita a janela %s',
    (chave) => {
      expect(escolherJanela(chave).chave).toBe(chave);
    },
  );

  it.each([undefined, '', '2h', ['6h', '24h'], 6, null])(
    'volta para a janela padrao com %p',
    (valor) => {
      expect(escolherJanela(valor)).toBe(JANELA_PADRAO);
    },
  );

  it('cada janela cobre um numero inteiro de pontos', () => {
    for (const janela of JANELAS) {
      expect(janela.minutos % janela.agrupadosEm).toBe(0);
    }
  });
});

describe('avaliarEstado', () => {
  it('banco fora do ar significa fora do ar', () => {
    const estado = avaliarEstado(
      { disponivel: false, latenciaMs: 2 },
      resumo(),
    );

    expect(estado.geral).toBe('fora');
    expect(estado.motivo).toContain('banco');
  });

  it('banco lento significa instavel', () => {
    const estado = avaliarEstado(
      { disponivel: true, latenciaMs: 501 },
      resumo(),
    );

    expect(estado.geral).toBe('instavel');
    expect(estado.motivo).toContain('devagar');
  });

  it('muitos erros de servidor recentes significam instavel', () => {
    const estado = avaliarEstado(
      BANCO_OK,
      resumo({ errosServidor: 5, taxaErroServidor: 0.05 }),
    );

    expect(estado.geral).toBe('instavel');
    expect(estado.motivo).toContain('erros');
  });

  it('poucas requisicoes nao bastam para julgar a taxa de erro', () => {
    const estado = avaliarEstado(
      BANCO_OK,
      resumo({ requisicoes: 4, errosServidor: 4, taxaErroServidor: 1 }),
    );

    expect(estado.geral).toBe('operacional');
  });

  it('erro de cliente (4xx) nao afeta o estado', () => {
    const estado = avaliarEstado(BANCO_OK, resumo({ errosCliente: 100 }));

    expect(estado.geral).toBe('operacional');
  });

  it('tudo normal significa operacional', () => {
    expect(avaliarEstado(BANCO_OK, resumo())).toEqual({
      geral: 'operacional',
      motivo: 'API e banco de dados respondendo normalmente.',
    });
  });
});

describe('StatusService', () => {
  function criar(saude: { status: 'ok' | 'erro' }) {
    const historico = new HistoricoStatus();
    const health = { check: jest.fn().mockResolvedValue(saude) };
    const database = { queriesExecuted: 42 };
    const servico = new StatusService(
      historico,
      health as unknown as HealthService,
      database as unknown as DatabaseService,
    );
    return { servico, historico, health };
  }

  it('monta os dados com banco, resumo e serie da janela escolhida', async () => {
    const { servico, historico, health } = criar({ status: 'ok' });
    historico.registrar({ status: 200, duracaoMs: 8 });

    const dados = await servico.obter(JANELAS[1]);

    expect(health.check).toHaveBeenCalledTimes(1);
    expect(dados.geral).toBe('operacional');
    expect(dados.banco.disponivel).toBe(true);
    expect(dados.banco.latenciaMs).toBeGreaterThanOrEqual(0);
    expect(dados.consultasAcumuladas).toBe(42);
    expect(dados.janela).toBe(JANELAS[1]);
    expect(dados.janelas).toBe(JANELAS);
    expect(dados.iniciadoEm).toBe(historico.iniciadoEm);
    expect(dados.resumo.requisicoes).toBe(1);
    expect(dados.serie).toHaveLength(72);
  });

  it('marca fora do ar quando a verificacao do banco falha', async () => {
    const { servico } = criar({ status: 'erro' });

    const dados = await servico.obter(JANELA_PADRAO);

    expect(dados.banco.disponivel).toBe(false);
    expect(dados.geral).toBe('fora');
  });
});
