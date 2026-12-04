import { interpretarFiltroTop3 } from './filtro-top3';

describe('interpretarFiltroTop3', () => {
  it.each(['true', 'TRUE', 'True', '1', 'sim', 'SIM', '  sim  '])(
    'interpreta %j como verdadeiro',
    (valor) => {
      expect(interpretarFiltroTop3(valor)).toBe(true);
    },
  );

  it.each(['false', 'FALSE', '0', 'nao', 'NAO', ' nao '])(
    'interpreta %j como falso',
    (valor) => {
      expect(interpretarFiltroTop3(valor)).toBe(false);
    },
  );

  it.each(['', '   ', 'talvez', 'n\u00e3o', 'yes', '2', 'true,false'])(
    'ignora %j sem erro',
    (valor) => {
      expect(interpretarFiltroTop3(valor)).toBeUndefined();
    },
  );

  it.each([undefined, null, 1, true, { a: 'b' }, ['true'], ['true', 'false']])(
    'ignora valor que nao e texto: %j',
    (valor) => {
      expect(interpretarFiltroTop3(valor)).toBeUndefined();
    },
  );
});
