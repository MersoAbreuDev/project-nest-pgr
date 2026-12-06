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

const SEQUENCIA_DE_ESCAPES_OU_PORCENTAGEM_SOLTA = /(?:%[\da-f]{2})+|%/gi;

function escaparPorcentagens(trecho: string): string {
  return trecho.replaceAll('%', '%25');
}

function protegerTrecho(trecho: string): string {
  if (trecho === '%') {
    return '%25';
  }
  try {
    decodeURIComponent(trecho);
    return trecho;
  } catch {
    return escaparPorcentagens(trecho);
  }
}

export function protegerEscapesInvalidos(caminho: string): string {
  return caminho.replaceAll(
    SEQUENCIA_DE_ESCAPES_OU_PORCENTAGEM_SOLTA,
    protegerTrecho,
  );
}

function padronizarTrecho(trecho: string): string {
  if (trecho === '%') {
    return '%25';
  }
  try {
    decodeURIComponent(trecho);
    return trecho.toUpperCase();
  } catch {
    return trecho;
  }
}

export function caminhoDeRotaComoLegado(urlOriginal: string): string {
  const fim = urlOriginal.indexOf('?');
  const caminho = fim === -1 ? urlOriginal : urlOriginal.slice(0, fim);
  return caminhoComoLegado(
    caminho.replaceAll(
      SEQUENCIA_DE_ESCAPES_OU_PORCENTAGEM_SOLTA,
      padronizarTrecho,
    ),
  );
}
