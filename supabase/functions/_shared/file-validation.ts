/**
 * Shared server-side validation for FKT file ingress.
 *
 * This validates format and size only. It does NOT scan for malware, quarantine,
 * promote, or authorize Storage access. Callers must keep files unavailable until
 * the independent antimalware pipeline reports a verified clean result.
 */
export type FileValidationResult =
  | { ok: true; mimeType: string; extension: string; size: number }
  | { ok: false; reason: "empty" | "too_large" | "unsupported" | "invalid" };

const ZIP_MAX_ENTRIES = 5_000;
const ZIP_MAX_UNCOMPRESSED_BYTES = 100 * 1024 * 1024;
const ZIP_MAX_RATIO = 100;

function startsWith(bytes: Uint8Array, signature: number[]): boolean {
  return signature.every((value, index) => bytes[index] === value);
}

function decodeUtf8(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

function validPdf(bytes: Uint8Array): boolean {
  if (!startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return false;
  const tail = new TextDecoder().decode(bytes.subarray(Math.max(0, bytes.length - 2048)));
  return tail.includes("%%EOF");
}

function validJpeg(bytes: Uint8Array): boolean {
  if (bytes.length < 12 || !startsWith(bytes, [0xff, 0xd8]) ||
      bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) return false;
  const frameMarkers = new Set([0xffc0, 0xffc1, 0xffc2, 0xffc3, 0xffc5, 0xffc6, 0xffc7, 0xffca, 0xffcb, 0xffcd, 0xffce, 0xffcf]);
  for (let offset = 2; offset + 1 < bytes.length - 2; offset++) {
    if (frameMarkers.has((bytes[offset] << 8) | bytes[offset + 1])) return true;
  }
  return false;
}

function validPng(bytes: Uint8Array): boolean {
  if (bytes.length < 57 || !startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  let sawHeader = false;
  let sawImageData = false;

  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset, false);
    const type = view.getUint32(offset + 4, false);
    const end = offset + 12 + length;
    if (end > bytes.length) return false;

    if (!sawHeader) {
      if (type !== 0x49484452 || length !== 13) return false;
      sawHeader = true;
    } else if (type === 0x49484452) {
      return false;
    }

    if (type === 0x49444154) sawImageData = true;
    if (type === 0x49454e44) {
      return length === 0 && sawHeader && sawImageData && end === bytes.length;
    }
    offset = end;
  }
  return false;
}

function validWebp(bytes: Uint8Array): boolean {
  if (bytes.length < 20) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, false) !== 0x52494646 ||
      view.getUint32(8, false) !== 0x57454250 ||
      view.getUint32(4, true) + 8 !== bytes.length) return false;

  const chunkType = view.getUint32(12, false);
  const chunkSize = view.getUint32(16, true);
  const validChunkType = chunkType === 0x56503820 || chunkType === 0x5650384c || chunkType === 0x56503858;
  if (!validChunkType || chunkSize === 0) return false;
  if (chunkType === 0x56503858 && chunkSize !== 10) return false;
  if (chunkType === 0x5650384c && chunkSize < 5) return false;
  if (chunkType === 0x56503820 && chunkSize < 10) return false;
  return 20 + chunkSize + (chunkSize % 2) === bytes.length;
}

