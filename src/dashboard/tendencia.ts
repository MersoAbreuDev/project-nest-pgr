const ESTAVEL = 'ESTAVEL';
const MARGEM_DE_OEE = 0.5;

type Leitura = { tipo: 'texto'; texto: string } | { tipo: 'falha' };

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function lerCampo(valor: unknown): Leitura {
  if (valor === null) {
    return { tipo: 'texto', texto: ESTAVEL };
  }
  if (typeof valor !== 'string') {
    return { tipo: 'falha' };
  }
  return { tipo: 'texto', texto: valor.trim() === '' ? ESTAVEL : valor };
}

function lerKpiJson(kpiJson: unknown): Leitura {
  if (!ehObjeto(kpiJson)) {
    return { tipo: 'texto', texto: ESTAVEL };
  }
  if ('tendencia' in kpiJson) {
    return lerCampo(kpiJson.tendencia);
  }
  if ('trend' in kpiJson) {
    return lerCampo(kpiJson.trend);
  }
  return { tipo: 'texto', texto: ESTAVEL };
}

function compararComAnterior(oee: number, oeeAnterior: number): string {
  if (oeeAnterior < 0) {
    return ESTAVEL;
  }
  if (oee > oeeAnterior + MARGEM_DE_OEE) {
    return 'MELHORA';
  }
  return oee < oeeAnterior - MARGEM_DE_OEE ? 'QUEDA' : ESTAVEL;
}

export function interpretarTendencia(
  kpiJson: unknown,
  oee: number,
  oeeAnterior: number,
): string {
  const leitura = lerKpiJson(kpiJson);
  return leitura.tipo === 'texto'
    ? leitura.texto
    : compararComAnterior(oee, oeeAnterior);
}
