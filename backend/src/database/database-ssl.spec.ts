import { databaseSsl } from './database-ssl.js';

describe('databaseSsl', () => {
  it('no usa TLS cuando está desactivado', () => {
    expect(databaseSsl(false, 'certificado')).toBe(false);
  });

  it('verifica siempre la identidad del servidor', () => {
    expect(databaseSsl(true, '')).toEqual({ rejectUnauthorized: true });
  });

  it('acepta un certificado escrito en una sola línea', () => {
    expect(databaseSsl(true, 'inicio\\nfin')).toEqual({
      rejectUnauthorized: true,
      ca: 'inicio\nfin',
    });
  });
});
