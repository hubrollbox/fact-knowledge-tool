import { describe, expect, it } from 'vitest';
import { validateImportedBudgetRows } from './validateImportedBudgetRows';

describe('validateImportedBudgetRows', () => {
  const map = {
    descricao: '0',
    quantidade: '1',
    unidade: '2',
    preco_unitario: '3',
    subtotal: '4',
    modo_iva: '5',
    taxa_iva: '6',
  } as const;

  it('accepts Portuguese decimal commas and validates matching subtotals', () => {
    const [row] = validateImportedBudgetRows([
      ['Descrição', 'Qtd', 'Un.', 'Preço', 'Subtotal', 'IVA', 'Taxa'],
      ['Pintura', '2,5', 'm2', '10,00', '25,00', 'sem IVA', '23%'],
    ], 0, map);

    expect(row.sourceRow).toBe(2);
    expect(row.quantidade).toBe(2.5);
    expect(row.precoUnitario).toBe(10);
    expect(row.subtotal).toBe(25);
    expect(row.errors).toEqual([]);
    expect(row.warnings).toHaveLength(1);
  });

  it('flags subtotal discrepancies instead of correcting the source', () => {
    const [row] = validateImportedBudgetRows([
      ['Pintura', '2', 'm2', '10', '19', 'sem IVA', '23'],
    ], -1, map);

    expect(row.errors).toContain(
      'Subtotal divergente: quantidade × preço unitário = 20.00, origem = 19.00.',
    );
  });

  it('rejects ambiguous dot-separated values', () => {
    const [row] = validateImportedBudgetRows([
      ['Material', '1', 'un', '1.234', '1.234', 'sem IVA', '23'],
    ], -1, map);

    expect(row.errors).toContain('Preço unitário: valor ambíguo (pode ser decimal ou separador de milhares).');
    expect(row.errors).toContain('Subtotal: valor ambíguo (pode ser decimal ou separador de milhares).');
  });

  it('does not infer missing VAT mode or rate', () => {
    const [row] = validateImportedBudgetRows([
      ['Serviço', '1', 'hora', '20', '20', '', ''],
    ], -1, map);

    expect(row.warnings).toContain('Taxa de IVA não indicada na origem; não será inferida.');
    expect(row.warnings).toContain('Modo de IVA não indicado na origem; não será inferido.');
  });

  it('requires complete quantity/unit-price pairs or a source subtotal', () => {
    const [row] = validateImportedBudgetRows([
      ['Serviço', '2', '', '', '', '', ''],
    ], -1, map);

    expect(row.errors).toContain('Quantidade e preço unitário têm de estar ambos preenchidos; em alternativa, indique um subtotal para revisão como verba global.');
    expect(row.errors).toContain('Valor da linha incompleto: indique quantidade e preço unitário, ou subtotal.');
  });

  it('ignores completely empty rows', () => {
    expect(validateImportedBudgetRows([
      ['Descrição', 'Qtd'],
      ['', '', ''],
    ], 0, { descricao: '0' })).toEqual([]);
  });
});
