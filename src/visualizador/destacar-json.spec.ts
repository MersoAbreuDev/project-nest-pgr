import { destacarJson } from './destacar-json';

describe('destacarJson', () => {
  it('indenta com dois espacos e colore cada tipo de valor', () => {
    const html = destacarJson({
      nome: 'Ana',
      total: 3,
      ativo: true,
      fim: null,
    });

    expect(html).toBe(
      [
        '{',
        '  <span class="chave">&quot;nome&quot;</span>: <span class="texto">&quot;Ana&quot;</span>,',
        '  <span class="chave">&quot;total&quot;</span>: <span class="numero">3</span>,',
        '  <span class="chave">&quot;ativo&quot;</span>: <span class="literal">true</span>,',
        '  <span class="chave">&quot;fim&quot;</span>: <span class="literal">null</span>',
        '}',
      ].join('\n'),
    );
  });

  it('reconhece numeros negativos, decimais e com expoente', () => {
    const html = destacarJson([-1.5, 2e21, false]);

    expect(html).toContain('<span class="numero">-1.5</span>');
    expect(html).toContain('<span class="numero">2e+21</span>');
    expect(html).toContain('<span class="literal">false</span>');
  });

  it('nao confunde numeros e literais dentro de textos', () => {
    const html = destacarJson({ texto: 'nivel 3 true null' });

    expect(html).toContain(
      '<span class="texto">&quot;nivel 3 true null&quot;</span>',
    );
    expect(html).not.toContain('class="numero"');
  });

  it('respeita aspas escapadas dentro de textos', () => {
    const html = destacarJson({ citacao: 'ele disse "oi": 1' });

    expect(html).toContain(
      '<span class="texto">&quot;ele disse \\&quot;oi\\&quot;: 1&quot;</span>',
    );
  });

  it('produz o mesmo texto do JSON indentado, inclusive listas e objetos vazios', () => {
    const valor = {
      vazio: [],
      objeto: {},
      lista: [1, [2, { a: 'b' }]],
      aninhado: { x: { y: null } },
    };

    const semCores = destacarJson(valor)
      .replaceAll(/<[^>]+>/g, '')
      .replaceAll('&quot;', '"');

    expect(semCores).toBe(JSON.stringify(valor, null, 2));
  });

  it('escapa HTML vindo dos dados', () => {
    const html = destacarJson({ '<b>': '<script>alert(1)</script>' });

    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>');
    expect(html).toContain('&lt;script&gt;');
  });
});
