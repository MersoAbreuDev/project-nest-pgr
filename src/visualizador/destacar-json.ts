import { escaparHtml } from '../common/texto/escapar-html';

const RECUO = '  ';

const CLASSE_POR_TIPO: Record<string, string> = {
  string: 'texto',
  number: 'numero',
};

function primitivo(valor: unknown): string {
  const classe = CLASSE_POR_TIPO[typeof valor] ?? 'literal';
  const texto = escaparHtml(JSON.stringify(valor));
  return `<span class="${classe}">${texto}</span>`;
}

function chave(nome: string): string {
  const texto = escaparHtml(JSON.stringify(nome));
  return `<span class="chave">${texto}</span>`;
}

function bloco(
  abre: string,
  fecha: string,
  itens: string[],
  nivel: number,
): string {
  if (itens.length === 0) {
    return `${abre}${fecha}`;
  }
  const recuoInterno = RECUO.repeat(nivel + 1);
  const linhas = itens.map((item) => `${recuoInterno}${item}`);
  const conteudo = linhas.join(',\n');
  const recuoExterno = RECUO.repeat(nivel);
  return `${abre}\n${conteudo}\n${recuoExterno}${fecha}`;
}

function destacar(valor: unknown, nivel: number): string {
  if (Array.isArray(valor)) {
    const itens = valor.map((item) => destacar(item, nivel + 1));
    return bloco('[', ']', itens, nivel);
  }
  if (valor !== null && typeof valor === 'object') {
    const itens = Object.entries(valor).map(
      ([nome, item]) => `${chave(nome)}: ${destacar(item, nivel + 1)}`,
    );
    return bloco('{', '}', itens, nivel);
  }
  return primitivo(valor);
}

export function destacarJson(valor: unknown): string {
  return destacar(valor, 0);
}
