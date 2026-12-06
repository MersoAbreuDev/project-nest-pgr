export interface RotaDaPaginaInicial {
  caminho: string;
  descricao: string;
  link?: boolean;
}

export interface OpcoesPaginaInicial {
  titulo: string;
  subtitulo: string;
  urlDocumentacao: string;
  urlDocumentoJson: string;
  urlSaude: string;
  rotas: RotaDaPaginaInicial[];
}

function escaparHtml(texto: string): string {
  return texto
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const ESTILO = [
  '*{box-sizing:border-box}',
  'body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:linear-gradient(135deg,#f5f3ff,#ede9fe);color:#1f2937}',
  'main{width:100%;max-width:640px;background:#fff;border-radius:16px;padding:40px 32px;box-shadow:0 10px 30px rgba(91,33,182,.12)}',
  'h1{margin:0 0 8px;font-size:1.8rem;color:#4c1d95}',
  'p{margin:0 0 24px;line-height:1.5;color:#4b5563}',
  '.acoes{display:flex;flex-wrap:wrap;gap:12px;margin-bottom:32px}',
  '.botao{display:inline-block;padding:12px 22px;border-radius:10px;background:#6d28d9;color:#fff;font-weight:600;text-decoration:none}',
  '.botao:hover{background:#5b21b6}',
  '.botao.secundario{background:#ede9fe;color:#4c1d95}',
  '.botao.secundario:hover{background:#ddd6fe}',
  'h2{margin:0 0 12px;font-size:1rem;color:#374151}',
  'ul{margin:0;padding:0;list-style:none}',
  'li{display:flex;flex-wrap:wrap;gap:4px 12px;padding:10px 0;border-top:1px solid #f3f4f6;font-size:.95rem}',
  'code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#5b21b6}',
  'li span{color:#6b7280}',
  'a.rota{color:#5b21b6;text-decoration:none}',
  'a.rota:hover{text-decoration:underline}',
].join('');

function renderizarRota(rota: RotaDaPaginaInicial): string {
  const caminho = escaparHtml(rota.caminho);
  const codigo = rota.link
    ? `<a class="rota" href="${caminho}"><code>GET ${caminho}</code></a>`
    : `<code>GET ${caminho}</code>`;
  return `      <li>${codigo}<span>${escaparHtml(rota.descricao)}</span></li>`;
}

export function renderizarPaginaInicial(opcoes: OpcoesPaginaInicial): string {
  return [
    '<!doctype html>',
    '<html lang="pt-BR">',
    '  <head>',
    '    <meta charset="utf-8" />',
    '    <meta name="viewport" content="width=device-width, initial-scale=1" />',
    `    <title>${escaparHtml(opcoes.titulo)}</title>`,
    `    <style>${ESTILO}</style>`,
    '  </head>',
    '  <body>',
    '    <main>',
    `      <h1>${escaparHtml(opcoes.titulo)}</h1>`,
    `      <p>${escaparHtml(opcoes.subtitulo)}</p>`,
    '      <div class="acoes">',
    `        <a class="botao" href="${escaparHtml(opcoes.urlDocumentacao)}">Abrir a documentação</a>`,
    `        <a class="botao secundario" href="${escaparHtml(opcoes.urlDocumentoJson)}">Documento OpenAPI</a>`,
    `        <a class="botao secundario" href="${escaparHtml(opcoes.urlSaude)}">Status da API</a>`,
    '      </div>',
    '      <h2>Rotas disponíveis</h2>',
    '      <ul>',
    ...opcoes.rotas.map(renderizarRota),
    '      </ul>',
    '    </main>',
    '  </body>',
    '</html>',
    '',
  ].join('\n');
}
