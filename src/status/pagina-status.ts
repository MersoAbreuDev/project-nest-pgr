import { escaparHtml } from '../common/texto/escapar-html';
import { PontoSerie } from './historico-status';
import { DadosStatus, EstadoGeral } from './status.service';

export const FUSO_EXIBICAO = 'America/Sao_Paulo';
export const SEGUNDOS_ATUALIZACAO = 30;

const LARGURA = 720;
const ALTURA = 220;
const MARGEM = { esquerda: 48, direita: 12, topo: 12, base: 28 };
const AREA_LARGURA = LARGURA - MARGEM.esquerda - MARGEM.direita;
const AREA_ALTURA = ALTURA - MARGEM.topo - MARGEM.base;
const DIVISOES = 4;
const ROTULOS_NO_EIXO = 6;

const COR_OK = '#7c3aed';
const COR_ERRO_CLIENTE = '#f59e0b';
const COR_ERRO_SERVIDOR = '#dc2626';
const COR_P95 = '#dc2626';
const COR_MEDIA = '#7c3aed';

const ROTULO_DO_ESTADO: Record<EstadoGeral, string> = {
  operacional: 'Operacional',
  instavel: 'Instável',
  fora: 'Fora do ar',
};

const ESTILO = [
  '*{box-sizing:border-box}',
  'body{margin:0;padding:24px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:linear-gradient(135deg,#f5f3ff,#ede9fe);color:#1f2937}',
  'main{max-width:820px;margin:0 auto}',
  'header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px}',
  'h1{margin:0;font-size:1.6rem;color:#4c1d95}',
  'nav a{color:#5b21b6;text-decoration:none;font-weight:600;margin-left:16px}',
  'nav a:hover{text-decoration:underline}',
  '.cartao{background:#fff;border-radius:16px;padding:20px 24px;margin-bottom:16px;box-shadow:0 10px 30px rgba(91,33,182,.10)}',
  '.estado{display:flex;align-items:center;gap:14px}',
  '.bolinha{width:16px;height:16px;border-radius:50%;flex:none}',
  '.estado strong{font-size:1.3rem}',
  '.estado p{margin:2px 0 0;color:#4b5563}',
  '.operacional .bolinha{background:#16a34a}',
  '.instavel .bolinha{background:#f59e0b}',
  '.fora .bolinha{background:#dc2626}',
  '.indicadores{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:16px}',
  '.indicador{background:#fff;border-radius:12px;padding:14px 16px;box-shadow:0 6px 18px rgba(91,33,182,.08)}',
  '.indicador span{display:block;font-size:.8rem;color:#6b7280}',
  '.indicador strong{display:block;margin-top:4px;font-size:1.35rem;color:#1f2937}',
  '.indicador small{color:#6b7280}',
  '.janelas{display:flex;gap:8px;margin-bottom:16px}',
  '.janelas a{padding:8px 16px;border-radius:999px;background:#ede9fe;color:#4c1d95;text-decoration:none;font-weight:600;font-size:.9rem}',
  '.janelas a.ativa{background:#6d28d9;color:#fff}',
  'h2{margin:0 0 4px;font-size:1rem;color:#374151}',
  '.legenda{display:flex;flex-wrap:wrap;gap:14px;margin:0 0 8px;font-size:.8rem;color:#6b7280}',
  '.legenda i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px}',
  'svg{display:block;width:100%;height:auto}',
  '.vazio{fill:#9ca3af;font-size:13px}',
  'svg text{font-size:11px;fill:#6b7280}',
  '.nota{font-size:.8rem;color:#6b7280;line-height:1.5}',
].join('');

const formatadorNumero = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 1,
});
const formatadorInteiro = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 0,
});
const formatadorHora = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: FUSO_EXIBICAO,
});
const formatadorDataHora = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: FUSO_EXIBICAO,
});

export function formatarMs(valor: number | null): string {
  if (valor === null) {
    return '—';
  }
  return `${valor < 10 ? formatadorNumero.format(valor) : formatadorInteiro.format(valor)} ms`;
}

export function formatarPercentual(fracao: number): string {
  return `${formatadorNumero.format(fracao * 100)}%`;
}

