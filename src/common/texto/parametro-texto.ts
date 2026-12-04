export function textoDoParametro(valor: unknown): string | undefined {
  const bruto = Array.isArray(valor) ? valor.join(',') : valor;
  return typeof bruto === 'string' ? bruto : undefined;
}
