const CORPO = String.raw`(\d[\d,]*)?(?:\.(\d*))?(?:[eE]([+-]?\d+))?`;
const SINAL_NA_FRENTE = new RegExp(`^([+-]?)${CORPO}$`);
const SINAL_ATRAS = new RegExp(String.raw`^${CORPO}[\t-\r ]*([+-])$`);
const ENTRE_PARENTESES = new RegExp(String.raw`^\(${CORPO}\)$`);

function ehEspaco(caractere: string): boolean {
  return caractere === ' ' || (caractere >= '\t' && caractere <= '\r');
}

function aparar(texto: string): string {
  let inicio = 0;
  let fim = texto.length;
  while (inicio < fim && ehEspaco(texto.charAt(inicio))) {
    inicio++;
  }
  while (fim > inicio && ehEspaco(texto.charAt(fim - 1))) {
    fim--;
  }
  return texto.slice(inicio, fim);
}

function montar(inteira = '', fracao = '', expoente = ''): number | undefined {
  const digitos = inteira.replaceAll(',', '');
  if (digitos === '' && fracao === '') {
    return undefined;
  }

  const base = `${digitos === '' ? '0' : digitos}.${fracao === '' ? '0' : fracao}`;
  return Number(expoente === '' ? base : `${base}e${expoente}`);
}

function interpretar(texto: string): number | undefined {
  const frente = SINAL_NA_FRENTE.exec(texto);
  if (frente !== null) {
    const [, sinal, inteira, fracao, expoente] = frente;
    const valor = montar(inteira, fracao, expoente);
    return valor !== undefined && sinal === '-' ? -valor : valor;
  }

  const atras = SINAL_ATRAS.exec(texto);
  if (atras !== null) {
    const [, inteira, fracao, expoente, sinal] = atras;
    const valor = montar(inteira, fracao, expoente);
    return valor !== undefined && sinal === '-' ? -valor : valor;
  }

  const parenteses = ENTRE_PARENTESES.exec(texto);
  if (parenteses !== null) {
    const [, inteira, fracao, expoente] = parenteses;
    const valor = montar(inteira, fracao, expoente);
    return valor === undefined ? undefined : -valor;
  }

  return undefined;
}

export function numeroComoLegado(texto: string | null): number | undefined {
  const limpo = aparar(texto ?? '');
  if (limpo === '') {
    return undefined;
  }
  return interpretar(limpo) ?? interpretar(limpo.replaceAll(',', '.'));
}
