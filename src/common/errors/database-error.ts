export type DatabaseErrorKind = 'indisponivel' | 'timeout' | 'parametro';

const CODIGOS_INDISPONIVEL = new Set([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EAI_AGAIN',
  'EPIPE',
  '57P01',
  '57P02',
  '57P03',
  '53300',
]);

const MENSAGENS_INDISPONIVEL =
  /connection terminated|timeout exceeded when trying to connect|connection refused|database system is (starting up|shutting down)/i;

export function classifyDatabaseError(
  error: unknown,
): DatabaseErrorKind | null {
  if (!(error instanceof Error)) {
    return null;
  }

  const code = (error as { code?: unknown }).code;

  if (typeof code === 'string') {
    if (CODIGOS_INDISPONIVEL.has(code) || code.startsWith('08')) {
      return 'indisponivel';
    }
    if (code === '57014') {
      return 'timeout';
    }
    if (code.startsWith('22')) {
      return 'parametro';
    }
  }

  if (MENSAGENS_INDISPONIVEL.test(error.message)) {
    return 'indisponivel';
  }

  return null;
}
