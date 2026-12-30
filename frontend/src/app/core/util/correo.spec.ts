import { describe, expect, it } from 'vitest';
import { enlacesCorreo } from './correo';

describe('las maneras de escribir a la redacción', () => {
  const carta = { asunto: '¿Quién paga la luz & el gas?', cuerpo: 'Titular: Sí\nFirma: Ana Núñez' };

  it('Gmail y Outlook llevan la dirección, el asunto y el texto', () => {
    const gmail = new URL(enlacesCorreo(carta).gmail);
    expect(gmail.host).toBe('mail.google.com');
    expect(gmail.searchParams.get('view')).toBe('cm');
    expect(gmail.searchParams.get('to')).toBe('contacto@laaccion.com');
    expect(gmail.searchParams.get('su')).toBe(carta.asunto);
    expect(gmail.searchParams.get('body')).toBe(carta.cuerpo);
    const outlook = new URL(enlacesCorreo(carta).outlook);
    expect(outlook.searchParams.get('to')).toBe('contacto@laaccion.com');
    expect(outlook.searchParams.get('subject')).toBe(carta.asunto);
  });

  it('el programa de correo recibe los saltos de línea que espera', () => {
    const u = new URL(enlacesCorreo(carta).programa);
    expect(u.pathname).toBe('contacto@laaccion.com');
    expect(u.searchParams.get('body')).toBe('Titular: Sí\r\nFirma: Ana Núñez');
  });

  it('sin asunto ni texto, solo la dirección', () => {
    expect(enlacesCorreo({}).programa).toBe('mailto:contacto@laaccion.com');
    expect(enlacesCorreo({}).gmail).toBe('https://mail.google.com/mail/?view=cm&fs=1&to=contacto%40laaccion.com');
  });
});
