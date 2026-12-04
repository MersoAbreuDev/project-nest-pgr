import { resolverRequestId } from './request-id';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('resolverRequestId', () => {
  it('reaproveita o id enviado pelo cliente quando e valido', () => {
    expect(resolverRequestId('req-123_ABC.4')).toBe('req-123_ABC.4');
  });

  it('gera um UUID quando o cabecalho esta ausente', () => {
    expect(resolverRequestId(undefined)).toMatch(UUID);
  });

  it('gera ids diferentes a cada chamada', () => {
    expect(resolverRequestId(undefined)).not.toBe(resolverRequestId(undefined));
  });

  it.each([
    ['vazio', ''],
    ['com espaco', 'a b'],
    ['com quebra de linha', 'abc\nINJETADO'],
    ['com caractere especial', 'abc<script>'],
    ['maior que 128 caracteres', 'a'.repeat(129)],
    ['repetido (lista)', ['a', 'b']],
    ['numero', 42],
  ])('descarta o id %s e gera um novo', (_descricao, valor) => {
    expect(resolverRequestId(valor)).toMatch(UUID);
  });

  it('aceita exatamente 128 caracteres', () => {
    const limite = 'a'.repeat(128);

    expect(resolverRequestId(limite)).toBe(limite);
  });
});
