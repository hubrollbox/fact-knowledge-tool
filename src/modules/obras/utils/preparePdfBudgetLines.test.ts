import { describe, expect, it } from 'vitest';
import { parsePdfBudgetRows } from './parsePdfBudgetRows';
import { preparePdfBudgetLines } from './preparePdfBudgetLines';

describe('preparePdfBudgetLines', () => {
  it('prepares a selected quantity line with an explicit VAT rate', () => {
    const candidates = parsePdfBudgetRows([['Pintura 2 un 15,00 30,00']]);

    const prepared = preparePdfBudgetLines(candidates, { 1: { included: true, descricao: 'Pintura revista' } }, 'vat-standard', 'sem_iva', '', [{ id: 'vat-standard', taxa: 23 }, { id: 'vat-reduced', taxa: 6 }]);

    expect(prepared.errors).toEqual([]);
    expect(prepared.sourceTotal).toBe(30);
    expect(prepared.lines[0]).toMatchObject({
      descricao: 'Pintura revista', tipo_linha: 'quantidade', quantidade: 2, unidade: 'un', preco_unitario: 15,
      subtotal_origem: 30, taxa_iva_id: 'vat-standard', modo_iva_origem: 'sem_iva',
    });
  });

  it('requires an explicit VAT rate and source mode for a global amount', () => {
    const candidates = parsePdfBudgetRows([['Taxa montagem 125,50']]);

    const withoutVat = preparePdfBudgetLines(candidates, { 1: { included: true, descricao: 'Taxa montagem' } }, '', 'sem_iva', '', []);
    expect(withoutVat.errors).toContain('Linha PDF 1: seleccione uma taxa de IVA para esta linha ou uma taxa predefinida.');
    expect(withoutVat.errors.some((message) => message.includes('indique se o subtotal da verba global inclui ou exclui IVA'))).toBe(true);

    const prepared = preparePdfBudgetLines(candidates, { 1: { included: true, descricao: 'Taxa montagem' } }, 'vat-reduced', 'sem_iva', 'com_iva', [{ id: 'vat-reduced', taxa: 6 }]);
    expect(prepared.errors).toEqual([]);
    expect(prepared.lines[0].tipo_linha).toBe('verba_global');
    expect(prepared.lines[0].modo_iva_origem).toBe('com_iva');
  });

  it('accepts a per-line VAT override without requiring a global default', () => {
    const candidates = parsePdfBudgetRows([['Pintura 2 un 15,00 30,00']]);

    const prepared = preparePdfBudgetLines(
      candidates,
      { 1: { included: true, descricao: 'Pintura', taxaIvaId: 'vat-reduced' } },
      '',
      'sem_iva',
      '',
      [{ id: 'vat-reduced', taxa: 6 }],
    );

    expect(prepared.errors).toEqual([]);
    expect(prepared.lines[0]).toMatchObject({
      taxa_iva_id: 'vat-reduced',
      taxa_iva_origem: 6,
    });
  });

  it('blocks selected unstructured text instead of inventing a line', () => {
    const candidates = parsePdfBudgetRows([['Observação sem valores']]);

    const prepared = preparePdfBudgetLines(candidates, { 1: { included: true, descricao: 'Observação sem valores' } }, 'vat-standard', 'sem_iva', '', [{ id: 'vat-standard', taxa: 23 }]);

    expect(prepared.lines).toEqual([]);
    expect(prepared.errors).toContain('Linha PDF 1: não foi possível determinar um tipo de linha suportado.');
  });
});
