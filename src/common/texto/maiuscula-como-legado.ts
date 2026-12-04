export function maiusculaComoLegado(texto: string): string {
  return texto.replace(/[a-zſ]/g, (caractere) =>
    caractere === 'ſ' ? 'S' : caractere.toUpperCase(),
  );
}
