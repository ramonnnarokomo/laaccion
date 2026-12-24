import { allScriptHashes, allowedScriptHashes, bodyLimit, clientIp, clientIpHeader, inlineScripts } from './security';

describe('IP real del lector', () => {
  it('en Railway usa X-Real-IP sin tener que configurar nada', () => {
    expect(clientIpHeader({ RAILWAY_ENVIRONMENT_NAME: 'production' })).toBe('x-real-ip');
    expect(clientIpHeader({ RAILWAY_PROJECT_ID: 'abc', CLIENT_IP_HEADER: '' })).toBe('x-real-ip');
  });

  it('fuera de Railway no se fía de ninguna cabecera, salvo que se configure', () => {
    expect(clientIpHeader({})).toBe('');
    expect(clientIpHeader({ CLIENT_IP_HEADER: ' CF-Connecting-IP ' })).toBe('cf-connecting-ip');
    expect(clientIpHeader({ RAILWAY_PROJECT_ID: 'abc', CLIENT_IP_HEADER: 'cf-connecting-ip' })).toBe('cf-connecting-ip');
  });

  it('distingue a dos lectores aunque Railway añada su propia IP detrás', () => {
    const borde = '152.55.176.12'; // lo que vería Express como req.ip
    expect(clientIp('203.0.113.5', borde)).toBe('203.0.113.5');
    expect(clientIp('198.51.100.77', borde)).toBe('198.51.100.77');
  });

  it('si no viene la cabecera, vale la de Express', () => {
    expect(clientIp(undefined, '127.0.0.1')).toBe('127.0.0.1');
    expect(clientIp('  ', '127.0.0.1')).toBe('127.0.0.1');
    expect(clientIp(undefined, undefined)).toBe('');
  });
});

describe('tamaño de lo que se envía', () => {
  it('lo que puede enviar cualquiera tiene un tope bajo y el panel admite fotos', () => {
    expect(bodyLimit('/api/v1/auth/login')).toBe(16 * 1024);
    expect(bodyLimit('/api/v1/polls/4/votes')).toBe(16 * 1024);
    expect(bodyLimit('/api/v1/admin/images')).toBeGreaterThan(6 * 1024 * 1024);
  });
});

describe('scripts en línea permitidos', () => {
  const contrato = '(()=>{window.__contrato=1})();';
  const arranque = 'window.__jsaction_bootstrap(document.body,"ng",["click","input"],["focus"]);';
  const trusted = new Set([contrato]);
  const pagina = (extra: string) =>
    `<body><script type="text/javascript" id="ng-event-dispatch-contract">${contrato}</script><script>${arranque}</script>` +
    `<app-root>${extra}</app-root><script id="ng-state" type="application/json">{"a":1}</script><script src="main.js" type="module"></script></body>`;

  it('permite los dos de Angular', () => {
    expect(allowedScriptHashes(pagina(''), trusted)).toEqual(allScriptHashes(pagina('')));
    expect(allowedScriptHashes(pagina(''), trusted)).toHaveLength(2);
  });

  it('no permite un script colado en el contenido', () => {
    const limpia = allowedScriptHashes(pagina(''), trusted);
    for (const malo of [
      '<script>alert(1)</script>',
      '<script id="ng-event-dispatch-contract">alert(1)</script>',
      '<script>window.__jsaction_bootstrap(document.body,"ng",["click"],[]);alert(1)</script>',
      '<script>window.__jsaction_bootstrap(document.body,"ng",[alert(1)],[]);</script>',
      '<script>window.__jsaction_bootstrap(document.body,"ng",["click"],[]);\nalert(1);</script>',
    ]) {
      expect(allowedScriptHashes(pagina(malo), trusted)).toEqual(limpia);
    }
  });

  it('ignora los de datos y los de fichero', () => {
    expect(inlineScripts(pagina(''))).toEqual([contrato, arranque]);
  });
});
