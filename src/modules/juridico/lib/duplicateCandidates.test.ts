import { describe, expect, it } from 'vitest';
import { encontrarPossiveisDuplicados } from './duplicateCandidates';

describe('FKT Lex duplicate candidates', () => {
  const candidates = [
    { id: '1', nome: 'João Silva', nif: '123456789' },
    { id: '2', nome: 'Maria Costa', nif: null },
    { id: '3', nome: 'Empresa Exemplo Lda', nif: '509000111' },
  ];

  it('finds an exact normalized NIF even when names differ', () => {
    expect(encontrarPossiveisDuplicados('Outra designação', '123 456 789', candidates).map(item => item.id))
      .toEqual(['1']);
  });

  it('finds approximate name matches without a NIF', () => {
    expect(encontrarPossiveisDuplicados('Joao Silvo', '', candidates).map(item => item.id))
      .toEqual(['1']);
  });

  it('does not return unrelated candidates', () => {
    expect(encontrarPossiveisDuplicados('Pedro Martins', '', candidates)).toEqual([]);
  });

  it('does not match short names approximately', () => {
    expect(encontrarPossiveisDuplicados('Ana', '', [{ id: '4', nome: 'Ane', nif: null }])).toEqual([]);
  });
});
