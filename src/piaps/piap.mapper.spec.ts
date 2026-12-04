import {
  agruparPorPiap,
  paraComentarioDoPiap,
  paraEscalonamentoDoPiap,
  paraPiapItem,
} from './piap.mapper';
import {
  ComentarioDoPiapRow,
  EscalonamentoDoPiapRow,
  PiapRow,
} from './piaps.types';

const PIAP: PiapRow = {
  id: '7',
  planta_id: 5,
  reuniao_id: '2',
  autor_id: 65,
  autor_nome: 'Colaborador Simulado 065',
  autor_cargo: 'Operador de Linha',
  problema: 'Desvio',
  impacto: 'Perda de ritmo',
  acao_imediata: 'Contencao',
  top3: true,
  go_and_see: false,
  suporte_solicitado: true,
  status: 'ABERTO',
  criado_em: '2026-10-22 08:15:00',
};

const ESCALONAMENTO: EscalonamentoDoPiapRow = {
  id: '9',
  piap_id: '7',
  nivel_origem: 'N4',
  nivel_destino: 'N5',
  campo_escalonado_id: '8',
  motivo: 'Subida',
  criado_em: '2026-10-22 09:00:00',
};

const COMENTARIO: ComentarioDoPiapRow = {
  id: '12325',
  piap_id: '7',
  autor: 'Colaborador Simulado 002',
  texto: 'Acompanhamento',
  criado_em: '2026-12-01 12:30:00',
};

describe('paraEscalonamentoDoPiap', () => {
  it('converte ids de texto em numeros e preserva os demais campos', () => {
    expect(paraEscalonamentoDoPiap(ESCALONAMENTO)).toEqual({
      id: 9,
      nivel_origem: 'N4',
      nivel_destino: 'N5',
      campo_escalonado_id: 8,
      motivo: 'Subida',
      criado_em: '2026-10-22 09:00:00',
    });
  });

  it('mantem o campo escalonado nulo quando nao ha cadeia anterior', () => {
    const item = paraEscalonamentoDoPiap({
      ...ESCALONAMENTO,
      campo_escalonado_id: null,
    });

    expect(item.campo_escalonado_id).toBeNull();
  });

  it('nao expõe o piap_id, que so serve para agrupar', () => {
    expect(paraEscalonamentoDoPiap(ESCALONAMENTO)).not.toHaveProperty(
      'piap_id',
    );
  });
});

describe('paraComentarioDoPiap', () => {
  it('converte o id e preserva autor, texto e data', () => {
    expect(paraComentarioDoPiap(COMENTARIO)).toEqual({
      id: 12325,
      autor: 'Colaborador Simulado 002',
      texto: 'Acompanhamento',
      criado_em: '2026-12-01 12:30:00',
    });
  });

  it('mantem o texto nulo', () => {
    expect(
      paraComentarioDoPiap({ ...COMENTARIO, texto: null }).texto,
    ).toBeNull();
  });
});

describe('agruparPorPiap', () => {
  it('agrupa por piap_id preservando a ordem de chegada', () => {
    const grupos = agruparPorPiap(
      [
        { ...ESCALONAMENTO, id: '1', piap_id: 'A' },
        { ...ESCALONAMENTO, id: '2', piap_id: 'B' },
        { ...ESCALONAMENTO, id: '3', piap_id: 'A' },
      ],
      paraEscalonamentoDoPiap,
    );

    expect(grupos.get('A')?.map((item) => item.id)).toEqual([1, 3]);
    expect(grupos.get('B')?.map((item) => item.id)).toEqual([2]);
    expect(grupos.get('C')).toBeUndefined();
  });

  it('devolve mapa vazio sem linhas', () => {
    expect(agruparPorPiap([], paraEscalonamentoDoPiap).size).toBe(0);
  });
});

describe('paraPiapItem', () => {
  it('monta o item completo com autor, escalonamentos e comentarios', () => {
    const escalonamentos = [paraEscalonamentoDoPiap(ESCALONAMENTO)];
    const comentarios = [paraComentarioDoPiap(COMENTARIO)];

    expect(paraPiapItem(PIAP, escalonamentos, comentarios)).toEqual({
      id: 7,
      planta_id: 5,
      reuniao_id: 2,
      criado_por: {
        id: 65,
        nome: 'Colaborador Simulado 065',
        cargo: 'Operador de Linha',
      },
      problema: 'Desvio',
      impacto: 'Perda de ritmo',
      acao_imediata: 'Contencao',
      top3: true,
      go_and_see: false,
      suporte_solicitado: true,
      status: 'ABERTO',
      criado_em: '2026-10-22 08:15:00',
      escalonamentos,
      comentarios,
    });
  });

  it('criado_por e nulo quando a pessoa nao existe', () => {
    const item = paraPiapItem(
      { ...PIAP, autor_id: null, autor_nome: null, autor_cargo: null },
      [],
      [],
    );

    expect(item.criado_por).toBeNull();
  });

  it('preserva nome e cargo nulos de um autor que existe', () => {
    const item = paraPiapItem(
      { ...PIAP, autor_nome: null, autor_cargo: null },
      [],
      [],
    );

    expect(item.criado_por).toEqual({ id: 65, nome: null, cargo: null });
  });

  it('devolve listas vazias quando nao ha escalonamentos nem comentarios', () => {
    const item = paraPiapItem(PIAP, [], []);

    expect(item.escalonamentos).toEqual([]);
    expect(item.comentarios).toEqual([]);
  });
});
