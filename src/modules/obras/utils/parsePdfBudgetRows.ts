export type PdfBudgetCandidate = {
  sourceRow: number;
  rawText: string;
  descricao: string;
  quantidade?: number;
  unidade?: string;
  precoUnitario?: number;
  subtotal?: number;
  confidence: 'alta' | 'rever';
  reasons: string[];
};

const NUMBER = '[+-]?(?:\\d{1,3}(?:[. ]\\d{3})+|\\d+)(?:[,.]\\d+)?';
const AMOUNT_AT_END = new RegExp(`(?:€\\s*)?(${NUMBER})\\s*(?:€|EUR)?$`, 'i');
const QUANTITY_LINE = new RegExp(`^(.+?)\\s+(${NUMBER})\\s+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9./-]*)\\s+(${NUMBER})\\s+(${NUMBER})$`);
const GLOBAL_LINE = new RegExp(`^(.+?)\\s+(${NUMBER})$`);

function parseNumber(raw: string) {
  const normalized = raw.replace(/[€\\s]/g, '').replace(/\./g, '').replace(',', '.');
  const value = Number(normalized);
  return Number.isFinite(value) ? value : undefined;
}

function looksLikeHeader(text: string) {
  return /^(descri[cç][aã]o|quantidade|qtd|unidade|pre[cç]o|subtotal|total|or[cç]amento|iva|p[áa]gina)\b/i.test(text.trim());
}

export function parsePdfBudgetRows(rows: string[][]): PdfBudgetCandidate[] {
  return rows
    .map((row, index) => ({ text: row.join(' ').replace(/\s+/g, ' ').trim(), sourceRow: index + 1 }))
    .filter(({ text }) => text.length > 0)
    .map(({ text, sourceRow }): PdfBudgetCandidate => {
      if (looksLikeHeader(text)) {
        return { sourceRow, rawText: text, descricao: text, confidence: 'rever', reasons: ['Linha parece ser um cabeçalho ou total, não uma linha de orçamento.'] };
      }

      const quantityMatch = text.match(QUANTITY_LINE);
      if (quantityMatch) {
        const quantidade = parseNumber(quantityMatch[2]);
        const precoUnitario = parseNumber(quantityMatch[4]);
        const subtotal = parseNumber(quantityMatch[5]);
        const reasons: string[] = [];
        if (quantidade === undefined || quantidade <= 0) reasons.push('Quantidade não positiva ou não interpretada.');
        if (precoUnitario === undefined || precoUnitario < 0) reasons.push('Preço unitário não interpretado.');
        if (subtotal === undefined || subtotal < 0) reasons.push('Subtotal não interpretado.');
        if (quantidade !== undefined && precoUnitario !== undefined && subtotal !== undefined
          && Math.abs(Math.round(quantidade * precoUnitario * 100) / 100 - subtotal) > 0.01) {
          reasons.push('Subtotal divergente de quantidade × preço unitário.');
        }
        return {
          sourceRow, rawText: text, descricao: quantityMatch[1].trim(), quantidade, unidade: quantityMatch[3], precoUnitario, subtotal,
          confidence: reasons.length ? 'rever' : 'alta', reasons,
        };
      }

      const amountMatch = text.match(AMOUNT_AT_END) ?? text.match(GLOBAL_LINE);
      if (amountMatch) {
        const subtotal = parseNumber(amountMatch[1] ?? amountMatch[2]);
        const descricao = text.slice(0, amountMatch.index).trim().replace(/[|:;-]+$/, '').trim();
        const reasons = ['Não foi possível distinguir quantidade, unidade e preço unitário; tratar como verba global apenas após revisão.'];
        if (!descricao) reasons.push('Descrição em falta.');
        if (subtotal === undefined || subtotal < 0) reasons.push('Subtotal não interpretado.');
        return { sourceRow, rawText: text, descricao, subtotal, confidence: 'rever', reasons };
      }

      return {
        sourceRow, rawText: text, descricao: text, confidence: 'rever',
        reasons: ['Não foi identificada uma estrutura numérica de orçamento. Rever ou ignorar esta linha.'],
      };
    });
}
