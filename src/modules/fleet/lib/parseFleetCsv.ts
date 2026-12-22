export type FleetCsvPreview = {
  delimiter: ',' | ';' | '\t';
  headers: string[];
  rows: string[][];
  previewRows: string[][];
  totalRows: number;
  malformedRows: number[];
};

function countDelimiter(line: string, delimiter: string): number {
  let count = 0;
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (quoted && line[index + 1] === '"') index += 1;
      else quoted = !quoted;
    } else if (char === delimiter && !quoted) {
      count += 1;
    }
  }
  return count;
}

function detectDelimiter(text: string): ',' | ';' | '\t' {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const candidates: Array<',' | ';' | '\t'> = [',', ';', '\t'];
  return candidates.reduce((best, candidate) =>
    countDelimiter(firstLine, candidate) > countDelimiter(firstLine, best) ? candidate : best
  , ',');
}

function parseRows(text: string, delimiter: string): {
  rows: string[][];
  rowStartLines: number[];
  unterminatedQuoteRow: number | null;
} {
  const rows: string[][] = [];
  const rowStartLines: number[] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let physicalLine = 1;
  let rowStartLine = 1;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === delimiter && !quoted) {
      row.push(field);
      field = '';
    } else if ((char === '\\n' || char === '\\r') && !quoted) {
      if (char === '\\r' && text[index + 1] === '\\n') index += 1;
      row.push(field);
      if (row.some(value => value.length > 0)) {
        rows.push(row);
        rowStartLines.push(rowStartLine);
      }
      row = [];
      field = '';
      physicalLine += 1;
      rowStartLine = physicalLine;
    } else {
      field += char;
      if (char === '\\n' || char === '\\r') physicalLine += 1;
    }
  }

  row.push(field);
  if (row.some(value => value.length > 0)) {
    rows.push(row);
    rowStartLines.push(rowStartLine);
  }
  return { rows, rowStartLines, unterminatedQuoteRow: quoted ? rowStartLine : null };
}

export function parseFleetCsv(text: string, previewLimit = 12): FleetCsvPreview {
  const normalized = text.replace(/^\\uFEFF/, '');
  const delimiter = detectDelimiter(normalized);
  const parsed = parseRows(normalized, delimiter);
  const headers = (parsed.rows.shift() ?? []).map(header => header.trim());
  const rowStartLines = parsed.rowStartLines.slice(1);
  const rows = parsed.rows.filter(row => row.some(value => value.trim().length > 0));
  const malformedRows = rows
    .map((row, index) => row.length === headers.length ? -1 : rowStartLines[index] ?? -1)
    .filter(line => line !== -1);

  if (parsed.unterminatedQuoteRow !== null && parsed.unterminatedQuoteRow > 1) {
    if (!malformedRows.includes(parsed.unterminatedQuoteRow)) {
      malformedRows.push(parsed.unterminatedQuoteRow);
    }
  }

  return {
    delimiter,
    headers,
    rows,
    previewRows: rows.slice(0, previewLimit),
    totalRows: rows.length,
    malformedRows: malformedRows.sort((a, b) => a - b),
  };
}
