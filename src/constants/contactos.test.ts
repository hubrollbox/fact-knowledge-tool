import { describe, expect, it } from 'vitest';
import { CONTACTO_OFICIAL_EMAIL, getContactoMailto } from './contactos';

describe('official contact mailto', () => {
  it('uses the single institutional mailbox', () => {
    expect(CONTACTO_OFICIAL_EMAIL).toBe('brandadministration@gmail.com');
    expect(getContactoMailto()).toBe('mailto:brandadministration@gmail.com');
  });

  it('preserves the intended subject while encoding it safely', () => {
    expect(getContactoMailto('Pedido de proposta FKT — Solo')).toBe(
      'mailto:brandadministration@gmail.com?subject=Pedido%20de%20proposta%20FKT%20%E2%80%94%20Solo',
    );
    expect(getContactoMailto('Pedido de condições comerciais FKT')).toContain(
      'subject=Pedido%20de%20condi%C3%A7%C3%B5es%20comerciais%20FKT',
    );
  });
});
