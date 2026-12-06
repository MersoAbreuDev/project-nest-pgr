import { calcularSemaforo } from './semaforo';

describe('calcularSemaforo', () => {
  describe('indicadores em que menor e melhor', () => {
    it.each([
      [0, 'VERDE'],
      [4, 'VERDE'],
      [4.01, 'AMARELO'],
      [8, 'AMARELO'],
      [8.01, 'VERMELHO'],
      [50, 'VERMELHO'],
      [-3, 'VERDE'],
    ])('Delay com valor %d fica %s', (valor, cor) => {
      expect(calcularSemaforo('Delay', valor, 4, 8)).toBe(cor);
    });
  });

  describe('OEE, em que maior e melhor', () => {
    it.each([
      [100, 'VERDE'],
      [85, 'VERDE'],
      [84.99, 'AMARELO'],
      [75, 'AMARELO'],
      [74.99, 'VERMELHO'],
      [0, 'VERMELHO'],
    ])('OEE com valor %d fica %s', (valor, cor) => {
      expect(calcularSemaforo('OEE', valor, 85, 75)).toBe(cor);
    });
  });

  it('reconhece o OEE somente com a grafia exata', () => {
    expect(calcularSemaforo('oee', 100, 85, 75)).toBe('VERMELHO');
    expect(calcularSemaforo('OEE ', 100, 85, 75)).toBe('VERMELHO');
  });
});
