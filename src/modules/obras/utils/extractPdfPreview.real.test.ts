import { describe, expect, it } from 'vitest';
import { extractPdfPreview } from './extractPdfPreview';

function makePdf(content: string) {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index <= objects.length; index += 1) {
    pdf += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}

function fileFromBytes(bytes: Uint8Array) {
  return { arrayBuffer: async () => bytes.buffer } as File;
}

describe('extractPdfPreview with real PDF bytes', () => {
  it('extracts selectable text from a minimal real PDF', async () => {
    const bytes = makePdf('BT /F1 12 Tf 72 720 Td (Pintura 2 un 15,00 30,00) Tj ET');

    const preview = await extractPdfPreview(fileFromBytes(bytes));

    expect(preview.pageCount).toBe(1);
    expect(preview.rows.join(' ')).toContain('Pintura 2 un 15,00 30,00');
  });

  it('rejects malformed PDF bytes', async () => {
    await expect(extractPdfPreview(fileFromBytes(new TextEncoder().encode('%PDF-1.7\nnot a valid document'))))
      .rejects.toThrow('PDF é inválido');
  });

  it('rejects a valid PDF page without selectable text as an OCR case', async () => {
    const bytes = makePdf('q 0 0 612 792 re W n');

    await expect(extractPdfPreview(fileFromBytes(bytes)))
      .rejects.toThrow('requerem OCR');
  });
});
