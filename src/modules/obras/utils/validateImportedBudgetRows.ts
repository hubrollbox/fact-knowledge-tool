export type ImportedBudgetField =
  | 'descricao' | 'quantidade' | 'unidade' | 'preco_unitario'
  | 'subtotal' | 'rubrica' | 'modo_iva' | 'taxa_iva';

export type ImportedBudgetRow = {
  sourceRow: number;
  descricao: string;
  quantidade?: number;
  unidade?: string;
  precoUnitario?: number;
  subtotal?: number;
  rubrica?: string;
  modoIva?: 'com_iva' | 'sem_iva';
  taxaIvaPercent?: number;
  errors: string[];
  warnings: string[];
};

export type ImportColumnMap = Partial<Record<ImportedBudgetField, string>>;

function parsePortugueseNumber(raw: string): { value?: number; error?: string } {
  const cleaned = raw.trim().replace(/[\u00A0\s€]/g, '');
  if (!cleaned) return {};
  if (!/^[+-]?(?:\d+|\d{1,3}(?:[.,]\d{3})+)(?:[.,]\d+)?$/.test(cleaned)) {
    return { error: 'formato numérico inválido' };
  }

  const comma = cleaned.lastIndexOf(',');
  const dot = cleaned.lastIndexOf('.');
  let normalized = cleaned;
  if (comma >= 0 && dot >= 0) {
    const decimalSeparator = comma > dot ? ',' : '.';
    const groupingSeparator = decimalSeparator === ',' ? '.' : ',';
    normalized = cleaned.split(groupingSeparator).join('').replace(decimalSeparator, '.');
  } else if (comma >= 0) {
    normalized = cleaned.replace(',', '.');
  } else if (dot >= 0) {
    const parts = cleaned.split('.');
    if (parts.length === 2 && parts[1].length === 3 && parts[0].length <= 3) {
      return { error: 'valor ambíguo (pode ser decimal ou separador de milhares)' };
    }
    if (parts.length > 2) return { error: 'formato numérico ambíguo' };
  }

  const value = Number(normalized);
  return Number.isFinite(value) ? { value } : { error: 'valor numérico inválido' };
}

function getCell(row: string[], map: ImportColumnMap, field: ImportedBudgetField) {
  const column = map[field];
  return column === undefined ? '' : (row[Number(column)] ?? '').trim();
}

export function validateImportedBudgetRows(
  rows: string[][],
  headerRow: number,
  map: ImportColumnMap,
): ImportedBudgetRow[] {
  return rows.slice(headerRow + 1).map((source, index) => {
    const errors: string[] = [];
    const warnings: string[] = [];
    const descricao = getCell(source, map, 'descricao');
    const quantidadeRaw = getCell(source, map, 'quantidade');
    const unidade = getCell(source, map, 'unidade');
    const precoRaw = getCell(source, map, 'preco_unitario');
    const subtotalRaw = getCell(source, map, 'subtotal');
    const rubrica = getCell(source, map, 'rubrica');
    const modoRaw = getCell(source, map, 'modo_iva').toLocaleLowerCase('pt-PT');
    const taxaRaw = getCell(source, map, 'taxa_iva');

    const quantity = parsePortugueseNumber(quantidadeRaw);
    const unitPrice = parsePortugueseNumber(precoRaw);
    const subtotal = parsePortugueseNumber(subtotalRaw);
    const vatRate = parsePortugueseNumber(taxaRaw.replace(/%/g, ''));

    const rowHasData = source.some((cell) => cell.trim() !== '');
    if (!rowHasData) return null;

    if (!descricao) errors.push('Descrição em falta.');
    if (quantidadeRaw && quantity.error) errors.push('Quantidade: ' + quantity.error + '.');
    if (precoRaw && unitPrice.error) errors.push('Preço unitário: ' + unitPrice.error + '.');
    if (subtotalRaw && subtotal.error) errors.push('Subtotal: ' + subtotal.error + '.');
    if (taxaRaw && vatRate.error) errors.push('Taxa de IVA: ' + vatRate.error + '.');

    if (quantity.value !== undefined && quantity.value <= 0) errors.push('A quantidade tem de ser superior a zero.');
    if (unitPrice.value !== undefined && unitPrice.value < 0) errors.push('O preço unitário não pode ser negativo.');
    if (subtotal.value !== undefined && subtotal.value < 0) errors.push('O subtotal não pode ser negativo.');
    if (vatRate.value !== undefined && (vatRate.value < 0 || vatRate.value > 100)) errors.push('A taxa de IVA tem de estar entre 0 e 100%.');
    if ((quantidadeRaw || precoRaw) && (!quantidadeRaw || !precoRaw)) {
      errors.push('Quantidade e preço unitário têm de estar ambos preenchidos; em alternativa, indique um subtotal para revisão como verba global.');
    }
    if (precoRaw && !unidade) errors.push('Unidade em falta para o preço unitário.');
    if (!subtotalRaw && (!quantidadeRaw || !precoRaw)) {
      errors.push('Valor da linha incompleto: indique quantidade e preço unitário, ou subtotal.');
    }

    if (subtotal.value !== undefined && quantity.value !== undefined && unitPrice.value !== undefined) {
      const calculated = Math.round(quantity.value * unitPrice.value * 100) / 100;
      if (Math.abs(calculated - subtotal.value) > 0.01) {
        errors.push('Subtotal divergente: quantidade × preço unitário = ' + calculated.toFixed(2) + ', origem = ' + subtotal.value.toFixed(2) + '.');
      }
    } else if (subtotal.value !== undefined && (!quantidadeRaw || !precoRaw)) {
      warnings.push('Subtotal fornecido sem quantidade e preço unitário completos; poderá corresponder a verba global, sujeita a confirmação.');
    }

    let modoIva: 'com_iva' | 'sem_iva' | undefined;
    if (modoRaw) {
      if (/^(com\s*iva|inclu[ií]do|inclu[ií]da|c\/iva)$/.test(modoRaw)) modoIva = 'com_iva';
      else if (/^(sem\s*iva|exclu[ií]do|exclu[ií]da|s\/iva)$/.test(modoRaw)) modoIva = 'sem_iva';
      else errors.push('Modo de IVA não reconhecido; confirme o valor de origem.');
    }
    if (taxaRaw && vatRate.value === undefined && !vatRate.error) warnings.push('Taxa de IVA não interpretada.');
    if (taxaRaw && vatRate.value !== undefined) {
      warnings.push('Taxa de IVA identificada na origem; falta validá-la contra a tabela legal aplicável à data e região da obra.');
    }
    if (!taxaRaw) warnings.push('Taxa de IVA não indicada na origem; não será inferida.');
    if (!modoRaw) warnings.push('Modo de IVA não indicado na origem; não será inferido.');

    return {
      sourceRow: headerRow + index + 2,
      descricao,
      quantidade: quantity.value,
      unidade: unidade || undefined,
      precoUnitario: unitPrice.value,
      subtotal: subtotal.value,
      rubrica: rubrica || undefined,
      modoIva,
      taxaIvaPercent: vatRate.value,
      errors,
      warnings,
    };
  }).filter((row): row is NonNullable<typeof row> => row !== null);
}
