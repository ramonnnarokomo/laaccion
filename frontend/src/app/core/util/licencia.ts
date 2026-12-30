export interface Credito {
  /** Quién hizo la foto; si no se reconoce ninguna licencia, todo el texto tal cual. */
  autor: string;
  /** La licencia como se escribió («CC BY-SA 4.0»), o vacío. */
  licencia: string;
  /** Página de esa licencia, en español. */
  licenciaUrl: string | null;
  /** Lo que va detrás («(recortada), Wikimedia Commons»). */
  resto: string;
}

/** «CC BY-SA 4.0», «CC BY 3.0 ES», «CC0»… */
const CREATIVE_COMMONS = /\bCC(?:0|[ -](BY(?:-(?:NC|ND|SA))*))(?:[ -](\d\.\d))?(?:[ -]([A-Z]{2}))?(?![\w.])/i;

/**
 * Separa el crédito de una foto en autor, licencia y resto, para enlazar cada cosa. Las licencias Creative
 * Commons obligan a poner el nombre del autor y un enlace a la licencia: así sale siempre, aunque quien
 * sube la foto solo escriba «CC BY-SA 4.0».
 */
export function separaCredito(credito: string): Credito {
  const texto = credito.trim();
  const m = CREATIVE_COMMONS.exec(texto);
  const autor = m ? texto.slice(0, m.index).replace(/[\s,;(]+$/, '') : '';
  if (!m || !autor) return { autor: texto, licencia: '', licenciaUrl: null, resto: '' };
  const [licencia, tipo, version, pais] = m;
  return {
    autor,
    licencia,
    licenciaUrl: !tipo
      ? 'https://creativecommons.org/publicdomain/zero/1.0/deed.es'
      : version
        ? `https://creativecommons.org/licenses/${tipo.toLowerCase()}/${version}/${pais ? pais.toLowerCase() + '/' : ''}deed.es`
        : null,
    resto: texto.slice(m.index + licencia.length).replace(/^\)/, ''),
  };
}
