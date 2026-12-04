import { AsyncLocalStorage } from 'node:async_hooks';

export interface ContextoRequisicao {
  requestId: string;
  consultas: number;
  tempoBancoMs: number;
}

const armazenamento = new AsyncLocalStorage<ContextoRequisicao>();

export function criarContexto(requestId: string): ContextoRequisicao {
  return { requestId, consultas: 0, tempoBancoMs: 0 };
}

export function executarComContexto<T>(
  contexto: ContextoRequisicao,
  executar: () => T,
): T {
  return armazenamento.run(contexto, executar);
}

export function contextoAtual(): ContextoRequisicao | undefined {
  return armazenamento.getStore();
}

export function registrarConsulta(duracaoMs: number): void {
  const contexto = armazenamento.getStore();
  if (contexto) {
    contexto.consultas += 1;
    contexto.tempoBancoMs += duracaoMs;
  }
}

export function consultasDaRequisicao(): number {
  return armazenamento.getStore()?.consultas ?? 0;
}
