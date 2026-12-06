import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { consultasDaRequisicao } from '../observabilidade/contexto-requisicao';
import { interpretarReuniaoIdDoCaminho } from './filtro-reuniao-id';
import { paraResposta } from './resumo-reuniao.mapper';
import { ResumoReuniaoRepository } from './resumo-reuniao.repository';
import { RespostaResumoReuniao } from './resumo-reuniao.types';

function reuniaoNaoEncontrada(): NotFoundException {
  return new NotFoundException({ erro: 'Reunião não encontrada' });
}

@Injectable()
export class ResumoReuniaoService {
  constructor(private readonly repository: ResumoReuniaoRepository) {}

  async obter(caminho: string): Promise<RespostaResumoReuniao> {
    const inicio = performance.now();

    const filtro = interpretarReuniaoIdDoCaminho(caminho);
    if (filtro.tipo === 'rota_inexistente') {
      throw new NotFoundException();
    }
    if (filtro.tipo === 'invalido') {
      throw new BadRequestException({ erro: 'ID de reunião inválido' });
    }
    if (filtro.tipo === 'fora_do_intervalo') {
      throw reuniaoNaoEncontrada();
    }

    const resumo = await this.repository.buscar(filtro.reuniaoId);
    if (resumo === undefined) {
      throw reuniaoNaoEncontrada();
    }

    return paraResposta(
      resumo,
      Math.round(performance.now() - inicio),
      consultasDaRequisicao(),
    );
  }
}
