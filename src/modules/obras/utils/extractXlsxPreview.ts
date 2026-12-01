export type XlsxPreview = {
  sheetName: string;
  rows: string[][];
  truncated: boolean;
};

const MAX_ROWS = 5000;
const MAX_COLUMNS = 100;
const decoder = new TextDecoder();

function readU16(view: DataView, offset: number) {
  return view.getUint16(offset, true);
}

function readU32(view: DataView, offset: number) {
  return view.getUint32(offset, true);
}

function parseXml(source: string, label: string) {
  const document = new DOMParser().parseFromString(source, 'application/xml');
  if (document.querySelector('parsererror')) {
    throw new Error(`O ficheiro XLSX contém XML inválido (${label}).`);
  }
  return document;
}

function columnIndex(reference: string) {
  const letters = reference.match(/^[A-Z]+/i)?.[0]?.toUpperCase();
  if (!letters) return -1;
  let index = 0;
  for (const letter of letters) index = index * 26 + letter.charCodeAt(0) - 64;
  return index - 1;
}

async function inflateRaw(data: Uint8Array) {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Este navegador não suporta a leitura local de ficheiros XLSX.');
  }
  try {
    const stream = new Blob([new Uint8Array(data)]).stream().pipeThrough(
      new DecompressionStream('deflate-raw' as CompressionFormat),
    );
    return new Uint8Array(await new Response(stream).arrayBuffer());
  } catch {
    throw new Error('Não foi possível descomprimir uma folha do XLSX.');
  }
}

async function readZipEntries(buffer: ArrayBuffer) {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  let eocd = -1;
  const lowerBound = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= lowerBound; i--) {
    if (readU32(view, i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('O ficheiro não contém um índice ZIP válido.');
  const entryCount = readU16(view, eocd + 10);
  const centralOffset = readU32(view, eocd + 16);
  if (entryCount === 0xffff || centralOffset === 0xffffffff) {
    throw new Error('Este XLSX usa ZIP64, formato ainda não suportado.');
  }

  const entries = new Map<string, { method: number; size: number; offset: number }>();
  let cursor = centralOffset;
  for (let i = 0; i < entryCount; i++) {
    if (readU32(view, cursor) !== 0x02014b50) throw new Error('Índice ZIP do XLSX inválido.');
    const method = readU16(view, cursor + 10);
    const size = readU32(view, cursor + 20);
    const nameLength = readU16(view, cursor + 28);
    const extraLength = readU16(view, cursor + 30);
    const commentLength = readU16(view, cursor + 32);
    const localOffset = readU32(view, cursor + 42);
    const name = decoder.decode(bytes.slice(cursor + 46, cursor + 46 + nameLength));
    entries.set(name, { method, size, offset: localOffset });
    cursor += 46 + nameLength + extraLength + commentLength;
  }

  return async (name: string) => {
    const entry = entries.get(name);
    if (!entry) return null;
    const offset = entry.offset;
    if (readU32(view, offset) !== 0x04034b50) throw new Error(`Entrada ZIP inválida: ${name}`);
    const nameLength = readU16(view, offset + 26);
    const extraLength = readU16(view, offset + 28);
    const start = offset + 30 + nameLength + extraLength;
    const compressedSize = readU32(view, offset + 18);
    const compressed = bytes.slice(start, start + compressedSize);
    if (entry.method === 0) return compressed;
    if (entry.method === 8) {
      const result = await inflateRaw(compressed);
      if (result.length !== entry.size) throw new Error(`Tamanho descomprimido inválido: ${name}`);
      return result;
    }
    throw new Error(`Método de compressão XLSX não suportado: ${entry.method}`);
  };
}

export async function extractXlsxPreview(file: File): Promise<XlsxPreview> {
  const readEntry = await readZipEntries(await file.arrayBuffer());
  const workbookBytes = await readEntry('xl/workbook.xml');
  const relsBytes = await readEntry('xl/_rels/workbook.xml.rels');
  if (!workbookBytes || !relsBytes) throw new Error('O ficheiro não tem a estrutura de um livro XLSX.');

  const workbook = parseXml(decoder.decode(workbookBytes), 'livro');
  const relationships = parseXml(decoder.decode(relsBytes), 'relações');
  const firstSheet = workbook.getElementsByTagName('sheet').item(0);
  if (!firstSheet) throw new Error('O livro XLSX não contém folhas.');
  const sheetName = firstSheet.getAttribute('name') || 'Folha 1';
  const relationshipId = firstSheet.getAttribute('r:id');
  if (!relationshipId) throw new Error('Não foi possível identificar a primeira folha do XLSX.');

  const relation = Array.from(relationships.getElementsByTagName('Relationship'))
    .find((item) => item.getAttribute('Id') === relationshipId);
  const target = relation?.getAttribute('Target');
  if (!target) throw new Error('A primeira folha do XLSX não tem um destino válido.');
  const sheetPath = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`;
  const sheetBytes = await readEntry(sheetPath);
  if (!sheetBytes) throw new Error('Não foi possível ler a primeira folha do XLSX.');
  const sheet = parseXml(decoder.decode(sheetBytes), 'folha');

  const sharedBytes = await readEntry('xl/sharedStrings.xml');
  const shared = sharedBytes
    ? Array.from(parseXml(decoder.decode(sharedBytes), 'valores partilhados').getElementsByTagName('si'))
      .map((item) => Array.from(item.getElementsByTagName('t')).map((node) => node.textContent ?? '').join(''))
    : [];

  const rowElements = Array.from(sheet.getElementsByTagName('row'));
  const truncated = rowElements.length > MAX_ROWS;
  const rows = rowElements.slice(0, MAX_ROWS).map((rowElement) => {
    const cells = Array.from(rowElement.getElementsByTagName('c'));
    const values: string[] = [];
    for (const cell of cells) {
      const index = columnIndex(cell.getAttribute('r') || '');
      if (index < 0 || index >= MAX_COLUMNS) continue;
      const type = cell.getAttribute('t');
      const value = cell.getElementsByTagName('v').item(0)?.textContent ?? '';
      let resolved = value;
      if (type === 's') resolved = shared[Number(value)] ?? '';
      else if (type === 'inlineStr') {
        resolved = Array.from(cell.getElementsByTagName('t')).map((node) => node.textContent ?? '').join('');
      } else if (type === 'b') resolved = value === '1' ? 'Sim' : 'Não';
      values[index] = resolved;
    }
    return values.map((value) => value ?? '');
  });

  return { sheetName, rows, truncated };
}
