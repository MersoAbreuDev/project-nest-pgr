import {
  caminhoComoLegado,
  segmentoDoCaminho,
} from '../common/texto/caminho-como-legado';
import {
  MAIOR_ID_DE_REUNIAO,
  POSICAO_DO_ID_NO_CAMINHO,
  SUFIXO_DO_RESUMO,
} from './resumo-reuniao.constants';

export type FiltroReuniaoId =
  | { tipo: 'valido'; reuniaoId: string }
  | { tipo: 'fora_do_intervalo' }
  | { tipo: 'invalido' }
  | { tipo: 'rota_inexistente' };

const SOMENTE_DIGITOS = /^\d+$/;

function terminaEmResumo(caminho: string): boolean {
  const decodificado = caminhoComoLegado(caminho);
  return (
    decodificado.endsWith(SUFIXO_DO_RESUMO) ||
    decodificado.endsWith(`${SUFIXO_DO_RESUMO}/`)
  );
}

export function interpretarReuniaoIdDoCaminho(
  caminho: string,
): FiltroReuniaoId {
  if (!terminaEmResumo(caminho)) {
    return { tipo: 'rota_inexistente' };
  }

  const bruto = segmentoDoCaminho(caminho, POSICAO_DO_ID_NO_CAMINHO);
  if (!SOMENTE_DIGITOS.test(bruto)) {
    return { tipo: 'invalido' };
  }

  const reuniaoId = BigInt(bruto);
  return reuniaoId > MAIOR_ID_DE_REUNIAO
    ? { tipo: 'fora_do_intervalo' }
    : { tipo: 'valido', reuniaoId: reuniaoId.toString() };
}
