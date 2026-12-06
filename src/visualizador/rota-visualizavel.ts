export const CAMINHO_VISUALIZADOR = '/visualizar';
export const TAMANHO_MAXIMO_DA_ROTA = 512;

const FORMATO_DA_ROTA = /^\/(?:health|api(?:\/[^?#\s]*)?)(?:\?[^#\s]*)?$/;

export function validarRota(valor: unknown): string | null {
  if (typeof valor !== 'string') {
    return null;
  }
  const rota = valor.trim();
  if (rota.length > TAMANHO_MAXIMO_DA_ROTA || !FORMATO_DA_ROTA.test(rota)) {
    return null;
  }
  return rota;
}

export function linkDoVisualizador(rota: string): string {
  return `${CAMINHO_VISUALIZADOR}?rota=${encodeURIComponent(rota)}`;
}
