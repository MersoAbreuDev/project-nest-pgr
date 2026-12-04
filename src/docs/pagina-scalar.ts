export const URL_SCALAR_CDN =
  'https://cdn.jsdelivr.net/npm/@scalar/api-reference@1.86.2';

export interface OpcoesPaginaScalar {
  titulo: string;
  urlDocumento: string;
  tema: string;
}

function escaparHtml(texto: string): string {
  return texto
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function renderizarPaginaScalar(opcoes: OpcoesPaginaScalar): string {
  const configuracao = JSON.stringify({
    theme: opcoes.tema,
    layout: 'modern',
    showDeveloperTools: 'never',
    telemetry: false,
  });

  return [
    '<!doctype html>',
    '<html lang="pt-BR">',
    '  <head>',
    '    <meta charset="utf-8" />',
    '    <meta name="viewport" content="width=device-width, initial-scale=1" />',
    `    <title>${escaparHtml(opcoes.titulo)}</title>`,
    '  </head>',
    '  <body>',
    `    <script id="api-reference" data-url="${escaparHtml(opcoes.urlDocumento)}" data-configuration="${escaparHtml(configuracao)}"></script>`,
    `    <script src="${URL_SCALAR_CDN}"></script>`,
    '  </body>',
    '</html>',
    '',
  ].join('\n');
}