function officeEntries(bytes: Uint8Array): Set<string> | null {
  if (!startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minOffset = Math.max(0, bytes.length - 65_557);
  let eocd = -1;

  for (let offset = bytes.length - 22; offset >= minOffset; offset--) {
    if (view.getUint32(offset, true) !== 0x06054b50) continue;
    const commentLength = view.getUint16(offset + 20, true);
    if (offset + 22 + commentLength === bytes.length) {
      eocd = offset;
      break;
    }
  }
  if (eocd < 0) return null;

  const disk = view.getUint16(eocd + 4, true);
  const centralDisk = view.getUint16(eocd + 6, true);
  const entriesOnDisk = view.getUint16(eocd + 8, true);
  const count = view.getUint16(eocd + 10, true);
  const centralSize = view.getUint32(eocd + 12, true);
  const centralOffset = view.getUint32(eocd + 16, true);
  if (disk !== 0 || centralDisk !== 0 || entriesOnDisk !== count ||
      count < 1 || count > ZIP_MAX_ENTRIES ||
      centralOffset === 0xffffffff || centralSize === 0xffffffff ||
      centralOffset + centralSize !== eocd) return null;

  const names = new Set<string>();
  let cursor = centralOffset;
  let expanded = 0;

  for (let i = 0; i < count; i++) {
    if (cursor + 46 > eocd || view.getUint32(cursor, true) !== 0x02014b50) return null;
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const compressed = view.getUint32(cursor + 20, true);
    const uncompressed = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const next = cursor + 46 + nameLength + extraLength + commentLength;

    if ((flags & 0x0001) !== 0 || ![0, 8].includes(method) ||
        compressed === 0xffffffff || uncompressed === 0xffffffff ||
        localOffset === 0xffffffff || next > eocd ||
        localOffset + 30 > centralOffset ||
        view.getUint32(localOffset, true) !== 0x04034b50) return null;

    const name = decodeUtf8(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    if (!name || name.startsWith("/") || name.includes("\\") ||
        name.split("/").includes("..") || names.has(name)) return null;

    const localFlags = view.getUint16(localOffset + 6, true);
    const localMethod = view.getUint16(localOffset + 8, true);
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const localNameStart = localOffset + 30;
    const localDataStart = localNameStart + localNameLength + localExtraLength;
    const localName = decodeUtf8(bytes.subarray(localNameStart, localNameStart + localNameLength));
    if (localFlags !== flags || localMethod !== method || localName !== name ||
        localDataStart + compressed > centralOffset) return null;

    expanded += uncompressed;
    if (expanded > ZIP_MAX_UNCOMPRESSED_BYTES ||
        (compressed > 0 && uncompressed / compressed > ZIP_MAX_RATIO)) return null;

    names.add(name);
    cursor = next;
  }

  return cursor === eocd ? names : null;
}

function detect(bytes: Uint8Array, extension: string): { mimeType: string; extension: string } | null {
  if (extension === "pdf" && validPdf(bytes)) return { mimeType: "application/pdf", extension };
  if ((extension === "jpg" || extension === "jpeg") && validJpeg(bytes)) return { mimeType: "image/jpeg", extension: "jpg" };
  if (extension === "png" && validPng(bytes)) return { mimeType: "image/png", extension };
  if (extension === "webp" && validWebp(bytes)) return { mimeType: "image/webp", extension };

  if (["docx", "xlsx", "pptx"].includes(extension)) {
    const entries = officeEntries(bytes);
    if (!entries || !entries.has("[Content_Types].xml") ||
        [...entries].some((name) => /(^|\/)vbaProject\.bin$/i.test(name))) return null;

    if (extension === "docx" && entries.has("word/document.xml")) {
      return { mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", extension };
    }
    if (extension === "xlsx" && entries.has("xl/workbook.xml")) {
      return { mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", extension };
    }
    if (extension === "pptx" && entries.has("ppt/presentation.xml")) {
      return { mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation", extension };
    }
    return null;
  }

  if (extension === "txt") {
    const text = decodeUtf8(bytes);
    if (text !== null && !text.includes("\u0000")) return { mimeType: "text/plain", extension };
  }
  return null;
}

/**
 * Validate actual bytes against the approved extension allowlist and the
 * calling flow's existing size ceiling. Browser MIME is intentionally ignored.
 */
export function validateFktFile(
  bytes: Uint8Array,
  originalName: string,
  maxBytes: number,
): FileValidationResult {
  if (bytes.byteLength === 0) return { ok: false, reason: "empty" };
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1 || bytes.byteLength > maxBytes) {
    return { ok: false, reason: "too_large" };
  }
  if (!originalName || originalName.length > 255) return { ok: false, reason: "invalid" };

  const extension = originalName.toLowerCase().split(".").pop() ?? "";
  if (!["pdf", "jpg", "jpeg", "png", "webp", "txt", "docx", "xlsx", "pptx"].includes(extension)) {
    return { ok: false, reason: "unsupported" };
  }

  const detected = detect(bytes, extension);
  if (!detected) return { ok: false, reason: "invalid" };
  return { ok: true, ...detected, size: bytes.byteLength };
}
