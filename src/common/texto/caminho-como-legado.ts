const ESCAPE_DE_CARACTERE_NAO_RESERVADO =
  /%(?:3\d|4[1-9a-f]|5[\da]|5f|6[1-9a-f]|7[\da]|7e|2[de])/gi;

export function caminhoComoLegado(caminho: string): string {
  return caminho.replaceAll(ESCAPE_DE_CARACTERE_NAO_RESERVADO, (escape) =>
    String.fromCodePoint(Number.parseInt(escape.slice(1), 16)),
  );
}

export function segmentoDoCaminho(caminho: string, posicao: number): string {
  const segmentos = caminhoComoLegado(caminho)
    .split('/')
    .filter((segmento) => segmento !== '');
  return segmentos[posicao] ?? '';
}
