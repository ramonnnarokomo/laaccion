import { CONTACT_EMAIL } from '../seo/site-data';

/** Un mensaje a la redacción, ya empezado. Las líneas del cuerpo van separadas con \n. */
export interface Carta {
  asunto?: string;
  cuerpo?: string;
}

export interface EnlacesCorreo {
  /** Gmail y Outlook en su página web: se abren aunque el ordenador no tenga ningún programa de correo. */
  gmail: string;
  outlook: string;
  /** El programa de correo del ordenador o la aplicación del móvil. Sin ninguno instalado, no pasa nada al pulsar. */
  programa: string;
}

function parametros(datos: Record<string, string>): string {
  return Object.entries(datos)
    .filter(([, valor]) => valor)
    .map(([clave, valor]) => `${clave}=${encodeURIComponent(valor)}`)
    .join('&');
}

/** Las tres maneras de abrir el mismo mensaje. */
export function enlacesCorreo({ asunto = '', cuerpo = '' }: Carta): EnlacesCorreo {
  const mailto = parametros({ subject: asunto, body: cuerpo.replace(/\n/g, '\r\n') });
  return {
    gmail: `https://mail.google.com/mail/?view=cm&fs=1&${parametros({ to: CONTACT_EMAIL, su: asunto, body: cuerpo })}`,
    outlook: `https://outlook.live.com/mail/0/deeplink/compose?${parametros({ to: CONTACT_EMAIL, subject: asunto, body: cuerpo })}`,
    programa: `mailto:${CONTACT_EMAIL}${mailto ? `?${mailto}` : ''}`,
  };
}
