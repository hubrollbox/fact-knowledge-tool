export type ExecutionCsvValue = string | number | boolean | null | undefined;

export function buildExecutionCsv(headers: string[], rows: ExecutionCsvValue[][]): string {
  const encode = (value: ExecutionCsvValue) => {
    let text = value === null || value === undefined ? '' : String(value);
    if (typeof value === 'string' && /^[\s]*[=+@-]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  };
  return [headers, ...rows].map(row => row.map(encode).join(';')).join('\r\n');
}

export function downloadExecutionCsv(filename: string, headers: string[], rows: ExecutionCsvValue[][]): void {
  const csv = '\uFEFF' + buildExecutionCsv(headers, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename.endsWith('.csv') ? filename : filename + '.csv';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