export function formatarDuracao(milissegundos: number): string {
  const minutosTotais = Math.floor(milissegundos / 60_000);
  if (minutosTotais === 0) {
    return 'menos de 1 min';
  }
  const dias = Math.floor(minutosTotais / 1440);
  const horas = Math.floor((minutosTotais % 1440) / 60);
  const minutos = minutosTotais % 60;
  if (dias > 0) {
    return `${dias} d ${horas} h`;
  }
  return horas > 0 ? `${horas} h ${minutos} min` : `${minutos} min`;
}

export function escalaMaxima(valor: number): number {
  if (valor <= 1) {
    return 1;
  }
  const potencia = 10 ** Math.floor(Math.log10(valor));
  const fracao = valor / potencia;
  for (const degrau of [1, 2, 5]) {
    if (fracao <= degrau) {
      return degrau * potencia;
    }
  }
  return 10 * potencia;
}

function posicaoX(indice: number, total: number): number {
  return MARGEM.esquerda + (AREA_LARGURA / total) * (indice + 0.5);
}

function posicaoY(valor: number, maximo: number): number {
  return MARGEM.topo + AREA_ALTURA - (valor / maximo) * AREA_ALTURA;
}

function arredondar(valor: number): string {
  return String(Math.round(valor * 10) / 10);
}

function grade(maximo: number, unidade: string): string[] {
  const linhas: string[] = [];
  for (let divisao = 0; divisao <= DIVISOES; divisao++) {
    const valor = (maximo / DIVISOES) * divisao;
    const y = posicaoY(valor, maximo);
    linhas.push(
      `<line x1="${MARGEM.esquerda}" x2="${LARGURA - MARGEM.direita}" y1="${arredondar(y)}" y2="${arredondar(y)}" stroke="#e5e7eb" />`,
      `<text x="${MARGEM.esquerda - 6}" y="${arredondar(y + 4)}" text-anchor="end">${formatadorNumero.format(valor)}${unidade}</text>`,
    );
  }
  return linhas;
}

function rotulosDoEixo(pontos: PontoSerie[]): string[] {
  const passo = Math.max(1, Math.floor(pontos.length / ROTULOS_NO_EIXO));
  const rotulos: string[] = [];
  for (let indice = 0; indice < pontos.length; indice += passo) {
    rotulos.push(
      `<text x="${arredondar(posicaoX(indice, pontos.length))}" y="${ALTURA - 8}" text-anchor="middle">${formatadorHora.format(pontos[indice].inicio)}</text>`,
    );
  }
  return rotulos;
}

function svg(titulo: string, corpo: string[]): string {
  return [
    `<svg viewBox="0 0 ${LARGURA} ${ALTURA}" role="img" aria-label="${escaparHtml(titulo)}">`,
    ...corpo,
    '</svg>',
  ].join('');
}

function graficoVazio(titulo: string): string {
  return svg(titulo, [
    `<text class="vazio" x="${LARGURA / 2}" y="${ALTURA / 2}" text-anchor="middle">Sem requisições neste período</text>`,
  ]);
}

function dicaDaBarra(ponto: PontoSerie): string {
  return `${formatadorDataHora.format(ponto.inicio)}: ${ponto.requisicoes} requisições, ${ponto.errosCliente} erros 4xx, ${ponto.errosServidor} erros 5xx`;
}

