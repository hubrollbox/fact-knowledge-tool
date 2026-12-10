export type CsvValue = string | number | boolean | null | undefined;

export function buildOperationalCsv(headers: string[], rows: CsvValue[][]): string {
  const encode = (value: CsvValue) => {
    const raw = value === null || value === undefined ? '' : String(value);
    // Spreadsheet applications may interpret untrusted text as a formula.
    // Keep numeric values numeric, but neutralise formula-like string cells.
    const text = typeof value === 'string' && /^[\s\uFEFF]*[=+\-@]/.test(raw)
      ? `'${raw}`
      : raw;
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
  // Let the browser consume the download URL before releasing it.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
