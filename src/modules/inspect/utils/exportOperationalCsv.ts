export type CsvValue = string | number | boolean | null | undefined;

export function buildOperationalCsv(headers: string[], rows: CsvValue[][]): string {
  const encode = (value: CsvValue) => {
    const text = value === null || value === undefined ? '' : String(value);
    return `"${text.replace(/"/g, '""')}"`;
  };
  return [headers, ...rows].map((row) => row.map(encode).join(';')).join('\r\n');
}

export function downloadOperationalCsv(filename: string, headers: string[], rows: CsvValue[][]): void {
  const csv = `\uFEFF${buildOperationalCsv(headers, rows)}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
