const VALORES_VERDADEIROS = new Set(['true', '1', 'sim']);
const VALORES_FALSOS = new Set(['false', '0', 'nao']);

export function interpretarFiltroTop3(valor: unknown): boolean | undefined {
  if (typeof valor !== 'string') {
    return undefined;
  }
  const normalizado = valor.trim().toLowerCase();
  if (VALORES_VERDADEIROS.has(normalizado)) {
    return true;
  }
  if (VALORES_FALSOS.has(normalizado)) {
    return false;
  }
  return undefined;
}
