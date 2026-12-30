import { describe, expect, it } from 'vitest';
import { headlineScale, longestWordEm } from './headline-fit';

describe('longestWordEm', () => {
  it('mide la palabra más larga, no el titular entero', () => {
    expect(longestWordEm('LA “IA” METODO INTELECTUAL?')).toBeCloseTo(longestWordEm('INTELECTUAL?'), 5);
    expect(longestWordEm('El 29N no vas a elegir a nadie')).toBeLessThan(3);
  });

  it('las mayúsculas ocupan más que las minúsculas y las tildes no cambian el ancho', () => {
    expect(longestWordEm('INTELECTUAL')).toBeGreaterThan(longestWordEm('intelectual'));
    expect(longestWordEm('MÉTODO')).toBeCloseTo(longestWordEm('METODO'), 5);
  });
});

describe('titulares en mayúsculas', () => {
  it('se pintan algo más pequeños; unas siglas no cuentan', () => {
    expect(headlineScale('LA “IA” METODO INTELECTUAL?')).toBe(0.82);
    expect(headlineScale('EL NACIMIENTO DE COORDINACIÓN DEMOCRÁTICA (1976)')).toBe(0.82);
    expect(headlineScale('PP y Vox negocian el programa')).toBe(1);
    expect(headlineScale('OTAN: NO')).toBe(1);
  });
});
