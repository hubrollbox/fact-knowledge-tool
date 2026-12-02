import { describe, expect, it } from 'vitest';
import { parsePdfBudgetRows } from './parsePdfBudgetRows';

describe('parsePdfBudgetRows', () => {
  it('detects a quantity line with a reconciled subtotal', () => {
    const [candidate] = parsePdfBudgetRows([['Pintura interior 2,00 m2 15,00 30,00']]);

    expect(candidate).toMatchObject({
      descricao: 'Pintura interior',
      quantidade: 2,
      unidade: 'm2',
      precoUnitario: 15,
      subtotal: 30,
      confidence: 'alta',
      reasons: [],
    });
  });

  it('keeps a single amount as a review-only global amount', () => {
    const [candidate] = parsePdfBudgetRows([['Taxa de montagem 125,50 €']]);

    expect(candidate).toMatchObject({ descricao: 'Taxa de montagem', subtotal: 125.5, confidence: 'rever' });
    expect(candidate.reasons[0]).toContain('verba global');
  });

  it('flags arithmetic divergence instead of accepting a row automatically', () => {
    const [candidate] = parsePdfBudgetRows([['Pintura 2 un 15,00 40,00']]);

    expect(candidate.confidence).toBe('rever');
    expect(candidate.reasons).toContain('Subtotal divergente de quantidade × preço unitário.');
  });

  it('marks headers and unstructured text for manual review', () => {
    const [header, text] = parsePdfBudgetRows([['Descrição Quantidade Subtotal'], ['Observações do fornecedor']]);

    expect(header.reasons[0]).toContain('cabeçalho');
    expect(text.reasons[0]).toContain('estrutura numérica');
  });
});
