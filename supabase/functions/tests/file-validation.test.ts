import { validateFktFile } from "../_shared/file-validation.ts";

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

function bytes(values: number[]): Uint8Array {
  return new Uint8Array(values);
}

Deno.test("accepts a PDF only when its signature and EOF marker are present", () => {
  const valid = new TextEncoder().encode("%PDF-1.7\nbody\n%%EOF");
  assert(validateFktFile(valid, "relatorio.pdf", 1024).ok, "valid PDF should pass");
  const invalid = new TextEncoder().encode("%PDF-1.7\nbody without terminator");
  assert(!validateFktFile(invalid, "relatorio.pdf", 1024).ok, "truncated PDF should fail");
});

Deno.test("validates JPEG, PNG and WebP signatures and basic structure", () => {
  const jpeg = bytes([0xff, 0xd8, 0xff, 0x00, 0xff, 0xd9]);
  assert(validateFktFile(jpeg, "foto.jpg", 1024).ok, "JPEG should pass");

  const png = new Uint8Array(57);
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const view = new DataView(png.buffer);
  view.setUint32(8, 13, false);
  view.setUint32(12, 0x49484452, false);
  view.setUint32(33, 0, false);
  view.setUint32(37, 0x49444154, false);
  view.setUint32(45, 0, false);
  view.setUint32(49, 0x49454e44, false);
  assert(validateFktFile(png, "foto.png", 1024).ok, "PNG structure should pass");

  const webp = bytes([0x52, 0x49, 0x46, 0x46, 0x04, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
  assert(validateFktFile(webp, "foto.webp", 1024).ok, "WebP container should pass");
});

Deno.test("accepts UTF-8 text and rejects binary or invalid UTF-8", () => {
  assert(validateFktFile(new TextEncoder().encode("texto válido"), "nota.txt", 1024).ok, "UTF-8 text should pass");
  assert(!validateFktFile(bytes([0x61, 0x00, 0x62]), "nota.txt", 1024).ok, "NUL-containing text should fail");
  assert(!validateFktFile(bytes([0xc3, 0x28]), "nota.txt", 1024).ok, "invalid UTF-8 should fail");
});

Deno.test("enforces each caller's size ceiling and rejects empty files", () => {
  const pdf = new TextEncoder().encode("%PDF-1.7\n%%EOF");
  assert(validateFktFile(pdf, "a.pdf", pdf.length).ok, "file at limit should pass");
  assert(!validateFktFile(pdf, "a.pdf", pdf.length - 1).ok, "file above flow limit should fail");
  assert(validateFktFile(new Uint8Array(), "a.pdf", 1024).ok === false, "empty file should fail");
});

Deno.test("rejects extension spoofing and formats outside the approved allowlist", () => {
  const pdf = new TextEncoder().encode("%PDF-1.7\n%%EOF");
  assert(!validateFktFile(pdf, "payload.exe", 1024).ok, "executable extension should fail");
  assert(!validateFktFile(pdf, "payload.png", 1024).ok, "extension/signature mismatch should fail");
  assert(!validateFktFile(pdf, "archive.zip", 1024).ok, "generic ZIP should fail");
  assert(!validateFktFile(pdf, "old.doc", 1024).ok, "legacy Office should fail");
});
