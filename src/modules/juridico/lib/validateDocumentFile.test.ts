import { describe, expect, it } from 'vitest';
import { validateLexDocumentFile } from './validateDocumentFile';

describe('validateLexDocumentFile', () => {
  it('accepts supported document formats within the size limit', () => {
    expect(validateLexDocumentFile({ size: 1024, type: 'application/pdf' })).toBeNull();
    expect(validateLexDocumentFile({ size: 1024, type: 'image/jpeg' })).toBeNull();
    expect(validateLexDocumentFile({ size: 1024, type: 'image/png' })).toBeNull();
  });

  it('rejects empty files and files over 20 MiB', () => {
    expect(validateLexDocumentFile({ size: 0, type: 'application/pdf' })).toContain('vazio');
    expect(validateLexDocumentFile({ size: 20 * 1024 * 1024 + 1, type: 'application/pdf' })).toContain('20 MiB');
  });

  it('rejects unsupported and missing MIME types', () => {
    expect(validateLexDocumentFile({ size: 1024, type: 'text/plain' })).toContain('Formato não suportado');
    expect(validateLexDocumentFile({ size: 1024, type: '' })).toContain('Formato não suportado');
  });
});
