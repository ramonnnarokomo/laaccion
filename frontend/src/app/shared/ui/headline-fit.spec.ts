import { describe, expect, it } from 'vitest';
import { headlineLines, headlineScale, longestWordEm } from './headline-fit';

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

describe('líneas de un titular', () => {
  it('cuenta las que ocupa en su columna', () => {
    expect(headlineLines('Salimos a la calle a preguntar', 16)).toBe(1);
    expect(headlineLines('Vivienda: lo que no te cuentan ni unos ni otros', 13)).toBe(2);
    expect(headlineLines('LA JUNTA DEMOCRÁTICA Y LA PLATAFORMA DE CONVERGENCIA DEMOCRÁTICA', 13)).toBeGreaterThan(2);
  });
});
