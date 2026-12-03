import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

export type PdfPreview = {
  sheetName: string;
  rows: string[][];
  truncated: boolean;
  pageCount: number;
};

type TextItem = {
  str: string;
  transform?: number[];
  hasEOL?: boolean;
};

const MAX_PAGES = 50;
const MAX_ROWS = 5000;
const MAX_CHARACTERS = 500_000;
const LINE_TOLERANCE = 3;

function isTextItem(item: unknown): item is TextItem {
  return Boolean(item && typeof item === 'object' && 'str' in item && typeof (item as { str?: unknown }).str === 'string');
}

function itemPosition(item: TextItem) {
  const transform = item.transform ?? [];
  return {
    x: Number.isFinite(transform[4]) ? transform[4] : 0,
    y: Number.isFinite(transform[5]) ? transform[5] : 0,
  };
}

function rowsFromTextItems(items: TextItem[]) {
  const lines: Array<{ y: number; items: Array<{ x: number; str: string }> }> = [];

  for (const item of items) {
    if (!item.str.trim()) continue;
    const position = itemPosition(item);
    let line = lines.find((candidate) => Math.abs(candidate.y - position.y) <= LINE_TOLERANCE);
    if (!line) {
      line = { y: position.y, items: [] };
      lines.push(line);
    }
    line.items.push({ x: position.x, str: item.str });
  }

  return lines
    .sort((left, right) => right.y - left.y)
    .map((line) => line.items
      .sort((left, right) => left.x - right.x)
      .map((item) => item.str)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim())
    .filter(Boolean);
}

export async function extractPdfPreview(file: File): Promise<PdfPreview> {
  const buffer = await file.arrayBuffer();
  if (buffer.byteLength === 0) throw new Error('O PDF não tem conteúdo.');

  let loadingTask: ReturnType<typeof getDocument>;
  try {
    loadingTask = getDocument({
      data: new Uint8Array(buffer),
      isEvalSupported: false,
      useWorkerFetch: false,
    });
  } catch {
    throw new Error('Não foi possível abrir o PDF.');
  }

  let document: Awaited<typeof loadingTask.promise>;
  try {
    document = await loadingTask.promise;
  } catch {
    throw new Error('O PDF é inválido, está protegido ou não pôde ser lido.');
  }

  const pageCount = document.numPages;
  if (pageCount < 1) throw new Error('O PDF não contém páginas.');

  const rows: string[][] = [];
  let characterCount = 0;
  let truncated = pageCount > MAX_PAGES;

  try {
    for (let pageNumber = 1; pageNumber <= Math.min(pageCount, MAX_PAGES); pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      const pageRows = rowsFromTextItems(content.items.flatMap((item): TextItem[] => isTextItem(item) ? [item] : []));

      for (const row of pageRows) {
        if (rows.length >= MAX_ROWS || characterCount + row.length > MAX_CHARACTERS) {
          truncated = true;
          break;
        }
        rows.push([row]);
        characterCount += row.length;
      }
      if (truncated && (rows.length >= MAX_ROWS || characterCount >= MAX_CHARACTERS)) break;
    }
  } finally {
    await document.destroy();
  }

  if (!rows.length) {
    throw new Error('O PDF não contém texto seleccionável. Imagens e PDFs digitalizados requerem OCR, que não está disponível neste fluxo.');
  }

  return {
    sheetName: `PDF · ${pageCount} ${pageCount === 1 ? 'página' : 'páginas'}`,
    rows,
    truncated,
    pageCount,
  };
}

export const pdfPreviewLimits = {
  maxPages: MAX_PAGES,
  maxRows: MAX_ROWS,
  maxCharacters: MAX_CHARACTERS,
};
