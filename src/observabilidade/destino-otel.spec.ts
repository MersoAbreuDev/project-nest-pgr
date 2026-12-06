import { SeverityNumber, logs } from '@opentelemetry/api-logs';
import {
  InMemoryLogRecordExporter,
  LoggerProvider,
  SimpleLogRecordProcessor,
} from '@opentelemetry/sdk-logs';
import { Writable } from 'node:stream';
import { converterLinha, DestinoOtel, destinoComOtel } from './destino-otel';
import { criarPino } from './logger-json';

const TRACE_ID = '0af7651916cd43dd8448eb211c80319c';
const SPAN_ID = 'b7ad6b7169203331';

describe('converterLinha', () => {
  it('converte a linha do pino em registro do OpenTelemetry', () => {
    const registro = converterLinha(
      JSON.stringify({
        level: 'warn',
        time: '2026-12-06T17:00:00.000Z',
        msg: 'requisicao concluida',
        service: 'pgr-api',
        status: 200,
        lento: true,
        detalhe: { a: 1 },
        vazio: null,
        trace_id: TRACE_ID,
        span_id: SPAN_ID,
      }),
    );

    expect(registro).toMatchObject({
      severityNumber: SeverityNumber.WARN,
      severityText: 'WARN',
      body: 'requisicao concluida',
      timestamp: Date.parse('2026-12-06T17:00:00.000Z'),
      attributes: {
        service: 'pgr-api',
        status: 200,
        lento: true,
        detalhe: '{"a":1}',
      },
    });
    expect(registro?.attributes).not.toHaveProperty('vazio');
    expect(registro?.attributes).not.toHaveProperty('trace_id');
    expect(registro?.context).toBeDefined();
  });

  it.each([
    ['trace', SeverityNumber.TRACE],
    ['debug', SeverityNumber.DEBUG],
    ['info', SeverityNumber.INFO],
    ['error', SeverityNumber.ERROR],
    ['fatal', SeverityNumber.FATAL],
    ['outro', SeverityNumber.UNSPECIFIED],
  ])('traduz o nivel %s', (nivel, severidade) => {
    expect(
      converterLinha(JSON.stringify({ level: nivel }))?.severityNumber,
    ).toBe(severidade);
  });

  it('sem mensagem, hora ou rastreio, preenche o minimo', () => {
    const registro = converterLinha(JSON.stringify({ level: 'info' }));

    expect(registro).toMatchObject({ body: '', timestamp: undefined });
    expect(registro?.context).toBeUndefined();
  });

  it.each(['nao e json', '42', 'null'])('ignora a linha %p', (linha) => {
    expect(converterLinha(linha)).toBeNull();
  });
});

describe('DestinoOtel', () => {
  let exportador: InMemoryLogRecordExporter;
  let provedor: LoggerProvider;

  beforeEach(() => {
    exportador = new InMemoryLogRecordExporter();
    provedor = new LoggerProvider({
      processors: [new SimpleLogRecordProcessor({ exporter: exportador })],
    });
    logs.setGlobalLoggerProvider(provedor);
  });

  afterEach(async () => {
    await provedor.shutdown();
    logs.disable();
  });

  function escrever(destino: Writable, texto: string): Promise<void> {
    return new Promise((resolve) => destino.write(texto, () => resolve()));
  }

  it('envia cada linha valida ao provedor de logs, ligada ao rastreio', async () => {
    const destino = new DestinoOtel();

    await escrever(
      destino,
      JSON.stringify({
        level: 'info',
        msg: 'ola',
        trace_id: TRACE_ID,
        span_id: SPAN_ID,
      }),
    );
    await escrever(destino, 'linha quebrada');

    const registros = exportador.getFinishedLogRecords();
    expect(registros).toHaveLength(1);
    expect(registros[0].body).toBe('ola');
    expect(registros[0].spanContext?.traceId).toBe(TRACE_ID);
    expect(registros[0].spanContext?.spanId).toBe(SPAN_ID);
  });

  it('com o pino, escreve na saida normal e envia ao OpenTelemetry', async () => {
    const linhas: string[] = [];
    const saida = new Writable({
      write(pedaco: Buffer, _codificacao, concluir) {
        linhas.push(pedaco.toString());
        concluir();
      },
    });

    criarPino('debug', destinoComOtel(saida)).debug('detalhe');
    await new Promise((resolve) => setImmediate(resolve));

    expect(JSON.parse(linhas[0]).msg).toBe('detalhe');
    expect(exportador.getFinishedLogRecords()[0].body).toBe('detalhe');
  });
});
