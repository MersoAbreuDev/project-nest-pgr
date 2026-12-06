import { escaparHtml } from '../common/texto/escapar-html';
import { destacarJson } from './destacar-json';
import { CAMINHO_VISUALIZADOR } from './rota-visualizavel';
import { ResultadoConsulta } from './visualizador.service';

export const LIMITE_PARA_FORMATAR_BYTES = 1_000_000;

export interface OpcoesVisualizador {
  rota: string;
  resultado?: ResultadoConsulta;
  erro?: string;
}

const formatadorNumero = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 1,
});

const ESTILO = [
  '*{box-sizing:border-box}',
  'body{margin:0;padding:24px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:linear-gradient(135deg,#f5f3ff,#ede9fe);color:#1f2937}',
  'main{max-width:960px;margin:0 auto}',
  'header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}',
  'h1{margin:0;font-size:1.6rem;color:#4c1d95}',
  'nav a{color:#5b21b6;text-decoration:none;font-weight:600;margin-left:16px}',
  'nav a:hover{text-decoration:underline}',
  '.cartao{background:#fff;border-radius:16px;padding:20px 24px;margin-bottom:16px;box-shadow:0 10px 30px rgba(91,33,182,.10)}',
  'form{display:flex;gap:8px;align-items:center}',
  'form span{font-weight:700;color:#5b21b6;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}',
  'input{flex:1;min-width:0;padding:10px 12px;border:1px solid #ddd6fe;border-radius:10px;font:inherit;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}',
  'button{padding:10px 18px;border:0;border-radius:10px;background:#6d28d9;color:#fff;font-weight:600;font:inherit;cursor:pointer}',
  'button:hover{background:#5b21b6}',
  '.resumo{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;margin-bottom:12px;font-size:.9rem;color:#4b5563}',
  '.selo{padding:4px 10px;border-radius:999px;font-weight:700;color:#fff}',
  '.sucesso{background:#16a34a}',
  '.cliente{background:#f59e0b}',
  '.servidor{background:#dc2626}',
  '.resumo a{margin-left:auto;color:#5b21b6;font-weight:600;text-decoration:none}',
  '.resumo a:hover{text-decoration:underline}',
  'pre{margin:0;padding:16px;border-radius:12px;background:#1e1b2e;color:#e5e7eb;overflow:auto;max-height:70vh;white-space:pre-wrap;overflow-wrap:anywhere;font-size:.85rem;line-height:1.5;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}',
  '.chave{color:#c4b5fd}',
  '.texto{color:#86efac}',
  '.numero{color:#fcd34d}',
  '.literal{color:#f9a8d4}',
  '.erro{color:#b91c1c;font-weight:600;margin:0}',
  '.dica{margin:0;color:#6b7280}',
].join('');

function classeDoStatus(status: number): string {
  if (status >= 500) {
    return 'servidor';
  }
  return status >= 400 ? 'cliente' : 'sucesso';
}

export function formatarTamanho(bytes: number): string {
  return bytes < 1024
    ? `${bytes} B`
    : `${formatadorNumero.format(bytes / 1024)} KB`;
}

function corpoFormatado(resultado: ResultadoConsulta): string {
  if (resultado.bytes > LIMITE_PARA_FORMATAR_BYTES) {
    return '<p class="dica">Resposta grande demais para formatar aqui. Use o link do JSON bruto.</p>';
  }
  try {
    return `<pre>${destacarJson(JSON.parse(resultado.texto))}</pre>`;
  } catch {
    return `<pre>${escaparHtml(resultado.texto)}</pre>`;
  }
}

function secaoDoResultado(rota: string, resultado: ResultadoConsulta): string {
  const duracao = `${formatadorNumero.format(resultado.duracaoMs)} ms`;
  return [
    '      <section class="cartao">',
    '        <div class="resumo">',
    `          <span class="selo ${classeDoStatus(resultado.status)}">${resultado.status}</span>`,
    `          <span>${duracao}</span>`,
    `          <span>${formatarTamanho(resultado.bytes)}</span>`,
    `          <a href="${escaparHtml(rota)}">Abrir JSON bruto</a>`,
    '        </div>',
    `        ${corpoFormatado(resultado)}`,
    '      </section>',
  ].join('\n');
}

function secaoDeAviso(opcoes: OpcoesVisualizador): string {
  const texto = opcoes.erro
    ? `<p class="erro">${escaparHtml(opcoes.erro)}</p>`
    : '<p class="dica">Digite uma rota da API e clique em Consultar.</p>';
  return `      <section class="cartao">${texto}</section>`;
}

export function renderizarVisualizador(opcoes: OpcoesVisualizador): string {
  const titulo = opcoes.rota ? `GET ${opcoes.rota}` : 'Consultar a API';
  const conteudo = opcoes.resultado
    ? secaoDoResultado(opcoes.rota, opcoes.resultado)
    : secaoDeAviso(opcoes);

  return [
    '<!doctype html>',
    '<html lang="pt-BR">',
    '  <head>',
    '    <meta charset="utf-8" />',
    '    <meta name="viewport" content="width=device-width, initial-scale=1" />',
    `    <title>${escaparHtml(titulo)} - CR Digital</title>`,
    `    <style>${ESTILO}</style>`,
    '  </head>',
    '  <body>',
    '    <main>',
    '      <header>',
    '        <h1>Resposta da API</h1>',
    '        <nav><a href="/">Início</a><a href="/docs">Documentação</a><a href="/status">Status</a></nav>',
    '      </header>',
    '      <section class="cartao">',
    `        <form action="${CAMINHO_VISUALIZADOR}" method="get">`,
    '          <span>GET</span>',
    `          <input name="rota" value="${escaparHtml(opcoes.rota)}" placeholder="/api/piaps" aria-label="Rota da API" />`,
    '          <button type="submit">Consultar</button>',
    '        </form>',
    '      </section>',
    conteudo,
    '    </main>',
    '  </body>',
    '</html>',
    '',
  ].join('\n');
}
