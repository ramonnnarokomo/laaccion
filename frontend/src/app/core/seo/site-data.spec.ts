import { ORG_ID, authorNode, organizationNode } from './site-data';

describe('authorNode', () => {
  it('la firma de la redacción es la organización, no una persona', () => {
    const node = authorNode('LA ACCIÓN');
    expect(node['@type']).toBe('NewsMediaOrganization');
    expect(node['@id']).toBe(ORG_ID);
    expect(authorNode('la acción')['@type']).toBe('NewsMediaOrganization');
  });

  it('un editor enlaza a su ficha y un nombre cualquiera queda como persona', () => {
    expect(authorNode('Ramón Ángel Nnar Okomo')['@id']).toContain('/quienes-somos#ramon-angel-nnar-okomo');
    expect(authorNode('Firma Invitada')).toEqual({ '@type': 'Person', name: 'Firma Invitada' });
  });
});

describe('editores', () => {
  it('Arturo firma como editor con su ficha, pero los fundadores siguen siendo dos', () => {
    expect(authorNode('Arturo Allepuz Conesa')['@id']).toContain('/quienes-somos#arturo-allepuz-conesa');
    const founders = organizationNode()['founder'] as Array<{ name: string }>;
    expect(founders.map((f) => f.name)).toEqual(['Alberto Marín Burguillo', 'Ramón Ángel Nnar Okomo']);
  });
});
