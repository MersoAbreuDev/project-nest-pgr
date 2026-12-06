import { escaparHtml } from '../common/texto/escapar-html';

const TOKEN_JSON =
  /("(?:\\.|[^"\\])*")(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;

function classeDoToken(token: RegExpMatchArray): string {
  if (token[1] !== undefined) {
    return 'texto';
  }
  return /^[tfn]/.test(token[0]) ? 'literal' : 'numero';
}

export function destacarJson(valor: unknown): string {
  const texto = JSON.stringify(valor, null, 2);
  const partes: string[] = [];
  let posicao = 0;

  for (const token of texto.matchAll(TOKEN_JSON)) {
    const inicio = token.index;
    partes.push(escaparHtml(texto.slice(posicao, inicio)));
    if (token[2] === undefined) {
      partes.push(
        `<span class="${classeDoToken(token)}">${escaparHtml(token[0])}</span>`,
      );
    } else {
      partes.push(
        `<span class="chave">${escaparHtml(token[1])}</span>${escaparHtml(token[2])}`,
      );
    }
    posicao = inicio + token[0].length;
  }

  partes.push(escaparHtml(texto.slice(posicao)));
  return partes.join('');
}
