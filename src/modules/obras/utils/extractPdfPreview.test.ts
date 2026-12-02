import { beforeEach, describe, expect, it, vi } from 'vitest';
import { extractPdfPreview, pdfPreviewLimits } from './extractPdfPreview';

const getDocumentMock = vi.hoisted(() => vi.fn());

vi.mock('pdfjs-dist/legacy/build/pdf.mjs', () => ({
  getDocument: getDocumentMock,
}));

function mockPdf(items: unknown[], pageCount = 1) {
  const destroy = vi.fn().mockResolvedValue(undefined);
  getDocumentMock.mockReturnValue({
    promise: Promise.resolve({
      numPages: pageCount,
      getPage: vi.fn().mockResolvedValue({
        getTextContent: vi.fn().mockResolvedValue({ items }),
      }),
      destroy,
    }),
  });
  return { destroy };
}

function pdfFile(content = '%PDF-1.7') {
  return { arrayBuffer: async () => new TextEncoder().encode(content).buffer } as File;
}

describe('extractPdfPreview', () => {
  beforeEach(() => getDocumentMock.mockReset());

  it('groups text fragments into ordered visual lines', async () => {
    mockPdf([
      { str: 'Total', transform: [1, 0, 0, 10, 200, 700] },
      { str: '123,00 €', transform: [1, 0, 0, 10, 300, 700] },
      { str: 'Descrição', transform: [1, 0, 0, 10, 20, 680] },
      { str: 'Pintura', transform: [1, 0, 0, 10, 20, 650] },
      { type: 'annotation', annotation: true },
    ]);

    const preview = await extractPdfPreview(pdfFile());

    expect(preview.sheetName).toBe('PDF · 1 página');
    expect(preview.rows).toEqual([['Total 123,00 €'], ['Descrição'], ['Pintura']]);
    expect(preview.truncated).toBe(false);
  });

  it('marks previews truncated when the page limit is exceeded', async () => {
    mockPdf([{ str: 'Linha', transform: [1, 0, 0, 10, 20, 700] }], pdfPreviewLimits.maxPages + 2);

    const preview = await extractPdfPreview(pdfFile());

    expect(preview.pageCount).toBe(pdfPreviewLimits.maxPages + 2);
    expect(preview.truncated).toBe(true);
  });

  it('reports scanned or image-only PDFs as requiring OCR', async () => {
    const { destroy } = mockPdf([]);

    await expect(extractPdfPreview(pdfFile()))
      .rejects.toThrow('requerem OCR');
    expect(destroy).toHaveBeenCalledOnce();
  });

  it('reports malformed PDFs returned by PDF.js', async () => {
    getDocumentMock.mockReturnValue({ promise: Promise.reject(new Error('Invalid PDF')) });

    await expect(extractPdfPreview(pdfFile('not pdf')))
      .rejects.toThrow('PDF é inválido');
  });
});