export function graficoDeRequisicoes(pontos: PontoSerie[]): string {
  const titulo = 'Requisições por período';
  const maiorTotal = Math.max(...pontos.map((ponto) => ponto.requisicoes), 0);
  if (maiorTotal === 0) {
    return graficoVazio(titulo);
  }

  const maximo = escalaMaxima(maiorTotal);
  const largura = Math.max((AREA_LARGURA / pontos.length) * 0.75, 1);
  const base = posicaoY(0, maximo);
  const barras = pontos.map((ponto, indice) => {
    const x = posicaoX(indice, pontos.length) - largura / 2;
    const sucesso =
      ponto.requisicoes - ponto.errosCliente - ponto.errosServidor;
    let topo = base;
    const faixas: [number, string][] = [
      [sucesso, COR_OK],
      [ponto.errosCliente, COR_ERRO_CLIENTE],
      [ponto.errosServidor, COR_ERRO_SERVIDOR],
    ];
    const segmentos = faixas.flatMap(([quantidade, cor]) => {
      if (quantidade === 0) {
        return [];
      }
      const altura = (quantidade / maximo) * AREA_ALTURA;
      topo -= altura;
      return [
        `<rect x="${arredondar(x)}" y="${arredondar(topo)}" width="${arredondar(largura)}" height="${arredondar(altura)}" fill="${cor}" />`,
      ];
    });
    return `<g><title>${escaparHtml(dicaDaBarra(ponto))}</title>${segmentos.join('')}</g>`;
  });

  return svg(titulo, [
    ...grade(maximo, ''),
    ...barras,
    ...rotulosDoEixo(pontos),
  ]);
}

function trechosContinuos(
  pontos: PontoSerie[],
  valorDe: (ponto: PontoSerie) => number | null,
): { indice: number; valor: number }[][] {
  const trechos: { indice: number; valor: number }[][] = [];
  let atual: { indice: number; valor: number }[] = [];
  pontos.forEach((ponto, indice) => {
    const valor = valorDe(ponto);
    if (valor === null) {
      if (atual.length > 0) {
        trechos.push(atual);
        atual = [];
      }
      return;
    }
    atual.push({ indice, valor });
  });
  if (atual.length > 0) {
    trechos.push(atual);
  }
  return trechos;
}

function linha(
  pontos: PontoSerie[],
  maximo: number,
  cor: string,
  valorDe: (ponto: PontoSerie) => number | null,
): string[] {
  return trechosContinuos(pontos, valorDe).map((trecho) => {
    const coordenadas = trecho.map(
      ({ indice, valor }) =>
        `${arredondar(posicaoX(indice, pontos.length))},${arredondar(posicaoY(valor, maximo))}`,
    );
    if (coordenadas.length === 1) {
      const [x, y] = coordenadas[0].split(',');
      return `<circle cx="${x}" cy="${y}" r="3" fill="${cor}" />`;
    }
    return `<polyline points="${coordenadas.join(' ')}" fill="none" stroke="${cor}" stroke-width="2" stroke-linejoin="round" />`;
  });
}

function dicaDaLatencia(ponto: PontoSerie): string {
  return `${formatadorDataHora.format(ponto.inicio)}: média ${formatarMs(ponto.mediaMs)}, p95 ${formatarMs(ponto.p95Ms)}, máxima ${formatarMs(ponto.maxMs)}`;
}

export function graficoDeLatencia(pontos: PontoSerie[]): string {
  const titulo = 'Latência por período';
  const maiorValor = Math.max(
    ...pontos.map((ponto) => ponto.p95Ms ?? 0),
    ...pontos.map((ponto) => ponto.mediaMs ?? 0),
  );
  if (pontos.every((ponto) => ponto.requisicoes === 0)) {
    return graficoVazio(titulo);
  }

  const maximo = escalaMaxima(maiorValor);
  const largura = AREA_LARGURA / pontos.length;
  const zonas = pontos.map((ponto, indice) =>
    ponto.requisicoes === 0
      ? ''
      : `<rect x="${arredondar(posicaoX(indice, pontos.length) - largura / 2)}" y="${MARGEM.topo}" width="${arredondar(largura)}" height="${AREA_ALTURA}" fill="transparent"><title>${escaparHtml(dicaDaLatencia(ponto))}</title></rect>`,
  );

  return svg(titulo, [
    ...grade(maximo, ''),
    ...linha(pontos, maximo, COR_P95, (ponto) => ponto.p95Ms),
    ...linha(pontos, maximo, COR_MEDIA, (ponto) => ponto.mediaMs),
    ...zonas,
    ...rotulosDoEixo(pontos),
  ]);
}

function indicador(rotulo: string, valor: string, detalhe: string): string {
  return `<div class="indicador"><span>${escaparHtml(rotulo)}</span><strong>${escaparHtml(valor)}</strong><small>${escaparHtml(detalhe)}</small></div>`;
}

