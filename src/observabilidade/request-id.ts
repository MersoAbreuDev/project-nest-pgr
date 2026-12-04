import { randomUUID } from 'node:crypto';

const FORMATO_VALIDO = /^[A-Za-z0-9._-]{1,128}$/;

export function resolverRequestId(cabecalho: unknown): string {
  if (typeof cabecalho === 'string' && FORMATO_VALIDO.test(cabecalho)) {
    return cabecalho;
  }
  return randomUUID();
}
