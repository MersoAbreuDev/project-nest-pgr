import { calcularSemaforoDoResumo } from './semaforo-resumo';

describe('calcularSemaforoDoResumo', () => {
  describe('OEE com limite verde menor que o amarelo', () => {
    it.each([
      [60, 'VERMELHO'],
      [69.9, 'VERMELHO'],
      [70, 'AMARELO'],
      [79.9, 'AMARELO'],
      [80, 'VERDE'],
      [95, 'VERDE'],
    ])('valor %d fica %s', (valor, esperado) => {
      expect(calcularSemaforoDoResumo('OEE', valor, 70, 80)).toBe(esperado);
    });
  });

  describe('OEE com limite verde maior que o amarelo, como no cadastro', () => {
    it.each([
      [74, 'VERMELHO'],
      [75, 'VERDE'],
      [84, 'VERDE'],
      [90, 'VERDE'],
    ])('valor %d fica %s', (valor, esperado) => {
      expect(calcularSemaforoDoResumo('OEE', valor, 85, 75)).toBe(esperado);
    });
  });

  describe('demais indicadores, quanto menor melhor', () => {
    it.each([
      [3, 'VERDE'],
      [4, 'VERDE'],
      [4.1, 'AMARELO'],
      [8, 'AMARELO'],
      [8.1, 'VERMELHO'],
    ])('valor %d fica %s', (valor, esperado) => {
      expect(calcularSemaforoDoResumo('Delay', valor, 4, 8)).toBe(esperado);
    });
  });

  it('o nome do OEE diferencia maiusculas de minusculas', () => {
    expect(calcularSemaforoDoResumo('oee', 60, 70, 80)).toBe('VERDE');
  });
});
