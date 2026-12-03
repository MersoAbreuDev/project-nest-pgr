import { classifyDatabaseError } from './database-error';

function erroComCodigo(code: string, message = ''): Error {
  return Object.assign(new Error(message), { code });
}

describe('classifyDatabaseError', () => {
  it.each([
    'ECONNREFUSED',
    'ECONNRESET',
    'ETIMEDOUT',
    'ENOTFOUND',
    'EAI_AGAIN',
    'EPIPE',
    '57P01',
    '57P03',
    '53300',
    '08006',
    '08001',
  ])('classifica o codigo %s como indisponivel', (code) => {
    expect(classifyDatabaseError(erroComCodigo(code))).toBe('indisponivel');
  });

  it.each([
    'Connection terminated due to connection timeout',
    'timeout exceeded when trying to connect',
    'connect Connection refused',
    'the database system is starting up',
    'The database system is shutting down',
  ])('classifica a mensagem "%s" como indisponivel', (mensagem) => {
    expect(classifyDatabaseError(new Error(mensagem))).toBe('indisponivel');
  });

  it('classifica statement timeout como timeout', () => {
    expect(classifyDatabaseError(erroComCodigo('57014'))).toBe('timeout');
  });

  it.each(['22P02', '22003', '22007'])(
    'classifica o codigo %s (dado invalido) como parametro',
    (code) => {
      expect(classifyDatabaseError(erroComCodigo(code))).toBe('parametro');
    },
  );

  it('retorna null para codigo desconhecido', () => {
    expect(classifyDatabaseError(erroComCodigo('42P01'))).toBeNull();
  });

  it('ignora code que nao e texto', () => {
    const erro = Object.assign(new Error('falha qualquer'), { code: 123 });
    expect(classifyDatabaseError(erro)).toBeNull();
  });

  it('retorna null para erro comum sem pista de banco', () => {
    expect(classifyDatabaseError(new Error('falha qualquer'))).toBeNull();
  });

  it.each([['texto'], [null], [undefined], [42], [{ code: 'ECONNREFUSED' }]])(
    'retorna null quando nao e uma instancia de Error (%p)',
    (valor) => {
      expect(classifyDatabaseError(valor)).toBeNull();
    },
  );
});