export function renderizarPaginaStatus(dados: DadosStatus): string {
  const { resumo, janela } = dados;
  const abas = dados.janelas.map(
    (opcao) =>
      `<a href="/status?janela=${escaparHtml(opcao.chave)}"${opcao.chave === janela.chave ? ' class="ativa"' : ''}>${escaparHtml(opcao.rotulo)}</a>`,
  );

  const respostaDoBanco = `resposta em ${formatarMs(dados.banco.latenciaMs)}`;
  const taxaDeErros = `${formatarPercentual(resumo.taxaErroServidor)} das requisições`;
  const mediaDeLatencia = `média ${formatarMs(resumo.mediaMs)}`;
  const consultas = `${formatadorInteiro.format(dados.consultasAcumuladas)} consultas SQL`;

  const indicadores = [
    indicador(
      'Banco de dados',
      dados.banco.disponivel ? 'No ar' : 'Fora do ar',
      respostaDoBanco,
    ),
    indicador(
      'Requisições',
      formatadorInteiro.format(resumo.requisicoes),
      janela.rotulo.toLowerCase(),
    ),
    indicador(
      'Erros de servidor',
      formatadorInteiro.format(resumo.errosServidor),
      taxaDeErros,
    ),
    indicador('Latência p95', formatarMs(resumo.p95Ms), mediaDeLatencia),
    indicador(
      'No ar há',
      formatarDuracao(dados.geradoEm - dados.iniciadoEm),
      consultas,
    ),
  ];

  return [
    '<!doctype html>',
    '<html lang="pt-BR">',
    '  <head>',
    '    <meta charset="utf-8" />',
    '    <meta name="viewport" content="width=device-width, initial-scale=1" />',
    `    <meta http-equiv="refresh" content="${SEGUNDOS_ATUALIZACAO}" />`,
    '    <title>CR Digital - Status da API</title>',
    `    <style>${ESTILO}</style>`,
    '  </head>',
    '  <body>',
    '    <main>',
    '      <header>',
    '        <h1>Status da API</h1>',
    '        <nav><a href="/">Início</a><a href="/docs">Documentação</a></nav>',
    '      </header>',
    `      <section class="cartao estado ${dados.geral}">`,
    '        <span class="bolinha"></span>',
    `        <div><strong>${ROTULO_DO_ESTADO[dados.geral]}</strong><p>${escaparHtml(dados.motivo)}</p></div>`,
    '      </section>',
    '      <section class="indicadores">',
    ...indicadores.map((linha) => `        ${linha}`),
    '      </section>',
    `      <nav class="janelas">${abas.join('')}</nav>`,
    '      <section class="cartao">',
    '        <h2>Requisições</h2>',
    `        <p class="legenda"><span><i style="background:${COR_OK}"></i>Sucesso</span><span><i style="background:${COR_ERRO_CLIENTE}"></i>Erro do cliente (4xx)</span><span><i style="background:${COR_ERRO_SERVIDOR}"></i>Erro do servidor (5xx)</span></p>`,
    `        ${graficoDeRequisicoes(dados.serie)}`,
    '      </section>',
    '      <section class="cartao">',
    '        <h2>Tempo de resposta</h2>',
    `        <p class="legenda"><span><i style="background:${COR_MEDIA}"></i>Média</span><span><i style="background:${COR_P95}"></i>p95 (95% das requisições foram mais rápidas)</span><span>valores em milissegundos</span></p>`,
    `        ${graficoDeLatencia(dados.serie)}`,
    '      </section>',
    `      <p class="nota">Horários de Brasília. A página se atualiza sozinha a cada ${SEGUNDOS_ATUALIZACAO} segundos. O histórico fica na memória da API: ele recomeça quando o serviço reinicia (medindo desde ${formatadorDataHora.format(dados.iniciadoEm)}). O p95 é aproximado, calculado por faixas de tempo. A própria consulta desta página não entra nas contagens.</p>`,
    '    </main>',
    '  </body>',
    '</html>',
    '',
  ].join('\n');
}
