import { paraReuniaoItem } from './reuniao.mapper';
import { ReuniaoRow } from './reunioes.types';

const LINHA: ReuniaoRow = {
  id: '1',
  planta_id: 2,
  planta_nome: 'Unidade Industrial Beta (PL-02)',
  nivel: 'N4',
  data_reuniao: '2026-02-13',
  dia_semana: 'sexta-feira',
  inicio: '2026-02-13 15:00:00',
  fim: '2026-02-13 15:45:00',
  status: 'CONCLUIDA',
  campo_timer_segundos: 953,
  resumo_texto: 'Resumo',
  total_participantes: 4,
  total_presentes: 3,
  total_piaps: 1,
  total_planos_abertos: 2,
};

describe('paraReuniaoItem', () => {
  it('converte o id de texto para numero e mantem os demais campos', () => {
    expect(paraReuniaoItem(LINHA)).toEqual({ ...LINHA, id: 1 });
  });

  it('suporta ids acima do maximo de inteiro de 32 bits', () => {
    expect(paraReuniaoItem({ ...LINHA, id: '5000000000' }).id).toBe(5000000000);
  });

  it('mantem a ordem dos campos do contrato do legado', () => {
    expect(Object.keys(paraReuniaoItem(LINHA))).toEqual([
      'id',
      'planta_id',
      'planta_nome',
      'nivel',
      'data_reuniao',
      'dia_semana',
      'inicio',
      'fim',
      'status',
      'campo_timer_segundos',
      'resumo_texto',
      'total_participantes',
      'total_presentes',
      'total_piaps',
      'total_planos_abertos',
    ]);
  });
});
