import { describe, expect, it } from 'vitest';
import { normalizarIdentidade, nomesPotencialmenteSemelhantes } from './identityMatching';

describe('FKT Lex identity matching', () => {
  it('normalizes accents, case and punctuation', () => {
    expect(normalizarIdentidade('  João-Silva, Lda. ')).toBe('joaosilvalda');
  });

  it('detects a likely typo without requiring a prefix match', () => {
    expect(nomesPotencialmenteSemelhantes('João Silva', 'Joao Silvo')).toBe(true);
  });

  it('detects reordered matching name tokens', () => {
    expect(nomesPotencialmenteSemelhantes('Silva João', 'João Silva')).toBe(true);
  });

  it('does not match unrelated names', () => {
    expect(nomesPotencialmenteSemelhantes('João Silva', 'Maria Costa')).toBe(false);
  });

  it('does not treat short names as reliable fuzzy matches', () => {
    expect(nomesPotencialmenteSemelhantes('Ana', 'Ane')).toBe(false);
  });
});
